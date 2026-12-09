'use client';

import { useActionState, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { ArrowRight, ChevronDown, MessageCircle, Minus, Plus } from 'lucide-react';
import {
  requestBooking,
  type BookingRequestState,
  type OpenBookingSummary,
} from '@/features/bookings/actions';
import { bookingRequestSchema } from '@/features/bookings/schemas';
import { halalasToSar, vatPortionHalalas } from '@/features/bookings/lib/vat';
import { Button, buttonVariants } from '@/components/ui/button';
import { FieldError as SpringFieldError } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Pop, SPRING } from '@/components/ui/motion';
import { Link, useRouter, type Locale } from '@/lib/i18n';
import { formatDate } from '@/lib/format';
import { trackAddToCart } from '@/lib/funnel-tracking';
import { cn } from '@/lib/utils';
import { PhoneInput } from '@/components/ui/phone-input';
import { Price } from '@/components/ui/price';
import { BookingCalendar } from './booking-calendar';
import { closedDatesAfterRejection } from './rejected-date';
import type { BookableOption, ClosedDateOption } from '@/features/bookings/types';
import { readStoredUtm } from '@/features/analytics/utm-capture';

export type { BookableOption } from '@/features/bookings/types';

interface BookingRequestCopy {
  title: string;
  /** Expand action on the collapsed "booking as" summary. */
  editDetails: string;
  name: string;
  phone: string;
  email: string;
  emailHint: string;
  /** Optional note to the host (2026-08-22 host-dashboard audit P1-3). */
  noteLabel: string;
  noteHint: string;
  notePlaceholder: string;
  noteTooLong: string;
  /** Shown when a non-empty email doesn't parse. */
  emailInvalid: string;
  preferredDate: string;
  partySize: string;
  phoneHint: string;
  /** Accessible label for the dialling-code selector. */
  countryLabel: string;
  /** Placeholder for the national-number input (no leading zero). */
  phonePlaceholder: string;
  /** Shown when a non-empty number isn't valid for the chosen country. */
  phoneInvalid: string;
  preferredDateHint: string;
  partySizeHint: string;
  submit: string;
  pending: string;
  validation: string;
  server: string;
  notFound: string;
  /** Account blocked from booking by the team. */
  suspended: string;
  /** Rate-limited: too many open bookings/requests from this caller. */
  tooMany: string;
  /** CTA on each open-booking card shown under the `tooMany` error. */
  tooManyFinish: string;
  /** Closing guidance under the open-booking cards. */
  tooManyHint: string;
  /** Status lines on the open-booking cards, keyed by what the row awaits. */
  tooManyStatusPayment: string;
  tooManyStatusApproval: string;
  tooManyStatusConfirmed: string;
  required: string;
  /** Per-field empty-submit messages — `required` is only the fallback. */
  nameRequired: string;
  phoneRequired: string;
  emailRequired: string;
  /** Specific, actionable field messages. */
  datePast: string;
  dateUnavailable: string;
  dateCutoff: string;
  dateFull: string;
  partySizeTooLarge: string;
  /** Empty-option label for the date picker. */
  datePlaceholder: string;
  /** Total row label. */
  total: string;
  /**
   * "Includes VAT (15%)" disclosure label — prices are VAT-inclusive.
   * Null while the platform VAT toggle is off: no VAT line renders.
   */
  vatIncluded: string | null;
  /** Guests stepper aria-labels. */
  decrease: string;
  increase: string;
  /** Shown when there are no bookable dates in the window. */
  noDates: string;
  /** Calendar month-navigation aria-labels. */
  prevMonth: string;
  nextMonth: string;
  /** Women-only eligibility acknowledgment — only used when required. */
  womenOnlyLabel: string;
  /** Shown when the guest tries to book without the women-only acknowledgment. */
  womenOnlyRequired: string;
  /** Minimum-age attestation — only used when the experience has a `minAge`. */
  minAgeLabel: string;
  /** Shown when the guest tries to book without the minimum-age attestation. */
  minAgeRequired: string;
  /** Shown when the guest tries to book without accepting the terms. */
  termsRequired: string;
  /** Marketing-consent checkbox label — optional, unchecked by default. */
  marketingConsentLabel: string;
}

/**
 * Contact details we already hold for this visitor (signed-in account or a
 * returning guest resolved from the last-booking cookie). Any present field
 * prefills its input; when all three are known the details block collapses to
 * a "booking as" summary the guest can expand to edit. Type-only mirror of
 * `KnownGuestDetails` so this client component never imports the server query.
 */
export interface BookingKnownGuest {
  name?: string;
  /** Canonical E.164 — `PhoneInput` re-hydrates the country + national parts. */
  phone?: string;
  email?: string;
}

export interface BookingRequestFormProps {
  experienceSlug: string;
  locale: Locale;
  maxGroupSize: string;
  priceSar: number;
  /** Prefill for a known visitor — see {@link BookingKnownGuest}. */
  known?: BookingKnownGuest;
  /** Inclusive booking window bounds, `YYYY-MM-DD` (today Riyadh → horizon). */
  minDate: string;
  maxDate: string;
  /** Pre-computed bookable dates (open + with capacity) for the picker. */
  availableDates: readonly BookableOption[];
  /**
   * In-window days that are NOT bookable, with why — threaded to the
   * calendar so a sold-out day reads differently from a day the
   * experience simply doesn't run. Default [] keeps today's behavior.
   */
  closedDates?: readonly ClosedDateOption[];
  /**
   * Reference of the unpaid instant hold this submission replaces —
   * carried from the payment step's "change date or guests" link. After
   * the replacement booking is created, the action releases that hold
   * (ownership-verified server-side) so its capacity frees and the old
   * pay link dies.
   */
  supersedesReference?: string;
  /**
   * Signed link token for {@link supersedesReference}. The release of the
   * old hold is authorized on this token (proof of that reference) or the
   * same-device cookie — never on the reference alone.
   */
  supersedesToken?: string;
  /** Short note under the title: instant-confirmation vs request-to-book. */
  modeNote?: string;
  /** Caption under the date label, e.g. "Runs Fri & Sat" — sets expectations. */
  scheduleNote?: string;
  /**
   * Pre-selected date (`YYYY-MM-DD`) — carried back from the payment
   * step's "change date or guests" link so the guest edits their choice
   * instead of restarting. Only honored when still a bookable option.
   */
  initialDate?: string;
  /** Pre-selected party size — same provenance as `initialDate`. */
  initialPartySize?: number;
  /**
   * Platform VAT rate in basis points, or null while VAT collection is
   * off. Paired with `copy.vatIncluded` — both come from the server page.
   */
  vatRateBps?: number | null;
  /**
   * True for `women_only` experiences: renders a required eligibility
   * acknowledgment the guest must tick before booking. The server enforces
   * the same rule regardless of this flag.
   */
  requireWomenOnly?: boolean;
  /**
   * True when the experience has a minimum age (`minAge > 0`): renders a
   * required whole-party age attestation. Server-enforced regardless.
   */
  requireMinAge?: boolean;
  /**
   * Terms/Privacy/Cancellation acceptance label with its inline links —
   * built server-side with t.rich so the client bundle carries no
   * translation plumbing. Always rendered; acceptance is required and
   * server-enforced (2026-08-02 legal audit).
   */
  termsLabel: ReactNode;
  /**
   * True when the schedule loaded and simply has no open date in the
   * booking horizon (as opposed to failing to load). Below `lg` the form
   * then docks a "Dates soon" bar where the booking bar would be, so the
   * price and one honest next step stay on screen while the guest reads.
   */
  showDatesSoon?: boolean;
  /** Staffed WhatsApp support link for that bar; hidden when unset. */
  supportHref?: string | null;
  copy: BookingRequestCopy;
}

