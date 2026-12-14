/**
 * Version stamp recorded alongside each guest's payment-step consent, so
 * the append-only `terms_accepted` ledger event proves *which* version of
 * the Terms / Privacy / Cancellation documents they agreed to.
 *
 * Bump this (date the documents change) whenever any of those three pages
 * is materially revised — existing consent rows keep their old stamp, so
 * the history stays accurate.
 *
 * MUST match the "Last updated" date displayed on /terms and /privacy —
 * the 2026-08-02 legal audit found the ledger stamping '2026-07-10' while
 * the pages displayed 7 July, so consent evidence referenced a version no
 * user ever saw. Keep the three in lockstep.
 */
//
// 2026-10-11: the Gharmish Credit clause of the Terms changed (credit
// rail actually offered, how to reach the credit) without a bump, so
// acceptances of the 2026-08-02 wording carried over to text the guest
// never saw (#105). Bumped 2026-10-30 to the date of that change;
// lib/legal.test.ts now pins the legal copy to this version.
//
// 2026-11-30: the Terms' Gharmish Credit clause and the Cancellation
// policy told a guest who booked without an account to sign in by
// EMAIL to see their credit. An email sign-in never claims that
// booking's guest row (#57) — the working route is the booking's mobile
// number on the booking device, which the product has said since
// 2026-10-12. The instruction is how a guest reaches their money, so it
// is a material change: bumped (2026-11 UX audit P1-5, owner-approved).
//
// 2026-12-12: the Privacy policy now says host identity details and
// documents can be sent in the WhatsApp chat as well as uploaded on the
// site, and how they are handled there (an automated assistant collects
// the answers but cannot open documents; the messaging provider's copy
// is deleted; ID number and IBAN are masked in the saved conversation).
// A new way personal data is collected is a material change: bumped
// (host recruiter, owner decision 2026-12-12).
export const CURRENT_TERMS_VERSION = '2026-12-12';
