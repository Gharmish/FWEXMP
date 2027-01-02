import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Freeze the clock so fixtures built from `new Date()` never drift across
// midnight or DST (2026-09 engineering audit TEST-13). Only Date is faked;
// timers stay real for the deadline helpers.
const FIXED_NOW = new Date('2026-09-11T09:00:00.000Z');
beforeAll(() => vi.useFakeTimers({ now: FIXED_NOW, toFake: ['Date'] }));
afterAll(() => vi.useRealTimers());
import type Anthropic from '@anthropic-ai/sdk';

/**
 * runAgentTurn's lock + re-check loop (2026-09 engineering audit AI-01).
 * A WhatsApp message that lands while a turn is running finds the lock
 * held, so the running turn must notice it after replying and answer it
 * under the same lock — bounded, and always releasing the lock at the end.
 */

vi.mock('server-only', () => ({}));
vi.mock('@/lib/env', () => ({
  serverEnv: {
    DATABASE_URL: 'postgres://test',
    ANTHROPIC_API_KEY: 'k',
    SUPPORT_AGENT_MODEL: 'claude-opus-4-8',
  },
  hasSupportAgent: () => true,
}));
vi.mock('@/lib/log', () => ({ reportError: vi.fn() }));
vi.mock('@/lib/admin-alerts', () => ({ notifyAdmin: vi.fn() }));
const sendConversationReply = vi.fn(async () => ({ ok: true }));
vi.mock('@/features/conversations/inbound', () => ({
  ACK_COPY: { en: 'ack', ar: 'ack' },
  sendConversationReply: (...args: unknown[]) => sendConversationReply(...(args as [])),
}));
const openTicket = vi.fn(async () => ({
  reference: 'TK-1',
  priority: 'high',
  slaDueAt: new Date(),
}));
vi.mock('@/features/support/tickets', () => ({
  openTicket: (...args: unknown[]) => openTicket(...(args as [])),
}));
vi.mock('./knowledge', () => ({ buildKnowledge: async () => 'KB' }));
vi.mock('./tools', () => ({ TOOLS: [], toolsFor: () => [], runTool: vi.fn() }));
vi.mock('./identity', () => ({
  readIdentityState: async () => ({ verified: false, hasEmail: true, bookingScope: 'account' }),
}));

const T0 = new Date('2026-09-11T10:00:00.000Z');
let history: Array<{
  direction: 'in' | 'out';
  body: string;
  mediaContentType: null;
  createdAt: Date;
}> = [];
/** Successive results of the post-reply "any newer inbound?" query. */
let newerQueue: Array<Array<{ id: string }>> = [];
const lockSets: Array<Record<string, unknown>> = [];
/** `conversations.state` as the turn re-reads it before sending (issue #30). */
let conversationState = 'bot';
/** The lock-extension UPDATE matches no row (the thread was taken over). */
let extensionMisses = false;
/** Agent turns counted by the daily budget query (per conversation and global). */
let budgetCount = 0;
/** Stage of the conversation's host lead, as the budget check reads it past the everyday cap. */
let leadStage: string | null = null;
/** Bot-owned conversations the cron sweep's candidate query returns. */
let sweepRows: Array<Record<string, unknown>> = [];

vi.mock('@/lib/db', () => ({
  db: {
    query: {
      conversations: { findFirst: async () => ({ state: conversationState }) },
      conversationMessages: { findFirst: async () => ({ id: 'm1', direction: 'in' }) },
    },
    update: () => ({
      set: (values: Record<string, unknown>) => {
        lockSets.push(values);
        return {
          where: () => {
            const p = Promise.resolve(undefined) as Promise<unknown> & {
              returning: () => Promise<unknown[]>;
            };
            // The first Date write is the acquisition; later ones extend.
            const isExtension =
              values.agentLockUntil instanceof Date &&
              lockSets.filter((v) => v.agentLockUntil instanceof Date).length > 1;
            p.returning = async () =>
              isExtension && extensionMisses ? [] : [{ guestId: 'g1', hostId: null, locale: 'en' }];
            return p;
          },
        };
      },
    }),
    select: (shape: Record<string, unknown>) => {
      // Awaited directly by the daily budget counts ({ n }); chained
      // through orderBy/limit by loadThread (message shape), the
      // post-reply re-check ({ id }) and the cron sweep (address shape).
      const where = () =>
        Object.assign(Promise.resolve([{ n: budgetCount }]), {
          // The budget check's lead read ({ stage }), past the everyday cap.
          limit: async () => ('stage' in shape && leadStage ? [{ stage: leadStage }] : []),
          orderBy: () => ({
            limit: async () =>
              'address' in shape
                ? sweepRows
                : 'direction' in shape
                  ? [...history].reverse()
                  : (newerQueue.shift() ?? []),
          }),
        });
      return { from: () => ({ where, leftJoin: () => ({ where }) }) };
    },
  },
}));

