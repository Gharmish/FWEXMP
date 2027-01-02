import 'server-only';

import type Anthropic from '@anthropic-ai/sdk';
import { db } from '@/lib/db';
import { and, eq, gte, inArray, desc } from 'drizzle-orm';
import { bookings, conversations, experiences, guests, hosts, supportTickets } from '@/db/schema';
import { executeBookingTransition } from '@/features/bookings/lib/transition-executor';
import { reportError } from '@/lib/log';
import { notifyAdmin } from '@/lib/admin-alerts';
import { whatsappLink } from '@/lib/whatsapp';
import {
  getBookingsForGuest,
  getHostContactPhoneForBooking,
  type GuestBookingSummary,
} from '@/features/bookings/queries';
import { bookingOptions, reachablePartialDeadline } from '@/features/bookings/lib/policy';
import { bookingManageUrl } from '@/lib/booking-link-token';
import { cancelBookingCore } from '@/features/bookings/lib/cancel-core';
import { saveRefundBankDetails } from '@/features/bookings/lib/refund-bank-core';
import { refundBankDetailsSchema, type RefundBankDetailsInput } from '@/features/bookings/schemas';
import { rescheduleBookingCore } from '@/features/bookings/lib/reschedule-core';
import { getScheduleDataBySlug } from '@/features/availability/queries';
import {
  addDays,
  bookableDates,
  nowMinutesInRiyadh,
  todayInRiyadh,
} from '@/features/bookings/lib/availability';
import { openTicket, type TicketCategory, type TicketPriority } from '@/features/support/tickets';
import { saveHostLead } from '@/features/host-leads/lead';
import { saveHostLeadSchema } from '@/features/host-leads/schemas';
import type { HostLeadSummary } from '@/features/host-leads/types';
import { attemptIdentityChallenge, sameNumber, type BookingScope } from './identity';
import { hostOnboardingStatus } from './host-onboarding';
import { confirmationPresent } from './confirmation';
import {
  APPLICATION_TOOL_NAMES,
  HOST_APPLICATION_TOOLS,
  START_APPLICATION_TOOL,
  runHostApplicationTool,
} from './tools-host-application';

export { confirmationPresent };

/**
 * Tools the support agent may call. Identity is never a parameter: every
 * tool is bound to the conversation's sender (`ctx.guestId`), resolved
 * by phone before the model runs, so the model cannot ask about anyone
 * else's booking no matter what the message says. Results are plain
 * JSON strings; the model reads them as data.
 */

export interface ToolContext {
  conversationId: string;
  address: string;
  guestId: string | null;
  /** Set when the sender's number is an active host's notification phone. */
  hostId: string | null;
  locale: 'en' | 'ar';
  now: Date;
  /** The guest message that triggered this turn — the only place a confirmation can come from. */
  lastInbound: string;
  /**
   * This sender proved the email on their booking (see ./identity).
   * False ⇒ the write tools are not offered and are refused if called:
   * the number alone is an unverified field typed into a booking form.
   */
  identityVerified: boolean;
  /** When the challenge was passed; bank details need one fresher than an hour (AI-04). */
  identityVerifiedAt?: Date | null;
  /** The guest has an email to challenge against; false ⇒ no challenge is possible. */
  guestHasEmail: boolean;
  /**
   * Which of the guest's bookings this number may read (#234, 2026-10-30):
   * `account` when the number is the guest row's own phone, `contact`
   * when it was only typed as one booking's contact phone. See
   * {@link BookingScope}.
   */
  bookingScope: BookingScope;
  /** The prospective-host lead on this conversation, when one has been saved. */
  lead?: HostLeadSummary | null;
}

/** Bank-detail writes need a recent proof, not a day-old one (AI-04). */
const BANK_DETAILS_VERIFICATION_MAX_AGE_MS = 60 * 60_000;
function bankDetailsVerificationStale(ctx: ToolContext): boolean {
  const at = ctx.identityVerifiedAt ?? null;
  return !at || ctx.now.getTime() - at.getTime() > BANK_DETAILS_VERIFICATION_MAX_AGE_MS;
}
const BANK_DETAILS_STALE = {
  error: 'identity_stale',
  note: 'Bank details need a fresh check: ask for the email on the booking again and pass it to verify_identity before collecting or changing an IBAN.',
} as const;

/** Tickets the agent may open per conversation per day before it must stop (AI-03). */
const TICKETS_PER_CONVERSATION_PER_DAY = 3;

export interface ToolOutcome {
  result: string;
  /** Set when the tool changed the conversation's ownership. */
  handedToHuman?: boolean;
  ticketReference?: string;
}

const TICKET_CATEGORIES: TicketCategory[] = [
  'refund_exception',
  'payment_issue',
  'safety_incident',
  'host_no_show',
  'guest_complaint',
  'host_request',
  'account',
  'other',
];
const TICKET_PRIORITIES: TicketPriority[] = ['urgent', 'high', 'normal'];

const HOST_TOOL_NAMES = new Set([
  'list_host_bookings',
  'decide_booking_request',
  'host_onboarding_status',
]);

/**
 * Recruiter tools — for someone who might become a host. Never offered
 * to a sender who already is one: an existing host is not a prospect.
 */
const PROSPECT_TOOL_NAMES = new Set(['save_host_lead']);

/** One page per lead, however often it is saved afterwards. */
const HOST_LEAD_ALERT_QUIET_MS = 365 * 24 * 3_600_000;

