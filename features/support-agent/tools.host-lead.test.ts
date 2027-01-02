import { beforeEach, describe, expect, it, vi } from 'vitest';

// Own file, like tools.ticket-cap.test.ts: the recruiter tool needs
// `saveHostLead` and `notifyAdmin` mocked and nothing else from the
// shared preamble in tools.test.ts.
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db: {} }));
const notifyAdmin = vi.fn();
vi.mock('@/lib/admin-alerts', () => ({
  notifyAdmin: (...args: unknown[]) => notifyAdmin(...args),
}));
vi.mock('@/lib/log', () => ({ reportError: vi.fn() }));
vi.mock('@/lib/whatsapp', () => ({ whatsappLink: () => null }));
vi.mock('@/features/bookings/queries', () => ({
  getBookingsForGuest: vi.fn(async () => []),
  getHostContactPhoneForBooking: vi.fn(async () => null),
}));
vi.mock('@/lib/booking-link-token', () => ({ bookingManageUrl: () => 'https://x' }));
vi.mock('@/features/bookings/lib/cancel-core', () => ({ cancelBookingCore: vi.fn() }));
vi.mock('@/features/bookings/lib/refund-bank-core', () => ({ saveRefundBankDetails: vi.fn() }));
vi.mock('@/features/bookings/lib/reschedule-core', () => ({ rescheduleBookingCore: vi.fn() }));
vi.mock('@/features/availability/queries', () => ({ getScheduleDataBySlug: vi.fn() }));
vi.mock('@/features/support/tickets', () => ({ openTicket: vi.fn() }));
vi.mock('@/features/bookings/lib/transition-executor', () => ({
  executeBookingTransition: vi.fn(),
}));
vi.mock('./identity', () => ({ attemptIdentityChallenge: vi.fn() }));
const saveHostLead = vi.fn();
vi.mock('@/features/host-leads/lead', () => ({
  saveHostLead: (...args: unknown[]) => saveHostLead(...args),
}));

import { runTool, toolsFor, type ToolContext } from './tools';

const prospect: ToolContext = {
  conversationId: 'c-1',
  address: '+966500000000',
  guestId: null,
  hostId: null,
  identityVerified: false,
  identityVerifiedAt: null,
  guestHasEmail: false,
  // An unknown sender reads nothing but what is addressed to their number (#234).
  bookingScope: 'contact',
  locale: 'ar',
  now: new Date('2026-12-12T09:00:00Z'),
  lastInbound: 'أبغى أستضيف تجربة',
};

const lead = {
  id: 'lead-1',
  stage: 'qualified' as const,
  name: 'Saad',
  city: 'Tanomah',
  activity: 'Coffee farm visit with tasting',
  identityType: null,
};

describe('save_host_lead', () => {
  beforeEach(() => {
    notifyAdmin.mockReset();
    saveHostLead.mockReset();
  });

  it('is offered to anyone who is not already a host', () => {
    const names = (ctx: ToolContext) => toolsFor(ctx).map((tool) => tool.name);
    expect(names(prospect)).toContain('save_host_lead');
    expect(names({ ...prospect, guestId: 'g-1' })).toContain('save_host_lead');
    expect(names({ ...prospect, hostId: 'h-1' })).not.toContain('save_host_lead');
  });

  it('refuses an existing host even when the model calls it anyway', async () => {
    const out = await runTool('save_host_lead', { city: 'Abha' }, { ...prospect, hostId: 'h-1' });
    expect(JSON.parse(out.result)).toMatchObject({ error: 'already_a_host' });
    expect(saveHostLead).not.toHaveBeenCalled();
  });

  it('refuses over-long input without writing', async () => {
    const out = await runTool('save_host_lead', { activity: 'x'.repeat(400) }, prospect);
    expect(JSON.parse(out.result)).toMatchObject({ error: 'invalid_input' });
    expect(saveHostLead).not.toHaveBeenCalled();
  });

  it('saves against the conversation, never an address the model supplies', async () => {
    saveHostLead.mockResolvedValue({
      lead: { ...lead, stage: 'new', city: null },
      becameQualified: false,
    });
    const out = await runTool(
      'save_host_lead',
      { activity: 'Coffee farm visit with tasting', conversation_id: 'c-other' },
      prospect,
    );
    expect(saveHostLead).toHaveBeenCalledWith('c-1', {
      activity: 'Coffee farm visit with tasting',
    });
    expect(JSON.parse(out.result)).toMatchObject({
      saved: true,
      stage: 'new',
      still_unknown: ['where', 'individual or company'],
    });
    expect(notifyAdmin).not.toHaveBeenCalled();
  });

  it('records "not interested" and tells the model to stop asking', async () => {
    saveHostLead.mockResolvedValue({ lead: { ...lead, stage: 'lost' }, becameQualified: false });
    const out = await runTool('save_host_lead', { not_interested: true }, prospect);
    expect(saveHostLead).toHaveBeenCalledWith('c-1', { not_interested: true });
    const result = JSON.parse(out.result);
    expect(result).toMatchObject({ saved: true, stage: 'lost', follow_ups: 'stopped' });
    expect(result.still_unknown).toBeUndefined();
    expect(notifyAdmin).not.toHaveBeenCalled();
  });

  it('pages the team once, fingerprinted per lead, when the lead qualifies', async () => {
    saveHostLead.mockResolvedValue({ lead, becameQualified: true });
    await runTool('save_host_lead', { city: 'Tanomah' }, prospect);
    expect(notifyAdmin).toHaveBeenCalledTimes(1);
    const [kind, detail, options] = notifyAdmin.mock.calls[0];
    expect(kind).toBe('host_lead_new');
    expect(detail).toMatchObject({ from: '+966500000000', city: 'Tanomah', conversationId: 'c-1' });
    expect(options).toMatchObject({ fingerprint: 'host-lead:lead-1' });
  });
});
