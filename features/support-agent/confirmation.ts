/**
 * Matching what a person actually wrote, for the agent's two-step rule.
 * Kept free of imports so every tool module can use it.
 */

/** Case, spacing, punctuation and Arabic diacritics do not count as a difference. */
export function normalizeForMatch(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[ً-ْـ]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * The guest's confirming words must appear in the message that triggered
 * this turn (whitespace/case-insensitive, Arabic diacritics stripped),
 * and that message must be short enough to be an answer rather than a
 * new request. The model cannot confirm on the guest's behalf.
 */
export function confirmationPresent(quote: string, lastInbound: string): boolean {
  const q = normalizeForMatch(quote);
  const m = normalizeForMatch(lastInbound);
  if (!q || q.length < 2 || !m) return false;
  return m.includes(q) && m.length <= 200;
}

/**
 * Was `statement` put in front of the person, word for word, in the
 * message we last sent? A consent only counts for the text it answers.
 */
export function statementShown(statement: string, lastOutbound: string): boolean {
  const wanted = normalizeForMatch(statement);
  return wanted.length > 0 && normalizeForMatch(lastOutbound).includes(wanted);
}
