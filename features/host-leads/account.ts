import 'server-only';

import { desc, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { hostApplications } from '@/db/schema';
import { reportError } from '@/lib/log';
import { getSupabaseServiceAuthAdmin } from '@/lib/supabase/server';
import {
  passwordAlreadyReset,
  passwordResetMarker,
  unguessablePassword,
} from '@/features/auth/lib/password-scrub';

/**
 * The Gharmish account behind a WhatsApp number (2026-12 host recruiter).
 *
 * `host_applications.user_id` is a Supabase auth id, and the web form
 * gets one from a phone-OTP sign-in. An applicant in the chat has no
 * session, but the proof is the same: the sign-in code is delivered to
 * that WhatsApp number, and an inbound message that passed Twilio's
 * signature check came from it. So the account for the number is found
 * or created here, and when the host later signs in on the web with the
 * same phone they land on the account that holds their application.
 *
 * ONLY call this with the address of a signature-verified inbound
 * message. It must never see a number a person typed.
 */

export type AccountResult =
  | { ok: true; userId: string; created: boolean }
  | { ok: false; reason: 'unavailable' | 'failed' };

/** Accounts scanned when the number is registered but has no application yet. */
const LIST_PAGE_SIZE = 1000;
const LIST_MAX_PAGES = 20;

const digitsOf = (phone: string) => phone.replace(/\D/g, '');

/**
 * The account that already filed an application from this number.
 * `contact_phone` is written from the applicant's verified session
 * phone (web) or from this module (WhatsApp), never from a form field —
 * unlike `guests.phone`, which is typed at checkout and so is NOT used
 * as a link here: it would let one account claim another person's
 * number.
 */
async function accountFromApplication(phone: string): Promise<string | null> {
  const [row] = await db
    .select({ userId: hostApplications.userId })
    .from(hostApplications)
    .where(eq(hostApplications.contactPhone, phone))
    .orderBy(desc(hostApplications.createdAt))
    .limit(1);
  return row?.userId ?? null;
}

function isPhoneTaken(error: { code?: string; message?: string }): boolean {
  return error.code === 'phone_exists' || /already (been )?registered/i.test(error.message ?? '');
}

/**
 * Find or create the auth account for a canonical E.164 phone.
 *
 * The auth API has no lookup by phone, and the app's database role has
 * no access to the auth schema. So: create first; when the number is
 * already registered (a returning guest, say), page through the account
 * list for it. That scan is bounded and only runs on that one branch.
 */
export async function findOrCreateAccountForPhone(phone: string): Promise<AccountResult> {
  try {
    const known = await accountFromApplication(phone);
    if (known) return { ok: true, userId: known, created: false };

    const admin = getSupabaseServiceAuthAdmin();
    if (!admin) return { ok: false, reason: 'unavailable' };

    // Created by us, so no password was ever planted: mark it up front
    // and the first web sign-in has nothing to retire.
    const created = await admin.createUser({
      phone,
      phone_confirm: true,
      app_metadata: passwordResetMarker(),
    });
    if (created.data.user) return { ok: true, userId: created.data.user.id, created: true };
    if (!created.error || !isPhoneTaken(created.error)) {
      reportError(created.error ?? new Error('createUser returned no user'), {
        surface: 'host-leads:account:create',
      });
      return { ok: false, reason: 'failed' };
    }

    const wanted = digitsOf(phone);
    for (let page = 1; page <= LIST_MAX_PAGES; page += 1) {
      const listed = await admin.listUsers({ page, perPage: LIST_PAGE_SIZE });
      if (listed.error) {
        reportError(listed.error, { surface: 'host-leads:account:list' });
        return { ok: false, reason: 'failed' };
      }
      const match = listed.data.users.find((u) => u.phone && digitsOf(u.phone) === wanted);
      if (match) {
        // An account this number never proved to us may have been signed
        // up by someone else, with a password they still hold; filing ID
        // documents and an IBAN under it would hand them over at the
        // owner's first sign-in (2026-12-25 scan). The inbound message is
        // the proof of the number, so retire that password, confirm the
        // phone and mark the account before binding — or do not bind.
        // (An admin password change also ends the account's web sessions:
        // a returning guest signs in again, once.)
        if (!passwordAlreadyReset(match)) {
          const secured = await admin.updateUserById(match.id, {
            password: unguessablePassword(),
            phone_confirm: true,
            app_metadata: passwordResetMarker(),
          });
          if (secured.error) {
            reportError(secured.error, { surface: 'host-leads:account:secure' });
            return { ok: false, reason: 'failed' };
          }
        }
        return { ok: true, userId: match.id, created: false };
      }
      if (listed.data.users.length < LIST_PAGE_SIZE) break;
    }
    reportError(new Error('registered phone not found in the account list'), {
      surface: 'host-leads:account:list',
    });
    return { ok: false, reason: 'failed' };
  } catch (error) {
    reportError(error, { surface: 'host-leads:account' });
    return { ok: false, reason: 'failed' };
  }
}
