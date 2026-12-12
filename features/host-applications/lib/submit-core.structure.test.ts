import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * One way to file a host application (2026-12 host recruiter).
 *
 * The web form and the WhatsApp agent authenticate the applicant and
 * receive documents differently, but both must end in `submit-core.ts`:
 * the cooldown, the already-approved refusal, the identity-changed
 * verdict reset, the audit row and the notices live there once. A
 * second writer of `host_applications` would silently skip them.
 */

const ROOT = process.cwd();
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

function sourceFiles(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const path = `${dir}/${name}`;
    if (statSync(join(ROOT, path)).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const CORE = 'features/host-applications/lib/submit-core.ts';
const CALLERS = [
  'features/host-applications/actions.ts',
  'features/support-agent/tools-host-application.ts',
];

describe('host application submit path', () => {
  it.each(CALLERS)('%s files through the shared core', (path) => {
    const source = read(path);
    expect(source).toContain("from '@/features/host-applications/lib/submit-core'");
    expect(source).toMatch(/\bpersistApplication\(/);
    expect(source).toMatch(/\bresubmissionBlock\(/);
    expect(source).toMatch(/\bannounceSubmission\(/);
    // ...and does not write the tables itself.
    expect(source).not.toMatch(/insert\(hostApplication/);
    expect(source).not.toMatch(/update\(hostApplication/);
  });

  it('nothing but the core inserts an application', () => {
    const writers = ['features', 'app', 'lib']
      .flatMap(sourceFiles)
      .filter((path) => /insert\(hostApplications\)/.test(read(path)));
    expect(writers).toEqual([CORE]);
  });
});
