import { beforeEach, describe, expect, it, vi } from 'vitest';

// Own file: the application tools sit on five modules of their own, all
// faked here, and need none of the booking preamble in tools.test.ts.
vi.mock('server-only', () => ({}));
vi.mock('@/lib/log', () => ({ reportError: vi.fn() }));
vi.mock('@/lib/admin-alerts', () => ({ notifyAdmin: vi.fn() }));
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
vi.mock('@/features/host-leads/lead', () => ({ saveHostLead: vi.fn() }));

const CONSENT = 'I confirm the information and documents are accurate and mine to share.';
vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => (key === 'fields.terms.label' ? CONSENT : key),
}));

/** The thread as the tools read it: the latest message, and who owns the conversation. */
let lastOutbound = '';
let conversationState: 'bot' | 'human' = 'bot';
vi.mock('@/lib/db', () => {
  const node = {
    from: () => node,
    where: () => node,
    orderBy: () => node,
    limit: () => Promise.resolve([{ id: 'm-1', body: lastOutbound }]),
  };
  return {
    db: {
      select: () => node,
      query: {
        conversations: { findFirst: async () => ({ state: conversationState }) },
      },
    },
  };
});

const findOrCreateAccountForPhone = vi.fn();
vi.mock('@/features/host-leads/account', () => ({
  findOrCreateAccountForPhone: (...a: unknown[]) => findOrCreateAccountForPhone(...a),
}));

const getLeadApplication = vi.fn();
const startApplication = vi.fn();
const saveApplicationDetails = vi.fn();
const setLeadDocument = vi.fn(async () => null);
const markLeadSubmitted = vi.fn();
const prefillFromApplication = vi.fn(async () => true);
vi.mock('@/features/host-leads/application', () => ({
  getLeadApplication: (...a: unknown[]) => getLeadApplication(...a),
  startApplication: (...a: unknown[]) => startApplication(...a),
  saveApplicationDetails: (...a: unknown[]) => saveApplicationDetails(...a),
  setLeadDocument: (...a: unknown[]) => setLeadDocument(...(a as [])),
  markLeadSubmitted: (...a: unknown[]) => markLeadSubmitted(...a),
  prefillFromApplication: (...a: unknown[]) => prefillFromApplication(...(a as [])),
}));

const intakeDocument = vi.fn();
const removeKycObjects = vi.fn();
vi.mock('@/features/host-leads/media', () => ({
  intakeDocument: (...a: unknown[]) => intakeDocument(...a),
  removeKycObjects: (...a: unknown[]) => removeKycObjects(...a),
}));

const maskInConversation = vi.fn();
vi.mock('@/features/conversations/mask', () => ({
  maskInConversation: (...a: unknown[]) => maskInConversation(...a),
}));

const loadExistingApplication = vi.fn();
const persistApplication = vi.fn(async () => 'app-1');
const announceSubmission = vi.fn();
vi.mock('@/features/host-applications/lib/submit-core', async () => {
  const actual = await vi.importActual<
    typeof import('@/features/host-applications/lib/submit-core')
  >('@/features/host-applications/lib/submit-core');
  return {
    resubmissionBlock: actual.resubmissionBlock,
    replacedObjectKeys: actual.replacedObjectKeys,
    loadExistingApplication: (...a: unknown[]) => loadExistingApplication(...a),
    persistApplication: (...a: unknown[]) => persistApplication(...(a as [])),
    announceSubmission: (...a: unknown[]) => announceSubmission(...a),
  };
});
vi.mock('@/lib/pii-crypto', () => ({
  decryptPii: (v: string | null) => v,
  encryptPii: (v: string | null) => v,
}));
vi.mock('@/features/host-applications/lib/application-email', () => ({
  sendApplicationReceivedEmail: vi.fn(),
}));

import { runTool, toolsFor, type ToolContext } from './tools';

const ctx: ToolContext = {
  conversationId: 'c-1',
  address: '+966500000001',
  guestId: null,
  hostId: null,
  identityVerified: false,
  identityVerifiedAt: null,
  guestHasEmail: false,
  // An unknown sender reads nothing but what is addressed to their number (#234).
  bookingScope: 'contact',
  locale: 'en',
  now: new Date('2026-12-12T09:00:00Z'),
  lastInbound: 'I agree',
};

const DOC = (type: string) => ({
  type,
  objectKey: `user-1/${type}-1.jpg`,
  fileName: `whatsapp-${type}.jpg`,
  contentType: 'image/jpeg',
  sizeBytes: 1000,
});

const emptyApplication = {
  leadId: 'lead-1',
  stage: 'applying' as const,
  authUserId: 'user-1',
  applicationId: null,
  identityType: 'national_id' as const,
  city: null,
  draft: {},
  identityNumber: null,
  iban: null,
  documents: [],
};

