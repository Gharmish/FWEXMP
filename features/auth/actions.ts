'use server';

import { cookies } from 'next/headers';
import { ADMIN_MFA_COOKIE } from '@/features/auth/lib/admin-mfa';
import { revalidatePath } from 'next/cache';
import { hasSupabaseAuth, stubAuthAllowed } from '@/lib/env';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { redirect } from '@/lib/i18n';
import { reportError } from '@/lib/log';
import {
  requestOtpSchema,
  verifyOtpSchema,
  requestEmailOtpSchema,
  verifyEmailOtpSchema,
} from '@/features/auth/schemas';
import {
  STUB_OTP,
  STUB_SESSION_COOKIE,
  STUB_SESSION_MAX_AGE_SECONDS,
  stubEmailCookieValue,
} from '@/features/auth/lib/stub-session';
import { LAST_BOOKING_COOKIE } from '@/features/account/cookie';
import {
  OTP_COOLDOWN_COOKIE,
  OTP_COOLDOWN_SECONDS,
  cooldownRemainingSeconds,
} from '@/features/auth/lib/otp-cooldown';
import {
  authClientIp,
  otpSendAllowed,
  otpVerifyAllowed,
  recordOtpSend,
  recordOtpVerifyFailure,
} from '@/features/auth/lib/throttle';
import { isInvalidOtpError } from '@/features/auth/lib/otp-error';
import { scrubPlantedPassword } from '@/features/auth/lib/password-scrub';

/**
 * Sign-in flow. Two server actions, one per form step.
 *
 * Step 1: `requestOtp` — validate the phone, ask Supabase (or the
 *   stub) to send a 6-digit code, return state that drives the OTP
 *   form. No redirect: the same page swaps from phone step to OTP
 *   step based on `state.stage`.
 *
 * Step 2: `verifyOtp` — validate the code, swap it for a session,
 *   redirect to `next`. On failure, return state so the OTP input
 *   re-renders with an error.
 *
 * Step 3 (separate): `signOut` — clear the session, send the user
 *   to the localised home page.
 *
 * Error shapes mirror the booking form pattern: a discriminated
 * `success: false` object with optional `fields` and `message`. The
 * success path on `verifyOtp` throws `redirect()` before returning,
 * so observable state is always failure.
 */

export type AuthFieldName = 'phone' | 'email' | 'code';
export type AuthMethod = 'phone' | 'email';

interface AuthFailure {
  success: false;
  stage: 'phone' | 'code';
  /** Which identifier the user is signing in with. */
  method: AuthMethod;
  message?: 'validation' | 'rate_limited' | 'invalid_code' | 'expired' | 'server';
  fields?: Partial<Record<AuthFieldName, string>>;
  /** Echoed back so the form can preserve the entered identifier across the step transition. */
  phone?: string;
  email?: string;
}

export type RequestOtpState =
  | AuthFailure
  | { success: true; stage: 'code'; method: AuthMethod; phone?: string; email?: string };
export type VerifyOtpState = AuthFailure;

function methodFrom(formData: FormData): AuthMethod {
  return formValue(formData, 'method') === 'email' ? 'email' : 'phone';
}

function formValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value : '';
}

// ---------- step 1: request OTP ----------

/**
 * App-layer send cooldown (30s per browser). Supabase's provider rate
 * limits stay the real backstop; this stops double-clicks and naive
 * scripted abuse before they reach the provider at all.
 */
async function otpCooldownActive(): Promise<boolean> {
  const store = await cookies();
  return cooldownRemainingSeconds(store.get(OTP_COOLDOWN_COOKIE)?.value, Date.now()) > 0;
}

async function stampOtpCooldown(): Promise<void> {
  const store = await cookies();
  store.set(OTP_COOLDOWN_COOKIE, String(Date.now()), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: OTP_COOLDOWN_SECONDS,
  });
}

