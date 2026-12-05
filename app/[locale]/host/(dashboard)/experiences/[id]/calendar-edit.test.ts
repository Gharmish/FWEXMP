import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// An archived listing is read-only for its host: the calendar must render
// as view-only there, matching setDayAvailability's server-side refusal.
describe('host experience page calendar', () => {
  it('offers calendar edits only while the listing is not archived', () => {
    const source = readFileSync(join(__dirname, 'page.tsx'), 'utf8');
    const section = source.slice(source.indexOf('<ScheduleCalendarSection'));
    const props = section.slice(0, section.indexOf('/>'));
    expect(props).toContain("canEdit={experience.status !== 'archived'}");
  });
});
