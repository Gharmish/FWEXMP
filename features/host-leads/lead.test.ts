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
});