/**
 * Tools that change a booking or nominate where its refund is wired.
 *
 * Each one requires `bookingViewerCanAccess` on the web — a signed-in
 * owner or the browser's signed cookie — and accepts neither the phone
 * number nor the link token. They are gated here to match (2026-08-21
 * security audit H3); see ./identity for why the challenge is the email
 * and not a code sent to the phone.
 */
const WRITE_TOOL_NAMES = new Set([
  'cancel_booking',
  'reschedule_booking',
  'submit_refund_bank_details',
]);

/**
 * The tool set for this sender.
 *
 * Host tools only appear for hosts. The write tools only appear once the
 * sender has passed the identity challenge, the host-application tools
 * only while an application is open on the conversation, and
 * `verify_identity` only
 * appears while it is both needed and possible — so the model is never
 * offered an action it would have to be talked out of, and never asks
 * for an email it cannot check. `runTool` re-checks anyway: a tool list
 * is guidance to the model, not an authorization boundary.
 */
export function toolsFor(
  ctx: Pick<ToolContext, 'hostId' | 'guestId' | 'identityVerified' | 'guestHasEmail' | 'lead'>,
): Anthropic.Tool[] {
  const applying = ctx.lead?.stage === 'applying';
  return TOOLS.filter((tool) => {
    if (HOST_TOOL_NAMES.has(tool.name)) return Boolean(ctx.hostId);
    if (PROSPECT_TOOL_NAMES.has(tool.name)) return !ctx.hostId;
    // The application tools exist only while an application is open, and
    // the tool that opens one only while none is.
    if (tool.name === START_APPLICATION_TOOL) return !ctx.hostId && !applying;
    if (APPLICATION_TOOL_NAMES.has(tool.name)) return !ctx.hostId && applying;
    if (WRITE_TOOL_NAMES.has(tool.name)) return ctx.identityVerified;
    if (tool.name === 'verify_identity') {
      return Boolean(ctx.guestId) && !ctx.identityVerified && ctx.guestHasEmail;
    }
    return true;
  });
}

