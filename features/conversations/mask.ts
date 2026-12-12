import 'server-only';

import { desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { conversationMessages } from '@/db/schema';
import { reportError } from '@/lib/log';

/**
 * Masking identity and bank numbers in a stored thread (2026-12 host
 * recruiter). An applicant types their ID number and IBAN into the
 * chat; the application stores both encrypted, so a readable copy in
 * `conversation_messages` (kept 12 months, shown in /admin/support)
 * would undo that. Once a value is saved, every message that carries it
 * keeps only its last four characters.
 */

/** Each digit as typed on a Latin, Arabic-Indic or Persian keyboard. */
const DIGIT_CLASS: Record<string, string> = Object.fromEntries(
  Array.from({ length: 10 }, (_, d) => [
    String(d),
    `[${d}${String.fromCharCode(0x0660 + d)}${String.fromCharCode(0x06f0 + d)}]`,
  ]),
);

/** Characters people put inside a long number: spaces, dashes, dots, NBSP, bidi marks. */
const SEPARATORS = '[\\s\\-.\\u00a0\\u200e\\u200f]*';

function patternFor(value: string): RegExp | null {
  const compact = value.replace(/[^0-9A-Za-z]/g, '');
  // Too short to mask without hitting ordinary words and numbers.
  if (compact.length < 8) return null;
  const parts = [...compact].map(
    (ch) => DIGIT_CLASS[ch] ?? ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  );
  return new RegExp(parts.join(SEPARATORS), 'giu');
}

/** `text` with every occurrence of `value` reduced to its last four characters. */
export function maskValueInText(text: string, value: string): string {
  const pattern = patternFor(value);
  if (!pattern) return text;
  const tail = value.replace(/[^0-9A-Za-z]/g, '').slice(-4);
  return text.replace(pattern, `…${tail}`);
}

/** How far back to look: the answer is in the message that triggered the turn, or just before it. */
const RECENT_MESSAGES = 30;

/**
 * Mask `values` in the conversation's recent messages, inbound and
 * outbound. Best-effort — a failure is reported and never fails the
 * save that called it.
 */
export async function maskInConversation(
  conversationId: string,
  values: readonly string[],
): Promise<void> {
  const wanted = values.filter(Boolean);
  if (wanted.length === 0) return;
  try {
    const rows = await db
      .select({ id: conversationMessages.id, body: conversationMessages.body })
      .from(conversationMessages)
      .where(eq(conversationMessages.conversationId, conversationId))
      .orderBy(desc(conversationMessages.createdAt))
      .limit(RECENT_MESSAGES);
    const changed = rows.flatMap((row) => {
      const masked = wanted.reduce((body, value) => maskValueInText(body, value), row.body);
      return masked === row.body ? [] : [{ id: row.id, body: masked }];
    });
    for (const row of changed) {
      await db
        .update(conversationMessages)
        .set({ body: row.body })
        .where(inArray(conversationMessages.id, [row.id]));
    }
  } catch (error) {
    reportError(error, { surface: 'conversations:mask', conversationId });
  }
}
