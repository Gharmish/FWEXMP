import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db: {} }));

import { stageAfterSave } from './lead';

describe('stageAfterSave', () => {
  it('keeps a lead new until both what and where are known', () => {
    expect(stageAfterSave('new', { activity: null, city: null })).toBe('new');
    expect(stageAfterSave('new', { activity: 'Coffee farm visit', city: null })).toBe('new');
    expect(stageAfterSave('new', { activity: null, city: 'Abha' })).toBe('new');
  });

  it('qualifies a new lead once what and where are known', () => {
    expect(stageAfterSave('new', { activity: 'Coffee farm visit', city: 'Abha' })).toBe(
      'qualified',
    );
  });

  it.each(['qualified', 'applying', 'submitted', 'approved', 'lost'] as const)(
    'never moves a %s lead',
    (stage) => {
      expect(stageAfterSave(stage, { activity: 'x', city: 'y' })).toBe(stage);
      expect(stageAfterSave(stage, { activity: null, city: null })).toBe(stage);
    },
  );

  it('closes a new or qualified lead whose owner says they are not interested', () => {
    expect(stageAfterSave('new', { activity: null, city: null }, true)).toBe('lost');
    expect(stageAfterSave('qualified', { activity: 'x', city: 'y' }, true)).toBe('lost');
    // Knowing what and where never outranks the person saying no.
    expect(stageAfterSave('new', { activity: 'x', city: 'y' }, true)).toBe('lost');
  });

  it.each(['applying', 'submitted', 'approved', 'lost'] as const)(
    'leaves a %s lead where it is when they say so — only the follow-ups stop',
    (stage) => {
      expect(stageAfterSave(stage, { activity: 'x', city: 'y' }, true)).toBe(stage);
    },
  );
});