export const TOOLS: Anthropic.Tool[] = [
  {
    name: 'list_my_bookings',
    description:
      "List the bookings that belong to the person you are talking to (matched by their WhatsApp number). Call this before answering anything about a booking. Returns newest first with reference code, experience, date, status, payment and the guest's private booking-page link.",
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'booking_detail',
    description:
      "Full detail for one of the guest's bookings: meeting place, map link, host contact (only once confirmed), what a cancellation would refund RIGHT NOW under the booking's policy, and whether a reschedule is still possible. Use the reference code from list_my_bookings (e.g. GH-7K3M9X).",
    input_schema: {
      type: 'object',
      properties: {
        reference_code: { type: 'string', description: 'Booking reference code, e.g. GH-7K3M9X' },
      },
      required: ['reference_code'],
      additionalProperties: false,
    },
  },
  {
    name: 'available_dates',
    description:
      "Open dates in the next 30 days the guest's booking could move to (already filtered for the host's schedule, blackouts, cutoff and remaining capacity for their party size). Use before offering a reschedule.",
    input_schema: {
      type: 'object',
      properties: {
        reference_code: { type: 'string', description: 'Booking reference code, e.g. GH-7K3M9X' },
      },
      required: ['reference_code'],
      additionalProperties: false,
    },
  },
  {
    name: 'cancel_booking',
    description:
      "Cancel one of the guest's bookings under its policy — exactly what booking_detail's `cancel` block says (refund_if_cancelled_now / refund_amount_sar). TWO-STEP RULE: first call booking_detail and tell the guest the exact consequence (which booking, date, and the refund amount or that nothing is refunded), then ask them to confirm. Only when their NEXT message clearly confirms, call this tool and pass their confirming words in confirmation_quote. The tool refuses if the quote is not in the guest's latest message. REFUNDS ARE BANK TRANSFERS: when refund_if_cancelled_now is full or partial, you must ALSO collect the guest's bank name, account holder name and Saudi IBAN (SA + 22 characters) BEFORE calling this tool, and pass them in bank_name / beneficiary_name / iban — the tool refuses with bank_details_required otherwise. Ask for all three in one message, then ask for the cancel confirmation.",
    input_schema: {
      type: 'object',
      properties: {
        reference_code: { type: 'string' },
        confirmation_quote: {
          type: 'string',
          description:
            "The guest's own confirming words, copied verbatim from their latest message (e.g. 'نعم ألغِ الحجز' or 'yes cancel it').",
        },
        bank_name: {
          type: 'string',
          description:
            'Bank the refund is wired to (e.g. Al Rajhi, SNB, Alinma). Required when a refund is owed.',
        },
        beneficiary_name: {
          type: 'string',
          description:
            'Account holder name exactly as on the bank account. Required when a refund is owed.',
        },
        iban: {
          type: 'string',
          description:
            'Saudi IBAN, SA + 22 characters; spaces allowed. Required when a refund is owed.',
        },
      },
      required: ['reference_code', 'confirmation_quote'],
      additionalProperties: false,
    },
  },
  {
    name: 'submit_refund_bank_details',
    description:
      'Save (or correct) the bank account for a refund Gharmish still owes this guest — use when booking_detail shows refund_due_sar > 0 and refund_bank_details_on_file is false (a host or the team cancelled, or the guest skipped the form), or when the guest says their IBAN was wrong. Collect bank name, account holder name and Saudi IBAN, read them back to the guest, and call this once they confirm. Refunds are wired manually by the team within a few business days.',
    input_schema: {
      type: 'object',
      properties: {
        reference_code: { type: 'string' },
        bank_name: { type: 'string' },
        beneficiary_name: {
          type: 'string',
          description: 'Account holder name exactly as on the bank account.',
        },
        iban: { type: 'string', description: 'Saudi IBAN, SA + 22 characters; spaces allowed.' },
      },
      required: ['reference_code', 'bank_name', 'beneficiary_name', 'iban'],
      additionalProperties: false,
    },
  },
  {
    name: 'reschedule_booking',
    description:
      "Move one of the guest's bookings to another open date (from available_dates). Same TWO-STEP RULE as cancel_booking: state the old date, the new date and that this uses their one free move, ask, and only call this when the guest's NEXT message confirms, passing their words in confirmation_quote.",
    input_schema: {
      type: 'object',
      properties: {
        reference_code: { type: 'string' },
        new_date: {
          type: 'string',
          description: 'YYYY-MM-DD, one of the dates from available_dates.',
        },
        confirmation_quote: {
          type: 'string',
          description: "The guest's own confirming words, verbatim from their latest message.",
        },
      },
      required: ['reference_code', 'new_date', 'confirmation_quote'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_host_bookings',
    description:
      'HOSTS ONLY (available when the sender is a Gharmish host): their pending booking requests and upcoming confirmed bookings for the next 14 days, with guest first name, party size, date/time, and for requests the decision deadline.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'host_onboarding_status',
    description:
      'HOSTS ONLY: what this host still has to do before guests can book them — profile photo, listings by state (draft, changes requested, in review, live), whether any live listing has bookable days — with the dashboard links for each step. Use it when a host asks what to do next, why they have no bookings, or right after they were approved. It reads only; listings, photos and dates are changed by the host in their dashboard.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'decide_booking_request',
    description:
      "HOSTS ONLY: approve or decline one of the host's PENDING booking requests. Same TWO-STEP RULE as the guest actions: first show the request (list_host_bookings), state plainly 'approve GH-… for <date>, <n> guests' (or decline) and ask the host to confirm; only when their NEXT message confirms, call this with their words in confirmation_quote. Approving lets the guest pay; declining releases the spots and tells the guest.",
    input_schema: {
      type: 'object',
      properties: {
        reference_code: { type: 'string' },
        decision: { type: 'string', enum: ['approve', 'decline'] },
        confirmation_quote: {
          type: 'string',
          description: "The host's own confirming words, verbatim from their latest message.",
        },
      },
      required: ['reference_code', 'decision', 'confirmation_quote'],
      additionalProperties: false,
    },
  },
  {
    name: 'save_host_lead',
    description:
      'PROSPECTIVE HOSTS ONLY: record someone who is interested in hosting an experience on Gharmish, so the partnerships team can see them. Call it as soon as the person has shown interest in hosting and you know at least one of: what they would host, where, their name, or whether they are an individual or a company. Call it again whenever you learn more — fields you leave out keep what was saved before. This does not submit an application and promises nothing; never tell the person they are approved or registered as a host.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'The name the person gave, as they wrote it.' },
        city: {
          type: 'string',
          description: 'Town or area where they would host, e.g. Abha, Tanomah, Rijal Almaa.',
        },
        activity: {
          type: 'string',
          description:
            'What they would host, in one English sentence, e.g. "Half-day coffee farm visit with tasting".',
        },
        applicant_type: {
          type: 'string',
          enum: ['individual', 'company'],
          description:
            'individual = hosting in their own name; company = a registered business with a commercial registration.',
        },
        notes: {
          type: 'string',
          description:
            'Anything else the team should know, in English: experience, licences they mentioned, questions left open. 1–3 sentences.',
        },
        not_interested: {
          type: 'boolean',
          description:
            'Set true ONLY when the person says plainly that they do not want to host or asks not to be contacted about it. It stops every follow-up message. Never set it because they went quiet, asked a question, or said "later".',
        },
      },
      additionalProperties: false,
    },
  },
  ...HOST_APPLICATION_TOOLS,
  {
    name: 'verify_identity',
    description:
      "Check the email address on the guest's booking, so you may then cancel, reschedule or take refund bank details — and, when this number is only the contact phone on a booking, see the other bookings on the account too. Ask ONCE, in one short message: 'to make that change I need to check the email on your booking — what is it?'. Pass exactly what they reply. You do NOT know the address and must never guess it, offer it, spell part of it, or confirm whether a guess is close — the answer here is the only thing that tells you. On `mismatch` say it does not match and ask them to try the address they booked with; after two failures open_ticket instead. This tool is not about doubting the guest: their WhatsApp number was typed into a booking form and never verified, so it is not on its own proof that the booking is theirs.",
    input_schema: {
      type: 'object',
      properties: {
        email: {
          type: 'string',
          description: 'The email address the guest just gave you, copied verbatim.',
        },
      },
      required: ['email'],
      additionalProperties: false,
    },
  },
  {
    name: 'open_ticket',
    description:
      'Open a ticket for the Gharmish team while you keep helping the guest. Use for anything that needs a human decision or action you cannot perform: refund exceptions, payment problems, complaints about a host, host no-shows, account changes. Returns the ticket reference to give the guest.',
    input_schema: {
      type: 'object',
      properties: {
        category: { type: 'string', enum: TICKET_CATEGORIES },
        priority: { type: 'string', enum: TICKET_PRIORITIES },
        summary: {
          type: 'string',
          description:
            'What happened and what the team should do, in English, with the booking reference when relevant. 1–3 sentences.',
        },
        reference_code: { type: 'string', description: 'Related booking reference code, if any.' },
      },
      required: ['category', 'priority', 'summary'],
      additionalProperties: false,
    },
  },
  {
    name: 'escalate_to_human',
    description:
      'Hand the whole conversation to a Gharmish person and stop answering. Use when: the guest asks for a human, there is a safety incident or emergency, the guest is upset and your answers are not helping, or you are not confident you can help. Opens a ticket. After calling this, your reply must only tell the guest a person will follow up (and give emergency numbers if relevant).',
    input_schema: {
      type: 'object',
      properties: {
        category: { type: 'string', enum: TICKET_CATEGORIES },
        priority: { type: 'string', enum: TICKET_PRIORITIES },
        summary: {
          type: 'string',
          description: 'Why a human is needed, in English. 1–3 sentences.',
        },
        reference_code: { type: 'string', description: 'Related booking reference code, if any.' },
      },
      required: ['category', 'priority', 'summary'],
      additionalProperties: false,
    },
  },
];