import { runAgentTurn, setAnthropicClientForTests, sweepPendingAgentTurns } from './agent';
import { runTool } from './tools';

function textReplyClient(texts: string[]): Anthropic {
  const queue = [...texts];
  return {
    messages: {
      create: async () => ({
        id: 'm',
        type: 'message',
        role: 'assistant',
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: queue.shift() ?? 'ok', citations: null }],
      }),
    },
  } as unknown as Anthropic;
}

/** A client that plays back scripted responses, tool_use rounds included. */
function scriptedClient(responses: Array<Pick<Anthropic.Message, 'stop_reason' | 'content'>>) {
  const queue = [...responses];
  return {
    messages: {
      create: async () => ({
        id: 'm',
        type: 'message',
        role: 'assistant',
        ...(queue.shift() ?? { stop_reason: 'end_turn', content: [] }),
      }),
    },
  } as unknown as Anthropic;
}

const recorded = {
  conversationId: 'c1',
  messageId: 'm1',
  locale: 'en' as const,
  guestName: 'Sara',
  shouldAck: false,
  isNew: true,
  state: 'bot' as const,
};

beforeEach(() => {
  history = [{ direction: 'in', body: 'hi', mediaContentType: null, createdAt: T0 }];
  newerQueue = [];
  lockSets.length = 0;
  conversationState = 'bot';
  extensionMisses = false;
  budgetCount = 0;
  leadStage = null;
  sweepRows = [];
  sendConversationReply.mockClear();
});

const dedupeKeys = () =>
  sendConversationReply.mock.calls.map(
    (c) => (c as unknown as [{ dedupeKey: string }])[0].dedupeKey,
  );
const releases = () => lockSets.filter((v) => 'agentLockUntil' in v && v.agentLockUntil === null);
const holds = () => lockSets.filter((v) => v.agentLockUntil instanceof Date);