export async function requestOtp(
  _previous: RequestOtpState,
  formData: FormData,
): Promise<RequestOtpState> {
  const method = methodFrom(formData);

  // ----- email branch (BRIEF §5; no paid SMS provider needed) -----
  if (method === 'email') {
    const parsed = requestEmailOtpSchema.safeParse({
      email: formValue(formData, 'email'),
      locale: formValue(formData, 'locale'),
      next: formValue(formData, 'next') || '/',
    });
    if (!parsed.success) {
      return {
        success: false,
        stage: 'phone',
        method,
        message: 'validation',
        fields: { email: 'invalid_email' },
        email: formValue(formData, 'email'),
      };
    }
    const { email } = parsed.data;

    if (await otpCooldownActive()) {
      return { success: false, stage: 'phone', method, message: 'rate_limited', email };
    }

    if (stubAuthAllowed()) {
      reportError(new Error(`[auth:stub] OTP requested for ${email} — use ${STUB_OTP}`), {
        surface: 'auth:stub:requestOtp',
        email,
      });
      await stampOtpCooldown();
      return { success: true, stage: 'code', method, email };
    }

    // Server-side send throttle — the cooldown cookie above is advisory
    // (an attacker just doesn't return it). Recorded BEFORE the provider
    // call so failed sends count as attempts too.
    const ip = await authClientIp();
    if (!(await otpSendAllowed(email, ip))) {
      return { success: false, stage: 'phone', method, message: 'rate_limited', email };
    }
    await recordOtpSend(email, ip);

    try {
      const supabase = await getSupabaseServerClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true },
      });
      if (error) {
        reportError(error, {
          surface: 'auth:requestOtp:supabaseError',
          email,
          status: error.status,
          code: error.code,
          name: error.name,
        });
        const message: AuthFailure['message'] = error.status === 429 ? 'rate_limited' : 'server';
        return { success: false, stage: 'phone', method, message, email };
      }
    } catch (error) {
      reportError(error, { surface: 'auth:requestOtp', email });
      return { success: false, stage: 'phone', method, message: 'server', email };
    }
    await stampOtpCooldown();
    return { success: true, stage: 'code', method, email };
  }

  // ----- phone branch (default) -----
  const parsed = requestOtpSchema.safeParse({
    phone: formValue(formData, 'phone'),
    locale: formValue(formData, 'locale'),
    next: formValue(formData, 'next') || '/',
  });

  if (!parsed.success) {
    const fields: AuthFailure['fields'] = {};
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === 'phone') fields.phone = 'invalid_phone';
    }
    return {
      success: false,
      stage: 'phone',
      method,
      message: 'validation',
      fields,
      phone: formValue(formData, 'phone'),
    };
  }

  const { phone } = parsed.data;

  if (await otpCooldownActive()) {
    return { success: false, stage: 'phone', method, message: 'rate_limited', phone };
  }

  if (stubAuthAllowed()) {
    // Stub path: pretend we sent an SMS. The verify step accepts
    // STUB_OTP. We deliberately leave a console trace via reportError
    // so anyone driving the flow can see the code that "would have"
    // been sent.
    reportError(new Error(`[auth:stub] OTP requested for ${phone} — use ${STUB_OTP}`), {
      surface: 'auth:stub:requestOtp',
      phone,
    });
    await stampOtpCooldown();
    return { success: true, stage: 'code', method, phone };
  }

  // Server-side send throttle — same rationale as the email branch, and
  // doubly important here: every send is a paid SMS once a provider is live.
  const ip = await authClientIp();
  if (!(await otpSendAllowed(phone, ip))) {
    return { success: false, stage: 'phone', method, message: 'rate_limited', phone };
  }
  await recordOtpSend(phone, ip);

  try {
    const supabase = await getSupabaseServerClient();
    // WhatsApp, not SMS: KSA SMS needs a CITC-registered sender ID
    // (weeks of paperwork); the registered Gharmish WhatsApp sender
    // works today via Twilio Verify. Runbook: docs/auth-phone/.
    const { error } = await supabase.auth.signInWithOtp({
      phone,
      options: { channel: 'whatsapp' },
    });
    if (error) {
      // Log the underlying reason so dev mode actually tells you what
      // went wrong (the client only sees a generic 'server' code).
      // Common gotcha: a fresh Supabase project has no SMS provider
      // configured — `error_code: phone_provider_disabled`.
      reportError(error, {
        surface: 'auth:requestOtp:supabaseError',
        phone,
        status: error.status,
        code: error.code,
        name: error.name,
      });
      // Supabase returns a friendly status code for rate limiting; surface
      // it so the UI can show the right copy.
      const message: AuthFailure['message'] = error.status === 429 ? 'rate_limited' : 'server';
      return { success: false, stage: 'phone', method, message, phone };
    }
  } catch (error) {
    reportError(error, { surface: 'auth:requestOtp', phone });
    return { success: false, stage: 'phone', method, message: 'server', phone };
  }

  await stampOtpCooldown();
  return { success: true, stage: 'code', method, phone };
}