const completeApplication = {
  ...emptyApplication,
  city: 'Tanomah',
  draft: {
    displayName: 'Saad',
    bioEn: 'I grow coffee on terraces above Tanomah and roast it myself.',
    languages: ['ar', 'en'],
    legalName: 'Saad bin Nasser Al-Shahrani',
    dateOfBirth: '1988-04-02',
    bankName: 'Al Rajhi Bank',
    bankAccountHolder: 'Saad bin Nasser Al-Shahrani',
    contactEmail: 'saad@example.com',
  },
  identityNumber: '1234567890',
  iban: 'SA0380000000608010167519',
  documents: [DOC('national_id'), DOC('iban_letter')],
};

const call = async (name: string, input: unknown = {}, context: ToolContext = ctx) =>
  JSON.parse((await runTool(name, input, context)).result) as Record<string, unknown>;

const names = (context: Parameters<typeof toolsFor>[0]) => toolsFor(context).map((t) => t.name);
const base = { hostId: null, guestId: null, identityVerified: false, guestHasEmail: false };
const leadAt = (stage: 'qualified' | 'applying' | 'submitted') => ({
  id: 'lead-1',
  stage,
  name: null,
  city: null,
  activity: null,
  identityType: null,
});
const APPLICATION_TOOLS = [
  'application_checklist',
  'save_application_details',
  'attach_application_document',
  'submit_host_application',
];

beforeEach(() => {
  lastOutbound = '';
  conversationState = 'bot';
  for (const mock of [
    findOrCreateAccountForPhone,
    getLeadApplication,
    startApplication,
    saveApplicationDetails,
    markLeadSubmitted,
    intakeDocument,
    removeKycObjects,
    maskInConversation,
    loadExistingApplication,
    announceSubmission,
  ]) {
    mock.mockReset();
  }
  persistApplication.mockClear();
  prefillFromApplication.mockClear();
  setLeadDocument.mockClear();
  loadExistingApplication.mockResolvedValue(undefined);
});

describe('which application tools a sender is offered', () => {
  it('offers only the start tool before an application is open', () => {
    expect(names(base)).toContain('start_host_application');
    expect(names({ ...base, lead: leadAt('qualified') })).toContain('start_host_application');
    for (const tool of APPLICATION_TOOLS) {
      expect(names(base)).not.toContain(tool);
      expect(names({ ...base, lead: leadAt('submitted') })).not.toContain(tool);
    }
  });

  it('offers the application tools, and not the start tool, while one is open', () => {
    const offered = names({ ...base, lead: leadAt('applying') });
    for (const tool of APPLICATION_TOOLS) expect(offered).toContain(tool);
    expect(offered).not.toContain('start_host_application');
  });

  it('offers the onboarding status tool to hosts only', () => {
    expect(names(base)).not.toContain('host_onboarding_status');
    expect(names({ ...base, hostId: 'host-1' })).toContain('host_onboarding_status');
  });

  it('offers none of them to an existing host', () => {
    const offered = names({ ...base, hostId: 'host-1', lead: leadAt('applying') });
    expect(offered).not.toContain('start_host_application');
    for (const tool of APPLICATION_TOOLS) expect(offered).not.toContain(tool);
  });
});