describe('runAgentTurn re-check loop', () => {
  it('replies once and releases the lock when nothing new arrived', async () => {
    setAnthropicClientForTests(textReplyClient(['Welcome!']));
    const out = await runAgentTurn(recorded, '+966500000001');
    expect(out.outcome).toBe('replied');
    expect(dedupeKeys()).toEqual(['support_agent:m1:0']);
    expect(holds()).toHaveLength(1); // the acquisition
    expect(releases()).toHaveLength(1);
  });

  it('answers a message that landed mid-turn under the same lock', async () => {
    setAnthropicClientForTests(textReplyClient(['First answer', 'Second answer']));
    newerQueue = [[{ id: 'm2' }], []];
    const out = await runAgentTurn(recorded, '+966500000001');
    expect(out.outcome).toBe('replied');
    expect(dedupeKeys()).toEqual(['support_agent:m1:0', 'support_agent:m2:0']);
    // acquisition + one extension between the passes, one release at the end
    expect(holds()).toHaveLength(2);
    expect(releases()).toHaveLength(1);
  });

  it('stands down without sending when an admin took over during the model call (issue #30)', async () => {
    setAnthropicClientForTests(textReplyClient(['Welcome!']));
    conversationState = 'human';
    const out = await runAgentTurn(recorded, '+966500000001');
    expect(out.outcome).toBe('skipped');
    expect(sendConversationReply).not.toHaveBeenCalled();
    expect(releases()).toHaveLength(1);
  });

  it('still sends the hand-off reply when this turn escalated the thread itself', async () => {
    // The escalate tool flips `state` to human DURING the loop; the reply
    // that follows carries the ticket reference and the emergency numbers,
    // so the take-over stand-down must not swallow it (review of #35).
    vi.mocked(runTool).mockResolvedValueOnce({
      result: '{"ticket_reference":"TK-1","handed_to_human":true}',
      handedToHuman: true,
      ticketReference: 'TK-1',
    });
    setAnthropicClientForTests(
      scriptedClient([
        {
          stop_reason: 'tool_use',
          content: [
            {
              type: 'tool_use',
              id: 't1',
              name: 'escalate_to_human',
              input: { category: 'safety', priority: 'urgent', summary: 's' },
              caller: { type: 'direct' },
            },
          ],
        },
        {
          stop_reason: 'end_turn',
          content: [{ type: 'text', text: 'A person is on it (TK-1). Call 997.', citations: null }],
        },
      ]),
    );
    conversationState = 'human';
    const out = await runAgentTurn(recorded, '+966500000001');
    expect(out).toEqual({ outcome: 'handed_off', ticketReference: 'TK-1' });
    expect(sendConversationReply).toHaveBeenCalledTimes(1);
    expect(releases()).toHaveLength(1);
  });

  it('still sends when a tool already acted, even if an admin took over meanwhile', async () => {
    // The tool trail is persisted only with the reply, and the admin's
    // thread view reads it from there — a cancellation the bot just made
    // must not vanish because a person took the thread a second later.
    vi.mocked(runTool).mockResolvedValueOnce({ result: '{"ok":true}' });
    setAnthropicClientForTests(
      scriptedClient([
        {
          stop_reason: 'tool_use',
          content: [
            {
              type: 'tool_use',
              id: 't1',
              name: 'cancel_booking',
              input: { reference_code: 'X' },
              caller: { type: 'direct' },
            },
          ],
        },
        {
          stop_reason: 'end_turn',
          content: [{ type: 'text', text: 'Cancelled.', citations: null }],
        },
      ]),
    );
    conversationState = 'human';
    const out = await runAgentTurn(recorded, '+966500000001');
    expect(out.outcome).toBe('replied');
    expect(sendConversationReply).toHaveBeenCalledTimes(1);
    expect(releases()).toHaveLength(1);
  });

  it('runs no extra pass once the thread was taken over (issue #30)', async () => {
    setAnthropicClientForTests(textReplyClient(['First answer', 'Second answer']));
    newerQueue = [[{ id: 'm2' }], []];
    extensionMisses = true;
    const out = await runAgentTurn(recorded, '+966500000001');
    expect(out.outcome).toBe('replied');
    expect(dedupeKeys()).toEqual(['support_agent:m1:0']);
    expect(releases()).toHaveLength(1);
  });

  it('answers a message that landed mid-turn even though its row precedes the stored reply', async () => {
    // Real ordering: the guest's second message is inserted while the
    // model answers the first, and the reply row lands AFTER it. The
    // re-check then reloads a thread ending in our own reply — which the
    // 810f282 "already answered" skip used to drop on the floor.
    const t = (ms: number) => new Date(T0.getTime() + ms);
    const lastUserTurns: string[] = [];
    setAnthropicClientForTests({
      messages: {
        create: async (params: { messages: Array<{ role: string; content: unknown }> }) => {
          const last = params.messages.at(-1);
          lastUserTurns.push(`${last?.role}:${String(last?.content)}`);
          return {
            id: 'm',
            type: 'message',
            role: 'assistant',
            stop_reason: 'end_turn',
            content: [{ type: 'text', text: 'answer', citations: null }],
          };
        },
      },
    } as unknown as Anthropic);
    sendConversationReply.mockImplementation(async () => {
      if (history.length === 1) {
        history.push({
          direction: 'in',
          body: 'and one more thing',
          mediaContentType: null,
          createdAt: t(2_000),
        });
      }
      history.push({
        direction: 'out',
        body: 'answer',
        mediaContentType: null,
        createdAt: t(5_000 * history.length),
      });
      return { ok: true };
    });
    newerQueue = [[{ id: 'm2' }], []];
    try {
      const out = await runAgentTurn(recorded, '+966500000001');
      expect(out.outcome).toBe('replied');
      expect(dedupeKeys()).toEqual(['support_agent:m1:0', 'support_agent:m2:0']);
      expect(lastUserTurns).toEqual(['user:hi', 'user:and one more thing']);
      expect(releases()).toHaveLength(1);
    } finally {
      sendConversationReply.mockImplementation(async () => ({ ok: true }));
    }
  });

  it('is bounded: never more than three passes, then releases', async () => {
    setAnthropicClientForTests(textReplyClient(['a', 'b', 'c', 'd', 'e']));
    newerQueue = [[{ id: 'm2' }], [{ id: 'm3' }], [{ id: 'm4' }], [{ id: 'm5' }]];
    const out = await runAgentTurn(recorded, '+966500000001');
    expect(out.outcome).toBe('replied');
    expect(sendConversationReply).toHaveBeenCalledTimes(3);
    expect(releases()).toHaveLength(1);
  });

  it('skips without a model call when the thread was already answered under the other leg', async () => {
    // Two messages 1.7s apart: the second leg took the lock first and
    // answered both; this leg (the first message's) then finds the thread
    // ending in that reply. Prod 2026-09-25: it ran anyway, the API
    // rejected the assistant-ending thread (400 prefill), and the fail-safe
    // opened a ticket and sent a second acknowledgement.
    let modelCalls = 0;
    setAnthropicClientForTests({
      messages: {
        create: async () => {
          modelCalls += 1;
          throw new Error('400 assistant message prefill');
        },
      },
    } as unknown as Anthropic);
    history = [
      { direction: 'in', body: 'hi', mediaContentType: null, createdAt: T0 },
      {
        direction: 'in',
        body: 'anyone there?',
        mediaContentType: null,
        createdAt: new Date(T0.getTime() + 1_700),
      },
      {
        direction: 'out',
        body: 'Welcome!',
        mediaContentType: null,
        createdAt: new Date(T0.getTime() + 4_600),
      },
    ];
    const out = await runAgentTurn(recorded, '+966500000001');
    expect(out.outcome).toBe('skipped');
    expect(modelCalls).toBe(0);
    expect(sendConversationReply).not.toHaveBeenCalled();
    expect(holds()).toHaveLength(1); // the acquisition
    expect(releases()).toHaveLength(1); // and it let go
  });

  it('returns skipped without running when the lock is held', async () => {
    // A held lock makes the conditional UPDATE match zero rows.
    const client = textReplyClient(['never']);
    setAnthropicClientForTests(client);
    const mod = await import('@/lib/db');
    const db = mod.db as unknown as { update: () => unknown };
    const original = db.update;
    db.update = () => ({
      set: () => ({
        where: () => {
          const p = Promise.resolve(undefined) as Promise<unknown> & {
            returning: () => Promise<unknown[]>;
          };
          p.returning = async () => [];
          return p;
        },
      }),
    });
    try {
      const out = await runAgentTurn(recorded, '+966500000001');
      expect(out.outcome).toBe('skipped');
      expect(sendConversationReply).not.toHaveBeenCalled();
    } finally {
      db.update = original;
    }
  });
});

