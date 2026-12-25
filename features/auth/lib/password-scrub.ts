import 'server-only';

import { randomBytes } from 'node:crypto';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { getSupabaseServiceAuthAdmin } from '@/lib/supabase/server';
import { reportError } from '@/lib/log';

/**
 * Nobody signs in to Gharmish with a password, but Supabase Auth keeps
 * one on every account and lets anyone holding the public key sign a
 * phone or email up with a password of their choosing. That password
 * survives the real owner's first one-time-code sign-in, after which it
 * opens their account (2026-12-25 scan).
 *
 * So the first time someone PROVES an identifier to us, the password is
 * overwritten with random bytes nobody keeps, and the account is marked.
 * The marker lives in `app_metadata`, which only the service role can
 * write — a planted account cannot arrive pre-marked.
 */
export const PASSWORD_RESET_MARKER = 'pw_reset';

/** 68 characters, all four character classes, under bcrypt's 72-byte limit. */
export function unguessablePassword(): string {
  return `${randomBytes(48).toString('base64url')}aA1!`;
}

export function passwordAlreadyReset(user: Pick<User, 'app_metadata'>): boolean {
  return Boolean(user.app_metadata?.[PASSWORD_RESET_MARKER]);
}

export function passwordResetMarker(now: Date = new Date()): Record<string, string> {
  return { [PASSWORD_RESET_MARKER]: now.toISOString() };
}

export type PasswordScrubOutcome = 'already_done' | 'done' | 'unavailable' | 'failed';

/**
 * Called right after a successful one-time-code verify, with the client
 * that holds the fresh session. Best-effort and never throws: a failure
 * is reported and the sign-in carries on (password sessions are refused
 * in `getSession` either way).
 *
 * The password is changed through the USER's own session on purpose:
 * Supabase then signs out every OTHER session of the account and keeps
 * this one. The same change through the admin API ends this one too.
 */
export async function scrubPlantedPassword(
  supabase: { auth: Pick<SupabaseClient['auth'], 'updateUser'> },
  user: Pick<User, 'id' | 'app_metadata'>,
): Promise<PasswordScrubOutcome> {
  try {
    if (passwordAlreadyReset(user)) return 'already_done';
    // No service key, no marker — and without the marker this would run
    // (and sign the person's other devices out) on every sign-in.
    const admin = getSupabaseServiceAuthAdmin();
    if (!admin) return 'unavailable';

    const changed = await supabase.auth.updateUser({ password: unguessablePassword() });
    if (changed.error) {
      reportError(changed.error, { surface: 'auth:passwordScrub:update', userId: user.id });
      return 'failed';
    }
    const marked = await admin.updateUserById(user.id, { app_metadata: passwordResetMarker() });
    if (marked.error) {
      // The password is already gone; an unmarked account is simply
      // scrubbed once more at its next sign-in.
      reportError(marked.error, { surface: 'auth:passwordScrub:mark', userId: user.id });
      return 'failed';
    }
    return 'done';
  } catch (error) {
    reportError(error, { surface: 'auth:passwordScrub', userId: user.id });
    return 'failed';
  }
}