describe('start_host_application', () => {
  it('opens the application under the account behind the sender, never a number from the model', async () => {
    findOrCreateAccountForPhone.mockResolvedValue({ ok: true, userId: 'user-1', created: true });
    getLeadApplication.mockResolvedValue(emptyApplication);
    const out = await call('start_host_application', {
      applicant_type: 'individual',
      phone: '+966599999999',
    });
    expect(findOrCreateAccountForPhone).toHaveBeenCalledWith('+966500000001');
    expect(startApplication).toHaveBeenCalledWith('c-1', {
      authUserId: 'user-1',
      identityType: 'national_id',
    });
    expect(out.started).toBe(true);
    expect(out.missing_details).toContain('display_name');
  });

  it('does not open a second application while one is under review', async () => {
    findOrCreateAccountForPhone.mockResolvedValue({ ok: true, userId: 'user-1', created: false });
    loadExistingApplication.mockResolvedValue({
      status: 'pending',
      reviewedAt: null,
      documents: [],
    });
    expect((await call('start_host_application')).error).toBe('application_under_review');
    expect(startApplication).not.toHaveBeenCalled();
  });

  it('refuses an approved host and a just-declined applicant', async () => {
    findOrCreateAccountForPhone.mockResolvedValue({ ok: true, userId: 'user-1', created: false });
    loadExistingApplication.mockResolvedValue({
      status: 'approved',
      reviewedAt: null,
      documents: [],
    });
    expect((await call('start_host_application')).error).toBe('already_approved');
    loadExistingApplication.mockResolvedValue({
      status: 'rejected',
      reviewedAt: new Date(),
      documents: [],
    });
    expect((await call('start_host_application')).error).toBe('cooldown');
    expect(startApplication).not.toHaveBeenCalled();
  });

  it('starts a refile after a decline from the answers already on file', async () => {
    findOrCreateAccountForPhone.mockResolvedValue({ ok: true, userId: 'user-1', created: false });
    loadExistingApplication.mockResolvedValue({
      id: 'app-0',
      status: 'rejected',
      reviewedAt: new Date('2026-12-01T09:00:00Z'),
      documents: [],
    });
    getLeadApplication.mockResolvedValue(completeApplication);
    const out = await call('start_host_application');
    expect(prefillFromApplication).toHaveBeenCalledWith('c-1', 'app-0');
    expect(out.started).toBe(true);
    expect(out.prefilled_from_previous_application).toBe(true);
  });

  it('does not prefill a first application', async () => {
    findOrCreateAccountForPhone.mockResolvedValue({ ok: true, userId: 'user-1', created: true });
    getLeadApplication.mockResolvedValue(emptyApplication);
    const out = await call('start_host_application');
    expect(prefillFromApplication).not.toHaveBeenCalled();
    expect(out.prefilled_from_previous_application).toBeUndefined();
  });

  it('falls back to the web form when no account can be found or made', async () => {
    findOrCreateAccountForPhone.mockResolvedValue({ ok: false, reason: 'unavailable' });
    const out = await call('start_host_application');
    expect(out.error).toBe('unavailable');
    expect(String(out.note)).toContain('/host/apply');
  });

  it('is refused for an existing host', async () => {
    expect((await call('start_host_application', {}, { ...ctx, hostId: 'host-1' })).error).toBe(
      'already_a_host',
    );
    expect(findOrCreateAccountForPhone).not.toHaveBeenCalled();
  });
});

describe('the application tools refuse without an open application', () => {
  it.each(APPLICATION_TOOLS)('%s', async (tool) => {
    getLeadApplication.mockResolvedValue({ ...emptyApplication, stage: 'qualified' });
    expect(
      (await call(tool, { document_type: 'national_id', confirmation_quote: 'I agree' })).error,
    ).toBe('application_not_started');
    getLeadApplication.mockResolvedValue(null);
    expect((await call(tool, {})).error).toBe('application_not_started');
  });

  it('changes nothing once a person has taken over the thread', async () => {
    conversationState = 'human';
    getLeadApplication.mockResolvedValue(completeApplication);
    expect((await call('submit_host_application', { confirmation_quote: 'I agree' })).error).toBe(
      'handed_to_human',
    );
    expect(persistApplication).not.toHaveBeenCalled();
  });

  it('does not open an application, or an account, on a thread a person has taken', async () => {
    conversationState = 'human';
    getLeadApplication.mockResolvedValue({ ...emptyApplication, stage: 'qualified' });
    expect((await call('start_host_application', {})).error).toBe('handed_to_human');
    expect(findOrCreateAccountForPhone).not.toHaveBeenCalled();
  });
});

describe('save_application_details', () => {
  it('saves valid answers and reports an invalid one without saving it', async () => {
    getLeadApplication.mockResolvedValue(emptyApplication);
    const out = await call('save_application_details', {
      display_name: 'Saad',
      iban: 'SA00 0000 0000 0000 0000 0000',
      date_of_birth: '2015-01-01',
    });
    expect(out.saved_fields).toEqual(['display_name']);
    expect(out.invalid).toEqual({ iban: 'iban_invalid', date_of_birth: 'dob_underage' });
    const [, patch] = saveApplicationDetails.mock.calls[0];
    expect(patch).toEqual({ draft: { displayName: 'Saad' } });
    expect(maskInConversation).not.toHaveBeenCalled();
  });

  it('masks an ID number and IBAN in the thread once they are saved, and never echoes them', async () => {
    getLeadApplication.mockResolvedValue(emptyApplication);
    const raw = await runTool(
      'save_application_details',
      { identity_number: '١٢٣٤٥٦٧٨٩٠', iban: 'sa03 8000 0000 6080 1016 7519' },
      ctx,
    );
    const [, patch] = saveApplicationDetails.mock.calls[0];
    expect(patch).toEqual({ identityNumber: '1234567890', iban: 'SA0380000000608010167519' });
    expect(maskInConversation).toHaveBeenCalledWith('c-1', [
      '1234567890',
      'SA0380000000608010167519',
    ]);
    expect(raw.result).not.toContain('1234567890');
    expect(raw.result).not.toContain('SA0380000000608010167519');
  });

  it('saves nothing when nothing valid was given', async () => {
    getLeadApplication.mockResolvedValue(emptyApplication);
    const out = await call('save_application_details', { identity_number: '12345' });
    expect(out.invalid).toEqual({ identity_number: 'identity_invalid' });
    expect(saveApplicationDetails).not.toHaveBeenCalled();
  });
});

