/**
 * How a Supabase session was obtained, read from its access token.
 *
 * The app signs people in by one-time code only. Supabase Auth also
 * accepts a password sign-up for any phone or email from anyone holding
 * the public key, and a password planted that way survives the real
 * owner's first code sign-in — so a session opened with a password is
 * never one this app issued (2026-12-25 scan).
 *
 * Pure and import-free so it can be unit-tested. The token is decoded,
 * not verified: callers pass a token `auth.getUser()` has just accepted.
 */

/** The sign-in methods recorded in the token's `amr` claim, newest first. */
export function tokenAuthMethods(accessToken: string | null | undefined): string[] {
  if (!accessToken) return [];
  const payload = accessToken.split('.')[1];
  if (!payload) return [];
  try {
    const json: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof json !== 'object' || json === null || !('amr' in json)) return [];
    const amr = json.amr;
    if (!Array.isArray(amr)) return [];
    const methods: string[] = [];
    for (const entry of amr) {
      // Supabase writes `{ method, timestamp }`; RFC 8176 allows bare strings.
      if (typeof entry === 'string') methods.push(entry);
      else if (
        typeof entry === 'object' &&
        entry !== null &&
        'method' in entry &&
        typeof entry.method === 'string'
      ) {
        methods.push(entry.method);
      }
    }
    return methods;
  } catch {
    return [];
  }
}

/**
 * True when the session was opened with a password at any point. A token
 * with no readable `amr` is NOT treated as a password session: refusing
 * on absence would sign everyone out the day the token format changes.
 */
export function isPasswordSession(accessToken: string | null | undefined): boolean {
  return tokenAuthMethods(accessToken).includes('password');
}
