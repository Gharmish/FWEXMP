import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The upkeep jobs against the REAL query builder (pg-proxy), like
 * support-agent/report.params.test.ts: a `{}` db fake cannot see an
 * ambiguous column in a join or a Date handed to postgres-js unencoded,
 * and both only fail in production, in a cron nobody is watching.
 */

vi.mock('server-only', () => ({}));

const state = vi.hoisted(() => ({
  executed: [] as { sql: string; params: unknown[] }[],
  /** Rows per query, matched by a substring of its SQL. */
  rows: [] as Array<{ match: string; rows: unknown[][] }>,
}));

vi.mock('@/lib/db', async () => {
  const { drizzle } = await import('drizzle-orm/pg-proxy');
  const schema = await import('@/db/schema');
  const db = drizzle(
    async (sql: string, params: unknown[]) => {
      state.executed.push({ sql, params });
      const hit = state.rows.find((r) => sql.includes(r.match));
      return { rows: hit ? hit.rows : [] };
    },
    { schema, casing: 'snake_case' },
  );
  return { db, getDb: () => db };
});
vi.mock('@/lib/log', () => ({ reportError: vi.fn() }));
vi.mock('@/lib/env', () => ({
  serverEnv: { TWILIO_ACCOUNT_SID: 'ACtest', TWILIO_AUTH_TOKEN: 'token' },
}));
vi.mock('@/lib/supabase/server', () => ({ getSupabaseServiceStorage: () => null }));
const sendSupportTemplate = vi.fn(async () => ({ ok: true as const }));
vi.mock('@/features/conversations/inbound', () => ({
  sendSupportTemplate: (...args: unknown[]) => sendSupportTemplate(...(args as [])),
}));
let approved = true;
vi.mock('@/lib/notifications/whatsapp/provider', () => ({
  whatsappContentSid: () => (approved ? 'HXtest' : null),
}));

import { expireStaleLeads, sendLeadFollowups, syncLeadStages } from './followup';
import { sweepLeadMedia } from './media';

const NOON_RIYADH = new Date('2026-12-20T09:00:00.000Z');
const daysAgo = (days: number) =>
  new Date(NOON_RIYADH.getTime() - days * 24 * 3_600_000).toISOString();

function driverSafe(param: unknown): boolean {
  if (param === null) return true;
  return ['string', 'number', 'boolean'].includes(typeof param);
}
function expectDriverSafe() {
  for (const q of state.executed) {
    for (const param of q.params) {
      expect(driverSafe(param), `param ${Object.prototype.toString.call(param)} in\n${q.sql}`).toBe(
        true,
      );
    }
  }
}

beforeEach(() => {
  state.executed.length = 0;
  state.rows = [];
  approved = true;
  sendSupportTemplate.mockClear();
});

describe('sendLeadFollowups', () => {
  // Column order of the select: leadId, nudgeCount, lastNudgeAt, createdAt,
  // conversationId, address, locale, lastInboundAt.
  const candidate = (silentDays: number, nudgeCount = 0) => [
    'lead-1',
    nudgeCount,
    null,
    daysAgo(20),
    'c-1',
    '+966500000001',
    'ar',
    daysAgo(silentDays),
  ];

  it('asks only for open leads on agent-owned threads of people who are not hosts', async () => {
    await sendLeadFollowups(NOON_RIYADH);
    const [query] = state.executed;
    expect(query.sql).toContain('"host_leads"."stage" in');
    expect(query.sql).toContain('"host_leads"."nudge_count" <');
    expect(query.sql).toContain('"conversations"."state" =');
    expect(query.sql).toContain('"conversations"."host_id" is null');
    expect(query.params).toEqual(
      expect.arrayContaining(['qualified', 'applying', 'bot', daysAgo(2)]),
    );
    expectDriverSafe();
    expect(sendSupportTemplate).not.toHaveBeenCalled();
  });

  it('leaves leads silent past the too-late cutoff out of the batch, so they cannot fill it', async () => {
    await sendLeadFollowups(NOON_RIYADH);
    const [query] = state.executed;
    expect(query.sql).toContain('"conversations"."last_inbound_at" >');
    expect(query.params).toEqual(expect.arrayContaining([daysAgo(14)]));
    expectDriverSafe();
  });

  it('keeps leads not yet owed their second message out of the batch as well', async () => {
    await sendLeadFollowups(NOON_RIYADH);
    const [query] = state.executed;
    expect(query.sql).toContain('"host_leads"."nudge_count" =');
    expect(query.sql).toContain('"host_leads"."last_nudge_at" is null');
    expect(query.sql).toContain('"host_leads"."last_nudge_at" <=');
    // Six days of silence for the second message, three since the first.
    expect(query.params).toEqual(expect.arrayContaining([daysAgo(6), daysAgo(3)]));
    expectDriverSafe();
  });

  it('never follows up on a thread a person on the team has written in', async () => {
    await sendLeadFollowups(NOON_RIYADH);
    const [query] = state.executed;
    expect(query.sql).toContain('not exists (select 1 from "conversation_messages"');
    // Correlated on the outer thread, with both sides table-qualified.
    expect(query.sql).toContain('"conversation_messages"."conversation_id" = "conversations"."id"');
    expect(query.sql).toContain('"conversation_messages"."author" =');
    expect(query.params).toEqual(expect.arrayContaining(['admin']));
    expectDriverSafe();
  });

  it('claims the count, then sends the template with a per-lead, per-step dedupe key', async () => {
    state.rows = [
      { match: 'from "host_leads" inner join', rows: [candidate(3)] },
      { match: 'update "host_leads"', rows: [['lead-1']] },
    ];
    expect(await sendLeadFollowups(NOON_RIYADH)).toBe(1);
    const claim = state.executed.find((q) => q.sql.startsWith('update "host_leads"'));
    expect(claim?.sql).toContain('"nudge_count" =');
    expect(sendSupportTemplate).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationId: 'c-1',
        address: '+966500000001',
        locale: 'ar',
        templateId: 'host_lead_followup',
        dedupeKey: 'host_lead_followup:lead-1:1',
      }),
    );
    expectDriverSafe();
  });

  it('does not send when another run already claimed the step', async () => {
    state.rows = [{ match: 'from "host_leads" inner join', rows: [candidate(3)] }];
    expect(await sendLeadFollowups(NOON_RIYADH)).toBe(0);
    expect(sendSupportTemplate).not.toHaveBeenCalled();
  });

  it('uses up nothing while the template is not approved', async () => {
    approved = false;
    state.rows = [{ match: 'from "host_leads" inner join', rows: [candidate(3)] }];
    expect(await sendLeadFollowups(NOON_RIYADH)).toBe(0);
    expect(state.executed.some((q) => q.sql.startsWith('update'))).toBe(false);
  });

  it('does nothing at night in Riyadh', async () => {
    expect(await sendLeadFollowups(new Date('2026-12-20T00:00:00Z'))).toBe(0);
    expect(state.executed).toEqual([]);
  });
});