describe('attach_application_document', () => {
  it('stores the file under the applicant’s own account and records it', async () => {
    getLeadApplication.mockResolvedValue(emptyApplication);
    intakeDocument.mockResolvedValue({
      ok: true,
      document: DOC('national_id'),
      extraFilesDiscarded: 1,
    });
    const out = await call('attach_application_document', { document_type: 'national_id' });
    expect(intakeDocument).toHaveBeenCalledWith({
      conversationId: 'c-1',
      userId: 'user-1',
      type: 'national_id',
    });
    expect(setLeadDocument).toHaveBeenCalled();
    expect(out.stored).toBe(true);
    expect(out.extra_files_discarded).toBe(1);
  });

  it('refuses a document that is not part of this applicant type', async () => {
    getLeadApplication.mockResolvedValue(emptyApplication);
    const out = await call('attach_application_document', { document_type: 'cr_certificate' });
    expect(out.error).toBe('document_not_applicable');
    expect(intakeDocument).not.toHaveBeenCalled();
  });

  it('passes on why a file was not stored', async () => {
    getLeadApplication.mockResolvedValue(emptyApplication);
    intakeDocument.mockResolvedValue({ ok: false, reason: 'size' });
    expect(
      (await call('attach_application_document', { document_type: 'national_id' })).error,
    ).toBe('document_size');
    expect(setLeadDocument).not.toHaveBeenCalled();
  });
});

describe('submit_host_application', () => {
  const submit = (context: ToolContext = ctx) =>
    call('submit_host_application', { confirmation_quote: 'I agree' }, context);

  it('refuses an incomplete application', async () => {
    getLeadApplication.mockResolvedValue({
      ...completeApplication,
      documents: [DOC('national_id')],
    });
    lastOutbound = CONSENT;
    const out = await submit();
    expect(out.error).toBe('incomplete');
    expect(persistApplication).not.toHaveBeenCalled();
  });

  it('refuses when the consent statement was not the last thing sent', async () => {
    getLeadApplication.mockResolvedValue(completeApplication);
    lastOutbound = 'Everything is in. Shall I submit it?';
    const out = await submit();
    expect(out.error).toBe('consent_not_shown');
    expect(out.consent_statement).toBe(CONSENT);
    expect(persistApplication).not.toHaveBeenCalled();
  });

  it('refuses when the applicant’s reply does not carry the confirmation', async () => {
    getLeadApplication.mockResolvedValue(completeApplication);
    lastOutbound = `Please read and reply "I agree": ${CONSENT}`;
    const out = await submit({ ...ctx, lastInbound: 'what happens to my documents?' });
    expect(out.error).toBe('confirmation_missing');
    expect(persistApplication).not.toHaveBeenCalled();
  });

  it('files through the shared core, then erases the draft and tells the team', async () => {
    getLeadApplication.mockResolvedValue(completeApplication);
    lastOutbound = `Please read and reply "I agree": ${CONSENT}`;
    const out = await submit();
    expect(out.submitted).toBe(true);
    expect(persistApplication).toHaveBeenCalledTimes(1);
    const [filed] = persistApplication.mock.calls[0] as unknown as [
      {
        userId: string;
        contactPhone: string;
        input: { identityNumber: string; locale: string };
        documents: Array<{ type: string }>;
      },
    ];
    expect(filed.userId).toBe('user-1');
    expect(filed.contactPhone).toBe('+966500000001');
    expect(filed.input.identityNumber).toBe('1234567890');
    expect(filed.documents.map((d) => d.type)).toEqual(['national_id', 'iban_letter']);
    expect(markLeadSubmitted).toHaveBeenCalledWith(
      'lead-1',
      expect.objectContaining({ applicationId: 'app-1', termsMessageId: 'm-1' }),
    );
    expect(announceSubmission).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-1', firstSubmission: true }),
    );
  });

  it('never files for a just-declined applicant', async () => {
    getLeadApplication.mockResolvedValue(completeApplication);
    loadExistingApplication.mockResolvedValue({
      id: 'app-0',
      status: 'rejected',
      reviewedAt: new Date(),
      documents: [],
    });
    lastOutbound = CONSENT;
    expect((await submit()).error).toBe('cooldown');
    expect(persistApplication).not.toHaveBeenCalled();
  });
});
