import type { ToolCallLog } from '@/db/schema';
export type { ToolCallLog };
import 'server-only';

import Anthropic from '@anthropic-ai/sdk';
import { and, desc, eq, gt, gte, isNull, lt, or, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { hasSupportAgent, serverEnv } from '@/lib/env';
import { conversationMessages, conversations, guests, hostLeads } from '@/db/schema';
import { reportError } from '@/lib/log';
import { notifyAdmin } from '@/lib/admin-alerts';
import {
  ACK_COPY,
  sendConversationReply,
  type RecordedInbound,
} from '@/features/conversations/inbound';
import { openTicket } from '@/features/support/tickets';
import { getLeadForConversation } from '@/features/host-leads/lead';
import type { HostLeadSummary } from '@/features/host-leads/types';
import { buildKnowledge } from './knowledge';
import { readIdentityState } from './identity';
import { AGENT_RULES } from './prompt';
import { runTool, toolsFor, type ToolContext } from './tools';

/**
 * One agent turn for a conversation the bot owns (WHATSAPP_SUPPORT_PLAN.md
 * phase 2). Loads the recent thread, runs Claude with the read-only
 * tool set, sends the final text as the reply, and records what the
 * model looked up. Failure posture is the opposite of the old webhook:
 * NEVER silence — any error, refusal, or empty reply falls back to the
 * phase-0 acknowledgement, a ticket, and a human handoff.
 */

const HISTORY_LIMIT = 30;
const MAX_ITERATIONS = 6;
/**
 * Per-conversation lock held for one turn. A message arriving mid-turn
 * finds the lock held and its webhook leg returns `skipped`; the running
 * turn answers it instead through the re-check after each reply (see
 * `runAgentTurn`). The lock lapses on its own if the function dies.
 */
const LOCK_MS = 90 * 1000;
/**
 * Bounded number of model passes one lock acquisition may run, so a
 * guest sending a burst of messages gets each one answered by the same
 * turn instead of the later ones being dropped (2026-09 engineering
 * audit AI-01: the "re-check" this comment used to promise did not exist,
 * and the sweep skipped the conversation because the reply's timestamp
 * was newer than the dropped message's). Whatever is still pending after
 * the last pass is answered by the guest's next message, whose turn
 * loads the full history.
 */
const MAX_TURN_PASSES = 3;
/** Whole-turn deadline, kept under LOCK_MS so a turn can never outlive its lock (AI-08). */
const TURN_BUDGET_MS = 70_000;
/**
 * Worst case for one sweep turn, as seen by the hourly run. The deadline
 * only aborts the model call: a reply send that began just before it
 * still runs (10 s cap), and the fail-safe that follows the abort pages
 * the admin over email and WhatsApp (10 s cap each) and acknowledges the
 * guest (10 s cap) before the DB writes, so a turn can outlive its budget
 * by some 40 s. The sweep's caller stops when this no longer fits in what
 * is left of the run budget, not only once the budget is already gone
 * (review of #94, 2026-10-15).
 */
export const AGENT_TURN_MAX_MS = TURN_BUDGET_MS + 40_000;
/**
 * Spend ceilings (2026-09 engineering audit AI-02). The public support
 * number used to get a full Opus run per message, forever, for anyone.
 * Past either cap the sender is handed to a person without a model call;
 * a counting error fails open so an outage never mutes support.
 */
const AGENT_TURNS_PER_CONVERSATION_PER_DAY = 40;
const AGENT_TURNS_APPLYING_PER_DAY = 120;
const AGENT_TURNS_GLOBAL_PER_DAY = 800;

/**
 * Replies one conversation may get from the agent in a day. An
 * application filed in the chat is some fifteen answers and four
 * documents, each of them a reply: the everyday cap cut real applicants
 * off part-way and handed them to a person with a half-filled draft
 * (2026-12-25 scan). The wider cap holds only while an application is
 * open, and the platform-wide cap still bounds the spend.
 */
export function conversationTurnCap(leadStage: string | null | undefined): number {
  return leadStage === 'applying'
    ? AGENT_TURNS_APPLYING_PER_DAY
    : AGENT_TURNS_PER_CONVERSATION_PER_DAY;
}

let client: Anthropic | null = null;
function anthropic(): Anthropic {
  // Per-request ceiling (2026-09 engineering audit AI-08): the SDK default
  // is ten minutes, so one slow call could outlive the 90s conversation
  // lock and let a second turn start on the same thread.
  if (!client)
    client = new Anthropic({ apiKey: serverEnv.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 25_000 });
  return client;
}

/** Test seam: swap the client without an API key. */
export function setAnthropicClientForTests(instance: Anthropic | null): void {
  client = instance;
}

export interface AgentTurnResult {
  outcome: 'replied' | 'handed_off' | 'skipped' | 'failed';
  ticketReference?: string;
}

export interface ThreadMessage {
  direction: 'in' | 'out';
  body: string;
  mediaContentType?: string | null;
  /** Row timestamp — lets a turn detect inbound messages that arrived while it ran. */
  createdAt?: Date;
}

/** Thread → alternating user/assistant turns (consecutive same-role messages merge). */
export function toMessageParams(history: ThreadMessage[]): Anthropic.MessageParam[] {
  const params: Anthropic.MessageParam[] = [];
  for (const m of history) {
    const role = m.direction === 'in' ? 'user' : 'assistant';
    const media = m.mediaContentType
      ? m.mediaContentType.startsWith('audio/')
        ? '[voice note attached — you cannot listen to it]'
        : m.mediaContentType.startsWith('image/')
          ? '[image attached — you cannot view it]'
          : `[attachment: ${m.mediaContentType}]`
      : '';
    const text =
      [m.body.trim(), media].filter(Boolean).join(' ') ||
      (m.direction === 'in' ? '(attachment)' : '(no text)');
    const last = params[params.length - 1];
    if (last && last.role === role && typeof last.content === 'string') {
      last.content = `${last.content}\n\n${text}`;
    } else {
      params.push({ role, content: text });
    }
  }
  while (params.length && params[0].role !== 'user') params.shift();
  // A thread that ends with our own reply has nothing left to answer, and
  // the API rejects a conversation ending in an assistant turn outright
  // ("does not support assistant message prefill" — prod 400 on
  // 2026-09-25, when a turn ran for a message another turn had already
  // answered). Return nothing rather than re-answering the last inbound.
  if (params.length && params[params.length - 1].role !== 'user') return [];
  return params;
}

export interface AgentRunInput {
  history: ThreadMessage[];
  ctx: ToolContext;
  guestName: string | null;
  /** Aborts in-flight model calls when the turn's budget is spent (AI-08). */
  signal?: AbortSignal;
}

export interface AgentRunOutput {
  reply: string;
  toolCalls: ToolCallLog[];
  handedToHuman: boolean;
  ticketReference?: string;
  stopReason: string | null;
}

/**
 * One line of context about the lead already saved on this thread, so
 * the agent does not ask again for what the person has told it. The
 * values were typed by the sender: they are quoted as data.
 */
export function describeLead(lead: HostLeadSummary | null): string {
  if (!lead) return 'no lead saved on this conversation';
  const known = [
    lead.name ? `name ${JSON.stringify(lead.name)}` : null,
    lead.city ? `where ${JSON.stringify(lead.city)}` : null,
    lead.activity ? `would host ${JSON.stringify(lead.activity)}` : null,
    lead.identityType ? (lead.identityType === 'cr' ? 'a company' : 'an individual') : null,
  ].filter(Boolean);
  return `lead saved, stage ${lead.stage}${known.length ? ` — ${known.join('; ')}` : ''}`;
}

/** A lead lookup must never cost the sender their answer: fail to "none". */
async function loadLead(conversationId: string): Promise<HostLeadSummary | null> {
  try {
    return await getLeadForConversation(conversationId);
  } catch (error) {
    reportError(error, { surface: 'support-agent:lead', conversationId });
    return null;
  }
}

/**
 * The model loop, separated from persistence so it can be unit-tested
 * with a fake client. Returns the final text (possibly empty) and what
 * happened along the way; throws on API errors.
 */
export async function runAgentLoop(
  input: AgentRunInput,
  api: Anthropic = anthropic(),
): Promise<AgentRunOutput> {
  const knowledge = await buildKnowledge();
  // A number that only matched a booking's contact phone is not the
  // account holder (#234, 2026-10-30): the model must not greet the
  // sender by the account's name, and must know its reads are limited
  // and how the guest can widen them.
  const contactOnly = input.ctx.bookingScope === 'contact' && !input.ctx.identityVerified;
  const volatile = [
    `# This conversation`,
    `- Guest's stored name: ${
      contactOnly
        ? "withheld — this number is the contact phone on a booking, not the account holder's own number, so the stored name may be someone else's; do not use a name unless the guest gives one"
        : (input.guestName ?? 'unknown')
    }`,
    `- Guest's stored language: ${input.ctx.locale === 'ar' ? 'Arabic' : 'English'}`,
    `- Known guest: ${
      input.ctx.guestId
        ? contactOnly
          ? 'partly — this number was typed as the contact phone on a booking; list_my_bookings and booking_detail return ONLY the bookings addressed to it. If the guest asks about another trip on the same account, say you can only see bookings sent to this number, and that checking the email on the booking (verify_identity) lets you see the rest'
          : 'yes — list_my_bookings will return their bookings'
        : 'no — this number has no booking on file'
    }`,
    `- Identity checked: ${
      input.ctx.identityVerified
        ? 'YES — this sender confirmed the email on the booking; cancel, reschedule and refund bank details are available'
        : input.ctx.guestId && input.ctx.guestHasEmail
          ? 'NO — before any cancel, reschedule or refund bank details, ask for the email on the booking and pass it to verify_identity'
          : 'NO, and it cannot be checked (no email on the booking) — a change to a booking needs a person; open_ticket'
    }`,
    `- Gharmish host: ${input.ctx.hostId ? 'YES — this number belongs to a host; host tools are available and they may be writing about their own experiences' : 'no'}`,
    `- Prospective host: ${describeLead(input.ctx.lead ?? null)}`,
    `- Current time (Riyadh): ${input.ctx.now.toLocaleString('en-GB', { timeZone: 'Asia/Riyadh', hour12: false })}`,
  ].join('\n');

  const messages = toMessageParams(input.history);
  if (messages.length === 0) {
    return { reply: '', toolCalls: [], handedToHuman: false, stopReason: null };
  }

  const toolCalls: ToolCallLog[] = [];
  let handedToHuman = false;
  let ticketReference: string | undefined;
  let finalText = '';
  let stopReason: string | null = null;

  for (let i = 0; i < MAX_ITERATIONS; i += 1) {
    const response = await api.messages.create(
      {
        model: serverEnv.SUPPORT_AGENT_MODEL,
        // Thinking tokens count toward this ceiling; 2,000 either cut a
        // policy-heavy answer mid-sentence or returned no text at all
        // (2026-09 engineering audit AI-07). Cost is unaffected unless used.
        max_tokens: 8000,
        thinking: { type: 'adaptive' },
        output_config: { effort: 'medium' },
        system: [
          {
            type: 'text',
            text: `${AGENT_RULES}\n\n# Knowledge base\n\n${knowledge}`,
            cache_control: { type: 'ephemeral', ttl: '1h' },
          },
          { type: 'text', text: volatile },
        ],
        tools: toolsFor(input.ctx),
        messages,
      },
      input.signal ? { signal: input.signal } : undefined,
    );
    stopReason = response.stop_reason;

    if (response.stop_reason === 'refusal') {
      return { reply: '', toolCalls, handedToHuman, ticketReference, stopReason };
    }
    // A hard cap hit mid-sentence is not an answer: never send a truncated
    // message. Empty reply → the caller's fail-safe hands the thread to a
    // person (AI-07).
    if (response.stop_reason === 'max_tokens') {
      return { reply: '', toolCalls, handedToHuman, ticketReference, stopReason };
    }

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim();
    const toolUses = response.content.filter(
      (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use',
    );

    if (toolUses.length === 0 || response.stop_reason === 'end_turn') {
      finalText = text;
      break;
    }

    messages.push({ role: 'assistant', content: response.content });
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const use of toolUses) {
      const outcome = await runTool(use.name, use.input, input.ctx);
      toolCalls.push({
        name: use.name,
        input: redactToolInput(use.input),
        ok: toolResultOk(outcome.result),
      });
      if (outcome.handedToHuman) handedToHuman = true;
      if (outcome.ticketReference) ticketReference = outcome.ticketReference;
      results.push({ type: 'tool_result', tool_use_id: use.id, content: outcome.result });
    }
    messages.push({ role: 'user', content: results });
  }

  return { reply: finalText, toolCalls, handedToHuman, ticketReference, stopReason };
}

/**
 * A re-check pass answers inbound messages that arrived while the previous
 * pass ran. Chronologically those rows sit BEFORE the reply that pass just
 * stored (the guest wrote during the model call; the reply was inserted
 * after it), so the reloaded thread ends in our own message and read as
 * "already answered" — the 810f282 skip then dropped the guest's second
 * message for good, and the cron sweep (last outbound ≥ last inbound)
 * never picked it up either (nightly bug hunt 2026-10-09, P1). Move every
 * inbound message the model has not yet seen to the end of the thread,
 * where it is the turn to answer.
 */
export function surfaceUnseenInbound(history: ThreadMessage[], seenThrough: Date): ThreadMessage[] {
  const unseen = history.filter(
    (m) =>
      m.direction === 'in' &&
      m.createdAt !== undefined &&
      m.createdAt.getTime() > seenThrough.getTime(),
  );
  if (unseen.length === 0) return history;
  const seen = history.filter((m) => !unseen.includes(m));
  return [...seen, ...unseen];
}

/**
 * The words a two-step tool may treat as the person's confirmation: the
 * message this pass answers — but only if it was written AFTER everything
 * we have sent.
 *
 * `surfaceUnseenInbound` deliberately moves a message that arrived during
 * the previous pass to the end of the thread, behind the reply that pass
 * stored. If that reply was "this cancels with no refund — confirm?", a
 * "yes" typed before it existed then read as the answer to it, and the
 * cancel, reschedule, host decision or application consent went through
 * on words that confirmed nothing (2026-12-25 scan; the consent case is
 * issue #567). Such a message is still answered — it just cannot confirm:
 * the tool refuses and the model asks again.
 */
export function confirmableInbound(history: ThreadMessage[]): string {
  const last = history.at(-1);
  if (!last || last.direction !== 'in') return '';
  const writtenAt = last.createdAt?.getTime();
  // No timestamp (hand-built threads): thread order is all there is.
  if (writtenAt === undefined) return last.body;
  const answersEverythingSent = history.every(
    (m) => m.direction !== 'out' || m.createdAt === undefined || m.createdAt.getTime() < writtenAt,
  );
  return answersEverythingSent ? last.body : '';
}

async function loadThread(conversationId: string): Promise<ThreadMessage[]> {
  const rows = await db
    .select({
      direction: conversationMessages.direction,
      body: conversationMessages.body,
      mediaContentType: conversationMessages.mediaContentType,
      createdAt: conversationMessages.createdAt,
    })
    .from(conversationMessages)
    .where(eq(conversationMessages.conversationId, conversationId))
    .orderBy(desc(conversationMessages.createdAt))
    .limit(HISTORY_LIMIT);
  return rows.reverse();
}

/**
 * Fallback when the agent can't answer: phase-0 acknowledgement, a
 * ticket, and the conversation goes to a person. The guest is never
 * left waiting on a bot that crashed.
 */
async function failSafe(
  recorded: RecordedInbound,
  address: string,
  reason: string,
  guestId: string | null = null,
): Promise<AgentTurnResult> {
  let ticketReference: string | undefined;
  try {
    const ticket = await openTicket({
      category: 'other',
      priority: 'high',
      summary: `Agent could not answer (${reason}). A person needs to read the thread and reply.`,
      conversationId: recorded.conversationId,
      // The guest is known here (AI-12): the person picking this up needs
      // the bookings in front of them fastest of all.
      guestId,
      openedBy: 'system',
      detail: { from: address },
    });
    ticketReference = ticket.reference;
  } catch (error) {
    reportError(error, { surface: 'support-agent:failSafe-ticket' });
    // No ticket to find the thread from, so the alert must link it
    // itself (review of #96, 2026-10-15).
    await notifyAdmin('guest_whatsapp_inbound', {
      from: address,
      message: `(agent failed: ${reason})`,
      conversationId: recorded.conversationId,
    });
  }
  await db
    .update(conversations)
    .set({ state: 'human', agentLockUntil: null, updatedAt: new Date() })
    .where(eq(conversations.id, recorded.conversationId));
  await sendConversationReply({
    conversationId: recorded.conversationId,
    address,
    body: ACK_COPY[recorded.locale],
    author: 'system',
    type: 'support_ack',
    locale: recorded.locale,
    dedupeKey: `support_ack:${recorded.messageId}`,
  });
  return { outcome: 'failed', ticketReference };
}

/** Is a tool result a success? Parsed, not a substring match on `"error"` (AI-11). */
export function toolResultOk(result: string): boolean {
  try {
    const parsed: unknown = JSON.parse(result);
    return !(parsed !== null && typeof parsed === 'object' && 'error' in parsed);
  } catch {
    return true;
  }
}

const REDACTED_TOOL_FIELDS = new Set([
  'iban',
  'beneficiary_name',
  // Host application over WhatsApp (2026-12): the ID number is stored
  // encrypted on the application, so it must not sit in this log either.
  'identity_number',
  'date_of_birth',
]);
/** Kept as their last four characters, so a log line can still be matched to a record. */
const TAIL_ONLY_TOOL_FIELDS = new Set(['iban', 'identity_number']);

/**
 * The tool-call log lives in conversation_messages for 12 months. Bank
 * details submitted over WhatsApp used to be persisted there verbatim
 * while the same IBAN is encrypted on the booking (2026-09 engineering
 * audit AI-05); keep field presence, drop the values.
 */
export function redactToolInput(input: unknown): unknown {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return input;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (REDACTED_TOOL_FIELDS.has(key) && typeof value === 'string') {
      out[key] = TAIL_ONLY_TOOL_FIELDS.has(key)
        ? `…${value.replace(/\s+/g, '').slice(-4)}`
        : '[redacted]';
    } else {
      out[key] = value;
    }
  }
  return out;
}