function str(input: unknown, key: string): string | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const value = (input as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : undefined;
}

/**
 * Tool-result shapes for each challenge outcome. Deliberately uniform in
 * what they withhold: none of them contains, hints at, or confirms any
 * part of the stored address — the model must not be able to narrow it
 * by trying, and must not be able to leak it by being asked nicely.
 */
const IDENTITY_RESULTS: Record<string, Record<string, unknown>> = {
  verified: {
    verified: true,
    note: 'Confirmed. You may now cancel, reschedule or take refund bank details for this guest, still under the two-step rule. Do not thank them for verifying at length — one clause, then carry on with what they asked for.',
  },
  mismatch: {
    verified: false,
    error: 'email_mismatch',
    note: 'That is not the address on the booking. Say so plainly, without saying what the address is or how close they were, and ask them to try the one they booked with. After a second failure, stop asking and open_ticket (category account) so a person can help them.',
  },
  no_email_on_file: {
    verified: false,
    error: 'no_email_on_file',
    note: 'This booking has no email address, so there is nothing to check it against and you cannot verify this guest. Do not ask them for an email. Tell them this change needs a person and open_ticket (category account) with what they wanted done.',
  },
  throttled: {
    verified: false,
    error: 'too_many_attempts',
    note: 'Too many failed attempts on this number. Stop asking and open_ticket (category account) so a person can take it from here.',
  },
  unavailable: {
    verified: false,
    error: 'unavailable',
    note: 'The check could not run. Tell the guest you cannot make that change right now and open_ticket (category account).',
  },
};

/**
 * The refusal a write tool returns when the sender has not passed the
 * challenge. `runTool` checks this even though `toolsFor` already
 * withholds the tool: the tool list shapes what the model reaches for,
 * it does not enforce anything, and this is the boundary that does.
 */
function writeToolDenied(ctx: ToolContext): Record<string, unknown> | null {
  if (ctx.identityVerified) return null;
  if (!ctx.guestId || !ctx.guestHasEmail) {
    return {
      error: 'identity_not_verifiable',
      note: 'This change needs proof the booking belongs to this person, and there is no email on file to check against. Do not attempt it. Tell the guest a colleague will take care of it and open_ticket (category account).',
    };
  }
  return {
    error: 'identity_not_verified',
    note: 'Ask for the email on the booking first and pass it to verify_identity. Only after it returns verified may you call this tool again.',
  };
}

/**
 * Tools that change a booking or store bank details. An admin can take
 * the thread (reply → `human`, or close it) while a model call is in
 * flight, and the loop runs several tool rounds without re-reading
 * ownership — so each write re-reads it right before acting (2026-10-13,
 * #69). Read-only tools and the hand-off tools keep running.
 */
const OWNERSHIP_CHECKED_TOOLS = new Set([
  'cancel_booking',
  'reschedule_booking',
  'submit_refund_bank_details',
  'decide_booking_request',
  // Opens an application and an account for the number — as much a write
  // as the three that follow it (2026-12-25 scan).
  'start_host_application',
  'save_application_details',
  'attach_application_document',
  'submit_host_application',
]);

const HANDED_TO_HUMAN = {
  error: 'handed_to_human',
  note: 'A Gharmish team member has taken over this conversation, so this change was NOT made. Do not retry it or call any other tool. Tell them in one short sentence that a colleague is handling it and will reply here.',
};

async function threadTakenOver(ctx: ToolContext): Promise<boolean> {
  const row = await db.query.conversations.findFirst({
    where: eq(conversations.id, ctx.conversationId),
    columns: { state: true },
  });
  return row?.state !== 'bot';
}

function asCategory(value: string | undefined): TicketCategory {
  return TICKET_CATEGORIES.includes(value as TicketCategory) ? (value as TicketCategory) : 'other';
}
function asPriority(value: string | undefined): TicketPriority {
  return TICKET_PRIORITIES.includes(value as TicketPriority) ? (value as TicketPriority) : 'normal';
}

function summarize(b: GuestBookingSummary, locale: 'en' | 'ar') {
  return {
    reference_code: b.referenceCode,
    experience: locale === 'ar' ? b.experienceTitleAr : b.experienceTitleEn,
    date: b.date,
    start_time: b.startTime,
    party_size: b.partySize,
    status: b.status,
    payment_status: b.paymentStatus,
    total_paid_sar: b.totalAmountSar + b.walletAppliedSar,
    booking_page_url: bookingManageUrl(locale, b.reference),
  };
}

/** The optional bank block from a tool input; undefined when none of the three was given. */
function bankInput(
  input: unknown,
): Record<'bankName' | 'beneficiaryName' | 'iban', string> | undefined {
  const bankName = str(input, 'bank_name') ?? '';
  const beneficiaryName = str(input, 'beneficiary_name') ?? '';
  const iban = str(input, 'iban') ?? '';
  if (!bankName && !beneficiaryName && !iban) return undefined;
  return { bankName, beneficiaryName, iban };
}

