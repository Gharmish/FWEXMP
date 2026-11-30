import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { emailDateTime } from './booking-email-datetime';

// 2026-12-12 15:00 in Riyadh (+03:00).
const instant = new Date('2026-12-12T12:00:00Z');

describe('emailDateTime', () => {
  it('joins date and time with the Arabic comma in Arabic', () => {
    const value = emailDateTime(instant, 'ar');
    expect(value).toContain('، ');
    expect(value).not.toContain(', ');
  });

  it('joins date and time with a Latin comma in English', () => {
    expect(emailDateTime(instant, 'en')).toBe('December 12, 2026, 3:00 PM');
  });

  // Every guest email that shows a date and a time on one line must go
  // through the helper; an inline `${date}, ${time}` puts a Latin comma
  // into the Arabic email.
  it('no booking email joins a date and a time inline', () => {
    const dir = __dirname;
    const offenders = readdirSync(dir)
      .filter((f) => /^booking-email.*\.ts$/.test(f) && !f.endsWith('.test.ts'))
      .filter((f) => /\}, \$\{formatTime\(/.test(readFileSync(join(dir, f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});
