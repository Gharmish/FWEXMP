# Gharmish development plan — 2026-12-01

> Six-week horizon: 2026-12-01 → 2027-01-12. Written by the Development Planner routine, which runs on the 1st and 15th.
> This plan sits above three other routines: the Nightly Bug Hunter (#7), the weekly PM routine (its 11-27 Top 3 is #320, #101 and #402) and the market research (2026-11-26). Defects go to the bug routine; this plan covers improvements only.
> Every number comes from a read-only production query (`gharmish-experiences`), a command run on HEAD `c7677d5`, or the GitHub REST API. All scores are estimates.

## الملخص بالعربية

1. للخطة الثالثة على التوالي لم يُنفَّذ أي بند من بنود «المُصلح اليومي». السبب لم يتغير: سقف الطابور. في طابور المالك ١٥ طلب دمج عالي الخطورة، بينها إصلاحان من فئة P0، ولم يُكتب أي `/approve` منذ ٣١ أكتوبر. لذلك كتب المُصلح «لا شيء لأفعله» سبعة أيام متتالية (٢٤–٣٠ نوفمبر).
2. في المقابل، أنجز المؤسس بنفسه ٦ طلبات دمج من جلساته في Claude Code بين ٢٤ نوفمبر و١ ديسمبر (إعادة تصميم البطاقة ورمز الريال وإصلاحات تدقيق الواجهة)، وبعضها يمس مسارات عالية الخطورة. **إذن الطريق الذي يعمل فعلاً هو جلسات المؤسس.** لهذا يبدأ «الآن» بنص جاهز يلصقه المؤسس في جلسته القادمة لدمج إصلاحَي P0 وتحديث Next.js.
3. «الآن»: إكمال #101 (زر واتساب على سطح المكتب، ونص صادق حين لا توجد مواعيد، وشارة «مواعيد قريباً» على بطاقات الأصليات)، وعدّ نقرات واتساب، وفتح طلبَي الاستضافة العالقين منذ ١٨٨ يوماً، وزر واتساب في صفحة الاستضافة، وتقسيم قائمة الإدارة، وإثبات أن تنبيهات واتساب تصل المؤسس (صفر رسائل منذ الإطلاق).
4. «التالي»: العربية افتراضياً لزوار السعودية (كما ينص BRIEF)، وتعريف وكيل واتساب بالتجارب المتاحة، وصورة حقيقية في روابط المشاركة، ورموز استرداد لحساب الإدارة، وتمكين صاحب البيانات من حقوقه وفق نظام حماية البيانات الشخصية.
5. أهم قرار هذه المرة غير مسبوق: لوحة المضيف تدعو المضيفين إلى «إضافة أيامهم فوراً ودون مراجعة»، أي إلى فتح الحجز بأنفسهم قبل دمج إصلاحَي P0. على المؤسس أن يقول: هل يحق للمضيف فتح أيامه الآن؟

## Carry-over from the previous plan (2026-11-15)

**0 of the 9 Now items and 0 of the 16 Next items were built by the automation, for the third plan running.** One Now item moved anyway: the founder shipped about 70% of #101 in an interactive session (#426). Separately, a Bug Hunter fix (#397) covered the first line of F3.

**Why the Daily Fixer built none of the 🤖 cards:** the cards were specific and labelled correctly, and none needed a decision. The Fixer's budget rule blocked every one of them. The rule: "owner's queue ≥ 8 → at most one PR, only for P0/P1/red main". The queue went from 13 (11-16) to 15 (11-22) and stayed there. The Fixer posted "Nothing to do" on 11-15, 11-21 and every day from 11-24 to 11-30 (#93). F1, the one-line exemption, is still unanswered on #20 and #320.

**What did ship:** 26 PRs merged since 11-15. Thirteen were routine NORMAL fixes merged by the gate, 7 were docs, and **6 came from the founder's own Claude Code sessions** (#426, #461, #462, #463, #464, #475). #461 touches `lib/legal.ts`, the booking confirmation page and admin pages, which are HIGH paths for the gate. The founder works in sessions, not in GitHub comments. This plan is built around that.

| Item (11-15 id)                                                                        | Status                  | Evidence                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Now 1 · F1 improvement slot                                                            | ⛔ No decision          | #20 and #320: 0 owner comments                                                                                                                                                                                                                |
| Now 2 · E4 Honest no-dates + WhatsApp (#101)                                           | 🟡 ~70% (founder, #426) | Shipped: card chip, phone dock with WhatsApp. Missing: a desktop button (dock is `lg:hidden`, `booking-request-form.tsx:211`), the untrue `noDates` copy (`messages/en.json:3212`), the Originals badge (`experience-card.tsx:338`). → Now G2 |
| Now 3 · F2 Track invisible pages (#368)                                                | ⛔ Not started (budget) | `/host/apply` still 0 views ever. Carried to Now, with G3 added                                                                                                                                                                               |
| Now 4 · F3 Approved host → first listing (#369)                                        | 🟡 Partly (#397, 11-18) | Hunter fix linked an approved applicant to the dashboard. The photographer button is not started. → Next X8                                                                                                                                   |
| Now 5 · F4 Coverage floor ratchet (#370)                                               | ⛔ Not started (budget) | Floors still 20/15/15/20 against 44.5% measured. → Next                                                                                                                                                                                       |
| Now 6 · F5 Host share links (#371)                                                     | ⛔ Not started (budget) | → Next                                                                                                                                                                                                                                        |
| Now 7 · E6 Ages on admin queue (#277)                                                  | ⛔ Not started (budget) | Re-scoped by new evidence (both queued items wait on others) → Now G6                                                                                                                                                                         |
| Now 8 · E7 Listing views for hosts (#278)                                              | ⛔ Not started (budget) | → Next                                                                                                                                                                                                                                        |
| Now 9 · E2 SAR 4,810 test-or-real (#279)                                               | ⛔ No verdict           | Unchanged to the riyal. Decision 5                                                                                                                                                                                                            |
| Next X1–X16 (F8, F14, F6, F9, F10, F11, F7, F12, F13, F18, E5, E10, F16, F17, F15, E3) | ⛔ None started         | No branch or PR for any. E10 is still blocked on #257, #268 and #344                                                                                                                                                                          |

## Where we are

### Engineering mix and pipeline

| Measure                    | Value                                                                                                                                                        | Source                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| Non-merge commits, 30 days | 44: `fix` 19 · `docs` 19 · `feat` 5 · `test` 1. All 5 `feat` are founder-session card/price work                                                             | `git log --since='30 days ago' --no-merges` |
| PRs merged since 11-15     | 26: 13 routine NORMAL fixes (gate), 6 founder sessions, 7 docs. 0 HIGH routine PRs merged                                                                    | pulls API                                   |
| Open PRs                   | 16: 15 HIGH awaiting `/approve` (oldest 10-30; P0 fixes #268 and #399; P1 fixes #256, #305, #344, #417; Next.js #338) + #466 (NORMAL, in review)             | pulls API, #262 12-01                       |
| Bugs                       | 233 open: P0 2 · P1 5 (#385 is resolved but still open) · P2 32 · P3 195. 62 opened, 14 closed since 11-15                                                   | issues API                                  |
| Daily Fixer                | "Nothing to do" on 9 of the last 16 days, including the last 7 in a row                                                                                      | #93                                         |
| CI since 11-15             | 59 runs, median 5.1 min (p90 5.6), build 44 s. 2 failures, both the audit step (picomatch advisory, 11-17/18). 0 flaky e2e tests in 80 jobs. #263 empty      | Actions API                                 |
| Typecheck / lint / tests   | ✅ / 0 errors, 1 known warning (HYGIENE-07) / 241 files, 2,609 tests (was 229 / 2,537)                                                                       | `pnpm test:coverage` on `c7677d5`           |
| Coverage                   | 44.49% statements, 34.72% branches, 34.72% functions, 45.38% lines. CI floors 20/15/15/20. `app/[locale]` 1.2%, `components/` 4.2%, `features/reviews` 16.6% | same                                        |
| Audit / outdated           | 0 high or critical, 10 moderate (7 `next` 16.4.3, closed by #338). 38 packages behind, 10 by a major                                                         | `pnpm audit --prod`, `pnpm outdated`        |
| Production errors, 7 days  | 3 groups, 1 event each (`DeadlineError` on listing revalidation 11-24; admin metrics 11-30)                                                                  | Vercel `get_runtime_errors`                 |

**Health trend (#7, 11-26 → 11-30):** types, lint and tests green every night. Next 16.4.3's `SecurityFatalError` stopped the first build on 6+ nights; #338 fixes it. Recent nights filed only P3s, almost all on HIGH paths. Production has had 0 bookable listings for 50 days.

### Funnel (last 28 days, 2026-11-03 → 12-01)

| Step                                   | Count                                                  | Note                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Page views                             | 1,468 (Arabic 340 = 23%; mobile 538)                   | About 14% of events fall in 1-minute sitemap-sweep bursts. Home is 86% English. 1,805 of 1,837 events have no referrer |
| Searches                               | 1 (a category filter)                                  | No typed searches                                                                                                      |
| Listing views (`experience_view`)      | 359 (Arabic 138 = 38%; desktop about 44% after bursts) | Women-only listings take 28%. Arabic mobile visitors land on listings more than on home (81 vs 35)                     |
| WhatsApp conversations                 | 1 new (11-24), 5 active in 30 days                     | Not measured as a funnel step. The links are plain `wa.me` anchors                                                     |
| Booking starts (`bookings.created_at`) | 0                                                      | Last 2026-10-06                                                                                                        |
| Paid (`paid_at`)                       | 0                                                      | Last 2026-10-02                                                                                                        |

Weekly page views: 420 → 300 → 457 → 364 → 279 (weeks of 10-26 to 11-23). Dates are closed by owner decision, so the only next step is WhatsApp. On desktop that step does not exist, and nowhere is it counted.

### Supply and operations (2026-12-01)

| Measure                                 | Value                                                                                                                               |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Hosts                                   | 4 verified (2 with an IBAN) · 1 pending · 1 suspended                                                                               |
| Listings                                | 8 live (0 sellable) · 1 draft. 7 of 8 live listings have 0 gallery images                                                           |
| Host applications                       | 3 approved, 1 rejected, **2 pending since 05-27 with 0 documents**: the admin cannot approve and the applicant cannot add documents |
| Last host application                   | 2026-09-27. `/hosting` 80 views in 30 days → 0 applications. `/host/apply` views ever: 0 (not tracked)                              |
| Host dashboard                          | Tells hosts of live listings to "choose the days you host … takes effect straight away, with no review" (`messages/en.json:2619`)   |
| Owed to hosts                           | 26 bookings, SAR 4,810 gross, 2 hosts, 0 with an IBAN; 0 `payouts` rows ever                                                        |
| Founder activity in /admin              | Last alert acknowledged 10-31. 61 unacknowledged alerts, all `support_daily_report` (29 of the last 30 all zeros)                   |
| Admin WhatsApp alert deliveries, ever   | **0** (`notification_deliveries` where `recipient_type = 'admin'`)                                                                  |
| WhatsApp conversations stuck in `human` | 2, last guest message 09-24/25, 0 team replies; the tickets were resolved, but the threads never returned to the agent              |
| Crons                                   | Healthy: release-holds 168 of 168 runs in 7 days, each under 1 s                                                                    |

## Improvement register

Value 1–5 (revenue, supply, trust, founder time). Confidence 1–5. Effort S = 1, M = 2, L = 4. Sorted by value ÷ effort. **These are estimates, not measurements.** "Tier" is the expected merge-gate tier from the paths touched; the gate's own rule decides. New items are numbered G1–G24; carried items keep their ids.

| ID    | Item                                                                          | V   | C   | Eff | V/E | Tier   | Evidence (short)                                                                                                                                                     | Executor        |
| ----- | ----------------------------------------------------------------------------- | --- | --- | --- | --- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| G1    | Land the P0/security queue from a founder session (paste-ready prompt)        | 5   | 4   | S   | 5.0 | —      | 6 founder-session PRs merged 11-24 → 12-01, including HIGH paths (#461); 0 `/approve` since 10-31; P0 #268 has waited 31 days                                        | 🧑‍⚖️ 💻           |
| F1    | NORMAL-tier improvements exempt from the Fixer's queue cap (carried)          | 5   | 5   | S   | 5.0 | —      | 0 🤖 cards built in 3 plans; Fixer idle 7 days running (#93)                                                                                                         | 🧑‍⚖️              |
| G9    | Host dashboard invites hosts to reopen days themselves                        | 4   | 5   | S   | 4.0 | NORMAL | `messages/en.json:2090,2619,2894` (+ ar) and `host/(dashboard)/page.tsx:176-187`, while both P0 fixes are unmerged                                                   | 🧑‍⚖️ → 🤖         |
| G2    | Finish #101: desktop WhatsApp, honest `noDates`, Originals chip, date prefill | 4   | 5   | S   | 4.0 | NORMAL | Dock `lg:hidden` (`booking-request-form.tsx:211`), panel note only (`:753-758`); copy `en.json:3212`; featured branch has no `datesSoon` (`experience-card.tsx:338`) | 🤖              |
| G3    | Count WhatsApp taps (`/experiences/[slug]/ask` redirect)                      | 4   | 4   | S   | 4.0 | NORMAL | WhatsApp is the only next step; `analytics_events.type` has no click kind; 1 conversation, cause unknown                                                             | 🤖              |
| G4    | Let a pending applicant finish an incomplete application                      | 4   | 4   | S   | 4.0 | NORMAL | `host/apply/page.tsx:55` shows read-only status for pending; `admin-actions.ts:137` refuses approval while documents are missing; 2 apps, 0 documents, 188 days      | 🤖              |
| G5    | WhatsApp "talk to partnerships" button on `/hosting`                          | 3   | 4   | S   | 3.0 | NORMAL | Only CTAs lead to `/host/apply` (`hosting/page.tsx:124,272`), which needs ID, IBAN and documents up front; 80 views → 0 applications in 30 days                      | 🤖              |
| G6    | Admin queue split: "Needs you" vs "Waiting on others" (re-scopes #277)        | 3   | 4   | S   | 3.0 | NORMAL | Both queued items are blocked on others; the approve refusal is only discovered on click (`admin-actions.ts:137`)                                                    | 🤖              |
| F2    | Track the invisible pages (#368, carried)                                     | 3   | 5   | S   | 3.0 | NORMAL | `/host/apply` 0 views ever; category landings untracked                                                                                                              | 🤖              |
| G10   | Arabic by default for visitors in Saudi Arabia (BRIEF §4)                     | 3   | 4   | S   | 3.0 | HIGH   | `lib/i18n.ts:14` `defaultLocale: 'en'`; `proxy.ts` never reads the country; home views are 86% English                                                               | 🧑‍⚖️ → 🤖         |
| G11   | Support agent knows the live catalogue and that dates are closed              | 3   | 4   | S   | 3.0 | HIGH   | `support-agent/knowledge.ts:44-55` lists FAQ and platform facts only; 2 of 15 inbound messages ask about dates or booking                                            | 🤖 (`/approve`) |
| G14   | Admin TOTP recovery codes + written break-glass                               | 3   | 4   | S   | 3.0 | HIGH   | One admin factor, no recovery; manual refunds and payouts stop if it is lost                                                                                         | 💻              |
| G15   | Append-only ledgers enforced by database triggers                             | 3   | 4   | S   | 3.0 | HIGH   | About 10 append-only tables (`payment_events`, `wallet_ledger`, `payout_iban_events`…), 0 triggers in the database                                                   | 💻 🗄           |
| G8    | Merge-gate risk tiers as code; test-only diffs and same-minor bumps NORMAL    | 3   | 4   | S   | 3.0 | HIGH   | #302 (7 lines in `booking-email-host.ts` + a test) is HIGH while #460 merged NORMAL under the same exception; #338 touches only manifest and lockfile                | 💻 🧑‍⚖️           |
| F4    | Coverage floor ratchet (#370, carried)                                        | 3   | 5   | S   | 3.0 | NORMAL | `vitest.config.ts:55` 20/15/15/20 vs 44.5/34.7/34.7/45.4                                                                                                             | 🤖              |
| E5    | Quiet daily report + self-closing alerts (#276, carried)                      | 3   | 5   | S   | 3.0 | HIGH   | 61 unacknowledged reports (45 on 11-15); 29 of 30 all zeros                                                                                                          | 🤖 (`/approve`) |
| G7    | Prove the admin WhatsApp rail, then a weekly one-line brief                   | 4   | 4   | M   | 2.0 | HIGH   | 0 admin deliveries ever (`lib/admin-alerts.ts:178-211`); the founder has acknowledged nothing in /admin since 10-31                                                  | 💻              |
| G12   | Listing share card with the hero photo                                        | 3   | 3   | S   | 3.0 | NORMAL | `experiences/[slug]/opengraph-image.tsx` renders text only; Arabic visitors arrive on shared listing links (38% of listing views)                                    | 🤖              |
| F3    | Photographer button + live listings under 5 photos (#369, re-scoped)          | 3   | 4   | S   | 3.0 | NORMAL | 7 of 8 live listings have 0 gallery images                                                                                                                           | 🤖              |
| F5/E7 | Host share links (#371) and listing views for hosts (#278), carried           | 3   | 4   | S   | 3.0 | NORMAL | 244 host-profile views and 359 listing views in 30 days, none shown to hosts                                                                                         | 🤖              |
| G17   | Record query latency from `boundedQuery` labels                               | 2   | 4   | S   | 2.0 | NORMAL | `lib/deadline.ts:143`, 51 call sites, failures only; `tracesSampleRate: 0`; 18 of 43 FK columns have no leading index                                                | 🤖              |
| G18   | Lint guard: import shared helpers instead of copying them                     | 2   | 4   | S   | 2.0 | NORMAL | 8 files define their own `UUID_RE` (`lib/uuid.ts` exports one); 6 hand-rolled Arabic-placeholder checks                                                              | 🤖              |
| F18   | CI audit job + Dependabot + health ping (#19, carried)                        | 2   | 4   | S   | 2.0 | HIGH   | Both CI failures since 11-15 were the audit step inside `checks`                                                                                                     | 🤖 (`/approve`) |
| G13   | PDPL rights desk (export on `/me`, admin anonymise) + F10 minimisation        | 4   | 4   | M   | 2.0 | HIGH   | Privacy page promises copy, correction and deletion; no code path exists; 15 FKs block deletion                                                                      | 💻              |
| G21   | Step-up (fresh OTP) and "re-check name match" when a host changes the IBAN    | 3   | 4   | M   | 1.5 | NORMAL | `host-earnings/actions.ts:32-90` changes the payout account on the session alone; #363 adds only a notice                                                            | 💻              |
| E10   | Booking-access and guest-identity resolver (carried)                          | 5   | 4   | M   | 2.5 | HIGH   | P0s #264, #392 and their PRs; blocked until #257, #268, #344, #399 merge                                                                                             | 💻              |
| F8    | Fail-soft read guard + #306 (carried)                                         | 3   | 4   | S   | 3.0 | mixed  | Unchanged                                                                                                                                                            | 💻              |
| G19   | Database-backed Vitest tier in the existing `e2e-db` job                      | 3   | 3   | M   | 1.5 | mixed  | Query files 13% covered, 21 of 37 at 0%; `features/host-bookings/queries.ts` has 8 open bugs                                                                         | 💻              |
| G16   | Review invite that works from the link it was sent with                       | 3   | 3   | M   | 1.5 | HIGH   | Token-only viewers get a sign-in prompt (`book/confirmed/[ref]/page.tsx:143-149`); 20 invites → 1 review                                                             | 💻 (Later)      |
| G20   | Ramadan schedule per listing (research G9)                                    | 3   | 3   | M   | 1.5 | HIGH   | One `startTime` per listing; Ramadan about 8 Feb 2027                                                                                                                | 💻 🗄 (Later)   |

**Dropped or linked instead:**

- E11 (cron cursor) moves to Later: runs take under 1 s of a 240 s budget, and nothing is truncated (ops review).
- "Women-only signal on the card" and "card design vs BRIEF §3" are design calls inside the founder's own card work (Decisions 7 and 8).
- Sequential invoice numbers join the accountant question (Decision 9).
- The licence register behind the Verified badge is Later. Its copy defect is filed as a bug (see "Handed to the bug routine").
- The hand-off timeout for unanswered threads is Later. Its root defect is filed as a bug.

## Themes

1. **Ship through the founder's sessions** (G1, F1, G8): the automation is idle and the founder is not, so the Now asks are prompts the founder can paste.
2. **Honest catalogue and a measurable WhatsApp ask** (G2, G3, F2, G12, G10, G11): about 360 listing views a month meet closed dates, and WhatsApp is the one next step. It is missing on desktop, invisible in analytics, and the agent does not know the catalogue.
3. **Unstick host supply** (G4, G5, G9, F3, F5/E7): 2 applications deadlocked for 188 days, 0 applications since 09-27, and a dashboard that invites hosts to reopen dates.
4. **Reach the founder** (G7, G6, E5): 0 admin WhatsApp deliveries ever, 61 unread daily reports, and no admin action since 10-31.
5. **Trust and resilience** (G13, G14, G15, G21, E10, F4, G17–G19): PDPL rights, one admin factor, unguarded ledgers, and identity fixes that wait on G1.

**Balance:** Now holds 3 guest items (G2, G3, F2), 3 host items (G4, G5, G9), 2 admin items (G6, G7) and 1 pipeline item (G1 + F1). Checkout stays out on purpose, because there is nothing to convert while dates are closed.

## Now / Next / Later roadmap

### Now (weeks 1–2, alongside PM Top 3: #320, #101, #402)

| #   | Item                                                               | Theme | Size | Executor | Depends on                  | Flags | Issue          |
| --- | ------------------------------------------------------------------ | ----- | ---- | -------- | --------------------------- | ----- | -------------- |
| 1   | G1 Land #338, #268, #399, #344, #417 from a founder session (+ F1) | 1     | S    | 🧑‍⚖️ 💻    | —                           | 🧑‍⚖️    | #320           |
| 2   | G9 May hosts reopen their own days? Then fix the copy              | 3     | S    | 🧑‍⚖️ → 🤖  | Decision 2                  | 🧑‍⚖️    | #476           |
| 3   | G2 Finish #101: desktop WhatsApp, honest copy, Originals chip      | 2     | S    | 🤖       | F1 or queue < 8             | —     | #101 (updated) |
| 4   | G3 Count WhatsApp taps                                             | 2     | S    | 🤖       | F1; shares the link with G2 | —     | #477           |
| 5   | F2 Track the invisible pages                                       | 2     | S    | 🤖       | F1                          | —     | #368           |
| 6   | G4 Let a pending applicant finish the application                  | 3     | S    | 🤖       | F1                          | —     | #478           |
| 7   | G5 WhatsApp button on `/hosting`                                   | 3     | S    | 🤖       | F1; same page as #402       | —     | #479           |
| 8   | G6 Admin queue: "Needs you" vs "Waiting on others"                 | 4     | S    | 🤖       | F1                          | —     | #277 (updated) |
| 9   | G7 Prove the admin WhatsApp rail + weekly brief                    | 4     | M    | 💻       | —                           | —     | #480           |
| 10  | G8 Merge-gate risk tiers as code                                   | 1     | S    | 💻 🧑‍⚖️    | Founder edits gate prompt   | 🧑‍⚖️    | #481           |

**Capacity:** six 🤖 S cards, all expected NORMAL, which is six Fixer days once F1 is in or the queue drops under 8. G1 is the shortest path to both: merging the 5 PRs it names takes the queue from 15 to 10, and merging the other 3 small ones (#302, #284, #270) takes it to 7. G7 and G8 are 💻 sessions the founder can run alongside their card work.

### Next (weeks 3–6)

| #   | Item                                                 | Theme | Size | Executor        | Depends on                         | Flags |
| --- | ---------------------------------------------------- | ----- | ---- | --------------- | ---------------------------------- | ----- |
| X1  | G10 Arabic by default for Saudi visitors             | 2     | S    | 🤖 (`/approve`) | Decision 3                         | 🧑‍⚖️    |
| X2  | G11 Agent knows the live catalogue + closed dates    | 2     | S    | 🤖 (`/approve`) | —                                  | —     |
| X3  | G12 Listing share card with the hero photo           | 2     | S    | 🤖              | —                                  | —     |
| X4  | F3 Photographer button + under-5-photos queue (#369) | 3     | S    | 🤖              | G6 (same queue)                    | —     |
| X5  | F5 Host share links (#371) + E7 listing views (#278) | 3     | S    | 🤖              | —                                  | —     |
| X6  | F4 Coverage floor ratchet (#370)                     | 5     | S    | 🤖              | —                                  | —     |
| X7  | E5 Quiet report + self-closing alerts (#276)         | 4     | S    | 🤖 (`/approve`) | G7 (same report)                   | —     |
| X8  | G14 Admin recovery codes + break-glass               | 5     | S    | 💻              | —                                  | —     |
| X9  | G15 Append-only ledger triggers                      | 5     | S    | 💻              | `pnpm db:preflight` before deploy  | 🗄    |
| X10 | G13 + F10 PDPL rights desk and minimisation          | 5     | M    | 💻              | PM #254 runbook                    | —     |
| X11 | G21 IBAN-change step-up (with #363)                  | 5     | M    | 💻              | —                                  | —     |
| X12 | E10 Booking-access resolver                          | 5     | M    | 💻              | G1 (#257, #268, #344, #399 merged) | —     |
| X13 | F8 Fail-soft read guard + #306                       | 5     | S    | 💻              | —                                  | —     |
| X14 | G17 Query latency from `boundedQuery`                | 5     | S    | 🤖              | —                                  | —     |
| X15 | F18 CI audit job + Dependabot + health ping (#19)    | 5     | S    | 🤖 (`/approve`) | G8 (same workflow review)          | —     |

### Later (parked, with the trigger that would promote each)

- **G16 Review invite that works from its link:** promote at the first completed paid booking after dates reopen.
- **G20 Ramadan schedule (research G9):** promote as soon as the founder names a reopen date before Ramadan (Decision 6). It needs about 3 weeks of lead time.
- **G18 Shared-helper lint guard:** promote when the Fixer has a free day after the Now cards.
- **G19 Database-backed Vitest tier:** promote after E10 lands, starting with `features/host-bookings/queries.ts`.
- **Hand-off timeout (re-page at 12 h, agent takes the thread back at 24 h):** promote after the filed bug is fixed and E5 ships.
- **Ops-wide daily record (release-holds summary into `admin_alerts`):** promote with G7's weekly brief once it has run for 2 weeks.
- **Licence register with expiry behind the Verified badge:** promote at the next host approval that has a licence.
- **WhatsApp receipt for host applications (email optional):** promote with G4 if applications restart.
- **Arabic host digest on WhatsApp:** promote after E7 ships (the template approval is the slow part).
- **Sequential invoice and credit-note numbers:** promote on ZATCA registration (Decision 9).
- **Carried, unchanged triggers:** E11 (cron cursor, when dates reopen), E13, #104, F6, F7, F9, F11, F12, F13, F14 (after E2), F15 (Decision 4 of 11-15), F16, F17, E3 (#280), #102, `cron_runs`, FK indexes (now measurable through G17), `auditedWrite`, and the legal footer clauses.

## Build cards

### Now

#### G1 — Land the P0 and security queue from a founder session (🧑‍⚖️ 💻)

- **Goal:** merge the two P0 fixes, the two P1 identity and host-notice fixes and the Next.js security bump, using the founder's own working mode.
- **Why now:** the founder merged 6 PRs from interactive sessions between 11-24 and 12-01, #461 among them on HIGH paths. In the same period they posted 0 `/approve`. #268 (P0 #264) has waited 31 days and #399 (P0 #392) 12 days. #338 ends the `SecurityFatalError` build stop and 7 audit moderates. While these wait, E10 is blocked and the Fixer's cap stays closed.
- **Scope in:** paste this into the next Claude Code session:
  > "For each of #338, #268, #399, #344 and #417, in that order: read the merge gate's latest `Reviewed <sha>` review and its 'Before approving, check' list, confirm the head SHA matches, confirm CI is green, show me the diff summary, and wait for my 'yes'. Then post `/approve` as the whole comment body so the gate merges it after its main+head scan. Do not merge by hand."
  - Also add the F1 line to the Daily Fixer prompt: "Improvement + S issues listed under Now in #20 whose card says Tier: NORMAL are exempt from the owner-queue cap: build at most one per run after any P0/P1."
  - Close #391 and #385 (both resolved).
- **Scope out:** the other 10 HIGH PRs (optional in the same sitting; #302, #284 and #270 are the smallest).
- **Acceptance:** [ ] #264 and #392 closed by merges; [ ] `package.json` on `main` pins `next` 16.4.5; [ ] HIGH queue in #262 ≤ 10; [ ] #93 shows an `improvement` PR opened within 3 days of F1.
- **Arabic/RTL and Saudi:** #268, #399 and #344 protect families who book for relatives from shared phone numbers. #417 tells hosts in Arabic when their date is freed.
- **Metric:** open `P0` issues = 0 (`gh api 'repos/Gharmish/FWEXMP/issues?state=open&labels=P0'`).
- **Size, executor:** S, about 20 minutes of founder time.
- **Risk:** #268, #399 and #344 touch neighbouring claim code, so the gate re-runs CI on whichever lands later. Keep `/approve` (not a hand merge) so the gate's main+head scan still runs.

#### G9 — May hosts reopen their own days? (🧑‍⚖️ → 🤖)

- **Goal:** make the host dashboard say the same thing as the owner's 10-12 decision.
- **Why now:** three host surfaces invite a host to open days "straight away, with no review": `messages/en.json:2090` ("Add your days"), `:2619` and `:2894`, with the same text in `ar.json`. They are rendered from `app/[locale]/host/(dashboard)/page.tsx:176-187` and the listing pages. The decision to close dates exists only as data. A host who follows the prompt makes a listing bookable before #268 and #399 merge, and the PM report says "do not reopen dates before #268 and #399 merge".
- **Decision (one line):** (a) yes, hosts may reopen, so no change; or (b) no, dates stay closed until the founder reopens them.
- **Scope in, if (b):** replace the three `liveNoDays` strings (en + ar) with copy that says Gharmish has paused new dates and will message the host on WhatsApp before reopening. Remove the attention link at `host/(dashboard)/page.tsx:176-187`, or point it to `/hosting` help instead of `#availability`.
- **Scope out:** a server-side lock on `availability_weekdays` (that would be HIGH, in `features/host-experiences`). If the founder wants a hard lock, it becomes a 💻 card.
- **Acceptance:** [ ] no host surface invites opening days while the decision stands; [ ] en and ar keys changed together; [ ] `pnpm typecheck`, `lint`, `test` green.
- **Arabic:** write the Arabic first, in the dashboard's existing voice; hosts read in Arabic (all host WhatsApp messages are Arabic).
- **Metric:** `select count(*) from experiences where status='live' and cardinality(availability_weekdays)>0;` stays 0 until the founder reopens.
- **Size, executor:** S, 🤖 after the decision. Tier: NORMAL (`messages`, `app/[locale]/host/(dashboard)`).

#### G2 — Finish #101: a WhatsApp ask on every screen and honest copy (🤖)

- **Goal:** with no dates, every listing page offers the WhatsApp ask at every screen size, and nothing promises dates that are not coming.
- **Why now:** desktop is about 44% of real listing views, and on desktop the panel shows only `copy.noDates` (`features/bookings/components/booking-request-form.tsx:753-758`). The WhatsApp dock is `lg:hidden` (`:211`). The copy "No open dates in the next 8 weeks — new dates are added regularly, so check back soon" (`messages/en.json:3212`, `ar.json:3212`) has been untrue for 50 days. Featured (Originals) cards show the Originals badge instead of "Dates soon" (`features/experiences/components/experience-card.tsx:338-354`); that is 3 of 8 listings.
- **Scope in:**
  1. In the `noDates` branch, render a secondary WhatsApp button under the note at every breakpoint, using the `supportHref` the page already builds (`app/[locale]/(site)/experiences/[slug]/page.tsx:670-672`, passed in at `:1129`). Reuse `t('askWhatsapp')` and the `MessageCircle` icon from the dock.
  2. New copy for `bookingRequest.noDates` (en + ar): dates for this experience are not open yet; message us on WhatsApp and we will tell you when they are, or arrange a date with the host.
  3. A new `datesPrefill` key (en + ar), "I'd like to book "{title}" — which dates are possible?", used for `supportHref` only when the listing has no weekdays. Keep `questionsPrefill` for the host section.
  4. On featured cards with `datesSoon`, show a small "Dates soon" line in the card's meta row, so the Originals badge stays.
- **Scope out:** a waitlist or "notify me" (#11), any change to dates, the phone dock design.
- **Acceptance:** [ ] at 1280 px a listing with empty weekdays shows the WhatsApp button inside the panel; [ ] the new copy in both languages makes no time promise; [ ] the prefill differs for no-date listings; [ ] featured cards with no weekdays say "Dates soon"; [ ] component test for the `noDates` branch with and without `supportHref`; [ ] typecheck, lint, test green.
- **Arabic/RTL:** the button uses logical spacing (`ms-`/`me-`); the icon sits before the label in both directions; the Arabic prefill puts the title in «» quotes.
- **Metric:** WhatsApp conversations per week (`select count(*) from conversations where created_at > now()-interval '7 days';`), and G3's tap count once it ships. Baseline: 1 new conversation in 28 days.
- **Size, executor:** S, 🤖. Tier: NORMAL expected (`features/bookings/components`, `features/experiences/components`, `app/[locale]/(site)/experiences/[slug]`, `messages`). Update #101's body; do not open a new issue.
- **Risk:** `supportHref` is null when support is not configured; then hide the button and keep the copy.

#### G3 — Count WhatsApp taps (🤖)

- **Goal:** know how many guests tap the WhatsApp ask, from which listing, language and device.
- **Why now:** with dates closed, WhatsApp is the funnel's only step after the listing view, and it is a plain `wa.me` anchor that records nothing. The founder cannot tell whether the #426 dock produced the 11-24 conversation.
- **Scope in:** new route handler `app/[locale]/(site)/experiences/[slug]/ask/route.ts` (GET):
  1. Look up the live listing by slug (the existing cached `getExperienceBySlug`); unknown slug → redirect to `/[locale]/experiences`.
  2. Call `trackPageView({ path: '/experiences/[slug]/ask', locale, utm })` from `features/analytics/capture.ts:203`. The route template is the path, so no slug is stored; to record the listing, extend the call with an optional `experienceId`, which `record()` already supports for `experience_view`.
  3. Redirect (302) to the same `whatsappLink(...)` the page builds today.
  - Point every no-date WhatsApp link (dock and G2's button) at `/[locale]/experiences/[slug]/ask`. Set `rel="nofollow"` and `prefetch={false}`, and add `Disallow: /*/experiences/*/ask` to `app/robots.txt`.
- **Scope out:** a new enum value (a migration), click tracking elsewhere.
- **Acceptance:** [ ] tapping the button opens WhatsApp with the same prefill as before; [ ] one `page_view` row with path `/experiences/[slug]/ask` per tap; [ ] the route returns 404 or a redirect for a non-live slug and never throws; [ ] unit test for the handler with a mocked `trackPageView`; [ ] `app/robots.txt` disallows the ask path.
- **Arabic:** the locale segment decides the prefill language.
- **Metric:** `select locale, device, count(*) from analytics_events where type='page_view' and path='/experiences/[slug]/ask' and created_at > now()-interval '7 days' group by 1,2;`, against WhatsApp conversations started.
- **Size, executor:** S, 🤖. Tier: NORMAL (`app/[locale]/(site)/experiences/[slug]/**`, `features/analytics/capture.ts`, `app/robots.txt`). Build after G2, or in the same PR.
- **Risk:** link previewers may fetch the URL. `nofollow`, the robots rule and the existing bot filter in `record()` keep the count honest; check the first week's numbers against conversations.

#### F2 — Track the invisible pages (#368) (🤖, carried)

The card on #368 stands. New evidence: `/host/apply` still shows 0 views ever, while `/hosting` had 80 views in 30 days and 0 applications. Tier: NORMAL.

#### G4 — Let a pending applicant finish an incomplete application (🤖)

- **Goal:** an applicant whose application is `pending` with required documents missing can upload them and accept the terms in place, and the admin can then approve.
- **Why now:** both pending applications (since 05-27) have 0 documents. The admin's approve is refused with `documents_incomplete` (`features/host-applications/admin-actions.ts:137`). The applicant sees only a read-only status page (`app/[locale]/(site)/host/apply/page.tsx:55`), so neither side can move. The server action already accepts a pending resubmission (`features/host-applications/actions.ts:333-346`). There have been 0 new applications since 09-27, so every applicant counts.
- **Scope in:** in `host/apply/page.tsx`, when `existing.status === 'pending'` and `requiredDocumentsMissing` (private in `features/host-applications/admin-actions.ts:84`; move it to a shared query and export it; it uses `requiredDocumentTypes`, `features/host-applications/lib/documents.ts:86`) is true, render the existing pre-filled form under an Arabic-first notice: "Your application is missing documents. Add them below to send it for review." Add a pure helper `applicationNeedsApplicantAction(app, docs)` with a unit test. In the admin list `app/[locale]/admin/host-applications`, show a "Missing documents" chip.
- **Scope out:** reminder emails (Later), changing the required-document rule, the pending application of an already-verified host (filed as a bug).
- **Acceptance:** [ ] a pending application with missing documents shows the form with its saved values; [ ] submitting adds documents and keeps status `pending`; [ ] once complete, the admin approve succeeds; [ ] complete pending applications keep the read-only status page; [ ] tests for the helper and for both page branches; [ ] typecheck, lint, test green.
- **Arabic/RTL:** the notice is written in Arabic first and uses the `warning` tokens; the file inputs keep their RTL layout.
- **Metric:** `select status, count(*) from host_applications group by 1;` (pending with documents > 0), and approvals in the next 30 days.
- **Size, executor:** S, 🤖. Tier: NORMAL expected (#466 in the same files carries no high-risk label). If the gate says HIGH, it waits for `/approve` like any other.
- **Risk:** the form's document inputs reset after an action (CLAUDE.md "echo values"), so test the failure path.

#### G5 — A WhatsApp button on `/hosting` (🤖)

- **Goal:** a would-be host can talk to a person before facing the full KYC form.
- **Why now:** `/hosting` had 80 views in 30 days and 0 applications in 9 weeks. Its only CTAs lead to `/host/apply` (`app/[locale]/(site)/hosting/page.tsx:124,272`), which asks for national ID or CR, IBAN and documents up front. In Aseer, hosts start on the phone.
- **Scope in:** a secondary button «تحدّث معنا على واتساب» / "Talk to us on WhatsApp" next to both apply CTAs. It uses `whatsappLink(supportWhatsappE164(), t("hostingPrefill"))` (`lib/whatsapp.ts:17`, `lib/env.ts:295`), with a new prefill key (en + ar), "I'd like to host an experience on Gharmish." Hide it when support is not configured.
- **Scope out:** the commission wording (#402, owner), a separate partnerships number.
- **Acceptance:** [ ] both CTA blocks show the button; [ ] the prefill is in the page's language; [ ] no button when `supportWhatsappE164()` is null; [ ] typecheck, lint, test green.
- **Arabic:** the Arabic label comes first in the design review; the WhatsApp icon sits on the leading side.
- **Metric:** new WhatsApp conversations whose first message matches the prefill (`select count(*) from conversations c where created_at > now()-interval '30 days'` joined to the first inbound message text `like '%host%' or like '%أستضيف%'`). Applications per month.
- **Size, executor:** S, 🤖. Tier: NORMAL (`app/[locale]/(site)/hosting`, `messages`).

#### G6 — Admin queue: "Needs you" vs "Waiting on others" (#277, re-scoped) (🤖)

- **Goal:** the `/admin` work queue shows only what the founder can act on, and parks the rest with its reason.
- **Why now:** both items on the queue today are blocked on someone else: 2 applications missing documents, and 2 owed hosts without an IBAN. The founder finds this out only by clicking Approve (`features/host-applications/admin-actions.ts:137`) or reading "No IBAN" (`app/[locale]/admin/payouts/page.tsx:143`). E6's ages alone would add nothing they can act on.
- **Scope in:** in `features/admin/dashboard/queries.ts`, add two counts to the existing `Promise.all`: applications pending with required documents missing (same helper as G4), and owed hosts without `payout_iban`. In `app/[locale]/admin/page.tsx:196-244`, split the queue into "Needs you" (with the oldest item's age, E6) and "Waiting on others" (count and reason, no age alarm).
- **Scope out:** new alerts, notification sends.
- **Acceptance:** [ ] the counts match `/admin/host-applications` and `/admin/payouts`; [ ] "Needs you" shows ages; [ ] query tests for both counts; [ ] typecheck, lint, test green.
- **Arabic/RTL:** the admin is bilingual; add both keys and use logical properties.
- **Metric:** time from the founder's next `/admin` visit to the next application decision (`host_applications.reviewed_at`, or the moderation events).
- **Size, executor:** S, 🤖. Tier: NORMAL (`features/admin/dashboard/**` merged NORMAL in #445). Update #277's body.

#### G7 — Prove the admin WhatsApp rail, then send a weekly brief (💻)

- **Goal:** the founder gets one WhatsApp line a week with their open load, on a rail that is proven to deliver.
- **Why now:** `notification_deliveries` has 0 rows with `recipient_type = 'admin'`, ever. The founder has acknowledged nothing in `/admin` since 10-31. 61 daily-report emails are unread, and 29 of the last 30 were all zeros. Every routine's "Owner actions" list goes to GitHub comments, which get no replies.
- **Scope in:**
  1. A "Send test alert" button on `/admin/alerts`. It raises a new `admin_test` kind (a TypeScript union, `db/schema.ts:28`; no migration) through `lib/admin-alerts.ts`, and shows the delivery result.
  2. A Sunday 08:00 Riyadh pass in the hourly maintenance cron that sends one line on the existing `admin_alert` template, for example: "2 applications waiting on documents · 26 payouts owed (SAR 4,810) · 5 guest chats, 0 team replies · 15 PRs await /approve". The PR count is optional, through a GitHub token, so leave it out if no token is configured. Nothing is sent on an all-zero week.
- **Scope out:** retiring the daily email (E5), new templates that need Meta approval.
- **Acceptance:** [ ] the test button produces a `notification_deliveries` row with `recipient_type='admin'` and status `sent` or `delivered`; [ ] the weekly pass is idempotent per ISO week (dedupe key); [ ] unit tests for the summary line and the empty-week skip.
- **Arabic:** the brief uses the admin's locale; numbers in Arabic-Indic digits in `ar`.
- **Metric:** admin deliveries per week ≥ 1; first acknowledged alert after 10-31.
- **Size, executor:** M, 💻. Tier: HIGH (`lib/admin-alerts.ts`, `app/api/cron`). Run it in a founder session, so the founder presses the test button at the end.
- **Risk:** #420, a STOP from the admin phone, suppresses the rail. Check that the admin number is not opted out first.

#### G8 — Merge-gate risk tiers as code (💻 🧑‍⚖️)

- **Goal:** the HIGH path list lives in the repo, is tested, and classifies small test-only and same-minor dependency diffs as NORMAL.
- **Why now:** the list exists only in the gate's prompt, so tiers drift. #302 (7 lines in `features/bookings/lib/booking-email-host.ts` plus a test) is HIGH, while #460 merged NORMAL on 11-30 under the `booking-email-*` exception. #338 touches only `package.json` and the lockfile, and has waited 22 days.
- **Scope in:** `.github/risk-tiers.yml` (the path globs and exceptions as the gate applies them today), `scripts/risk-tier.ts` (input: a list of changed files; output: NORMAL or HIGH plus the reason), and a table test built from the 16 open PRs' file lists. Proposed rule changes, each a separate line the founder can strike: test-only diffs are NORMAL; same-minor dependency bumps that touch only the manifest and lockfile are NORMAL; existing exceptions re-apply to open PRs on every run.
- **Scope out:** auto-merging HIGH work, any change to money, auth or db paths.
- **Acceptance:** [ ] the test classifies the 15 open HIGH PRs exactly as the gate does today, apart from the founder-approved rule changes; [ ] the founder adds one line to the gate prompt: "Tier = `pnpm tsx scripts/risk-tier.ts <files>`".
- **Metric:** HIGH PRs as a share of routine PRs (today 15 of 16 open).
- **Size, executor:** S, 💻; the gate-prompt line is the founder's.

### Next

- **X1 G10 — Arabic default for Saudi visitors (🤖 `/approve`, after Decision 3).** `lib/i18n.ts:14` sets `defaultLocale: 'en'`, and `proxy.ts` reads only `Accept-Language`, while BRIEF §4 says Saudi visitors get Arabic. Scope: in `proxy.ts`, when there is no `NEXT_LOCALE` cookie and `x-vercel-ip-country` is `SA`, redirect `/` to `/ar`. Bots (Googlebot) keep the hreflang-correct path. Acceptance: a test matrix of cookie × country × `Accept-Language`, and the auth gate untouched. Metric: the Arabic share of home views (today 14%). Tier: HIGH (`proxy.ts`).
- **X2 G11 — The agent knows the live catalogue (🤖 `/approve`).** Add a "Live experiences" section to `features/support-agent/knowledge.ts:44-55`: title, city, price and "dates not open yet; take the guest's preferred dates and hand off". Build it from the cached catalogue query at prompt time. The `record_interest` tool (an enum migration) stays Later. Metric: share of agent conversations that end in a hand-off with a date.
- **X3 G12 — Listing share card with the hero photo (🤖).** `app/[locale]/(site)/experiences/[slug]/opengraph-image.tsx` is text only. Reuse the defensive photo loader from `app/[locale]/(site)/hosts/[slug]/og-card.tsx:31-41` (timeout, size cap, fallback to today's card), and add a `?v=` cache-buster for WhatsApp. Arabic title in IBM Plex Sans Arabic, as today.
- **X4 F3 — Photographer button + live listings under 5 photos (#369, re-scoped, 🤖).** 7 of 8 live listings have 0 gallery images. Put the photographer WhatsApp link on the gallery hint for live listings too, and add a "live listings under 5 photos" row to G6's "Waiting on others".
- **X5 F5 (#371) and E7 (#278) (🤖, carried).** Cards unchanged. Add host-profile views (244 in 30 days, 90 Arabic) to E7's numbers.
- **X6 F4 (#370, 🤖).** Floors to 42/32/32/43, plus per-folder floors for `features/payments` and `features/wallet`.
- **X7 E5 (#276, 🤖 `/approve`).** Unchanged. The evidence grew to 61 unread reports. Build after G7, so the weekly brief replaces the daily email.
- **X8 G14 — Admin TOTP recovery codes + break-glass (💻).** Ten single-use codes from Node `crypto` (no dependency), hashed at rest, shown once, and spent atomically. `docs/ops/break-glass.md` covers a lost phone, plus who can run the SQL. HIGH (`features/auth`).
- **X9 G15 — Append-only triggers (💻 🗄).** One migration with `forbid_mutation()` and `BEFORE UPDATE OR DELETE` triggers on the documented append-only tables, plus a schema test that keeps the list complete. Run `pnpm db:generate`, then `pnpm db:preflight` before deploy.
- **X10 G13 + F10 — PDPL rights desk and minimisation (💻).** A JSON export on `/me`. An admin "anonymise guest" action behind TOTP that keeps tax records and refuses while money is owed, with each request logged as a ticket with a 30-day due date. Add F10's IP and refund-bank retention. **Before deleting `created_ip`, decide whether it is chargeback evidence** (cards allow about 120 days). Also fix the privacy-page provider list (bug filed).
- **X11 G21 — IBAN-change step-up (💻).** Fresh OTP on change, a changed-at stamp, and a "re-check name match" chip on `/admin/payouts` for 14 days. Build it with #363's notice.
- **X12 E10 (💻).** Unchanged; starts when G1 lands.
- **X13 F8 (💻).** Unchanged.
- **X14 G17 — Query latency (🤖).** In `lib/deadline.ts:143` `boundedQuery`, log the label and duration when it exceeds 1 s. This unlocks the parked FK-index item.
- **X15 F18 (#19, 🤖 `/approve`).** Unchanged. Review it in the same sitting as G8.

## Decisions needed from the founder

1. **G1 + F1:** paste the G1 prompt into your next Claude Code session (about 20 minutes), and add the F1 line to the Fixer prompt. Everything in Now except G7 waits on one of these.
2. **G9:** may hosts reopen their own days now, while #268 and #399 are unmerged? One word: yes or no.
3. **G10:** BRIEF §4 says Saudi visitors default to Arabic, but the code defaults to English. Confirm the BRIEF (then X1 builds it), or amend it.
4. **G8:** strike any of the three proposed tier rules you do not want (test-only, same-minor bump, re-apply exceptions).
5. **E2 (#279), carried:** are the 26 owed bookings real, test or mixed? F14 and #14 wait on it.
6. **Ramadan (research G9):** if dates will reopen for Ramadan (about 8 Feb), name the week. The schedule session needs about 3 weeks.
7. **Women-only on cards:** #462 removed the category label from cards. Women-only listings take 28% of listing views. Put a small «للنساء فقط» marker back in your card work?
8. **BRIEF §3 vs the shipped card:** the card now uses `shadow-overlay`, semibold title and price, and a filled Sparkle (`experience-card.tsx:214,264,283,340`). That contradicts `BRIEF.md:103,150`. Update the BRIEF, so the next audit does not revert your design?
9. **Accountant (carried, extended):** besides the ZATCA wave, ask whether invoices must be numbered sequentially before VAT goes live. Today the invoice number is the random booking reference (`features/bookings/lib/reference-code.ts:16`).

## Handed to the bug routine

Filed by this run (label `bug` + priority, for the Fixer's normal queue). Now issues opened: #476 (G9), #477 (G3), #478 (G4), #479 (G5), #480 (G7), #481 (G8); updated: #101 (G2), #277 (G6); G1 posted on #320.

- #482 **P2:** the pending host applications are deadlocked. The applicant sees a read-only page and the admin approve is refused (`host/apply/page.tsx:55` + `admin-actions.ts:137`); 2 in production. G4 is the fix.
- #483 **P2:** resolving a WhatsApp support ticket never returns its conversation from `human` to the agent (`features/support/actions.ts:150-215`; `features/conversations/inbound.ts:197`), so the guest's next message gets an acknowledgement and then silence. 2 threads since 09-24/25.
- #484 **P2:** the privacy page does not name the AI provider behind the WhatsApp assistant (a cross-border transfer). It also omits refund bank details and billing addresses from what Gharmish collects (`privacyPage` in `messages/en.json` + `ar.json`, `lib/legal.ts`).
- #485 **P2:** the Verified badge says "including any licence the activity requires" (`verifiedBadge.activityBody`, `messages/en.json:3838`), but a licence is optional for individuals and expiry is never tracked; 2 of 4 verified hosts have an approved licence document.
- #486 **P3:** the live gate's Arabic-placeholder check `startsWith('TODO(ar')` does not trim (`features/admin/experience-moderation/lib/live-gate.ts:40`), unlike `lib/ar-placeholder.ts:11`.
- #487 **P3:** the host-application VAT number check `^3\d{14}$` (`features/host-applications/schemas.ts:90`) accepts numbers the admin rule `^3\d{13}3$` (`features/admin/settings/schemas.ts:15`) rejects.

Not filed (housekeeping for the owner): #385 is resolved but still an open P1, and #391 is superseded.

## Method and limitations

- **Sources:** the 11-15 plan and its issues; the PM reports of 11-20 and 11-27; market research 11-26; #7 (last 5), #93 (11-15 → 11-30), #262 (last 3) and #263 (empty); open issues and PRs (REST); `git log`; `pnpm test:coverage`, `pnpm typecheck`, `pnpm lint`, `pnpm audit --prod` and `pnpm outdated` on `c7677d5`; read-only SELECTs on `gharmish-experiences` (aggregates only); Vercel runtime errors over 7 days.
- **Reviewers:** five parallel read-only reviewers (guest, host, ops, engineering, trust). I re-checked every item in the top ten, and every bug filed, against the code or with a fresh query: the `noDates` branch and dock, the featured badge branch, `defaultLocale`, the apply-page branch and the approve refusal, 2 pending applications with 0 documents, 0 admin deliveries, 61 unacknowledged reports, 2 `human` threads, the `liveNoDays` copy, the privacy-page providers, the live-gate check, the VAT regexes, #461's and #302's file lists, and 8 local `UUID_RE` copies.
- **Not verified:**
  - the gate's exact HIGH path list (it lives in the routine prompt; inferred from #262 and #93);
  - whether #462–#475 were merged by hand or by the gate (same login);
  - the desktop share of listing views after burst removal (reviewer figure, about 44%);
  - the PDPL 30-day response deadline and the chargeback window (counsel and HyperPay);
  - the live database's indexes (the FK count comes from `db/schema.ts` only).
- **Test traffic:** a large share of historical bookings are pre-launch test traffic. The ratios above use the last 28 days, which contain no bookings at all.