/** Daily agent-turn caps per conversation and platform-wide (AI-02). Fails open. */
async function agentBudgetExceeded(conversationId: string): Promise<boolean> {
  try {
    const since = new Date(Date.now() - 24 * 3_600_000);
    const [perConversation] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(conversationMessages)
      .where(
        and(
          eq(conversationMessages.conversationId, conversationId),
          eq(conversationMessages.author, 'agent'),
          gte(conversationMessages.createdAt, since),
        ),
      );
    const used = perConversation?.n ?? 0;
    if (used >= AGENT_TURNS_PER_CONVERSATION_PER_DAY) {
      // Past the everyday cap: only an open application earns more, so
      // the lead is read only now.
      const [lead] = await db
        .select({ stage: hostLeads.stage })
        .from(hostLeads)
        .where(eq(hostLeads.conversationId, conversationId))
        .limit(1);
      if (used >= conversationTurnCap(lead?.stage)) return true;
    }
    const [global] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(conversationMessages)
      .where(
        and(eq(conversationMessages.author, 'agent'), gte(conversationMessages.createdAt, since)),
      );
    return (global?.n ?? 0) >= AGENT_TURNS_GLOBAL_PER_DAY;
  } catch (error) {
    reportError(error, { surface: 'support-agent:budget', conversationId });
    return false;
  }
}