/** Shared shell of the two bottom docks (booking bar / dates-soon bar). */
const BOTTOM_DOCK_CLASS =
  'border-sarat-black/12 fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden';

const FIELD_NAMES = ['name', 'phone', 'email', 'preferredDate', 'partySize', 'guestNote'] as const;
type FieldName = (typeof FIELD_NAMES)[number];

/** Which fields carry a static helper hint under the label. */
const FIELDS_WITH_HINTS = new Set<FieldName>([
  'phone',
  'email',
  'preferredDate',
  'partySize',
  'guestNote',
]);

const initialState: BookingRequestState = { success: false, values: {} };

function SubmitButton({
  copy,
  disabled,
  fullWidth = true,
}: {
  copy: BookingRequestCopy;
  disabled?: boolean;
  /** Inline form CTA fills its column; the sticky bar CTA sizes to content. */
  fullWidth?: boolean;
}) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant="primary"
      size="lg"
      className={fullWidth ? 'w-full' : 'shrink-0'}
      pending={pending}
      disabled={disabled}
    >
      {pending ? copy.pending : copy.submit}
    </Button>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  // Shared spring slide-in (components/ui/field-error); the form's own gap
  // classes already provide spacing, so the default mt is neutralised.
  return (
    <SpringFieldError id={id} className="mt-0">
      {message}
    </SpringFieldError>
  );
}

/** Status line for an open-booking card under the throttle error. */
function statusLabel(booking: OpenBookingSummary, copy: BookingRequestCopy): string {
  if (booking.state === 'payment') return copy.tooManyStatusPayment;
  if (booking.state === 'approval') return copy.tooManyStatusApproval;
  return copy.tooManyStatusConfirmed;
}

/** Map a server field-error code to its user-facing message. */
function messageForField(
  field: FieldName,
  code: string | undefined,
  copy: BookingRequestCopy,
): string | undefined {
  if (!code) return undefined;
  if (field === 'preferredDate') {
    if (code === 'date_past') return copy.datePast;
    if (code === 'date_cutoff') return copy.dateCutoff;
    if (code === 'date_full') return copy.dateFull;
    if (
      code === 'date_closed_weekday' ||
      code === 'date_too_far' ||
      code === 'date_blackout' ||
      code === 'date_malformed' ||
      code === 'date_stop_sell'
    ) {
      return copy.dateUnavailable;
    }
    return copy.required;
  }
  if (field === 'partySize') {
    return code === 'too_large' ? copy.partySizeTooLarge : copy.required;
  }
  if (field === 'name') {
    return copy.nameRequired;
  }
  if (field === 'phone') {
    return code === 'invalid_phone' ? copy.phoneInvalid : copy.phoneRequired;
  }
  if (field === 'email') {
    return code === 'invalid_email' ? copy.emailInvalid : copy.emailRequired;
  }
  if (field === 'guestNote') {
    return copy.noteTooLong;
  }
  return copy.required;
}