// ---------- step 2: verify OTP ----------

export async function verifyOtp(
  _previous: VerifyOtpState,
  formData: FormData,
): Promise<VerifyOtpState> {
  const method = methodFrom(formData);

  // ----- email branch -----
  if (method === 'email') {
    const parsed = verifyEmailOtpSchema.safeParse({
      email: formValue(formData, 'email'),
      code: formValue(formData, 'code'),
      locale: formValue(formData, 'locale'),
      next: formValue(formData, 'next') || '/',
    });
    if (!parsed.success) {
      const fields: AuthFailure['fields'] = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'code') fields.code = 'invalid_code';
        if (issue.path[0] === 'email') fields.email = 'invalid_email';
      }
      return {
        success: false,
        stage: 'code',
        method,
        message: 'validation',
        fields,
        email: formValue(formData, 'email'),
      };
    }
    const { email, code, locale, next } = parsed.data;

    if (stubAuthAllowed()) {
      if (code !== STUB_OTP) {
        return {
          success: false,
          stage: 'code',
          method,
          message: 'invalid_code',
          fields: { code: 'invalid_code' },
          email,
        };
      }
      const store = await cookies();
      store.set(STUB_SESSION_COOKIE, stubEmailCookieValue(email), {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: STUB_SESSION_MAX_AGE_SECONDS,
      });
      revalidatePath('/[locale]', 'layout');
      redirect({ href: next, locale });
    }

    // Brute-force guard: too many wrong codes for this email → refuse
    // further attempts for the window, regardless of what Supabase allows.
    const ip = await authClientIp();
    if (!(await otpVerifyAllowed(email, ip))) {
      return { success: false, stage: 'code', method, message: 'rate_limited', email };
    }

    try {
      const supabase = await getSupabaseServerClient();
      const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error || !data.session) {
        // 403 `otp_expired` is what the live server answers for a wrong
        // code (features/auth/lib/otp-error.ts) — it must count as a
        // guess, or the throttle never fires and the guest is told the
        // server broke.
        const message: AuthFailure['message'] = isInvalidOtpError(error)
          ? 'invalid_code'
          : 'server';
        if (message === 'invalid_code') {
          await recordOtpVerifyFailure(email, ip);
        }
        return {
          success: false,
          stage: 'code',
          method,
          message,
          fields: message === 'invalid_code' ? { code: 'invalid_code' } : undefined,
          email,
        };
      }
      // The address is proven: retire any password planted on the
      // account before its owner arrived (never throws, never blocks).
      if (data.user) await scrubPlantedPassword(supabase, data.user);
    } catch (error) {
      reportError(error, { surface: 'auth:verifyOtp', email });
      return { success: false, stage: 'code', method, message: 'server', email };
    }

    revalidatePath('/[locale]', 'layout');
    redirect({ href: next, locale });
  }

  // ----- phone branch (default) -----
  const parsed = verifyOtpSchema.safeParse({
    phone: formValue(formData, 'phone'),
    code: formValue(formData, 'code'),
    locale: formValue(formData, 'locale'),
    next: formValue(formData, 'next') || '/',
  });

  if (!parsed.success) {
    const fields: AuthFailure['fields'] = {};
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === 'code') fields.code = 'invalid_code';
      if (issue.path[0] === 'phone') fields.phone = 'invalid_phone';
    }
    return {
      success: false,
      stage: 'code',
      method,
      message: 'validation',
      fields,
      phone: formValue(formData, 'phone'),
    };
  }

  const { phone, code, locale, next } = parsed.data;

  if (stubAuthAllowed()) {
    if (code !== STUB_OTP) {
      return {
        success: false,
        stage: 'code',
        method,
        message: 'invalid_code',
        fields: { code: 'invalid_code' },
        phone,
      };
    }
    // Mint a stub session: the phone is the cookie value, the stub
    // user id is derived from it deterministically (see stub-session.ts).
    const store = await cookies();
    store.set(STUB_SESSION_COOKIE, phone, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: STUB_SESSION_MAX_AGE_SECONDS,
    });
    revalidatePath('/[locale]', 'layout');
    redirect({ href: next, locale });
  }

  // Brute-force guard — same as the email branch.
  const ip = await authClientIp();
  if (!(await otpVerifyAllowed(phone, ip))) {
    return { success: false, stage: 'code', method, message: 'rate_limited', phone };
  }

  try {
    const supabase = await getSupabaseServerClient();
    const { data, error } = await supabase.auth.verifyOtp({ phone, token: code, type: 'sms' });
    if (error || !data.session) {
      const message: AuthFailure['message'] = isInvalidOtpError(error) ? 'invalid_code' : 'server';
      if (message === 'invalid_code') {
        await recordOtpVerifyFailure(phone, ip);
      }
      return {
        success: false,
        stage: 'code',
        method,
        message,
        fields: message === 'invalid_code' ? { code: 'invalid_code' } : undefined,
        phone,
      };
    }
    // Same as the email branch: the number is proven, so a password
    // planted on it beforehand is retired now.
    if (data.user) await scrubPlantedPassword(supabase, data.user);
  } catch (error) {
    reportError(error, { surface: 'auth:verifyOtp', phone });
    return { success: false, stage: 'code', method, message: 'server', phone };
  }

  revalidatePath('/[locale]', 'layout');
  redirect({ href: next, locale });
}