/** Tool-result shape for a rejected bank block — names the field so the agent can ask precisely. */
function bankInvalid(parsed: {
  success: false;
  error: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  const fields: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string') fields[key] = issue.message;
  }
  return {
    error: 'bank_details_invalid',
    fields,
    note: 'Ask the guest again for the flagged field. iban_invalid = not a valid Saudi IBAN (must start with SA and have 24 characters, checksum must pass) — ask them to copy it from their bank app.',
  };
}

/**
 * The bookings this sender may see (#234, 2026-10-30). The conversation
 * is bound to a GUEST, but a number that only appears as one booking's
 * `contact_phone` is not that guest: an account holder who booked for a
 * relative, or mistyped a digit, must not have every trip on their
 * account — each with its tokenised link, meeting place and host contact
 * — read out to whoever holds that number. Such a sender sees only the
 * booking(s) addressed to them (`guestPhone` is `contact_phone ??
 * guests.phone`, and in `contact` scope the row's own phone is not this
 * number, so the match is on the contact phone). A passed email
 * challenge proves the account and lifts the limit.
 */
async function readableBookings(ctx: ToolContext): Promise<GuestBookingSummary[]> {
  if (!ctx.guestId) return [];
  const all = await getBookingsForGuest(ctx.guestId);
  if (ctx.identityVerified || ctx.bookingScope === 'account') return all;
  return all.filter((b) => sameNumber(b.guestPhone, ctx.address));
}

async function findOwnBooking(
  ctx: ToolContext,
  referenceCode: string,
): Promise<GuestBookingSummary | null> {
  if (!ctx.guestId) return null;
  const code = referenceCode.trim().toUpperCase();
  const all = await readableBookings(ctx);
  return all.find((b) => b.referenceCode.toUpperCase() === code) ?? null;
}

