# Gharmish development plan — 2027-01-01

> Six-week horizon: 2027-01-01 → 2027-02-12. Written by the Development Planner routine, which runs on the 1st and 15th.
> This plan sits above three other routines: the Nightly Bug Hunter (#7), the weekly PM routine (its 12-25 Top 3: #481 + #585/#268/#399, #101, #478) and the market research (2026-12-31). Defects go to the bug routine; this plan covers improvements only.
> Every number comes from a read-only production query (`gharmish-experiences`), a command run on HEAD `71b960e`, Vercel runtime errors, or the GitHub REST API. All scores are estimates. New items are numbered **V1–V24** (research uses G/H/N/Q; earlier plans used E/F/G/K; the trust reviewer's T-leads are folded into V-ids).

## الملخص بالعربية

1. للخطة الخامسة على التوالي لم يبنِ «المُصلح اليومي» أي بطاقة: طابور الموافقات ٢٠ طلب دمج عالي الخطورة، ولا `/approve` منذ ٣١ أكتوبر. لكن المؤسس يعمل فعلاً عبر قناتين: جلسات Claude Code (#555 و#628) وواتساب (قرأ رسالتي التنبيه الوحيدتين، ووافق على مضيف جديد في ٤ ساعات يوم ٢٧ ديسمبر). لذا تُبنى هذه الخطة على هاتين القناتين بدل GitHub.
2. أهم جديد: أول طلب استضافة منذ ٩١ يوماً (٢٧ ديسمبر) وُثّق في أقل من يوم، لكن المضيف الجديد بلا أي مسودة بعد ٥ أيام، ومثله مضيف آخر منذ ٩٧ يوماً. الاختناق انتقل من «الموافقة» إلى «ما بعد الموافقة»، ورسالة الترحيب عبر واتساب رفضتها Meta (رمز 63049) دون أن يعلم أحد.
3. ثغرتا ثقة قبل أول تحويل للمضيفين: مضيفان يحملان شارة «موثّق» دون أي وثيقة هوية، ويملكان ٧ من ٨ تجارب منشورة وكل الحجوزات المستحقة (٢٦)، وتقييمان من ثلاثة ظاهرين جاءا من حجوزات تجريبية غير مدفوعة.
4. «الآن»: ثلاثة قرارات من سطر واحد تُفرغ الطابور من ٢٠ إلى ١٣ (قاعدة ملف الاختبار، وتحديثات الأمان، ومسار المُصلح)؛ ملخص أسبوعي للمؤسس عبر واتساب بالقالب المعتمد نفسه؛ متابعة تلقائية للمضيف الموافق عليه بلا تجربة؛ توثيق المضيفَين القديمين قبل الدفع؛ تقييمات من حجوزات مدفوعة فقط؛ ملف `llms.txt` صادق (ChatGPT أكبر مصدر زيارات مسمّى)؛ زر واتساب داخل ملاحظة «لا مواعيد»؛ ومسار سلامة لا يعتمد على نموذج الذكاء الاصطناعي.
5. قرارات للمؤسس: موعد رمضان (آخر موعد عملي ١٨ يناير)، والتسمية المؤقتة للمضيفَين القديمين، وإخفاء التقييمين التجريبيين. وموعد ZATCA في ١ فبراير لا يخص غارميش لأنها غير مسجّلة في الضريبة (المبيعات ١٫٣٪ من حد التسجيل الإلزامي).

## Carry-over from the previous plan (2026-12-15)

**0 of the 6 🤖 Now cards were built, for the fifth plan running.** The cause is unchanged: the Fixer's budget rule (owner queue ≥ 8 → only P0/P1/red `main`) held every day. The queue went from 16 to **20 HIGH** (#585, #645, #646 security bumps and #662 joined). #93 logged "Nothing to do" on 12-27, 12-29, 12-30 and 12-31, and "Pipeline clean" on 12-28. Its one working day (12-26) went to reopening P0 fix #268. The cards were specific and labelled correctly. None needed a decision.

**What did ship came from the founder's own sessions, not GitHub approvals.** #628 (12-25, 42 files, merged by hand) closed the 12-25 project-scan findings. A direct commit (12-29) refreshed the Apple Pay domain file. The founder approved the first new host application in 91 days within 4 hours (12-27). The gate merged 7 Bug Hunter fixes and 3 dependency pins; 8 docs PRs landed.

| Item (12-15 id)                                 | Status                   | Evidence                                                                                                                                               |
| ----------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Now 1 · K1 Land the queue + #555 go-live (#320) | ⛔ Not done              | 0 `/approve` in every #262 run 12-15 → 01-01; queue 16 → 20. #555 steps 3–4 (Twilio media auth, `SUPPORT_WHATSAPP`) unconfirmed (Vercel env read: 403) |
| Now 2 · K2 Fixer lane (#481)                    | ⛔ No decision (5th ask) | No owner comment on #481 since 12-01                                                                                                                   |
| Now 3 · K3 WhatsApp ask in no-dates note (#101) | ⛔ Not started (budget)  | HEAD unchanged: `messages/en.json:3252`; `booking-request-form.tsx:212` (`lg:hidden` dock), `:413-427`, `:765-770` → carried as **V7**                 |
| Now 4 · K4 Counted `/ask` route (#477)          | ⛔ Not started (budget)  | Footer still only `mailto:` (`components/layout/footer.tsx:152`) → Next                                                                                |
| Now 5 · K7 Pending applicant can finish (#478)  | ⛔ Not started (budget)  | `host/apply/page.tsx:55` unchanged; both pending applications have 0 documents (218 and 187 days) → Next                                               |
| Now 6 · K5 Real-visitor numbers (#571)          | ⛔ Not started (budget)  | Bursts = 51% of 28-day listing views; `metrics-queries.ts:383-388` unchanged → Next                                                                    |
| Now 7 · K6 Hide day filter (#572)               | ⛔ Not started (budget)  | `search.ts:309-312` unchanged → Next                                                                                                                   |
| Now 8 · K9 Host-supply strip (#573)             | ⛔ Not started (budget)  | Folded into **V3** (the admin row) and Next                                                                                                            |
| Now 9 · K10 Admin WhatsApp says what happened   | ⛔ Not started           | The 12-27 admin page (read) said only the kind name → folded into **V2**                                                                               |
| Now 10 · K8 Lead source attribution (#574)      | ⛔ Not started           | `host_leads` still 0 rows; `/hosting` 87 of 88 views no referrer → Next                                                                                |
| Now 11 · K11 Shared failure-state helper (#575) | ⛔ Not started           | No session started → Next                                                                                                                              |
| Next X1–X17                                     | ⛔ None started          | No branch or PR for K22, G12, G11+N1, F2, K12–K20, G14, E10                                                                                            |

## Where we are

### Engineering mix and pipeline

| Measure                    | Value                                                                                                                                                                            | Source                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Non-merge commits, 30 days | 41: `fix` 18 · `docs` 15 · `chore` 5 · `feat` 3 (all 3 are #555, 12-12 → 12-14). **0 `feat` since the last plan**                                                                | `git log --since='30 days ago' --no-merges` |
| PRs merged since 12-15     | 19: 7 Bug Hunter fixes (gate, NORMAL) · 3 deps pins · 8 docs · 1 founder hand-merge (#628). 0 HIGH routine PRs merged                                                            | `git log --merges`                          |
| Open PRs                   | 20, all HIGH, all **Ready to merge**, all green, oldest 63 days (#256/#257, 10-30). P0 fixes #268, #399; P1 #305, #344, #417, #256; security bumps #585 (15 days), #645, #646    | #262 01-01 00:15                            |
| Bugs open                  | 342: P0 2 · P1 5 · P2 47 · P3 289 (284 on 12-15)                                                                                                                                 | issues API                                  |
| Daily Fixer                | 1 working day in the last 6 logs (12-26, reopened #268); otherwise "Nothing to do" / "Pipeline clean"                                                                            | #93                                         |
| CI, last 50 runs           | 50 of 50 green; median 4.99 min, p90 5.82; #263 empty                                                                                                                            | Actions API                                 |
| Typecheck / lint / tests   | ✅ / 0 errors, 1 known warning / 272 files, 2,883 tests (was 265 / 2,817)                                                                                                        | `pnpm test:coverage` on `71b960e`           |
| Coverage                   | 46.59% statements, 36.66% branches, 37.06% functions, 47.40% lines. Floors still 20/15/15/20 (`vitest.config.ts:55`)                                                             | same                                        |
| Audit / outdated           | 0 high, 11 moderate, 1 low (7 moderate in `next` 16.4.3). 38 packages behind. The four 12-15 Next.js highs are not yet in the audit DB, so CI's `--audit-level=high` stays green | `pnpm audit --prod`, `pnpm outdated`        |
| First production build     | Fails on Next's `SecurityFatalError` every night for 38 nights; passed only on the **third** try 12-31 and 01-01. #585 ends it                                                   | #7                                          |
| Production errors, 7 days  | 5 groups, 7 events, **all one admin session on 12-27** (8 s deadlines, pooler `CONNECTION_DESTROYED` on `/admin`, `/admin/users`) — the day the founder approved the new host    | Vercel `get_runtime_errors`                 |
| Watchdog kills, 30 days    | 19 (14 on the catalogue read), all `active/ClientRead` (connections frozen with their function), none surfaced in admin                                                          | `backend_watchdog_log`                      |

**Health trend (#7, 12-28 → 01-01):** types, lint and tests green every night; no P0/P1; 2–4 new P3s a night, almost all on HIGH paths. Gate throughput stays ~1 merge a day, all NORMAL.

### Funnel (last 28 days, 2026-12-04 → 2027-01-01)

"Real" drops every UTC minute with ≥ 4 events (51 minutes). This is a heuristic and an upper bound: 24–31% of "real" events still fall 01:00–06:00 Riyadh.

| Step                                   | All   | Real | Arabic (real) | Mobile (real) |
| -------------------------------------- | ----- | ---- | ------------- | ------------- |
| Page views                             | 1,311 | 926  | 176           | 387           |
| Searches                               | 5     | 2    | 2             | 0             |
| Listing views (`experience_view`)      | 489   | 242  | 114 (47%)     | 142 (59%)     |
| WhatsApp conversations started         | 0     | —    | —             | —             |
| Booking starts (`bookings.created_at`) | 0     | —    | —             | —             |
| Paid (`paid_at`)                       | 0     | —    | —             | —             |

- **The biggest drop is still listing view → contact:** 242 real listing views → 0 conversations (previous 28 days: 204 → 1). Last conversation 2026-11-24; last paid booking 2026-10-02 (91 days).
- **Arabic visitors land on listings, English on home:** real home views are 93% English (565 of 606), real listing views 47% Arabic.
- **ChatGPT is the largest named referrer** (11 events, 7 listing views, all mobile); Google 8. 1,802 of 1,826 events have no referrer.
- Weekly page views (weeks of 11-30 → 12-28): 579 · 272 · 374 · 288 · 194 (partial week).

### Supply and operations (2027-01-01)

| Measure              | Value                                                                                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hosts                | 5 verified (3 with an IBAN) · 1 pending · 1 suspended                                                                                                       |
| Who holds the supply | **2 legacy verified hosts (created 05-15, no application, no KYC documents) own 7 of 8 live listings and all 26 owed bookings.** 3 KYC-verified hosts own 1 |
| Activation           | 2 of 3 KYC-verified hosts have **0 listings**: one approved 97 days ago, one approved 12-27 (5 days). Each signed in only on approval day                   |
| Applications         | 4 approved · 2 pending (0 documents, 218 and 187 days) · 1 rejected. **New: 1 on 12-27 (web, Arabic mobile), approved in 0.2 days**                         |
| Listings             | 8 live, **0 sellable** (owner decision since 10-12) · 1 draft                                                                                               |
| Host leads           | 0 rows (recruiter live since 12-14); 0 new WhatsApp conversations in December                                                                               |
| Notifications, 45 d  | 1 failure: the 12-27 `application_approved` WhatsApp, **Twilio 63049** (Meta declined delivery). Email reached the host. Nothing retried or alerted         |
| Admin WhatsApp rail  | 2 deliveries ever (12-12, 12-27), **both read**                                                                                                             |
| Admin alerts         | 94 unacknowledged: 92 `support_daily_report`, 1 `host_application_submitted` (acted on, never acknowledged), 1 `settle_anomaly`. Last ack 10-31             |
| Reviews              | 3 visible; **2 of them from bookings that were never paid** (May test traffic)                                                                              |
| Owed to hosts        | 26 bookings, SAR 4,810 gross, 0 `payouts` rows ever (#279)                                                                                                  |
| Wallet / refunds     | 13 ledger rows, sum 0, no negative balance; 8 of 8 refunded-paid bookings reconcile                                                                         |
| VAT                  | Off, unregistered; rolling 12-month net paid sales SAR 4,940 = 1.3% of the SAR 375,000 mandatory line                                                       |

## Improvement register

Value 1–5 (revenue, supply, trust, founder time). Confidence 1–5. Effort S = 1, M = 2, L = 4. Sorted by value ÷ effort. **Estimates, not measurements.** "Tier" is the expected merge-gate tier from the paths touched; the gate decides.

| ID   | Item                                                                                                                                 | V   | C   | Eff | V/E | Tier   | Evidence (short)                                                                                                                                                                  | Executor        |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------ | --- | --- | --- | --- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| V1   | Three one-line gate/Fixer rules that drain the queue 20 → 13 without reading diffs                                                   | 5   | 5   | S   | 5.0 | —      | #302, #520, #532, #662 are HIGH only because `booking-email.senders.test.ts` misses the `booking-email-*` exception (#262 01-01); #585/#645/#646 are lockfile-only security bumps | 🧑‍⚖️              |
| V2   | Sunday WhatsApp brief to the founder on the approved `admin_alert` template + quiet daily report                                     | 5   | 4   | S   | 5.0 | HIGH   | Both admin WhatsApp pages ever were read; 92 email reports unacknowledged, report saved unacked (`features/support-agent/report.ts:196-198`); template `internal.ts:80-128`       | 💻              |
| V4   | Legacy "Verified" hosts finish KYC before the first payout; badge only with approved KYC                                             | 5   | 5   | S   | 5.0 | HIGH   | 2 verified hosts, no application/documents, 7 of 8 live listings, 26 of 26 owed bookings; payout refuses only suspended/no-IBAN (`features/admin/payouts/actions.ts:76-80`)       | 💻 🧑‍⚖️           |
| V5   | Reviews only from paid, completed bookings                                                                                           | 4   | 5   | S   | 4.0 | NORMAL | 2 of 3 visible reviews from unpaid bookings; gate checks status only (`features/reviews/actions.ts:100-103`); trust page promises otherwise (`en.json:4274-4275`)                 | 🤖              |
| V6   | Honest `/llms.txt`: not bookable yet, WhatsApp ask, Arabic titles                                                                    | 4   | 4   | S   | 4.0 | NORMAL | ChatGPT is the top named referrer; `app/llms.txt/route.ts:63` says bookings "confirm at payment" while 0 of 8 are sellable; titles EN only (`:72-89`)                             | 🤖              |
| V7   | K3 carried: WhatsApp ask inside the no-dates note on every breakpoint + listing link (#101)                                          | 4   | 5   | S   | 4.0 | NORMAL | 242 real listing views → 0 conversations; dock hides while the note shows (`booking-request-form.tsx:413-427`); note has no link (`:765-770`)                                     | 🤖              |
| V8   | Safety path that does not depend on the model: AR/EN keyword check + emergency numbers                                               | 4   | 4   | S   | 4.0 | HIGH   | `failSafe` files every unanswered turn as `other`/`high` (`agent.ts:376-379`); 911/997/998 only in `knowledge.ts:65`, 0 hits in `messages/*.json`; #618, #653 open                | 💻              |
| V9   | A failed host approval/decline notice alerts the admin; template category drift check                                                | 3   | 4   | S   | 3.0 | HIGH   | 12-27 approval WhatsApp failed (63049) silently; retry sweep re-fires booking types only (`maintenance/passes/comms.ts:177-207`). Bug filed this run                              | 💻 🔑           |
| V10  | `fetch_types: false` on both postgres clients                                                                                        | 3   | 3   | S   | 3.0 | HIGH   | Type lookup = 141 s of the app role's 556 s DB time (25%), 104,640 calls (`pg_stat_statements`); missing at `lib/db.ts:70,269`                                                    | 💻              |
| V11  | Coverage floors per money folder (F4 #370 refreshed)                                                                                 | 3   | 5   | S   | 3.0 | NORMAL | Floors 20/15/15/20 vs 46.6/36.7/37.1/47.4 measured (`vitest.config.ts:55`)                                                                                                        | 🤖              |
| V12  | Nightly money-invariants pass before dates reopen                                                                                    | 3   | 4   | S   | 3.0 | HIGH   | 0 triggers in `public`; `passes/finance.ts` checks VAT and negative take only; first refund after reopen will be the first in 3 months                                            | 💻              |
| V13  | Host "report a problem with this booking" link                                                                                       | 3   | 3   | S   | 3.0 | NORMAL | Disputes are guest-only (`features/disputes/actions.ts:66`); host booking page has no report/safety entry                                                                         | 🤖              |
| V3   | Approved host with no listing: day-2/7/21 follow-up + `/admin` queue row                                                             | 5   | 4   | M   | 2.5 | HIGH   | 2 of 3 KYC hosts never drafted (97 d, 5 d); `host-onboarding.ts:40-78` only runs when the host writes in; no pass for idle verified hosts                                         | 💻 (🔑 later)   |
| V14  | G20 Ramadan schedule per listing (promoted from Later)                                                                               | 4   | 3   | M   | 2.0 | HIGH   | Ramadan ≈ 02-08; 6 of 8 listings start 07:30–09:00; 0 Ramadan code; card needs ~3 weeks → decide by 01-18                                                                         | 🧑‍⚖️ 💻 🗄        |
| V15  | Pre-model redaction of Saudi ID / IBAN in the WhatsApp application + AI processor on `/privacy`                                      | 4   | 4   | M   | 2.0 | HIGH   | Model reads ID/IBAN and passes them as tool args (`tools-host-application.ts:400-417`); processor list names no AI provider (`en.json:4476`)                                      | 💻 🧑‍⚖️           |
| V16  | Failed-payment page explains the reason + WhatsApp (reopen readiness)                                                                | 3   | 3   | M   | 1.5 | HIGH   | 63 failed vs 34 paid historically; 37 are `200.300.404` (widget opened, never submitted); one generic message (`book/confirmed/[ref]/page.tsx:327-398`)                           | 💻              |
| V17  | G10 Arabic default for Saudi visitors (carried, stronger evidence)                                                                   | 3   | 3   | S   | 3.0 | HIGH   | Real home views 93% English vs listing views 47% Arabic; `lib/i18n.ts:14` `defaultLocale: 'en'`                                                                                   | 🧑‍⚖️ 💻           |
| V18  | Node 22 → 24 before Node 22 end-of-life (2027-04-30)                                                                                 | 2   | 5   | S   | 2.0 | HIGH   | `engines ">=22 <23"`, CI and `.nvmrc` pin 22; Vercel project `nodeVersion: 22.x`                                                                                                  | 💻              |
| V19  | Split `features/support-agent/tools.ts` by tool family                                                                               | 2   | 4   | M   | 1.0 | HIGH   | 1,055 lines; cited by 26 of 342 open bugs; caused #256's conflict with #555                                                                                                       | 💻 (after #256) |
| V20  | Tested `bookingFormView()` view-model for the 1,341-line booking form                                                                | 2   | 3   | M   | 1.0 | NORMAL | `features/bookings/components` 1.6% line coverage; 5 open bugs name the file; K3's bug lives in its state                                                                         | 💻              |
| Carr | K4 `/ask` (#477) · K7 (#478) · K5 (#571) · K6 (#572) · K8 (#574) · K11 (#575) · K22 · G12 · G11+N1 · F2 (#368) · K12–K17 · K19 · G14 | —   | —   | —   | —   | —      | Evidence refreshed in the carry-over table; unchanged otherwise                                                                                                                   | as before       |

**Dropped, re-ranked or linked instead:**

- **K18 VAT switch-on gate → Later.** The 2027-02-01 ZATCA wave applies to VAT-registered taxpayers. Gharmish is unregistered at 1.3% of the mandatory line, and `passes/finance.ts:93-121` already alerts at 90%. Decision 7 loses its date.
- **Alert hygiene** is #276 (E5); its first half (report stored acknowledged, all-zero days quiet) rides in V2's session. Not a new issue.
- **T1 badge integrity** is #18 (N5, 10-09); V4 revives it with the payout angle and updates #18.
- **"Approved-host first listing" UI** is #369 (F3); V3 adds the follow-up pass and admin row; #369 stays the 🤖 UI slice.
- **Database indexes / N+1:** not warranted. Tables are tiny (bookings 125, experiences 9); the watchdog kills are frozen connections, not slow SQL (evidence for K15, still in Next).
- **IBAN letter required in the application while `/hosting` says "only if we ask"** (`en.json:1807`): copy mismatch handed to the bug routine as part of the host-flow findings; dropping the requirement needs a founder decision (Decision 6).

## Themes

1. **Work through the channels the founder actually uses** (V1, V2): the founder ships through sessions and reads WhatsApp; nine weeks of GitHub `/approve` asks got nothing. Cut the ask to rules that drain the queue and move the weekly ask to WhatsApp.
2. **Activate approved hosts** (V3, V9, then K7, K8): approval takes hours; after it, nothing happens. Two of three KYC hosts never drafted.
3. **Make the trust claims true before money moves** (V4, V5, V8, V12, V15): a badge without KYC on the hosts who will receive the first payout, reviews from test bookings, and a safety path that relies on the model.
4. **Turn listing views and AI referrals into conversations** (V6, V7, then K4, V14, V17): 242 real listing views → 0 conversations; ChatGPT is the top named source.
5. **Keep the platform cheap to run** (V10, V11, V18, V19, V20): small, specific items, no rewrites.

**Balance:** Now holds 2 guest items (V6, V7), 3 host items (V3, V4 partly, V9 via bug), 2 founder/admin items (V1, V2) and 2 trust items (V5, V8). Checkout stays out on purpose: nothing is sellable.

## Now / Next / Later roadmap

### Now (weeks 1–2, alongside PM Top 3: #481 + #585/#268/#399, #101, #478)

| #   | Item                                                                  | Theme | Size | Executor | Depends on                                   | Flags    | Issue          |
| --- | --------------------------------------------------------------------- | ----- | ---- | -------- | -------------------------------------------- | -------- | -------------- |
| 1   | V1 Three gate/Fixer rules (test-file glob, security deps, Fixer lane) | 1     | S    | 🧑‍⚖️       | —                                            | 🧑‍⚖️       | #481 (updated) |
| 2   | V2 Sunday WhatsApp brief + quiet daily report                         | 1     | S    | 💻       | —                                            | —        | #480 (updated) |
| 3   | V4 Legacy verified hosts finish KYC before first payout               | 3     | S    | 💻 🧑‍⚖️    | Decision 2 (interim label); #279             | 🧑‍⚖️       | #18 (updated)  |
| 4   | V5 Reviews only from paid bookings                                    | 3     | S    | 🤖       | V1(c) or queue < 8                           | —        | #663           |
| 5   | V6 Honest `/llms.txt`                                                 | 4     | S    | 🤖       | V1(c) or queue < 8                           | —        | #664           |
| 6   | V7 WhatsApp ask in the no-dates note (K3)                             | 4     | S    | 🤖       | V1(c) or queue < 8                           | —        | #101 (updated) |
| 7   | V3 Approved host, no listing: follow-up pass + admin row              | 2     | M    | 💻       | — (host WhatsApp nudge waits on 🔑 template) | 🔑 later | #665           |
| 8   | V8 Model-independent safety path (+ #618, #653)                       | 3     | S    | 💻       | —                                            | —        | #666           |

**Capacity:** three 🤖 S cards, all expected NORMAL. They start the day V1(c) is answered or the queue drops below 8. V1(a) + V1(b) alone take the queue from 20 to 13 with no diff reading; approving the two P0s and four P1s the Fixer already listed takes it to 7, under the cap. The three 💻 items (V2, V3, V8) fit one founder session each; V2 first, because every later ask travels on it.

### Next (weeks 3–6)

| #   | Item                                                            | Theme | Size | Executor | Depends on                  | Flags |
| --- | --------------------------------------------------------------- | ----- | ---- | -------- | --------------------------- | ----- |
| X1  | V14 Ramadan schedule per listing (G20)                          | 4     | M    | 💻 🗄    | Decision 1 by 01-18         | 🧑‍⚖️ 🗄 |
| X2  | V9 Failed host notices alert + template category check          | 2     | S    | 💻 🔑    | #667                        | 🔑    |
| X3  | K7 Pending applicant can finish on the web (#478)               | 2     | S    | 🤖       | V1(c)                       | —     |
| X4  | K4 One counted `/ask` route, incl. footer and host pages (#477) | 4     | S    | 🤖       | after V7                    | —     |
| X5  | V15 Pre-model ID/IBAN redaction + AI processor on `/privacy`    | 3     | M    | 💻 🧑‍⚖️    | Counsel; terms version bump | 🧑‍⚖️    |
| X6  | V12 Money-invariants pass                                       | 3     | S    | 💻       | —                           | —     |
| X7  | V10 `fetch_types: false`                                        | 5     | S    | 💻       | `e2e-db` array-column read  | —     |
| X8  | V11 Per-folder coverage floors (#370)                           | 5     | S    | 🤖       | V1(c)                       | —     |
| X9  | V13 Host "report a problem" link                                | 3     | S    | 🤖       | after V8 (routing)          | —     |
| X10 | V16 Failed-payment reasons + WhatsApp                           | 4     | M    | 💻       | before dates reopen         | —     |
| X11 | K5 Real-visitor numbers (#571) + K6 day filter (#572)           | 4     | S    | 🤖       | V1(c)                       | —     |
| X12 | K8 Lead source attribution (#574)                               | 2     | M    | 💻 🗄    | first leads                 | 🗄    |
| X13 | K15 Watchdog + failed-send health row on `/admin`               | 1     | S    | 💻       | after V2                    | —     |
| X14 | V17 Arabic default for Saudi visitors (G10)                     | 4     | S    | 🧑‍⚖️ 💻    | Decision 5                  | 🧑‍⚖️    |
| X15 | V18 Node 24                                                     | 5     | S    | 💻       | #585 merged                 | —     |

### Later (parked, with the trigger that would promote each)

- **K18 VAT switch-on gate:** promote when the VAT-threshold alert fires or voluntary registration is decided.
- **V19 split `support-agent/tools.ts`:** promote once #256 merges (it conflicts with every split).
- **V20 `bookingFormView()` view-model:** promote with the reopen date, before any booking-form change.
- **Majors catch-up (Sentry 11, `@anthropic-ai/sdk` 1.x):** promote after #585; Sentry 11 clears 5 of the moderate advisories.
- **Host WhatsApp nudge for idle approved hosts (V3 part 2):** promote when Meta approves a strictly transactional utility template (see V9).
- **Ask for the IBAN at first payout instead of in the application:** promote on Decision 6.
- **K11 failure-state helper, K12 input text, K13 booking view-state, K14 cron progress, K16 alert retention, K17 refund promise, K19 retention schedule, K22, G12, G11+N1, G14, E10:** triggers unchanged from the 12-15 plan; all are HIGH and wait for V1.
- **Seasonal landing page (Ramadan/winter):** promote on Decision 1 if Ramadan sessions will run.

## Build cards

### Now

#### V1 — Three rules that drain the queue without reading a diff (🧑‍⚖️)

- **Goal:** the owner queue falls below the Fixer's cap of 8 through rules, not through twenty separate reviews.
- **Why now:** 20 HIGH PRs, 0 `/approve` since 10-31 (#262, every run). Five plans of 🤖 cards were never built because of that cap. #302, #520, #532 and #662 are HIGH only because their test file `features/bookings/lib/booking-email.senders.test.ts` (dot) misses the gate's `booking-email-*` exception (hyphen), as the gate's own 01-01 review says. #585, #645 and #646 touch only `package.json` and `pnpm-lock.yaml` and fix published advisories; the first production build has failed on Next's security notice for 38 nights.
- **Scope in:** three sentences from the founder, on #481: (a) the gate's `booking-email-*` exception becomes `booking-email*` (queue 20 → 16); (b) a `chore(deps)` PR that touches only `package.json` + lockfile, fixes a published advisory, is green on all three jobs and has soaked 48 h is NORMAL (16 → 13); (c) the Fixer may build NORMAL `improvement` S cards listed under Now in #20 regardless of the queue (K2, fifth ask).
- **Scope out:** any change to what counts as HIGH for application code.
- **Approach:** the routines' prompts live outside the repo; the founder edits the gate and Fixer routines, or replies on #481 and the next session applies it. No code.
- **Acceptance:** #262's next run classifies #302/#520/#532/#662 NORMAL and merges them; #585 merges after 48 h green; #93 logs a 🤖 card built.
- **Metric:** owner queue size in #262 (20 today); 🤖 cards shipped per plan (0 for five plans).
- **Risks:** (b) lets a bad lockfile through; the three CI jobs plus the 48 h soak are the guard, and the gate still rejects new packages.

#### V2 — Sunday WhatsApp brief to the founder + a quiet daily report (💻, HIGH) — #480

- **Goal:** one WhatsApp message every Sunday 09:00 Riyadh tells the founder what is waiting and links to it; the daily report stops filling the alert queue.
- **Why now:** both admin WhatsApp pages ever sent (12-12, 12-27) were **read**, and the founder acted on the 12-27 one the same day. Meanwhile 92 daily-report emails sit unacknowledged, 58 of the last 60 with nothing in them. The report is inserted as an unacknowledged alert (`features/support-agent/report.ts:196-198`) although its own comment (`:17-23`) says "a report is not a page". The approved `admin_alert` template (`lib/notifications/whatsapp/templates/internal.ts:80-128`) takes a one-line summary and a link button, so **no new Meta template is needed**.
- **Scope in:** (1) a weekly maintenance pass (Sunday, 06:00 UTC, deduped by ISO week) that sends `admin_alert` with a ≤ 160-character Arabic+English summary: HIGH PRs awaiting approval (public REST count, no token), actionable alerts, conversations waiting for a person, verified hosts with 0 listings, SAR owed to hosts; link to `/admin/brief`. (2) `/admin/brief`: the same numbers with links (PR list on GitHub, `/admin/alerts`, `/admin/host-leads`, `/admin/payouts`). (3) `report.ts` inserts the daily report with `acknowledgedAt: now` and skips the email on all-zero days (#276 part 1).
- **Scope out:** two-way commands on WhatsApp; approving PRs from WhatsApp.
- **Approach:** `features/maintenance/passes/founder-brief.ts` (+ test), registered in `features/maintenance/passes/config.ts`; numbers from existing queries (`features/admin/dashboard/queries.ts`, `features/host-leads/queries.ts`, `features/bookings/lib/payout-sql.ts`); page `app/[locale]/admin/brief/page.tsx`; copy in `messages/{en,ar}.json` under `adminBrief`.
- **Acceptance:** [ ] one delivery per ISO week in `notification_deliveries` (`type = 'admin_alert'`, dedupe key `founder-brief:<yyyy-ww>`); [ ] summary contains no personal data; [ ] a fail in one count still sends the rest ("—"); [ ] daily report rows are created acknowledged; [ ] an all-zero day sends no email; [ ] tests for week dedupe and the zero-day skip.
- **Arabic/RTL and Saudi:** Arabic first in the summary; Sunday is the first working day in KSA; numbers in Western digits as elsewhere in admin copy.
- **Metric:** `select count(*) from notification_deliveries where type='admin_alert' and recipient_type='admin' and status='read'` per week; owner queue size a week after the first brief.
- **Size / executor:** S–M, 💻, HIGH. No migration, no new dependency, no new template.
- **Risks:** Meta may treat a weekly digest as marketing (see V9's 63049). Keep the body transactional ("N items need you"), and send through the existing utility template only.

#### V4 — Legacy "Verified" hosts finish KYC before the first payout (💻 🧑‍⚖️, HIGH) — #18

- **Goal:** no host is paid, or shown as "Verified", without an approved application and approved identity documents.
- **Why now:** 2 of the 5 verified hosts (created 2026-05) have no application and no documents, yet hold **7 of 8 live listings and all 26 owed bookings** (SAR 4,810 gross). The first payout ever (#279) will go to them. `features/admin/payouts/actions.ts:76-80` refuses only `suspended` and missing IBAN. The trust page says a person reviews every identity document before the badge appears (`messages/en.json:4259,4267`); the host page emits `hasCredential` (`app/[locale]/(site)/hosts/[slug]/page.tsx:172`).
- **Scope in:** (1) `hostKycComplete(hostId)` in `features/hosts/` (approved application linked by `host_id` or `user_id`, with approved documents); (2) the payout action returns `no_kyc` without it, with admin copy; (3) the badge and `hasCredential` require it; an interim label per Decision 2; (4) founder outreach: both hosts complete `/host/apply` (or the in-chat application) with ID and IBAN letter.
- **Scope out:** Nafath; a separate `/host/verify` flow (#18's original scope) unless outreach shows `/host/apply` cannot link to an existing host.
- **Acceptance:** [ ] payout test: verified + IBAN + no approved application → `no_kyc`; [ ] badge hidden for such a host; [ ] JSON-LD has no `hasCredential` for them; [ ] en + ar copy.
- **Metric:** verified hosts without approved KYC (2 today → 0), query in this plan's method section.
- **Size / executor:** S code + outreach; 💻 (HIGH: `features/admin/payouts/**`) + 🧑‍⚖️.
- **Risks:** the two hosts carry almost all supply; hiding their badge may cost trust on 7 listings. Decision 2 chooses the interim wording.

#### V5 — Reviews only from paid, completed bookings (🤖, NORMAL expected) — #663

- **Goal:** a review can be written only for a booking that is `completed` **and** `payment_status = 'paid'`.
- **Why now:** 3 visible reviews; 2 come from May bookings that were never paid. `features/reviews/actions.ts:84-103` reads `status` only. The trust page says only guests who completed a booking can review (`messages/en.json:4274-4275`); reviews feed Product JSON-LD (`features/reviews/lib/review-json-ld.ts`).
- **Scope in:** add `paymentStatus: true` to the columns at `features/reviews/actions.ts:87`; return `{ success: false, message: 'wrong_state', values }` unless `status === 'completed' && paymentStatus === 'paid'`; same check wherever the review form is offered (search `features/reviews` and `app/[locale]/(site)/me` for the eligibility read); unit tests.
- **Scope out:** hiding the two existing reviews (founder, in `/admin/reviews`, Decision 3); any schema change.
- **Acceptance:** [ ] test: completed + unpaid → `wrong_state`; [ ] completed + paid → proceeds; [ ] the review prompt is not shown for unpaid bookings; [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test` green.
- **Arabic/RTL:** no new copy (reuses `wrong_state`).
- **Metric:** `select count(*) from reviews r join bookings b on b.id=r.booking_id where r.hidden_at is null and b.payment_status <> 'paid'` → 0 (2 today, after Decision 3).
- **Size / executor:** S, 🤖. Depends on V1(c) or queue < 8.
- **Risks:** none known; `features/reviews` coverage is 16%, so the new tests matter.

#### V6 — Honest `/llms.txt` (🤖, NORMAL expected) — #664

- **Goal:** what AI assistants read about Gharmish matches the site today: no bookable dates yet, ask on WhatsApp, Arabic titles included.
- **Why now:** ChatGPT is the largest named referrer in 28 days (11 events, 7 listing views, all mobile). `app/llms.txt/route.ts:63` says "instant-book experiences confirm at payment" while 0 of 8 live listings can be booked; the experience loop (`:71-89`) prints English title and description only and no availability or contact line.
- **Scope in:** in `app/llms.txt/route.ts`: (1) a Bookings line computed from the data — when no live listing has weekdays, say dates are not open yet and questions go to WhatsApp (reuse the support number helper the listing page uses for its `wa.me` link); otherwise keep today's line; (2) per experience, add the Arabic title and an "Availability: open dates / no open dates yet" line from `availability_weekdays`; (3) a `## Contact` section with the WhatsApp link and `/ar` URL form. Update the route's test (or add one) with both states.
- **Scope out:** `llms-full.txt`, sitemap, JSON-LD changes; the SAR 5 test listing (Decision 4).
- **Acceptance:** [ ] with all listings weekday-empty, output contains no "confirm at payment" and contains the WhatsApp line; [ ] with one listing having weekdays, the old Bookings line returns; [ ] each experience block has `Title (ar)`; [ ] typecheck, lint, test green.
- **Metric:** referrals from `chatgpt.com` → WhatsApp conversations (needs K4 to count taps); meanwhile `analytics_events` rows with `referrer_host like '%chatgpt%'` per week.
- **Size / executor:** S, 🤖.
- **Risks:** exposing the support number to crawlers (it is already on every listing page).

#### V7 — WhatsApp ask inside the no-dates note (🤖, NORMAL expected) — #101 (K3, carried)

The card on #101 stands (updated 12-15 and 12-25). HEAD lines are unchanged: copy `messages/en.json:3252`, dock `booking-request-form.tsx:212` (`lg:hidden`) and `:413-427`, note `:765-770`, prefill `en.json:3176`. **One addition from this run:** the prefill should read as a reopen request («أبلغوني حين تُفتح مواعيد لـ… [الرابط]»), so each tap doubles as a notify-me signal while nobody creates accounts (#11 stays parked). Metric: WhatsApp conversations started per week (0 in December).

#### V3 — Approved host with no listing: follow-up pass and admin row (💻, HIGH) — #665

- **Goal:** no approved host goes quiet without the founder knowing within 2 days, and the host gets a clear next step by email.
- **Why now:** 2 of 3 KYC-verified hosts never created a draft (approved 97 days and 5 days ago); each signed in only on approval day. `features/support-agent/host-onboarding.ts:40-78` computes next steps but runs only when a host writes in on WhatsApp. No maintenance pass looks at verified hosts with 0 listings (`features/maintenance/passes/` has none). The 12-27 host's WhatsApp welcome failed (63049), so email is the only channel that reached them.
- **Scope in:** (1) `listIdleVerifiedHosts(now)` (verified, not suspended, 0 experiences or only a draft untouched 7 days) in `features/host-onboarding/` or next to `features/host-leads/followup.ts`; (2) a pass that, at days 2, 7 and 21 after `hosts.created_at`, raises an `admin_alert` kind `host_idle` (no personal data in `detail` beyond host id) and sends the host an email listing the `hostOnboardingStatus` steps with a link to `/host/experiences/new`; dedupe via `notification_deliveries.dedupe_key`; (3) an "Approved hosts with no listing" row in the `/admin` work queue (`app/[locale]/admin/page.tsx:195-245`, `features/admin/dashboard/queries.ts:62-86`).
- **Scope out:** the host WhatsApp nudge (needs a new Meta template → Later); drafting a listing for the host.
- **Acceptance:** [ ] pass test with hosts at day 1/2/7/21/22 → alerts only on 2/7/21; [ ] one email per host per step; [ ] a host with a live listing is never picked; [ ] admin row count matches the query below; [ ] en + ar email copy.
- **Arabic/RTL and Saudi:** Arabic first when the host's locale is `ar`; the email says a person from the team will call, which is the expected follow-up in Aseer.
- **Metric:** `select count(*) from hosts h where verification_status='verified' and not exists (select 1 from experiences x where x.host_id=h.id)` (2 today); days from approval to first draft.
- **Size / executor:** M, 💻, HIGH (new alert kind, `features/admin/**`). No migration: `admin_alerts.kind` is `text` with a TypeScript enum (`db/schema.ts:2319`), so `host_idle` is added to `ADMIN_ALERT_KINDS` only.
- **Risks:** nagging a host who said no; stop after day 21 and let the founder mark "not now".

#### V8 — A safety path that does not depend on the model (💻, HIGH) — #666

- **Goal:** a WhatsApp message that reports an accident, injury or danger becomes an `urgent` `safety_incident` ticket and gets emergency numbers even when the model refuses, fails or is switched off.
- **Why now:** when a turn fails, `failSafe` opens a ticket as `other`/`high` (`features/support-agent/agent.ts:376-379`), losing the 15-minute urgent floor (`features/support/tickets.ts:30,37`). The likeliest refusal is exactly a distressing message. 911 / 997 / 998 appear only in the model's knowledge (`features/support-agent/knowledge.ts:65`); 0 hits in `messages/en.json` and `messages/ar.json`. The fixed acknowledgement says "contact your host directly" (`lib/notifications/whatsapp/templates/internal.ts:138-147`). #618 (ticket cap swallows safety escalations) and #653 (urgent SLA re-paged hourly) are open on the same path.
- **Scope in:** (1) pure `looksLikeSafetyIncident(text)` in `features/support/safety-keywords.ts` with Arabic and English lists (e.g. حادث، إصابة، إسعاف، طوارئ، مفقود، غرق، سيل، حريق، تحرش؛ accident, injured, ambulance, emergency, missing, drowning, flood, fire, harassed) and tests, including Arabic-Indic digits and diacritics; (2) call it in `failSafe` and in the human-held thread path (`features/conversations/inbound.ts:428`) before any model call; on a match: category `safety_incident`, priority `urgent`, bypass the daily ticket cap (fixes #618); (3) acknowledgement text with "911 · 997 إسعاف · 998 الدفاع المدني" in the free-form window; (4) the three numbers on the confirmed-booking page and `/trust-and-safety` (en + ar); (5) re-page a breached urgent SLA on the next run of the 15-minute check if one exists, else note #653 as the follow-up.
- **Scope out:** new templates; changing the model prompt.
- **Acceptance:** [ ] table test of 20 AR/EN phrases (10 match, 10 must not, e.g. «حادث» in a listing name); [ ] failSafe with a matching message → urgent `safety_incident`; [ ] capped conversation + match → ticket still created; [ ] emergency numbers render on both pages in both locales.
- **Metric:** `select priority, category, count(*) from support_tickets group by 1,2` (no safety tickets yet; the point is that one is never mis-filed).
- **Size / executor:** S–M, 💻, HIGH (`features/support-agent/**`, `features/conversations`).
- **Risks:** false positives page the founder; keep the list narrow and log matches.

### Next (compact cards)

- **X1 V14 — Ramadan schedule (G20).** Per-listing Ramadan start times (after iftar/taraweeh) in a `ramadan_schedule` column or table, shown on the listing and used by availability. 6 of 8 listings start 07:30–09:00. Needs Decision 1 by 01-18. M, 🗄, HIGH.
- **X2 V9 — Failed host notices.** A failed `application_approved`/`application_declined` delivery raises an admin alert ("reached by email only"); `pnpm whatsapp:templates status` compares Meta's approved category with the registry (`lib/notifications/whatsapp/templates/host.ts:515-518`, `UTILITY`). Bug #667 covers the silent failure. S, HIGH, 🔑 if the template is reworded.
- **X3 K7 / X4 K4:** cards on #478 and #477. K4 adds the footer (`mailto:` only today) and `/hosts/[slug]` (145 real views).
- **X5 V15 — Pre-model redaction.** Extract Saudi ID (10 digits starting 1 or 2) and `SA` IBAN from the inbound text before the model call (`tools-host-application.ts:400-417`), replace with tokens, save from the extracted values; name the AI provider and transfer basis in `privacyPage.sharing`/`storage` (en + ar) with a `CURRENT_TERMS_VERSION` bump. M, HIGH, counsel.
- **X6 V12 — Money invariants.** Pass `money-invariants` in `features/maintenance/passes/finance.ts`: refunded ⇒ paid; `refunded_amount_sar + forfeited_sar = total_amount`; cash refund events = refunded amount; no negative wallet. Alert by count fingerprint. S, HIGH.
- **X7 V10 — `fetch_types: false`** at `lib/db.ts:70,269`, proven by an `e2e-db` read of an `int[]` column (`availability_weekdays`). S, HIGH.
- **X8 V11 — Coverage floors (#370):** per-folder floors ~2 points under today for `features/bookings/lib`, `features/payments/lib`, `features/maintenance/passes`, `app/api/webhooks`; global floors to 44/34/35/45. S, 🤖.
- **X9 V13 — Host report link:** "Report a problem with this booking" on `app/[locale]/host/(dashboard)/bookings/[ref]/page.tsx`, opening the support WhatsApp with the reference and «بلاغ مضيف» prefilled. S, 🤖.
- **X10 V16 — Failed-payment reasons:** map the last gateway result code to three messages (verification not completed, cancelled, declined by bank) plus a WhatsApp link on `book/confirmed/[ref]`. M, HIGH, before reopen.
- **X11 K5 + K6:** cards on #571, #572. K5 also drops the `{search_term_string}` crawler rows from the zero-result KPI (`capture.ts:231`).
- **X12 K8:** card on #574. **X13 K15:** health row adds failed sends by type and error code (the 63049 would have shown). **X14 V17 G10:** Decision 5. **X15 V18:** Node 24 in `package.json` `engines`, `.nvmrc`, CI and the Vercel project setting.

## Decisions needed from the founder

1. **Ramadan (V14):** will any listing run in Ramadan (≈ 02-08), and from which date? The card needs ~3 weeks, so the last practical answer date is **2027-01-18**.
2. **V4 interim label:** while the two legacy hosts finish KYC, hide their "Verified" badge or show a neutral label (e.g. «شريك مؤسس» / "Founding host")? And will you ask both to complete `/host/apply` this month?
3. **Two reviews from unpaid May bookings:** hide them in `/admin/reviews`?
4. **V1 (a)(b)(c):** three sentences on #481 (see the card). This is the fifth plan asking for (c).
5. **G10 / V17:** should Saudi visitors land on `/ar` by default?
6. **IBAN letter at application:** keep requiring it, or ask only before the first payout (as `/hosting` already says, `en.json:1807`)?
7. **#279 (unchanged):** are the 26 owed bookings real? V4 is a precondition either way.
8. **SAR 5 test listing (unchanged):** it is now the most-viewed listing (41 of 242 real views).
9. **K18 / ZATCA:** no date pressure — confirm with the accountant that no voluntary VAT registration is planned; the 90% threshold alert stays on.

## Handed to the bug routine

- Filed this run: #667 (P3) — the 12-27 host approval WhatsApp failed with Twilio 63049 and nothing retried or alerted.
- Filed this run: #668 (P3) — `ar.json` `hostExperiences.form.inclusionsPlaceholder` and `whatToBringPlaceholder` are English (P3).
- Linked, not re-filed: #618, #653 (safety path, in V8), #276 (alert hygiene, in V2), #568 (ID/IBAN in `admin_alerts`), #483 (threads stuck in `human`).

## Method and limitations

- Five read-only reviewers (guest, host, operations, engineering, trust) ran in parallel; every Now item was re-checked on HEAD `71b960e` by reading the cited lines or re-running the query (V4 host/KYC split, V5 review/payment split, V8 `failSafe`, V2 `report.ts`, V6 `llms.txt`, V9 delivery failure, V10 `lib/db.ts`).
- V4 query: verified hosts joined to `host_applications` (`status = 'approved'`, by `host_id` or `user_id`), counting live listings and completed-paid-unpaid-out bookings.
- The "real visitor" split is a heuristic (≥ 4 events per minute); there is no session id. WhatsApp taps are not recorded, so the listing → conversation drop is inferred from conversations started.
- Not verified: Vercel production env values (403, by design), Twilio media auth and Meta template categories (no console access), the production agent model. `pg_stat_statements` numbers (V10) are cumulative since 2026-05-15.
- The clone is shallow (history from 2026-11), so churn numbers cover ~2 months. Scores are estimates. Bug counts use labels.
