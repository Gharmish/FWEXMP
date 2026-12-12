import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import ar from '@/messages/ar.json';
import { icuArgs } from '@/test/icu';
import { HOSTING_KNOWLEDGE_KEYS, hostingFacts, hostingKnowledgeValues } from './knowledge-hosting';

/**
 * The agent recites `hosting.*` to prospective hosts with one values
 * object. A key that is gone from a catalog, or a placeholder the values
 * omit, puts a raw key or a formatting error in the model's prompt — the
 * same failure knowledge-faq.test.ts guards for the FAQ.
 */

function lookup(catalog: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        node !== null && typeof node === 'object'
          ? (node as Record<string, unknown>)[part]
          : undefined,
      catalog,
    );
}

const provided = new Set(Object.keys(hostingKnowledgeValues(1500)));

describe('support-agent hosting knowledge', () => {
  it.each([
    ['en', en.hosting],
    ['ar', ar.hosting],
  ] as const)('%s: every recited key exists and gets its arguments', (_, hosting) => {
    const problems: string[] = [];
    for (const key of HOSTING_KNOWLEDGE_KEYS) {
      const message = lookup(hosting, key);
      if (typeof message !== 'string') {
        problems.push(`hosting.${key}: missing`);
        continue;
      }
      for (const arg of icuArgs(message)) {
        if (!provided.has(arg)) problems.push(`hosting.${key}: {${arg}}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('states the live commission rate, not a fixed one', () => {
    const at15 = hostingFacts({ commissionBps: 1500, siteUrl: 'https://example.test' }).join('\n');
    const at12 = hostingFacts({ commissionBps: 1250, siteUrl: 'https://example.test' }).join('\n');
    expect(at15).toContain('keeps 15% of each booking');
    expect(at12).toContain('keeps 12.5% of each booking');
  });

  it('lists the documents the application form itself requires', () => {
    const facts = hostingFacts({ commissionBps: 1500, siteUrl: 'https://example.test' });
    const individual = facts.find((line) => line.startsWith('- Documents, individual'));
    const company = facts.find((line) => line.startsWith('- Documents, company'));
    expect(individual).toContain('required — national ID or Iqama; IBAN letter from the bank');
    expect(individual).toContain('Optional — Ministry of Tourism freelance permit');
    expect(company).toContain('; tourism licence; ');
    expect(company).toContain('commercial registration certificate');
    expect(company).toContain("the authorised signatory's ID");
    expect(company).toContain('Optional — VAT registration certificate');
  });

  it('never promises insurance or a review time', () => {
    const facts = hostingFacts({ commissionBps: 1500, siteUrl: 'https://example.test' }).join('\n');
    expect(facts).toContain('does not provide insurance');
    expect(facts).toContain('no review time is promised');
  });
});