describe('runAgentTurn spend ceiling — open host application', () => {
  it('keeps answering past the everyday cap while an application is open', async () => {
    budgetCount = 40;
    leadStage = 'applying';
    setAnthropicClientForTests(textReplyClient(['Got it — next, your IBAN.']));
    const out = await runAgentTurn(recorded, '+966500000001');
    expect(out.outcome).toBe('replied');
  });

  it('still stops at the wider cap', async () => {
    budgetCount = 120;
    leadStage = 'applying';
    setAnthropicClientForTests(textReplyClient(['should never be sent']));
    const out = await runAgentTurn(recorded, '+966500000001');
    expect(out.outcome).toBe('failed');
  });
});

describe('runAgentTurn spend ceiling (2026-09 engineering audit AI-02)', () => {
  it('hands the thread to a person without a model call once the daily cap is hit', async () => {
    budgetCount = 40;
    const client = textReplyClient(['should never be sent']);
    setAnthropicClientForTests(client);
    const out = await runAgentTurn(recorded, '+966500000001');
    expect(out.outcome).toBe('failed');
    expect(openTicket).toHaveBeenCalledWith(
      expect.objectContaining({ summary: expect.stringContaining('daily agent budget exceeded') }),
    );
    // The fail-safe acks the guest but no agent reply was generated.
    expect(sendConversationReply).toHaveBeenCalledTimes(1);
    const ack = (sendConversationReply.mock.calls[0] as unknown as [{ type: string }])[0];
    expect(ack.type).toBe('support_ack');
  });

  it('pages the admin with the thread link when the fail-safe ticket cannot be opened (review of #96)', async () => {
    const { notifyAdmin } = await import('@/lib/admin-alerts');
    vi.mocked(notifyAdmin).mockClear();
    openTicket.mockRejectedValueOnce(new Error('tickets table unavailable'));
    budgetCount = 40;
    setAnthropicClientForTests(textReplyClient(['should never be sent']));
    const out = await runAgentTurn(recorded, '+966500000001');
    expect(out.outcome).toBe('failed');
    expect(out.ticketReference).toBeUndefined();
    // There is no ticket to reach the thread from, so the alert itself
    // must carry the conversation for both rails to link it.
    expect(notifyAdmin).toHaveBeenCalledWith(
      'guest_whatsapp_inbound',
      expect.objectContaining({
        from: '+966500000001',
        conversationId: recorded.conversationId,
      }),
    );
    // The guest still gets the acknowledgement and the thread goes to a person.
    expect(sendConversationReply).toHaveBeenCalledTimes(1);
  });
});

describe('sweepPendingAgentTurns', () => {
  it("re-runs a stranded turn with the guest's stored name, not 'unknown'", async () => {
    const prompts: string[] = [];
    setAnthropicClientForTests({
      messages: {
        create: async (params: { system: Array<{ text: string }> }) => {
          prompts.push(params.system.map((b) => b.text).join('\n'));
          return {
            id: 'm',
            type: 'message',
            role: 'assistant',
            stop_reason: 'end_turn',
            content: [{ type: 'text', text: 'Hello Sara', citations: null }],
          };
        },
      },
    } as unknown as Anthropic);
    sweepRows = [
      {
        id: 'c1',
        address: '+966500000001',
        locale: 'en',
        lastInboundAt: new Date(FIXED_NOW.getTime() - 10 * 60 * 1000),
        lastOutboundAt: null,
        guestName: 'Sara',
      },
    ];
    const handled = await sweepPendingAgentTurns();
    expect(handled).toBe(1);
    expect(prompts[0]).toContain("Guest's stored name: Sara");
  });
});