/** Entry point from the webhook (inside `after()`) and the cron sweep. */
export async function runAgentTurn(
  recorded: RecordedInbound,
  address: string,
): Promise<AgentTurnResult> {
  if (!serverEnv.DATABASE_URL) return { outcome: 'skipped' };
  // Agent switched off (key removed during an incident) while this thread
  // is still bot-owned: hand it to a person instead of going silent
  // (2026-09 engineering audit AI-09).
  if (!hasSupportAgent()) return failSafe(recorded, address, 'agent disabled');
  const conversationId = recorded.conversationId;
  if (await agentBudgetExceeded(conversationId)) {
    return failSafe(recorded, address, 'daily agent budget exceeded');
  }
  const now = new Date();

  // One turn per conversation at a time; the lock lapses if the function dies.
  const locked = await db
    .update(conversations)
    .set({ agentLockUntil: new Date(now.getTime() + LOCK_MS) })
    .where(
      and(
        eq(conversations.id, conversationId),
        eq(conversations.state, 'bot'),
        or(isNull(conversations.agentLockUntil), lt(conversations.agentLockUntil, now)),
      ),
    )
    .returning({
      guestId: conversations.guestId,
      hostId: conversations.hostId,
      locale: conversations.locale,
    });
  if (locked.length === 0) return { outcome: 'skipped' };
  const { guestId, hostId, locale } = locked[0];

  const releaseLock = () =>
    db
      .update(conversations)
      .set({ agentLockUntil: null, updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));

  // The `state = 'bot'` precondition the lock was taken under is
  // re-checked before every send (2026-10-10, issue #30): an admin can
  // take over while the model call runs, and the thread is theirs then.
  const stillBotOwned = async () =>
    (
      await db.query.conversations.findFirst({
        where: eq(conversations.id, conversationId),
        columns: { state: true },
      })
    )?.state === 'bot';

  // The inbound message this pass is answering — drives the reply's
  // dedupe key, and advances to the newest unanswered message on re-check.
  let messageId = recorded.messageId;

  // Whole-turn deadline (AI-08): abort in-flight model calls before the
  // lock can lapse, so two turns never run on one thread.
  const controller = new AbortController();
  const budgetTimer = setTimeout(() => controller.abort(), TURN_BUDGET_MS);

  // Newest inbound timestamp the model was shown on the previous pass —
  // null on the first. A re-check pass surfaces everything newer.
  let seenThrough: Date | null = null;

  try {
    for (let pass = 0; pass < MAX_TURN_PASSES; pass += 1) {
      const loaded = await loadThread(conversationId);
      const history: ThreadMessage[] = seenThrough
        ? surfaceUnseenInbound(loaded, seenThrough)
        : loaded;
      // Already answered: two messages seconds apart run two webhook legs;
      // whichever takes the lock second finds the thread ending in the
      // reply the first leg (or its re-check) already sent. Running the
      // model on that thread is a duplicate reply at best and an API 400
      // at worst (assistant-prefill rejection, prod 2026-09-25) — which
      // then fail-safed into a needless ticket and a second acknowledgement.
      if (history.at(-1)?.direction === 'out') {
        await releaseLock();
        return { outcome: 'skipped' };
      }
      // Read per turn, never cached across turns: the challenge can be
      // passed mid-conversation, and a conversation can be re-identified to
      // a different guest between messages.
      const identity = await readIdentityState(conversationId, guestId, address);
      // Read per pass as well: a lead saved by the previous pass is
      // context for the next one.
      const lead = await loadLead(conversationId);
      const output = await runAgentLoop({
        history,
        guestName: recorded.guestName,
        signal: controller.signal,
        ctx: {
          conversationId,
          address,
          guestId,
          hostId,
          locale,
          now: new Date(),
          lastInbound: confirmableInbound(history),
          identityVerified: identity.verified,
          identityVerifiedAt: identity.verifiedAt ?? null,
          guestHasEmail: identity.hasEmail,
          bookingScope: identity.bookingScope,
          lead,
        },
      });

      // Stand down only when this pass did nothing the guest or the admin
      // must hear about (review of #35): a hand-off this turn made itself
      // flips `state` to human (the escalate tool) and its reply carries
      // the ticket reference and the emergency numbers; and a tool trail
      // is persisted only with the reply, which is where the admin's
      // thread view reads it — a cancellation the bot just made must not
      // vanish because a person took the thread a second later.
      if (!output.handedToHuman && output.toolCalls.length === 0 && !(await stillBotOwned())) {
        await releaseLock();
        return { outcome: 'skipped' };
      }

      if (output.stopReason === 'refusal')
        return await failSafe(recorded, address, 'refusal', guestId);
      if (!output.reply)
        return await failSafe(
          recorded,
          address,
          `empty reply (${output.stopReason ?? 'no stop reason'})`,
          guestId,
        );

      const sent = await sendConversationReply({
        conversationId,
        address,
        body: output.reply,
        author: 'agent',
        type: 'support_agent',
        locale,
        dedupeKey: `support_agent:${messageId}:${output.toolCalls.length}`,
        toolCalls: output.toolCalls,
      });
      if (!sent.ok && sent.error !== 'duplicate') {
        return await failSafe(recorded, address, `send failed: ${sent.error}`, guestId);
      }

      if (output.handedToHuman) {
        await releaseLock();
        return { outcome: 'handed_off', ticketReference: output.ticketReference };
      }

      // Re-check: did the guest write again while this pass was running?
      // Such a message found the lock held (its webhook leg `skipped`),
      // so this turn must answer it — otherwise nothing ever will.
      const lastSeenInboundAt: Date =
        [...history].reverse().find((m) => m.direction === 'in')?.createdAt ?? now;
      seenThrough = lastSeenInboundAt;
      const [newer] = await db
        .select({ id: conversationMessages.id })
        .from(conversationMessages)
        .where(
          and(
            eq(conversationMessages.conversationId, conversationId),
            eq(conversationMessages.direction, 'in'),
            gt(conversationMessages.createdAt, lastSeenInboundAt),
          ),
        )
        .orderBy(desc(conversationMessages.createdAt))
        .limit(1);
      if (!newer || pass === MAX_TURN_PASSES - 1) {
        await releaseLock();
        return { outcome: 'replied', ticketReference: output.ticketReference };
      }
      messageId = newer.id;
      // Keep the lock alive for the extra pass — only while the thread is
      // still the bot's (issue #30); a take-over ends the turn here.
      const extended = await db
        .update(conversations)
        .set({ agentLockUntil: new Date(Date.now() + LOCK_MS) })
        .where(and(eq(conversations.id, conversationId), eq(conversations.state, 'bot')))
        .returning({ id: conversations.id });
      if (extended.length === 0) {
        await releaseLock();
        return { outcome: 'replied', ticketReference: output.ticketReference };
      }
    }
    await releaseLock();
    return { outcome: 'replied' };
  } catch (error) {
    reportError(error, { surface: 'support-agent:turn', conversationId });
    return failSafe(recorded, address, error instanceof Error ? error.message : 'error', guestId);
  } finally {
    clearTimeout(budgetTimer);
  }
}