describe('syncLeadStages', () => {
  it('finds the application by link, account or number, and moves the lead', async () => {
    // leadId, stage, documents, applicationId, status
    state.rows = [
      {
        match: 'inner join "host_applications"',
        rows: [['lead-1', 'qualified', [], 'app-1', 'pending']],
      },
    ];
    expect(await syncLeadStages()).toBe(1);
    const [query] = state.executed;
    expect(query.sql).toContain('"host_applications"."id" = "host_leads"."application_id"');
    expect(query.sql).toContain('"host_applications"."user_id" = "host_leads"."auth_user_id"');
    expect(query.sql).toContain('"host_applications"."contact_phone" = "conversations"."address"');
    const update = state.executed.find((q) => q.sql.startsWith('update "host_leads"'));
    expect(update?.params).toEqual(expect.arrayContaining(['submitted', 'app-1', 'lead-1']));
    expectDriverSafe();
  });

  it('leaves a refiling applicant alone', async () => {
    state.rows = [
      {
        match: 'inner join "host_applications"',
        rows: [['lead-1', 'applying', [], 'app-1', 'rejected']],
      },
    ];
    expect(await syncLeadStages()).toBe(0);
    expect(state.executed.some((q) => q.sql.startsWith('update'))).toBe(false);
  });

  it('keeps a lead open when its staged documents cannot be deleted', async () => {
    const staged = [
      {
        type: 'national_id',
        objectKey: 'u/national_id-1.jpg',
        fileName: 'a',
        contentType: 'image/jpeg',
        sizeBytes: 1,
      },
    ];
    state.rows = [
      {
        match: 'inner join "host_applications"',
        rows: [['lead-1', 'applying', staged, 'app-1', 'pending']],
      },
    ];
    // No storage client in this harness.
    expect(await syncLeadStages()).toBe(0);
    expect(state.executed.some((q) => q.sql.startsWith('update'))).toBe(false);
  });
});

describe('expireStaleLeads', () => {
  it('closes leads silent for 30 days and erases their draft', async () => {
    state.rows = [{ match: 'from "host_leads" inner join', rows: [['lead-1', 'qualified', []]] }];
    expect(await expireStaleLeads(NOON_RIYADH)).toBe(1);
    expect(state.executed[0].params).toEqual(
      expect.arrayContaining(['new', 'qualified', 'applying', daysAgo(30)]),
    );
    const updates = state.executed.filter((q) => q.sql.startsWith('update "host_leads"'));
    expect(updates).toHaveLength(2);
    expect(updates[0].sql).toContain('"identity_number" =');
    expect(updates[1].params).toEqual(expect.arrayContaining(['lost']));
    expectDriverSafe();
  });
});

describe('sweepLeadMedia', () => {
  it('looks only at attachments received after the application was opened, an hour or more ago', async () => {
    expect(await sweepLeadMedia(NOON_RIYADH)).toBe(0);
    const [query] = state.executed;
    expect(query.sql).toContain('"host_leads"."application_started_at" is not null');
    expect(query.sql).toContain(
      '"conversation_messages"."created_at" >= "host_leads"."application_started_at"',
    );
    expect(query.params).toEqual(
      expect.arrayContaining(['in', new Date(NOON_RIYADH.getTime() - 3_600_000).toISOString()]),
    );
    expectDriverSafe();
  });
});