export function BookingRequestForm({
  experienceSlug,
  locale,
  maxGroupSize,
  priceSar,
  known,
  minDate,
  maxDate,
  availableDates,
  closedDates = [],
  supersedesReference,
  supersedesToken,
  modeNote,
  scheduleNote,
  initialDate,
  initialPartySize,
  vatRateBps,
  requireWomenOnly = false,
  requireMinAge = false,
  termsLabel,
  showDatesSoon = false,
  supportHref,
  copy,
}: BookingRequestFormProps) {
  const [state, formAction] = useActionState(requestBooking, initialState);
  // First-touch UTM (see UtmCapture) is appended at submit time, not as
  // hidden inputs: sessionStorage doesn't exist during SSR, so rendering
  // it would risk a hydration mismatch. Runs client-side by construction.
  const submitWithUtm = (formData: FormData) => {
    const utm = readStoredUtm();
    if (utm.source) formData.set('utmSource', utm.source);
    if (utm.medium) formData.set('utmMedium', utm.medium);
    if (utm.campaign) formData.set('utmCampaign', utm.campaign);
    // Ad-platform click ids ride along the same way — an auto-tagged ad
    // click often carries ONLY a click id (no utm_*), and offline
    // conversion upload is impossible without persisting it.
    if (utm.gclid) formData.set('gclid', utm.gclid);
    if (utm.ttclid) formData.set('ttclid', utm.ttclid);
    if (utm.fbclid) formData.set('fbclid', utm.fbclid);
    if (utm.ref) formData.set('referralCode', utm.ref);
    formAction(formData);
  };
  const values = state.values ?? {};
  const openBookings = state.openBookings ?? [];
  const formRef = useRef<HTMLFormElement>(null);
  // Idempotency key, minted once per form mount (BRIEF §6 — safe retries):
  // a double-tap or a network-layer re-POST re-sends the same key and the
  // server dedupes to the first booking instead of creating a second one.
  // Deliberately NOT re-minted after a failed submit — the state update
  // re-renders but keeps this state, and a validation retry with the same
  // key is exactly the retry the key exists to make safe.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  // …but a bfcache restore (hard-navigation back) resurrects the page
  // snapshot with a possibly USED key, where a new submission must not be
  // swallowed as a replay. Soft (router) back-navigations remount the
  // component and mint fresh anyway; this covers the hard-nav case.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setIdempotencyKey(crypto.randomUUID());
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);
  const noDates = availableDates.length === 0;
  const reduce = useReducedMotion();
  const router = useRouter();
  // Strings added after the server-built `copy` prop was frozen — the
  // client catalog is the same one the page renders from.
  const t = useTranslations('bookingRequest');

  // Client-side validation errors, keyed like the server's `state.fields` and
  // produced by the *same* zod schema (BRIEF §7). They give instant feedback
  // for an empty name / missing or malformed phone without a server round
  // trip; an actual submit still validates server-side (and re-checks
  // availability, which the client can't know).
  const [clientFields, setClientFields] = useState<Partial<Record<FieldName, string>>>({});

  // Women-only eligibility acknowledgment (only rendered when `requireWomenOnly`).
  // An affirmative tick that blocks the submit until given; the server enforces
  // it regardless. Kept UNCONTROLLED (like the contact fields) so the tick
  // survives React 19's post-action form reset — its checked state is read from
  // the form at submit and re-defaulted from the server echo on a failed submit.
  const [womenOnlyBlocked, setWomenOnlyBlocked] = useState(false);
  const womenOnlyRef = useRef<HTMLInputElement>(null);
  // Client + server ('womenOnly' field code) both surface the same error.
  const womenOnlyError = womenOnlyBlocked || state.fields?.womenOnly === 'required';

  // Minimum-age attestation (rendered when `requireMinAge`) and the
  // Terms/Privacy/Cancellation acceptance (always rendered) — same
  // uncontrolled-checkbox pattern as the women-only acknowledgment above.
  const [minAgeBlocked, setMinAgeBlocked] = useState(false);
  const minAgeRef = useRef<HTMLInputElement>(null);
  const minAgeError = minAgeBlocked || state.fields?.minAge === 'required';
  const [termsBlocked, setTermsBlocked] = useState(false);
  const termsRef = useRef<HTMLInputElement>(null);
  const termsError = termsBlocked || state.fields?.terms === 'required';

  // Mobile sticky CTA bar: visible only while the inline submit is scrolled
  // out of view. A sentinel at the inline button drives an Intersection
  // Observer — when it's on screen the user can book inline, so the bar
  // retracts (and stops covering the footer at the bottom of the page).
  // With no open dates the sentinel is the inline "no dates" note instead,
  // and the bar it drives is the dates-soon dock.
  const inlineSubmitRef = useRef<HTMLDivElement>(null);
  const [stickyBarVisible, setStickyBarVisible] = useState(false);
  useEffect(() => {
    const el = inlineSubmitRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setStickyBarVisible(!entry.isIntersecting),
      // Trigger a touch early so the details fields aren't covered as they
      // scroll into reach.
      { rootMargin: '0px 0px -96px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [noDates]);

  // Date + guests are controlled so we can show a live total + remaining
  // capacity and cap the party size to what the chosen day actually has.
  // Precedence: server echo (failed submit) → carried-back choice from the
  // payment step (when still bookable) → first available.
  const carriedDate =
    initialDate && availableDates.some((d) => d.value === initialDate) ? initialDate : undefined;
  const [selectedDate, setSelectedDate] = useState<string>(
    values.preferredDate ?? carriedDate ?? availableDates[0]?.value ?? '',
  );
  const [partySize, setPartySize] = useState<number>(
    Number(values.partySize) || initialPartySize || 1,
  );
  // Has the guest explicitly touched the date or party controls? Until
  // then the mobile sticky CTA must not submit the auto-selected date —
  // it scrolls to the calendar instead. A date carried back from the
  // payment step WAS explicitly chosen, so it counts.
  const [choiceMade, setChoiceMade] = useState<boolean>(() => Boolean(carriedDate));
  // Free-typed party size draft for the numeric input (large groups):
  // null mirrors the clamped value; '' lets the field be emptied
  // mid-edit without snapping back to 1 under the caret.
  const [partyDraft, setPartyDraft] = useState<string | null>(null);
  const selectedOption = availableDates.find((d) => d.value === selectedDate);
  const groupCeiling = Number(maxGroupSize) || 1;
  const maxGuests = Math.min(
    groupCeiling,
    selectedOption ? selectedOption.remaining : groupCeiling,
  );
  const effectiveParty = Math.min(Math.max(1, partySize), maxGuests);
  // A date change shrank the chosen party — say so instead of silently
  // clamping (the guest may prefer another day over a smaller group).
  const partySizeClamped = selectedOption !== undefined && partySize > maxGuests;
  const totalSar = priceSar * effectiveParty;

  // After a date_full / date_cutoff rejection the availability this page
  // rendered with was stale: treat the rejected day as closed locally
  // (the calendar strikes it through), drop the selection so it can't be
  // re-submitted blind, and pull fresh server data. The mark is DERIVED
  // from the action state rather than mirrored into effect-set state;
  // the selection reset uses the guarded adjust-during-render pattern.
  const rejectionCode = state.fields?.preferredDate;
  const rejectedEcho = state.values?.preferredDate;
  const rejectedDate =
    (rejectionCode === 'date_full' || rejectionCode === 'date_cutoff') &&
    rejectedEcho &&
    /^\d{4}-\d{2}-\d{2}$/.test(rejectedEcho)
      ? rejectedEcho
      : null;
  const [handledRejection, setHandledRejection] = useState<unknown>(null);
  if (rejectedDate && handledRejection !== state) {
    setHandledRejection(state);
    if (selectedDate === rejectedDate) setSelectedDate('');
    setChoiceMade(false);
  }
  useEffect(() => {
    // Pull fresh availability once per rejection; a genuinely full day
    // then comes back in the closedDates prop itself.
    if (rejectedDate) router.refresh();
  }, [state, rejectedDate, router]);
  const rejectedParty = Number(state.values?.partySize);
  const closedDatesEffective = useMemo(
    () =>
      closedDatesAfterRejection(
        closedDates,
        availableDates,
        rejectedDate
          ? {
              date: rejectedDate,
              code: rejectionCode === 'date_full' ? 'date_full' : 'date_cutoff',
              partySize: Number.isInteger(rejectedParty) ? rejectedParty : undefined,
            }
          : null,
      ),
    [closedDates, availableDates, rejectedDate, rejectionCode, rejectedParty],
  );
  // The phone field is its own component (PhoneInput): a dialling-code
  // selector + national-number input that posts one canonical E.164 value
  // via a hidden `phone` input. It re-hydrates from `values.phone` (the
  // server echo) after a validation error.
  // Deterministic IDs for each field's error message — fed into
  // aria-describedby so screen readers associate the error with the
  // input it belongs to.
  const errorPrefix = useId();
  const errorId = (field: FieldName) => `${errorPrefix}-${field}-error`;
  const hintId = (field: FieldName) => `${errorPrefix}-${field}-hint`;
  const formErrorId = `${errorPrefix}-form-error`;
  const womenOnlyErrorId = `${errorPrefix}-women-only-error`;
  const minAgeErrorId = `${errorPrefix}-min-age-error`;
  const termsErrorId = `${errorPrefix}-terms-error`;

  // A field is in error if the client flagged it (instant) or the server did
  // (after submit). The client clears its set on every valid submit, so the
  // two never show stale-and-fresh together.
  const errorFor = (field: FieldName): string | undefined =>
    clientFields[field] ?? state.fields?.[field];
  const hasClientErrors = Object.keys(clientFields).length > 0;

  // Prefill precedence for the contact fields: a failed-submit server echo
  // (never lose what the guest typed) → what we already know about them.
  const detailValue = (field: 'name' | 'phone' | 'email'): string | undefined =>
    values[field] ?? known?.[field];
  // When we hold all three contact fields and none is in error, the details
  // block collapses to a "booking as" summary the guest can expand to edit —
  // a returning guest confirms instead of retyping. A rejected value must
  // never hide behind the summary, so any error forces the fields open.
  const [editingDetails, setEditingDetails] = useState(false);
  // Optional note to the host lives behind a disclosure: most guests
  // never write one, and the open textarea was ~170px of scroll between
  // the email field and the Book button on a phone. Open-ness is DERIVED
  // (never set from an effect): the guest's tap, a server-echoed value
  // after a failed submit, or a rejected note (too long) all force it
  // open so the field is visible when the error effect focuses it. The
  // textarea stays mounted while hidden, so nothing typed is ever lost.
  const [noteOpened, setNoteOpened] = useState(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const detailsComplete = Boolean(
    detailValue('name') && detailValue('phone') && detailValue('email'),
  );
  const detailsHaveError = Boolean(errorFor('name') || errorFor('phone') || errorFor('email'));
  const detailsCollapsed = detailsComplete && !detailsHaveError && !editingDetails;
  const noteOpen = noteOpened || Boolean(values.guestNote) || Boolean(errorFor('guestNote'));
  const noteRegionId = `${errorPrefix}-note-region`;

  // The success path on the server action redirects to
  // /book/confirmed/[ref] before this component ever sees a success
  // state — so anything observable here is one of the error branches.
  const formMessage = hasClientErrors
    ? copy.validation
    : state.message === 'server'
      ? copy.server
      : state.message === 'notFound'
        ? copy.notFound
        : state.message === 'suspended'
          ? copy.suspended
          : state.message === 'too_many'
            ? copy.tooMany
            : state.message === 'too_many_network'
              ? t('tooManyNetwork')
              : state.message === 'date_full'
                ? t('dateFullForm')
                : state.message === 'validation'
                  ? copy.validation
                  : undefined;

  // Bring an invalid control into view, centred, then focus it. A bare
  // focus() only scrolls until the element clears the viewport edge — on
  // mobile that strip sits behind the fixed sticky CTA bar, so a blocked
  // submit from the bar looked like a dead tap with the error off-screen.
  // Instant (not smooth) on purpose: a smooth scroll can be silently
  // cancelled by concurrent scroll work, which re-creates the dead tap.
  const revealInvalid = (el: HTMLElement) => {
    el.scrollIntoView({ block: 'center' });
    el.focus({ preventScroll: true });
  };

  // The calendar feeds a hidden input, so a date problem has no field to
  // focus — bring the calendar itself into view and land focus on its
  // grid (the roving-tabindex day when one exists).
  const calendarRef = useRef<HTMLDivElement>(null);
  const revealCalendar = () => {
    const cal = calendarRef.current;
    if (!cal) return;
    cal.scrollIntoView({ block: 'center' });
    const grid =
      cal.querySelector<HTMLElement>('[role="grid"] button[tabindex="0"]') ??
      cal.querySelector<HTMLElement>('[role="grid"]');
    grid?.focus({ preventScroll: true });
  };

  // After a failed submit (client or server), move focus to the first invalid
  // field — or, failing that, to the form-level error region. WCAG 3.3.1 (Error
  // Identification) + 3.3.3 (Error Suggestion): the user must be able to
  // perceive *and reach* the error without hunting.
  useEffect(() => {
    if (!state.fields && !formMessage && !hasClientErrors) return;
    const form = formRef.current;
    if (!form) return;

    // A rejection whose ONLY invalid field is the (hidden) date lands on
    // the calendar, where the day must be re-picked — otherwise the loop
    // below skips it and focus falls through to the form-level alert,
    // far from the control that can fix the problem.
    const errored = FIELD_NAMES.filter((field) => errorFor(field));
    if (errored.length === 1 && errored[0] === 'preferredDate') {
      revealCalendar();
      return;
    }

    for (const field of FIELD_NAMES) {
      if (!errorFor(field)) continue;
      // The phone field posts a hidden E.164 input; focus its visible national
      // input instead. `preferredDate` is a hidden calendar-fed input — focusing
      // it is a no-op, so skip it and let focus fall through to the alert.
      const el =
        field === 'phone'
          ? form.querySelector<HTMLElement>('input[autocomplete="tel-national"]')
          : (form.elements.namedItem(field) as HTMLElement | null);
      if (el instanceof HTMLElement && el.getAttribute('type') !== 'hidden') {
        revealInvalid(el);
        return;
      }
    }

    // Server-side checkbox rejections (JS validation bypassed or stale
    // form): the acknowledgments aren't in FIELD_NAMES, so reveal them
    // explicitly.
    if (state.fields?.womenOnly && womenOnlyRef.current) {
      revealInvalid(womenOnlyRef.current);
      return;
    }
    if (state.fields?.minAge && minAgeRef.current) {
      revealInvalid(minAgeRef.current);
      return;
    }
    if (state.fields?.terms && termsRef.current) {
      revealInvalid(termsRef.current);
      return;
    }

    const alert = form.querySelector<HTMLElement>('[data-form-error]');
    if (alert) revealInvalid(alert);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, formMessage, clientFields]);

  // Validate with the shared schema before the server action fires. On failure
  // we block the submit and surface field errors through the same display the
  // server path uses; on success we clear and let the action proceed (so the
  // form still works if JS-driven validation is ever bypassed).
  function validateBeforeSubmit(event: React.FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const read = (name: string) =>
      (form.elements.namedItem(name) as HTMLInputElement | null)?.value ?? '';
    const parsed = bookingRequestSchema.safeParse({
      experienceSlug,
      locale,
      name: read('name'),
      phone: read('phone'),
      email: read('email'),
      preferredDate: selectedDate,
      partySize: String(effectiveParty),
    });
    // The acknowledgments can't be skipped — read straight from the
    // (uncontrolled) checkboxes in the submitted form.
    const checkboxChecked = (name: string) =>
      (form.elements.namedItem(name) as HTMLInputElement | null)?.checked ?? false;
    const womenOnlyMissing = requireWomenOnly && !checkboxChecked('womenOnly');
    const minAgeMissing = requireMinAge && !checkboxChecked('minAge');
    const termsMissing = !checkboxChecked('terms');
    const acknowledgmentMissing = womenOnlyMissing || minAgeMissing || termsMissing;
    if (parsed.success && !acknowledgmentMissing) {
      setClientFields({});
      setWomenOnlyBlocked(false);
      setMinAgeBlocked(false);
      setTermsBlocked(false);
      trackAddToCart({ id: experienceSlug, priceSar, partySize: effectiveParty });
      return;
    }
    event.preventDefault();
    if (parsed.success) {
      setClientFields({});
    } else {
      const fields: Partial<Record<FieldName, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === 'string' && (FIELD_NAMES as readonly string[]).includes(key)) {
          fields[key as FieldName] = String(issue.message);
        }
      }
      setClientFields(fields);
    }
    setWomenOnlyBlocked(womenOnlyMissing);
    setMinAgeBlocked(minAgeMissing);
    setTermsBlocked(termsMissing);
    // When the fields are otherwise valid, no field grabs focus — scroll the
    // first missing acknowledgment into view (clear of the sticky CTA bar)
    // and focus it so the blocker is perceivable and reachable.
    if (parsed.success) {
      const target = womenOnlyMissing
        ? womenOnlyRef.current
        : minAgeMissing
          ? minAgeRef.current
          : termsMissing
            ? termsRef.current
            : null;
      if (target) revealInvalid(target);
    }
  }

  function fieldProps(field: FieldName) {
    const hasError = Boolean(errorFor(field));
    const hasHint = FIELDS_WITH_HINTS.has(field);
    // aria-describedby supports a space-separated list — when both a
    // hint and an error apply, screen readers announce the hint first
    // then the error, matching the visual order.
    const describedBy =
      [hasHint ? hintId(field) : null, hasError ? errorId(field) : null]
        .filter((id): id is string => id !== null)
        .join(' ') || undefined;
    return {
      'aria-invalid': hasError ? ('true' as const) : undefined,
      'aria-describedby': describedBy,
    };
  }

  return (
    <form
      ref={formRef}
      action={submitWithUtm}
      onSubmit={validateBeforeSubmit}
      noValidate
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="experienceSlug" value={experienceSlug} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      {supersedesReference && <input type="hidden" name="supersedes" value={supersedesReference} />}
      {supersedesReference && supersedesToken && (
        <input type="hidden" name="supersedesToken" value={supersedesToken} />
      )}

      {modeNote && (
        <p
          className={cn(
            'rounded-input px-3 py-2 text-sm',
            // Request mode is a PENDING state — BRIEF §3: never the
            // confirmed green before the host has said yes. The note
            // string itself is the mode signal: the page builds it from
            // this same catalog's modeInstant/modeRequest.
            modeNote === t('modeInstant')
              ? 'bg-juniper-green/8 text-juniper-green-800'
              : 'bg-pending-surface text-pending',
          )}
        >
          {modeNote}
        </p>
      )}

      {noDates ? (
        <>
          <div ref={inlineSubmitRef}>
            <p className="text-sarat-black-600 rounded-input bg-sarat-black/5 px-3 py-3 text-sm">
              {copy.noDates}
            </p>
          </div>
          {/* Phone/tablet dock for a listing with no open dates: the same
              place the booking bar lives, saying so plainly — price, "Dates
              soon", and the staffed WhatsApp line as the one next step —
              instead of a booking button that leads nowhere. */}
          {showDatesSoon && (
            <motion.div
              inert={!stickyBarVisible}
              data-bottom-dock
              initial={false}
              animate={{ y: stickyBarVisible ? 0 : '110%' }}
              transition={reduce ? { duration: 0 } : SPRING}
              className={cn(BOTTOM_DOCK_CLASS, !stickyBarVisible && 'pointer-events-none')}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="font-medium">{t('datesSoon')}</span>
                  <span className="text-sarat-black-600 truncate text-sm">
                    <Price amount={priceSar} locale={locale} /> {t('perGuest')}
                  </span>
                </span>
                {supportHref && (
                  <a
                    href={supportHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'shrink-0')}
                  >
                    <MessageCircle className="size-4 shrink-0" aria-hidden />
                    {t('askWhatsapp')}
                  </a>
                )}
              </div>
            </motion.div>
          )}
        </>
      ) : (
        <>
          {/* 1 — Pick a date. Calendar drives the hidden `preferredDate`. */}
          <div ref={calendarRef} className="flex flex-col gap-3">
            <span className="text-sm font-medium">{copy.preferredDate}</span>
            {scheduleNote && <p className="text-sarat-black-600 -mt-1 text-sm">{scheduleNote}</p>}
            <BookingCalendar
              locale={locale}
              minDate={minDate}
              maxDate={maxDate}
              options={availableDates}
              closedDates={closedDatesEffective}
              value={selectedDate}
              onSelect={(date) => {
                setChoiceMade(true);
                setSelectedDate(date);
              }}
              copy={{ prevMonth: copy.prevMonth, nextMonth: copy.nextMonth }}
            />
            <input type="hidden" name="preferredDate" value={selectedDate} />
            {selectedOption ? (
              <p
                id={hintId('preferredDate')}
                className="text-juniper-green-800 inline-flex items-center gap-2 text-sm"
              >
                <span className="bg-juniper-green size-1.5 rounded-full" aria-hidden />
                {/* Whenever this date caps the party below the listing's
                    own ceiling, say the real number — "Available" would
                    hide the constraint the stepper is about to enforce. */}
                {selectedOption.remaining < groupCeiling
                  ? t('spotsLeft', { count: selectedOption.remaining })
                  : selectedOption.spotsLabel}
              </p>
            ) : (
              <p id={hintId('preferredDate')} className="text-sarat-black-600 text-sm">
                {copy.preferredDateHint}
              </p>
            )}
            {/* The chosen date's EXACT cancellation deadline (pre-formatted
                server-side from the policy engine) — the generic "until 24
                hours before" tier copy made concrete, updating per date. */}
            {selectedOption?.cancellationNote && (
              <p className="text-sarat-black-600 text-sm">{selectedOption.cancellationNote}</p>
            )}
            <FieldError
              id={errorId('preferredDate')}
              message={messageForField('preferredDate', errorFor('preferredDate'), copy)}
            />
          </div>

          {/* 2 — Choose party size. `role="group"` + labelledby replaces the
              old `<label for>` pointing at a span (spans aren't labelable, so
              that association was void); the live region announces +/- taps. */}
          <div
            role="group"
            aria-labelledby="booking-party-size-label"
            className="border-sarat-black/12 flex flex-col gap-2 border-t pt-4"
          >
            <span id="booking-party-size-label" className="text-sm font-medium">
              {copy.partySize}
            </span>
            {/* Stepper — keeps the value within [1, capacity] without a
                keyboard. Functional updates so rapid taps each count (a
                stale derived value dropped every second tap). */}
            <div className="flex items-center gap-2">
              <div className="border-sarat-black/20 rounded-input flex h-11 flex-1 items-center justify-between border px-1">
                <button
                  type="button"
                  aria-label={copy.decrease}
                  disabled={effectiveParty <= 1}
                  onClick={() => {
                    setChoiceMade(true);
                    setPartyDraft(null);
                    setPartySize((p) => Math.max(1, Math.min(maxGuests, p) - 1));
                  }}
                  className="text-sarat-black hover:bg-sarat-black/5 inline-flex size-11 items-center justify-center rounded-full transition-colors duration-200 disabled:opacity-30"
                >
                  <Minus className="size-4" aria-hidden />
                </button>
                <span
                  id="booking-party-size"
                  aria-live="polite"
                  className="text-base font-medium tabular-nums"
                >
                  {effectiveParty}
                </span>
                <button
                  type="button"
                  aria-label={copy.increase}
                  disabled={effectiveParty >= maxGuests}
                  onClick={() => {
                    setChoiceMade(true);
                    setPartyDraft(null);
                    setPartySize((p) => Math.min(maxGuests, Math.max(1, p) + 1));
                  }}
                  className="text-sarat-black hover:bg-sarat-black/5 inline-flex size-11 items-center justify-center rounded-full transition-colors duration-200 disabled:opacity-30"
                >
                  <Plus className="size-4" aria-hidden />
                </button>
              </div>
              {/* Large groups shouldn't need dozens of taps — a direct
                  numeric entry rides alongside, same [1, capacity] clamp. */}
              {groupCeiling > 10 && (
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={maxGuests}
                  step={1}
                  aria-label={copy.partySize}
                  value={partyDraft ?? String(effectiveParty)}
                  onChange={(event) => {
                    setChoiceMade(true);
                    const digits = event.target.value.replace(/\D/g, '');
                    if (digits === '') {
                      setPartyDraft('');
                      return;
                    }
                    setPartyDraft(null);
                    setPartySize(Math.min(maxGuests, Math.max(1, Number(digits))));
                  }}
                  onBlur={() => setPartyDraft(null)}
                  className="border-sarat-black/20 rounded-input h-11 w-16 shrink-0 border bg-white text-center text-base font-medium tabular-nums"
                />
              )}
            </div>
            {/* Live: a date change that shrank the chosen party must be
                said, not silently applied. sr-only while empty keeps the
                region in the tree so the notice is announced. */}
            <p
              aria-live="polite"
              className={cn('text-pending text-sm', !partySizeClamped && 'sr-only')}
            >
              {partySizeClamped ? t('partyClamped', { n: maxGuests }) : null}
            </p>
            <input type="hidden" name="partySize" value={String(effectiveParty)} />
            <p id={hintId('partySize')} className="text-sarat-black-600 text-sm">
              {copy.partySizeHint}
            </p>
            <FieldError
              id={errorId('partySize')}
              message={messageForField('partySize', errorFor('partySize'), copy)}
            />
          </div>

          {/* 3 — Live total + breakdown. The amount pops on change. */}
          <div className="border-sarat-black/12 flex flex-col gap-1 border-t pt-4">
            <p className="text-sarat-black-600 flex items-baseline justify-between text-sm">
              <span dir="ltr">
                <Price amount={priceSar} locale={locale} /> × {effectiveParty}
              </span>
            </p>
            <div className="flex items-baseline justify-between text-base font-medium">
              <span>{copy.total}</span>
              <Pop key={totalSar}>
                <Price amount={totalSar} locale={locale} />
              </Pop>
            </div>
            {/* Hidden live mirror: the visible amount remounts to pop on
                change, which screen readers can miss — this line persists
                and its text updates, so the new total is announced. */}
            <p aria-live="polite" className="sr-only">
              {copy.total}: <Price amount={totalSar} locale={locale} />
            </p>
            {copy.vatIncluded && vatRateBps ? (
              <p className="text-sarat-black-600 flex items-baseline justify-between text-sm">
                <span>{copy.vatIncluded}</span>
                <Price
                  amount={halalasToSar(vatPortionHalalas(totalSar, vatRateBps))}
                  locale={locale}
                />
              </p>
            ) : null}
          </div>

          {/* 4 — Your details. Collapses to a summary for a returning guest
              we already know; the fields (prefilled) reappear on Edit or if
              any of them is rejected. Hidden inputs carry the known values
              while collapsed so the summary still posts a complete form. */}
          <div className="border-sarat-black/12 flex flex-col gap-4 border-t pt-4">
            {detailsCollapsed ? (
              <>
                <div className="border-sarat-black/12 rounded-input flex items-center justify-between gap-4 border px-4 py-3">
                  <div className="flex min-w-0 flex-col gap-0.5 text-sm">
                    <span className="font-medium">{detailValue('name')}</span>
                    <span dir="ltr" className="text-sarat-black-600 truncate">
                      {detailValue('phone')}
                    </span>
                    <span dir="ltr" className="text-sarat-black-600 truncate">
                      {detailValue('email')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingDetails(true)}
                    className="shrink-0 text-sm font-medium underline underline-offset-4 transition-opacity duration-200 hover:opacity-70"
                  >
                    {copy.editDetails}
                  </button>
                </div>
                <input type="hidden" name="name" value={detailValue('name') ?? ''} />
                <input type="hidden" name="phone" value={detailValue('phone') ?? ''} />
                <input type="hidden" name="email" value={detailValue('email') ?? ''} />
              </>
            ) : (
              <>
                <div className="flex flex-col gap-2">
                  <label htmlFor="booking-name" className="text-sm font-medium">
                    {copy.name}
                  </label>
                  <Input
                    id="booking-name"
                    name="name"
                    autoComplete="name"
                    enterKeyHint="next"
                    required
                    defaultValue={detailValue('name')}
                    {...fieldProps('name')}
                  />
                  <FieldError
                    id={errorId('name')}
                    message={messageForField('name', errorFor('name'), copy)}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="booking-phone" className="text-sm font-medium">
                    {copy.phone}
                  </label>
                  <PhoneInput
                    id="booking-phone"
                    name="phone"
                    locale={locale}
                    defaultValue={detailValue('phone')}
                    required
                    placeholder={copy.phonePlaceholder}
                    countryLabel={copy.countryLabel}
                    invalid={Boolean(errorFor('phone'))}
                    aria-describedby={fieldProps('phone')['aria-describedby']}
                  />
                  <p id={hintId('phone')} className="text-sarat-black-600 text-sm">
                    {copy.phoneHint}
                  </p>
                  <FieldError
                    id={errorId('phone')}
                    message={messageForField('phone', errorFor('phone'), copy)}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="booking-email" className="text-sm font-medium">
                    {copy.email}
                  </label>
                  <Input
                    id="booking-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    enterKeyHint="done"
                    dir="ltr"
                    required
                    defaultValue={detailValue('email')}
                    {...fieldProps('email')}
                  />
                  <p id={hintId('email')} className="text-sarat-black-600 text-sm">
                    {copy.emailHint}
                  </p>
                  <FieldError
                    id={errorId('email')}
                    message={messageForField('email', errorFor('email'), copy)}
                  />
                </div>
              </>
            )}
          </div>

          {/* A line to the host — dietary needs, kids' ages, pickup point.
              Optional; shows on the host's request card, never publicly.
              Folded behind a disclosure (see `noteOpen`); the trigger
              disappears once open, and focus lands in the textarea
              (user-initiated, so an expected move). */}
          <div className="flex flex-col gap-2">
            {!noteOpen && (
              <button
                type="button"
                aria-expanded={false}
                aria-controls={noteRegionId}
                onClick={() => {
                  setNoteOpened(true);
                  // The region is hidden until this render commits —
                  // focus after the browser has shown it.
                  requestAnimationFrame(() => noteRef.current?.focus());
                }}
                className="text-sarat-black-600 hover:text-sarat-black inline-flex min-h-11 items-center gap-2 self-start text-sm font-medium transition-colors duration-200"
              >
                <ChevronDown className="size-4 shrink-0" aria-hidden />
                {t('noteToggle')}
              </button>
            )}
            <div id={noteRegionId} hidden={!noteOpen} className="flex flex-col gap-2">
              <label htmlFor="booking-note" className="text-sm font-medium">
                {copy.noteLabel}
              </label>
              <textarea
                ref={noteRef}
                id="booking-note"
                name="guestNote"
                rows={3}
                maxLength={500}
                defaultValue={values.guestNote}
                placeholder={copy.notePlaceholder}
                className="rounded-input border-sarat-black/20 text-sarat-black placeholder:text-sarat-black-600 aria-invalid:border-al-qatt-red w-full border bg-white px-4 py-3 text-base"
                {...fieldProps('guestNote')}
              />
              <p id={hintId('guestNote')} className="text-sarat-black-600 text-sm">
                {copy.noteHint}
              </p>
              <FieldError
                id={errorId('guestNote')}
                message={messageForField('guestNote', errorFor('guestNote'), copy)}
              />
            </div>
          </div>

          {requireWomenOnly && (
            <div className="border-sarat-black/12 flex flex-col gap-2 border-t pt-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  ref={womenOnlyRef}
                  type="checkbox"
                  name="womenOnly"
                  defaultChecked={values.womenOnly === 'on'}
                  onChange={(event) => {
                    if (event.target.checked) setWomenOnlyBlocked(false);
                  }}
                  aria-invalid={womenOnlyError ? true : undefined}
                  aria-describedby={womenOnlyError ? womenOnlyErrorId : undefined}
                  className="border-sarat-black/40 accent-sarat-black mt-0.5 size-5 shrink-0"
                />
                <span className="text-sm leading-relaxed">{copy.womenOnlyLabel}</span>
              </label>
              {womenOnlyError && (
                <p id={womenOnlyErrorId} role="alert" className="text-al-qatt-red-800 ps-8 text-sm">
                  {copy.womenOnlyRequired}
                </p>
              )}
            </div>
          )}

          {requireMinAge && (
            <div className="border-sarat-black/12 flex flex-col gap-2 border-t pt-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  ref={minAgeRef}
                  type="checkbox"
                  name="minAge"
                  defaultChecked={values.minAge === 'on'}
                  onChange={(event) => {
                    if (event.target.checked) setMinAgeBlocked(false);
                  }}
                  aria-invalid={minAgeError ? true : undefined}
                  aria-describedby={minAgeError ? minAgeErrorId : undefined}
                  className="border-sarat-black/40 accent-sarat-black mt-0.5 size-5 shrink-0"
                />
                <span className="text-sm leading-relaxed">{copy.minAgeLabel}</span>
              </label>
              {minAgeError && (
                <p id={minAgeErrorId} role="alert" className="text-al-qatt-red-800 ps-8 text-sm">
                  {copy.minAgeRequired}
                </p>
              )}
            </div>
          )}

          {/* Terms/Privacy/Cancellation acceptance — required at the booking
              step, not only at checkout, so request-to-book guests are also
              covered (2026-08-02 legal audit). */}
          <div className="border-sarat-black/12 flex flex-col gap-2 border-t pt-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                ref={termsRef}
                type="checkbox"
                name="terms"
                defaultChecked={values.terms === 'on'}
                onChange={(event) => {
                  if (event.target.checked) setTermsBlocked(false);
                }}
                aria-invalid={termsError ? true : undefined}
                aria-describedby={termsError ? termsErrorId : undefined}
                className="border-sarat-black/40 accent-sarat-black mt-0.5 size-5 shrink-0"
              />
              <span className="text-sm leading-relaxed">{termsLabel}</span>
            </label>
            {termsError && (
              <p id={termsErrorId} role="alert" className="text-al-qatt-red-800 ps-8 text-sm">
                {copy.termsRequired}
              </p>
            )}
            {/* Marketing consent — separate from the required terms tick,
                UNCHECKED by default, and never blocks the booking. The
                action snapshots it per booking and stamps the durable
                guest-level grant; without it the guest gets transactional
                messages only. */}
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                name="marketingConsent"
                defaultChecked={values.marketingConsent === 'on'}
                className="border-sarat-black/40 accent-sarat-black mt-0.5 size-5 shrink-0"
              />
              <span className="text-sarat-black-600 text-sm leading-relaxed">
                {copy.marketingConsentLabel}
              </span>
            </label>
          </div>

          {formMessage && (
            <p
              id={formErrorId}
              data-form-error
              role="alert"
              tabIndex={-1}
              className="text-al-qatt-red-800 text-sm focus:outline-none"
            >
              {formMessage}
            </p>
          )}

          {/* The throttle error becomes a way forward: each verified open
              booking links to its own page, where the guest can complete
              payment or cancel to free the spot. Only ownership-verified
              bookings ever arrive here (see the server action). */}
          {state.message === 'too_many' && !hasClientErrors && openBookings.length > 0 && (
            <div className="flex flex-col gap-2">
              {openBookings.map((booking) => (
                <Link
                  key={booking.reference}
                  href={`/book/confirmed/${booking.reference}?slug=${encodeURIComponent(booking.experienceSlug)}`}
                  className="border-sarat-black/12 rounded-input hover:bg-sarat-black/5 flex items-center justify-between gap-3 border px-4 py-3 transition-colors duration-200"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-medium">{booking.title}</span>
                    <span className="text-sarat-black-600 text-sm">
                      {formatDate(new Date(`${booking.date}T00:00:00+03:00`), locale, 'gregory', {
                        day: 'numeric',
                        month: 'long',
                      })}{' '}
                      · {statusLabel(booking, copy)}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-2 text-sm font-medium">
                    {copy.tooManyFinish}
                    <ArrowRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden />
                  </span>
                </Link>
              ))}
              <p className="text-sarat-black-600 text-sm">{copy.tooManyHint}</p>
            </div>
          )}

          <div ref={inlineSubmitRef}>
            <SubmitButton copy={copy} />
          </div>

          {/* Mobile-only sticky CTA. Lives inside the form so its button
              submits natively; springs up from the bottom edge while the
              inline submit is off-screen. `inert` keeps it out of the tab
              order and a11y tree while retracted. */}
          <motion.div
            inert={!stickyBarVisible}
            data-bottom-dock
            initial={false}
            // Reduced motion still needs the POSITION toggle — only the
            // spring goes. A bar pinned at y:0 under `reduce` sat over
            // the inline submit and footer forever.
            animate={{ y: stickyBarVisible ? 0 : '110%' }}
            transition={reduce ? { duration: 0 } : SPRING}
            className={cn(BOTTOM_DOCK_CLASS, !stickyBarVisible && 'pointer-events-none')}
          >
            <div className="flex items-center justify-between gap-4">
              <span className="flex min-w-0 flex-col leading-tight">
                {/* The calendar auto-selects a first date — the bar must show
                    WHICH day is being booked, not just what it costs. */}
                {selectedOption && (
                  <span className="text-sarat-black-600 truncate text-sm">
                    {selectedOption.label}
                  </span>
                )}
                <span className="flex items-baseline gap-2">
                  <span className="text-sarat-black-600 text-sm">{copy.total}</span>
                  <span className="truncate text-lg font-medium">
                    <Price amount={totalSar} locale={locale} />
                  </span>
                </span>
              </span>
              {/* First tap on the bar with an entirely untouched contact
                  block scrolls to the fields instead of submitting into a
                  wall of validation errors — the bar is visible from page
                  load on mobile, well before the fields are in view. Any
                  typed value (or a returning guest's collapsed summary)
                  restores native submit; validation handles the rest. */}
              <span
                onClickCapture={(event) => {
                  const form = formRef.current;
                  if (!form) return;
                  // Until the guest has explicitly picked a date (or
                  // adjusted guests), the bar's tap goes to the calendar
                  // — the bar is visible from page load, well before the
                  // auto-selected date ever entered the viewport, so a
                  // direct submit would commit to a day they never saw.
                  if (!choiceMade || !selectedDate) {
                    event.preventDefault();
                    event.stopPropagation();
                    revealCalendar();
                    return;
                  }
                  if (detailsCollapsed) return;
                  const read = (name: string) =>
                    (form.elements.namedItem(name) as HTMLInputElement | null)?.value?.trim() ?? '';
                  if (read('name') || read('phone') || read('email')) return;
                  event.preventDefault();
                  event.stopPropagation();
                  const el = form.elements.namedItem('name');
                  if (el instanceof HTMLElement) revealInvalid(el);
                }}
              >
                <SubmitButton copy={copy} fullWidth={false} />
              </span>
            </div>
          </motion.div>
        </>
      )}
    </form>
  );
}