/**
 * Cron safety net for bot-owned conversations: an inbound message older
 * than `minAgeMs` with no reply after it means the webhook's `after()`
 * leg died or a burst arrived while the lock was held. Re-run the turn.
 *
 * Each turn may take up to `TURN_BUDGET_MS`, so `shouldStop` is checked
 * before every one: ten slow turns back to back would outlast the hourly
 * run's function limit and kill the passes after this one, heartbeat
 * included. Threads left over are picked up by the next run.
 */
export async function sweepPendingAgentTurns(
  minAgeMs = 2 * 60 * 1000,
  limit = 10,
  shouldStop: () => boolean = () => false,
): Promise<number> {
  if (!hasSupportAgent() || !serverEnv.DATABASE_URL) return 0;
  let handled = 0;
  try {
    const rows = await db
      .select({
        id: conversations.id,
        address: conversations.address,
        locale: conversations.locale,
        lastInboundAt: conversations.lastInboundAt,
        lastOutboundAt: conversations.lastOutboundAt,
        // The live path passes the guest's stored name; a re-run turn must
        // too, or the prompt reads "Known guest: yes" beside "name: unknown".
        guestName: guests.name,
      })
      .from(conversations)
      .leftJoin(guests, eq(guests.id, conversations.guestId))
      .where(eq(conversations.state, 'bot'))
      .orderBy(desc(conversations.lastInboundAt))
      .limit(limit * 4);
    const now = Date.now();
    for (const row of rows) {
      const inbound = row.lastInboundAt?.getTime() ?? 0;
      if (!inbound || now - inbound < minAgeMs) continue;
      if ((row.lastOutboundAt?.getTime() ?? 0) >= inbound) continue;
      if (shouldStop()) break;
      const last = await db.query.conversationMessages.findFirst({
        where: eq(conversationMessages.conversationId, row.id),
        orderBy: desc(conversationMessages.createdAt),
        columns: { id: true, direction: true },
      });
      if (!last || last.direction !== 'in') continue;
      const result = await runAgentTurn(
        {
          conversationId: row.id,
          messageId: last.id,
          locale: row.locale,
          guestName: row.guestName,
          shouldAck: false,
          isNew: true,
          state: 'bot',
        },
        row.address,
      );
      if (result.outcome !== 'skipped') handled += 1;
      if (handled >= limit) break;
    }
  } catch (error) {
    reportError(error, { surface: 'support-agent:sweep' });
  }
  return handled;
}
