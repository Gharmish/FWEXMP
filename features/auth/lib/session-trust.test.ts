import { describe, expect, it } from 'vitest';
import { isPasswordSession, tokenAuthMethods } from './session-trust';

function token(payload: unknown): string {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'HS256', typ: 'JWT' })}.${part(payload)}.signature`;
}

describe('tokenAuthMethods', () => {
  it('reads the methods Supabase records', () => {
    expect(tokenAuthMethods(token({ amr: [{ method: 'otp', timestamp: 1 }] }))).toEqual(['otp']);
    expect(
      tokenAuthMethods(
        token({
          amr: [
            { method: 'otp', timestamp: 2 },
            { method: 'password', timestamp: 1 },
          ],
        }),
      ),
    ).toEqual(['otp', 'password']);
  });

  it('accepts bare-string entries', () => {
    expect(tokenAuthMethods(token({ amr: ['password'] }))).toEqual(['password']);
  });

  it('returns nothing for a missing, malformed or claim-less token', () => {
    expect(tokenAuthMethods(null)).toEqual([]);
    expect(tokenAuthMethods('')).toEqual([]);
    expect(tokenAuthMethods('not-a-jwt')).toEqual([]);
    expect(tokenAuthMethods('a.%%%.c')).toEqual([]);
    expect(tokenAuthMethods(token({ sub: 'u1' }))).toEqual([]);
    expect(tokenAuthMethods(token({ amr: 'password' }))).toEqual([]);
  });
});

describe('isPasswordSession', () => {
  it('flags a session opened with a password, even alongside a later code', () => {
    expect(isPasswordSession(token({ amr: [{ method: 'password', timestamp: 1 }] }))).toBe(true);
    expect(isPasswordSession(token({ amr: [{ method: 'otp' }, { method: 'password' }] }))).toBe(
      true,
    );
  });

  it('passes a code-only session and fails open on an unreadable token', () => {
    expect(isPasswordSession(token({ amr: [{ method: 'otp', timestamp: 1 }] }))).toBe(false);
    expect(isPasswordSession(token({ sub: 'u1' }))).toBe(false);
    expect(isPasswordSession(undefined)).toBe(false);
  });
});