export async function runTool(
  name: string,
  input: unknown,
  ctx: ToolContext,
): Promise<ToolOutcome> {
  try {
    if (OWNERSHIP_CHECKED_TOOLS.has(name) && (await threadTakenOver(ctx))) {
      return { result: JSON.stringify(HANDED_TO_HUMAN) };
    }
    // The host application has its own module; null means "not one of mine".
    const application = await runHostApplicationTool(name, input, ctx);
    if (application) return application;
    switch (name) {
      case 'list_my_bookings': {
        if (!ctx.guestId) {
          return {
            result: JSON.stringify({
              bookings: [],
              note: 'This WhatsApp number is not linked to any Gharmish booking. Ask the guest for the booking reference code and the phone number used at booking, then open a ticket so the team can look it up — you cannot look up other numbers.',
            }),
          };
        }
        const rows = await readableBookings(ctx);
        return {
          result: JSON.stringify({
            bookings: rows.slice(0, 10).map((b) => summarize(b, ctx.locale)),
          }),
        };
      }
      case 'booking_detail': {
        const code = str(input, 'reference_code') ?? '';
        const booking = await findOwnBooking(ctx, code);
        if (!booking) {
          return {
            result: JSON.stringify({
              error: 'not_found',
              note:
                ctx.bookingScope === 'contact' && !ctx.identityVerified
                  ? 'No booking with that reference is addressed to this number. This number is the contact phone on a booking, not the account itself, so only bookings sent to it are visible (#234). If the guest says the booking is on their account, ask for the email on the booking and pass it to verify_identity, then try again. Do not guess.'
                  : 'No booking with that reference belongs to this guest. Do not guess; ask them to check the code on their confirmation.',
            }),
          };
        }
        const options = bookingOptions({
          status: booking.status,
          paymentStatus: booking.paymentStatus,
          dateStr: booking.date,
          startTime: booking.startTime,
          createdAt: new Date(booking.createdAt),
          totalAmountSar: booking.totalAmountSar + booking.walletAppliedSar,
          snapshot: booking.policy,
          rescheduleCount: booking.rescheduleCount,
          rescheduledFromDate: booking.rescheduledFromDate,
          now: ctx.now,
        });
        const [exp] = await db
          .select({
            placeName: experiences.placeName,
            city: experiences.city,
            lat: experiences.lat,
            lng: experiences.lng,
            durationMinutes: experiences.durationMinutes,
            hostName: hosts.name,
          })
          .from(experiences)
          .innerJoin(hosts, eq(hosts.id, experiences.hostId))
          .where(eq(experiences.slug, booking.experienceSlug))
          .limit(1);
        const hostPhone =
          booking.status === 'confirmed' || booking.status === 'completed'
            ? await getHostContactPhoneForBooking(booking.reference)
            : null;
        const cancel = options.cancel.allowed
          ? {
              allowed: true,
              refund_if_cancelled_now: options.cancel.refund,
              refund_amount_sar: options.cancel.amountSar,
              full_refund_until: options.cancel.fullRefundUntil.toISOString(),
              partial_refund_until: reachablePartialDeadline(options.cancel)?.toISOString() ?? null,
            }
          : { allowed: false, reason: options.cancel.reason };
        const reschedule = options.reschedule.allowed
          ? {
              allowed: true,
              deadline: options.reschedule.deadline.toISOString(),
              remaining_moves: options.reschedule.remainingMoves,
            }
          : { allowed: false, reason: options.reschedule.reason };
        return {
          result: JSON.stringify({
            ...summarize(booking, ctx.locale),
            policy_tier: booking.policy.policyTier,
            meeting_place: exp ? `${exp.placeName}, ${exp.city}` : null,
            map_url: exp ? `https://maps.google.com/?q=${exp.lat},${exp.lng}` : null,
            duration_minutes: exp?.durationMinutes ?? null,
            host_name: exp?.hostName ?? null,
            host_whatsapp_url: hostPhone ? whatsappLink(hostPhone) : null,
            cancel,
            reschedule,
            // Manual bank-transfer refunds: what the team still owes and
            // whether the agent needs to collect a payee for it.
            refund_due_sar: booking.refundDueSar,
            refund_bank_details_on_file: booking.refundBank !== null,
            note: 'You may cancel or reschedule for the guest with cancel_booking / reschedule_booking after they confirm (two-step rule), or send booking_page_url so they do it themselves. Quote refund_amount_sar exactly; never promise more. Refunds are wired by bank transfer by the team: if a cancellation would refund money, collect bank name, account holder name and Saudi IBAN before cancel_booking; if refund_due_sar > 0 and refund_bank_details_on_file is false, collect them and call submit_refund_bank_details.',
          }),
        };
      }
      case 'available_dates': {
        const booking = await findOwnBooking(ctx, str(input, 'reference_code') ?? '');
        if (!booking) return { result: JSON.stringify({ error: 'not_found' }) };
        const from = todayInRiyadh();
        const schedule = await getScheduleDataBySlug(
          booking.experienceSlug,
          from,
          addDays(from, 30),
        );
        if (!schedule) return { result: JSON.stringify({ error: 'unavailable' }) };
        const dates = bookableDates({
          fromStr: from,
          days: 31,
          availabilityWeekdays: schedule.availabilityWeekdays,
          blackoutDates: schedule.blackoutDates,
          stopSellDates: schedule.stopSellDates,
          maxGroupSize: schedule.maxGroupSize,
          bookedByDate: schedule.bookedByDate,
          startTime: schedule.startTime,
          nowMinutes: nowMinutesInRiyadh(),
          cutoffMinutes: schedule.bookingCutoffHours * 60,
        })
          .filter((d) => d.date !== booking.date && d.remaining >= booking.partySize)
          .slice(0, 12)
          .map((d) => d.date);
        return {
          result: JSON.stringify({
            current_date: booking.date,
            party_size: booking.partySize,
            open_dates: dates,
          }),
        };
      }
      case 'verify_identity': {
        const outcome = await attemptIdentityChallenge({
          conversationId: ctx.conversationId,
          guestId: ctx.guestId,
          address: ctx.address,
          submittedEmail: str(input, 'email') ?? '',
        });
        // The context is built once per turn and handed to every tool
        // call in it (agent.ts). Without writing the pass back, the
        // write tools stayed denied and a contact-scope read stayed
        // narrow until the guest's NEXT message, so the agent asked for
        // the email again or said the booking did not exist right after
        // the guest proved it (#134, #234 review, 2026-10-31). The
        // persisted state is what `attemptIdentityChallenge` just wrote;
        // this mirrors it for the rest of this turn only.
        if (outcome === 'verified') {
          ctx.identityVerified = true;
          ctx.identityVerifiedAt = ctx.now;
        }
        return { result: JSON.stringify(IDENTITY_RESULTS[outcome]) };
      }
      case 'cancel_booking':
      case 'reschedule_booking': {
        const denied = writeToolDenied(ctx);
        if (denied) return { result: JSON.stringify(denied) };
        const booking = await findOwnBooking(ctx, str(input, 'reference_code') ?? '');
        if (!booking) return { result: JSON.stringify({ error: 'not_found' }) };
        const quote = (str(input, 'confirmation_quote') ?? '').trim();
        if (!confirmationPresent(quote, ctx.lastInbound)) {
          return {
            result: JSON.stringify({
              error: 'not_confirmed',
              note: "The confirmation must be in the guest's latest message. State the exact consequence and ask them to confirm; call again after they reply.",
            }),
          };
        }
        const authorize = async (guestId: string) => guestId === ctx.guestId;
        // Bank block: present only when the model collected it. Validated
        // here so the guest gets a precise "that IBAN isn't valid" instead
        // of a generic failure; the core still refuses a refundable cancel
        // that arrives without it (bank_details_required).
        let bankDetails: RefundBankDetailsInput | undefined;
        if (name === 'cancel_booking') {
          const raw = bankInput(input);
          if (raw) {
            if (bankDetailsVerificationStale(ctx))
              return { result: JSON.stringify(BANK_DETAILS_STALE) };
            const parsedBank = refundBankDetailsSchema.safeParse(raw);
            if (!parsedBank.success) return { result: JSON.stringify(bankInvalid(parsedBank)) };
            bankDetails = parsedBank.data;
          }
        }
        const outcome =
          name === 'cancel_booking'
            ? await cancelBookingCore({
                reference: booking.reference,
                actor: 'agent',
                authorize,
                bankDetails,
              })
            : await rescheduleBookingCore({
                reference: booking.reference,
                newDate: str(input, 'new_date') ?? '',
                actor: 'agent',
                authorize,
              });
        if (!outcome.success && outcome.message === 'bank_details_required') {
          return {
            result: JSON.stringify({
              ...outcome,
              note: 'This cancellation refunds money and refunds are wired by bank transfer. Ask the guest for their bank name, the account holder name and their Saudi IBAN (SA + 22 characters), read them back, then call cancel_booking again with bank_name / beneficiary_name / iban and a fresh confirmation_quote from their next message.',
            }),
          };
        }
        return { result: JSON.stringify(outcome) };
      }
      case 'submit_refund_bank_details': {
        const denied = writeToolDenied(ctx);
        if (denied) return { result: JSON.stringify(denied) };
        if (bankDetailsVerificationStale(ctx))
          return { result: JSON.stringify(BANK_DETAILS_STALE) };
        const booking = await findOwnBooking(ctx, str(input, 'reference_code') ?? '');
        if (!booking) return { result: JSON.stringify({ error: 'not_found' }) };
        const parsedBank = refundBankDetailsSchema.safeParse(bankInput(input) ?? {});
        if (!parsedBank.success) return { result: JSON.stringify(bankInvalid(parsedBank)) };
        const saved = await saveRefundBankDetails(booking.id, parsedBank.data);
        return {
          result: JSON.stringify(
            saved
              ? {
                  success: true,
                  refund_due_sar: booking.refundDueSar,
                  note: 'Saved. Tell the guest the team will transfer the refund to this account within a few business days.',
                }
              : {
                  error: 'nothing_owed',
                  note: 'No refund is currently owed on this booking (or it was already transferred), so bank details cannot be saved. If the guest believes money is owed, open_ticket with category refund_exception.',
                },
          ),
        };
      }
      case 'list_host_bookings': {
        if (!ctx.hostId) return { result: JSON.stringify({ error: 'not_a_host' }) };
        const today = todayInRiyadh(ctx.now);
        const rows = await db
          .select({
            referenceCode: bookings.referenceCode,
            status: bookings.status,
            paymentStatus: bookings.paymentStatus,
            date: bookings.date,
            startTime: bookings.startTime,
            partySize: bookings.partySize,
            approvalDeadline: bookings.approvalDeadline,
            titleEn: experiences.titleEn,
            titleAr: experiences.titleAr,
            guestName: guests.name,
          })
          .from(bookings)
          .innerJoin(experiences, eq(experiences.id, bookings.experienceId))
          .innerJoin(guests, eq(guests.id, bookings.guestId))
          .where(
            and(
              eq(experiences.hostId, ctx.hostId),
              inArray(bookings.status, ['pending', 'confirmed']),
              gte(bookings.date, today),
            ),
          )
          .orderBy(bookings.date, bookings.startTime)
          .limit(20);
        return {
          result: JSON.stringify({
            today,
            bookings: rows.map((r) => ({
              reference_code: r.referenceCode,
              kind: r.status === 'pending' ? 'request_awaiting_your_decision' : 'confirmed',
              experience: ctx.locale === 'ar' ? r.titleAr : r.titleEn,
              date: r.date,
              start_time: r.startTime,
              party_size: r.partySize,
              guest_first_name: r.guestName.split(' ')[0],
              payment_status: r.paymentStatus,
              decide_by: r.approvalDeadline?.toISOString() ?? null,
            })),
          }),
        };
      }
      case 'decide_booking_request': {
        if (!ctx.hostId) return { result: JSON.stringify({ error: 'not_a_host' }) };
        // A suspended host may not decide requests here either (2026-10-11,
        // issue #41). The web path refuses them (host-bookings/actions.ts
        // requireActiveHost), but `conversations.hostId` is sticky — a
        // suspension never clears it — so re-read the status on every call.
        const [host] = await db
          .select({ verificationStatus: hosts.verificationStatus })
          .from(hosts)
          .where(eq(hosts.id, ctx.hostId))
          .limit(1);
        if (!host) return { result: JSON.stringify({ error: 'not_a_host' }) };
        if (host.verificationStatus === 'suspended') {
          return { result: JSON.stringify({ error: 'suspended' }) };
        }
        const code = (str(input, 'reference_code') ?? '').trim().toUpperCase();
        const decision = str(input, 'decision');
        if (decision !== 'approve' && decision !== 'decline') {
          return { result: JSON.stringify({ error: 'bad_decision' }) };
        }
        if (
          !confirmationPresent((str(input, 'confirmation_quote') ?? '').trim(), ctx.lastInbound)
        ) {
          return {
            result: JSON.stringify({
              error: 'not_confirmed',
              note: "The confirmation must be in the host's latest message. Ask and call again after they reply.",
            }),
          };
        }
        const [row] = await db
          .select({ id: bookings.id })
          .from(bookings)
          .innerJoin(experiences, eq(experiences.id, bookings.experienceId))
          .where(and(eq(bookings.referenceCode, code), eq(experiences.hostId, ctx.hostId)))
          .limit(1);
        if (!row) return { result: JSON.stringify({ error: 'not_found' }) };
        const outcome = await executeBookingTransition(
          row.id,
          decision === 'approve' ? 'confirmed' : 'declined',
          { kind: 'host', hostId: ctx.hostId },
        );
        if ('error' in outcome && outcome.error === 'listing_not_live') {
          return {
            result: JSON.stringify({
              ...outcome,
              note: 'The listing is not live (paused or in review), so the guest could not pay. The request stays pending: a paused listing can be relisted by the host, one in review becomes approvable once the admin approves it. Only a live listing can accept the request.',
            }),
          };
        }
        return { result: JSON.stringify(outcome) };
      }
      case 'host_onboarding_status': {
        if (!ctx.hostId) return { result: JSON.stringify({ error: 'not_a_host' }) };
        const [host] = await db
          .select({ photoUrl: hosts.photoUrl, verificationStatus: hosts.verificationStatus })
          .from(hosts)
          .where(eq(hosts.id, ctx.hostId))
          .limit(1);
        if (!host) return { result: JSON.stringify({ error: 'not_a_host' }) };
        const listings = await db
          .select({
            status: experiences.status,
            availabilityWeekdays: experiences.availabilityWeekdays,
          })
          .from(experiences)
          .where(eq(experiences.hostId, ctx.hostId));
        return {
          result: JSON.stringify({
            ...hostOnboardingStatus(
              {
                verified: host.verificationStatus === 'verified',
                hasPhoto: Boolean(host.photoUrl),
                listings,
              },
              ctx.locale,
            ),
            note: 'next_steps is in order of usefulness. Give the host the one or two that matter most with their link, in plain words; do not recite the whole list. You cannot make any of these changes for them. A listing in review is with the team: never say when it will be approved.',
          }),
        };
      }
      case 'save_host_lead': {
        if (ctx.hostId) {
          return {
            result: JSON.stringify({
              error: 'already_a_host',
              note: 'This number already belongs to a Gharmish host. Help them as a host; do not save a lead.',
            }),
          };
        }
        const parsed = saveHostLeadSchema.safeParse(input);
        if (!parsed.success) {
          return {
            result: JSON.stringify({
              error: 'invalid_input',
              note: 'Shorten the values and call again: name and city up to 80 characters, activity up to 300, notes up to 500.',
            }),
          };
        }
        const { lead, becameQualified } = await saveHostLead(ctx.conversationId, parsed.data);
        if (becameQualified) {
          // Supply is the scarcest resource — the team hears about a
          // prospect once it is worth a call. Fingerprinted per lead so
          // later saves never page again.
          await notifyAdmin(
            'host_lead_new',
            {
              from: ctx.address,
              name: lead.name,
              city: lead.city,
              activity: lead.activity,
              conversationId: ctx.conversationId,
            },
            { fingerprint: `host-lead:${lead.id}`, quietWindowMs: HOST_LEAD_ALERT_QUIET_MS },
          );
        }
        if (parsed.data.not_interested) {
          return {
            result: JSON.stringify({
              saved: true,
              stage: lead.stage,
              follow_ups: 'stopped',
              note: 'Recorded. Thank them in one short sentence, say they are welcome any time, and ask nothing more about hosting.',
            }),
          };
        }
        return {
          result: JSON.stringify({
            saved: true,
            stage: lead.stage,
            still_unknown: [
              lead.activity ? null : 'what they would host',
              lead.city ? null : 'where',
              lead.identityType ? null : 'individual or company',
              lead.name ? null : 'their name',
            ].filter(Boolean),
          }),
        };
      }
      case 'open_ticket':
      case 'escalate_to_human': {
        // Per-conversation daily cap (AI-03): each ticket pages the team on
        // two paid rails; a hostile or merely chatty sender must not be
        // able to page them on every message.
        const since = new Date(ctx.now.getTime() - 24 * 3_600_000);
        const recent = await db
          .select({ reference: supportTickets.reference })
          .from(supportTickets)
          .where(
            and(
              eq(supportTickets.conversationId, ctx.conversationId),
              gte(supportTickets.createdAt, since),
            ),
          )
          .orderBy(desc(supportTickets.createdAt))
          .limit(TICKETS_PER_CONVERSATION_PER_DAY);
        if (recent.length >= TICKETS_PER_CONVERSATION_PER_DAY) {
          if (name === 'escalate_to_human') {
            await db
              .update(conversations)
              .set({ state: 'human', updatedAt: new Date() })
              .where(eq(conversations.id, ctx.conversationId));
            // No new ticket means no ticket page, and the agent's reply
            // hides the thread from "awaiting reply" and the sweeps — so
            // page once here, on the inbound fingerprint and its quiet
            // window, or a human-owned thread sits unseen.
            await notifyAdmin(
              'guest_whatsapp_inbound',
              {
                from: ctx.address,
                conversationId: ctx.conversationId,
                message: `(handed to a person, ticket cap reached: ${recent[0].reference}) ${
                  str(input, 'summary') ?? ''
                }`.slice(0, 280),
              },
              {
                fingerprint: `whatsapp-inbound:${ctx.conversationId}`,
                quietWindowMs: 30 * 60_000,
              },
            );
          }
          return {
            result: JSON.stringify({
              error: 'ticket_cap',
              existing_ticket_reference: recent[0].reference,
              note: 'The team already has tickets for this conversation today. Tell the guest their case is with the team under the existing reference and do not open another.',
            }),
            handedToHuman: name === 'escalate_to_human',
          };
        }
        const code = str(input, 'reference_code');
        const booking = code ? await findOwnBooking(ctx, code) : null;
        const ticket = await openTicket({
          category: asCategory(str(input, 'category')),
          priority: asPriority(str(input, 'priority')),
          summary: str(input, 'summary') ?? '',
          conversationId: ctx.conversationId,
          bookingId: booking?.id ?? null,
          guestId: ctx.guestId,
          openedBy: 'agent',
          detail: { from: ctx.address, booking: booking?.referenceCode },
        });
        if (name === 'escalate_to_human') {
          await db
            .update(conversations)
            .set({ state: 'human', updatedAt: new Date() })
            .where(eq(conversations.id, ctx.conversationId));
        }
        return {
          result: JSON.stringify({
            ticket_reference: ticket.reference,
            priority: ticket.priority,
            team_will_respond_by: ticket.slaDueAt.toISOString(),
            handed_to_human: name === 'escalate_to_human',
          }),
          handedToHuman: name === 'escalate_to_human',
          ticketReference: ticket.reference,
        };
      }
      default:
        return { result: JSON.stringify({ error: `unknown tool ${name}` }) };
    }
  } catch (error) {
    reportError(error, { surface: 'support-agent:tool', tool: name });
    return {
      result: JSON.stringify({
        error: 'tool_failed',
        note: 'Tell the guest you could not check right now and open a ticket.',
      }),
    };
  }
}
