import { describe, expect, it } from 'vitest';
import { saveHostLeadSchema } from './schemas';

describe('saveHostLeadSchema', () => {
  it('accepts an empty call and a partial one', () => {
    expect(saveHostLeadSchema.parse({})).toEqual({});
    expect(saveHostLeadSchema.parse({ city: ' Abha ' })).toEqual({ city: 'Abha' });
  });

  it('reads a blank string as "not said yet"', () => {
    expect(saveHostLeadSchema.parse({ name: '  ', activity: '' })).toEqual({});
  });

  it('refuses over-long values and unknown applicant types', () => {
    expect(saveHostLeadSchema.safeParse({ name: 'x'.repeat(81) }).success).toBe(false);
    expect(saveHostLeadSchema.safeParse({ activity: 'x'.repeat(301) }).success).toBe(false);
    expect(saveHostLeadSchema.safeParse({ applicant_type: 'charity' }).success).toBe(false);
  });
});