// ---------- sign out ----------

/**
 * Sign out and redirect to the localised home. Form-level action —
 * the nav renders a tiny `<form action={signOut}>` so this needs no
 * client JS at all.
 */
export async function signOut(formData: FormData): Promise<void> {
  const locale = (formValue(formData, 'locale') === 'ar' ? 'ar' : 'en') as 'ar' | 'en';

  if (hasSupabaseAuth()) {
    try {
      const supabase = await getSupabaseServerClient();
      await supabase.auth.signOut();
    } catch (error) {
      reportError(error, { surface: 'auth:signOut' });
      // fall through to the cookie clear below
    }
  }

  // Always clear the stub cookie — both because we may be in stub
  // mode, and as a safety net if Supabase's own cookies didn't all
  // get cleared (e.g. partial signOut error).
  const store = await cookies();
  store.delete(STUB_SESSION_COOKIE);
  // The admin second-factor proof is bound to the session it was issued
  // for; it must not outlive a sign-out (2026-09 engineering audit SEC-03).
  store.delete(ADMIN_MFA_COOKIE);
  // The last-booking cookie is written for signed-in bookings too and
  // lasts 90 days; left behind, it let the next person on a shared
  // device open, cancel and redirect the refund of this account's last
  // booking from /me (#180, 2026-10-30). A sign-out ends that proof.
  store.delete(LAST_BOOKING_COOKIE);

  revalidatePath('/[locale]', 'layout');
  redirect({ href: '/', locale });
}
