import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db: {} }));
vi.mock('@/lib/log', () => ({ reportError: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({ getSupabaseServiceStorage: () => null }));
vi.mock('@/features/conversations/inbound', () => ({ sendSupportTemplate: vi.fn() }));
vi.mock('@/lib/notifications/whatsapp/provider', () => ({ whatsappContentSid: () => null }));

import {
  FOLLOWUP_MAX,
  followupDue,
  inFollowupHours,
  stageForApplication,
  type FollowupCandidate,
} from './followup';

const NOW = new Date('2026-12-20T09:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 3_600_000);
const lead = (over: Partial<FollowupCandidate>): FollowupCandidate => ({
  nudgeCount: 0,
  lastNudgeAt: null,
  lastActivityAt: daysAgo(1),
  ...over,
});

describe('followupDue', () => {
  it('waits two days of silence before the first message', () => {
    expect(followupDue(lead({ lastActivityAt: daysAgo(1.9) }), NOW)).toBeNull();
    expect(followupDue(lead({ lastActivityAt: daysAgo(2) }), NOW)).toBe(1);
  });

  it('sends the second only after six days of silence', () => {
    const first = { nudgeCount: 1, lastNudgeAt: daysAgo(3.5) };
    expect(followupDue(lead({ ...first, lastActivityAt: daysAgo(5.5) }), NOW)).toBeNull();
    expect(followupDue(lead({ ...first, lastActivityAt: daysAgo(6) }), NOW)).toBe(2);
  });

  it('never sends the second within three days of the first', () => {
    expect(
      followupDue(
        lead({ nudgeCount: 1, lastNudgeAt: daysAgo(1), lastActivityAt: daysAgo(8) }),
        NOW,
      ),
    ).toBeNull();
  });

  it('counts silence from the person’s last message, so a reply restarts the clock', () => {
    expect(
      followupDue(
        lead({ nudgeCount: 1, lastNudgeAt: daysAgo(10), lastActivityAt: daysAgo(1) }),
        NOW,
      ),
    ).toBeNull();
  });

  it('stops after two, for good', () => {
    expect(FOLLOWUP_MAX).toBe(2);
    expect(
      followupDue(
        lead({ nudgeCount: 2, lastNudgeAt: daysAgo(5), lastActivityAt: daysAgo(12) }),
        NOW,
      ),
    ).toBeNull();
  });

  it('sends nothing once the silence is two weeks old', () => {
    expect(followupDue(lead({ lastActivityAt: daysAgo(14) }), NOW)).toBeNull();
    expect(
      followupDue(
        lead({ nudgeCount: 1, lastNudgeAt: daysAgo(9), lastActivityAt: daysAgo(15) }),
        NOW,
      ),
    ).toBeNull();
  });
});

describe('inFollowupHours', () => {
  it('is daytime in Riyadh only (UTC+3)', () => {
    expect(inFollowupHours(new Date('2026-12-20T06:59:00Z'))).toBe(false); // 09:59
    expect(inFollowupHours(new Date('2026-12-20T07:00:00Z'))).toBe(true); // 10:00
    expect(inFollowupHours(new Date('2026-12-20T16:59:00Z'))).toBe(true); // 19:59
    expect(inFollowupHours(new Date('2026-12-20T17:00:00Z'))).toBe(false); // 20:00
    expect(inFollowupHours(new Date('2026-12-20T00:00:00Z'))).toBe(false); // 03:00
  });
});

describe('stageForApplication', () => {
  it('follows a filed and an approved application from any open stage', () => {
    for (const stage of ['new', 'qualified', 'applying'] as const) {
      expect(stageForApplication(stage, 'pending')).toBe('submitted');
      expect(stageForApplication(stage, 'approved')).toBe('approved');
    }
    expect(stageForApplication('submitted', 'approved')).toBe('approved');
  });

  it('leaves a lead that is already where it should be', () => {
    expect(stageForApplication('submitted', 'pending')).toBeNull();
    expect(stageForApplication('approved', 'approved')).toBeNull();
  });

  it('closes a submitted lead when its application is declined', () => {
    expect(stageForApplication('submitted', 'rejected')).toBe('lost');
  });

  it('does not close someone who is refiling, or a prospect with an old decline', () => {
    expect(stageForApplication('applying', 'rejected')).toBeNull();
    expect(stageForApplication('qualified', 'rejected')).toBeNull();
    expect(stageForApplication('new', 'rejected')).toBeNull();
  });
});
