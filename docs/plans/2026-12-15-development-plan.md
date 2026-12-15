# Gharmish development plan — 2026-12-15

> Six-week horizon: 2026-12-15 → 2027-01-26. Written by the Development Planner routine, which runs on the 1st and 15th.
> This plan sits above three other routines: the Nightly Bug Hunter (#7), the weekly PM routine (its 12-11 Top 3 is #320, #101 and #478) and the market research (2026-12-10). Defects go to the bug routine; this plan covers improvements only.
> Every number comes from a read-only production query (`gharmish-experiences`), a command run on HEAD `96ff0cf`, or the GitHub REST API. All scores are estimates. New items in this plan are numbered **K1–K22** (research uses G/H/N/Q; earlier plans used E/F/G).

## الملخص بالعربية

1. أهم ما حدث منذ الخطة السابقة: أطلق المؤسس بنفسه «مُجنِّد المضيفين» عبر واتساب (#555، دُمج ١٤ ديسمبر): محادثة، وطلب استضافة كامل داخل الدردشة، ومتابعة تلقائية. بذلك أُنجز بندان من الخطة (#479 زر واتساب في صفحة الاستضافة، و#402 ذكر العمولة ١٥٪). لكن جدول العملاء المحتملين `host_leads` ما زال **صفراً**، ولم تبدأ أي محادثة واتساب منذ الدمج.
2. للخطة الرابعة على التوالي لم يبنِ «المُصلح اليومي» شيئاً: طابور المالك ١٦ طلب دمج عالي الخطورة (+١ متعارض)، وسقف المُصلح ٨، ولا `/approve` منذ ٣١ أكتوبر، وإصلاحا P0 ‏(#268 و#399) ينتظران منذ ٤٦ و٢٦ يوماً.
3. «الآن»: جلسة واحدة للمؤسس تدمج الطابور وتُكمل تشغيل المُجنِّد (قوالب واتساب، وحماية مرفقات Twilio، ورقم الدعم)؛ وزر «اسأل عبر واتساب» داخل ملاحظة «لا مواعيد» نفسها (الجوال يفقد الزر حين تظهر الملاحظة)؛ ورابط مُحتسَب لكل نقرة واتساب؛ وفتح طلبَي الاستضافة العالقين منذ ٢٠٢ يوم؛ ومصدر كل عميل محتمل؛ وشريط أرقام لمسار المضيفين؛ وفلترة الزيارات الآلية (٤٩٪ من مشاهدات التجارب في ٢٨ يوماً كانت دفعات آلية).
4. «التالي»: إصلاحات على مستوى «فئة» الأخطاء بدل الواحد تلو الآخر (٢٨٤ خطأ مفتوحاً، نحو ٦٠ منها في خمس عائلات)، وتنبيه على الاستعلامات التي يقتلها الحارس (٢١ في ٣٠ يوماً كلها صفحات الضيوف)، وتنظيف `admin_alerts` من البيانات الشخصية، وشرط مكتمل قبل تفعيل ضريبة القيمة المضافة (الموجة ٢٥ في ١ فبراير).
5. قرارات للمؤسس: السماح للمُصلح ببناء التحسينات العادية رغم السقف، واسترداد «إلغاء الطوارئ/الطقس» نقداً كما تعد السياسة (يُعاد اليوم رصيداً غير قابل للسحب — سُجّل كخطأ)، ومصير تجربة الاختبار بسعر ٥ ريالات (ثاني أكثر تجربة مشاهدة).

## Carry-over from the previous plan (2026-12-01)

**0 of the 6 🤖 Now cards were built by the automation, for the fourth plan running.** The reason has not changed: the Fixer's budget rule ("owner queue ≥ 8 → only P0/P1/red main") was in force every day. The queue was 15 on 12-01 and is 16 HIGH + 1 conflicted today. #93 logged "Nothing to do" 12-09 → 12-12 and 12-14, and "Pipeline clean" on 12-13. The cards were specific and correctly labelled; none needed a decision. F1 (the exemption) is unanswered for the fourth time.

**What did ship: the founder built host supply in a session.** #555 (12-12 → 12-14, merged by hand) added the WhatsApp host recruiter, an in-chat application, lead follow-ups and `/admin/host-leads`. It closed G5 and #402 as side effects, and proved the admin WhatsApp rail (first admin delivery ever, 12-12, `read`). The gate merged 15 routine fixes and 1 dependency pin; 7 docs PRs landed.

| Item (12-01 id)                                             | Status                  | Evidence                                                                                                                                                                                      |
| ----------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Now 1 · G1 Land the P0/security queue from a session (#320) | ⛔ Not done             | 0 `/approve` (#262 runs 12-14 00:15, 11:15, 12-15 01:15). The founder's one session went to #555 instead                                                                                      |
| Now 2 · G9 May hosts reopen their own days? (#476)          | ⛔ No decision          | Now asked in two places: the dashboard copy and the new agent step `add_available_days` (`features/support-agent/host-onboarding.ts:57`)                                                      |
| Now 3 · G2 Finish #101                                      | ⛔ Not started (budget) | `messages/en.json:3252` still "check back soon"; the phone dock hides while the no-dates note is on screen and the note has no link (`booking-request-form.tsx:413-427,765-770`) → **K3**     |
| Now 4 · G3 Count WhatsApp taps (#477)                       | ⛔ Not started (budget) | → **K4**, widened to one `/ask` route for every WhatsApp ask                                                                                                                                  |
| Now 5 · F2 Track invisible pages (#368)                     | ⛔ Not started (budget) | `/host/apply` views ever: 0 → Next                                                                                                                                                            |
| Now 6 · G4 Pending applicant can finish (#478)              | ⛔ Not started (budget) | `host/apply/page.tsx:52-55` unchanged. #482 was closed 12-11 with no code change; the deadlock is still live and #555 repeats it in chat (`tools-host-application.ts:307-312`) → **K7 + K22** |
| Now 7 · G5 WhatsApp button on `/hosting` (#479)             | ✅ Shipped (#555)       | `hosting/page.tsx:93-94,140-157,303-313` (commit `6352588`). Close #479                                                                                                                       |
| PM · #402 `/hosting` states 15% commission                  | ✅ Shipped (#555)       | `hosting/page.tsx:259` via `features/hosting/commission.ts`. Close #402                                                                                                                       |
| Now 8 · G6 Admin queue split (#277)                         | ⛔ Not started (budget) | Both queued items still wait on others → Next                                                                                                                                                 |
| Now 9 · G7 Prove admin WhatsApp rail + weekly brief (#480)  | 🟡 Half (by #555 era)   | 1 admin delivery ever (12-12, `settle_anomaly`, read). It said only "Payment settlement anomaly · settle_anomaly" (`lib/admin-alerts.ts:187-203`) → **K10**                                   |
| Now 10 · G8 Risk tiers as code (#481)                       | ⛔ No decision          | Folded into **K2**                                                                                                                                                                            |
| Next X1–X15                                                 | ⛔ None started         | No branch or PR for G10, G11, G12, F3, F5/E7, F4, E5, G14, G15, G13, G21, E10, F8, G17, F18                                                                                                   |

## Where we are

### Engineering mix and pipeline

| Measure                    | Value                                                                                                                                                                                 | Source                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Non-merge commits, 30 days | 55: `fix` 28 · `docs` 18 · `feat` 8 · `chore` 1. 3 of the 8 `feat` are #555                                                                                                           | `git log --since='30 days ago' --no-merges` |
| PRs merged since 12-01     | 25: 15 routine fixes (gate, NORMAL) · 1 deps pin · 7 docs · 2 founder sessions (#475 card fade, #555 recruiter). 0 HIGH routine PRs merged                                            | pulls API                                   |
| Open PRs                   | 17: 16 HIGH awaiting `/approve` (oldest 10-30; P0 fixes #268, #399; P1 #305, #344, #417; Next.js #338) + #256 `gate-blocked` (conflict with #555 in `support-agent/{agent,tools}.ts`) | pulls API, #262 12-15                       |
| Bugs open                  | 284: P0 2 · P1 5 · P2 38 · P3 240 (233 on 12-01). 148 of the 174 that state a tier are HIGH                                                                                           | issues API                                  |
| Daily Fixer                | "Nothing to do" 5 of the last 6 logs; "Pipeline clean" 12-13                                                                                                                          | #93                                         |
| CI, last 50 runs           | Median 4.98 min, p90 5.7; 98 of the last 100 green; #263 empty                                                                                                                        | Actions API                                 |
| Typecheck / lint / tests   | ✅ / 0 errors, 1 known warning (HYGIENE-07) / 265 files, 2,817 tests (was 241 / 2,609)                                                                                                | `pnpm test:coverage` on `96ff0cf`           |
| Coverage                   | 45.89% statements, 36.09% branches, 36.52% functions, 46.70% lines. Floors 20/15/15/20. Weakest: `app/[locale]/admin` 0.4%, `features/reviews` 16.6%, `features/host-bookings` 19.5%  | same                                        |
| Audit / outdated           | 0 high, 11 moderate (7 in `next` 16.4.3, closed by #338). 38 packages behind, ~10 by a major                                                                                          | `pnpm audit --prod`, `pnpm outdated`        |
| Production errors, 7 days  | 1 group, 1 event (`report-check` timeout 12-12)                                                                                                                                       | Vercel `get_runtime_errors`                 |
| Queries killed by watchdog | **21 in 30 days** (last 12-14), 15 on `experiences` reads; none surfaced in admin                                                                                                     | `backend_watchdog_log.killed_at`            |

**Health trend (#7, 12-11 → 12-15):** types, lint and tests green every night; no P0/P1. Next 16.4.3's `SecurityFatalError` stopped the first build for the 22nd night (#338 fixes it). #555 (≈17k lines, 11.4k of them Drizzle snapshots) produced 7 findings in one night (#562 fixed by #563; #564–#569 open, #566 P2).

### Funnel (last 28 days, 2026-11-17 → 12-15)

"Real" drops every minute with ≥ 4 events (21 minutes, almost all desktop). This is a heuristic.

| Step                                   | All   | Real  | Arabic (real) | Mobile (real) |
| -------------------------------------- | ----- | ----- | ------------- | ------------- |
| Page views                             | 1,495 | 1,052 | 194           | 443           |
| Searches                               | 2     | 1     | 1             | 0             |
| Listing views (`experience_view`)      | 434   | 204   | 94            | 145 (71%)     |
| WhatsApp conversations started         | 1     | —     | —             | —             |
| Booking starts (`bookings.created_at`) | 0     | —     | —             | —             |
| Paid (`paid_at`)                       | 0     | —     | —             | —             |

- **49% of listing views are sweeps.** Real listing traffic is 71% mobile, not ~45% desktop as earlier plans assumed.
- **Arabic visitors land on listings, not home:** 94 real Arabic listing views vs 60 Arabic home views.
- **The drop is listing → WhatsApp:** ~145 real mobile listing views → 1 conversation. On a phone, the dock with the WhatsApp button retracts as soon as the no-dates note scrolls into view, and that note has no link.
- 1,914 of 1,931 events have no referrer; 15 from chatgpt.com, 8 from Google.
- Weekly page views (weeks of 11-02 → 12-07): 247 · 457 · 364 · 279 · 579 · 272.

### Supply and operations (2026-12-15)

| Measure                   | Value                                                                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------------------- |
| Hosts                     | 4 verified (2 with an IBAN) · 1 pending · 1 suspended. Approval → live listing: about 1.1 days on average |
| Listings                  | 8 live, **0 sellable** (owner decision since 10-12) · 1 draft                                             |
| Host applications         | 3 approved · 1 rejected · **2 pending with 0 documents (filed 05-27 and 06-27)**. Last application 09-27  |
| Host leads (`host_leads`) | **0 rows** since #555 went live 12-14                                                                     |
| `/hosting`                | 82 views in 28 days (47 real; 81 with no referrer, 0 UTM) → 0 applications                                |
| WhatsApp                  | 1 conversation in 28 days, 0 since #555. 2 threads stuck in `human` since 09-24/25 (bug #483)             |
| Admin alerts              | 75 unacknowledged `support_daily_report` + 1 `settle_anomaly`. Last acknowledgement of any alert: 10-31   |
| Admin WhatsApp deliveries | 1 ever (12-12, read)                                                                                      |
| Owed to hosts             | 26 bookings, SAR 4,810 gross / 4,230 net, 2 hosts, 0 with an IBAN, 0 `payouts` rows ever (#279)           |
| Wallet ledger             | 13 rows, sums to 0, no negative balance                                                                   |

## Improvement register

Value 1–5 (revenue, supply, trust, founder time). Confidence 1–5. Effort S = 1, M = 2, L = 4. Sorted by value ÷ effort. **Estimates, not measurements.** "Tier" is the expected merge-gate tier from the paths touched; the gate decides.

| ID   | Item                                                                                                                                                    | V   | C   | Eff | V/E | Tier   | Evidence (short)                                                                                                                                            | Executor        |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | --- | --- | --- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| K1   | Founder session: land the P0/P1 queue + finish #555's go-live list                                                                                      | 5   | 4   | S   | 5.0 | —      | 0 `/approve` since 10-31; P0 #268 46 days; #555 body lists 3 unticked go-live steps; 0 leads                                                                | 🧑‍⚖️ 💻 🔑        |
| K2   | Fixer lane: NORMAL improvements past the cap + one class-fix PR a week (F1 + G8)                                                                        | 5   | 5   | S   | 5.0 | —      | 0 🤖 cards built in 4 plans; 148 of 174 tiered bugs are HIGH; fixes get copied instead of shared                                                            | 🧑‍⚖️              |
| K3   | WhatsApp ask inside the no-dates note on every breakpoint + honest copy + listing link                                                                  | 4   | 5   | S   | 4.0 | NORMAL | Note has no link (`booking-request-form.tsx:765-770`); dock hides when it is in view (`:413-427`); copy `en.json:3252`; prefill has no URL (`en.json:3176`) | 🤖              |
| K4   | One counted `/ask` route for every WhatsApp ask (+ host profile, catalogue empty state)                                                                 | 4   | 4   | S   | 4.0 | NORMAL | `analytics_events.type` has no tap kind; 145 real mobile listing views → 1 conversation, cause unknown                                                      | 🤖              |
| K7   | Pending applicant can finish on the web (#478, web half)                                                                                                | 4   | 4   | S   | 4.0 | NORMAL | `host/apply/page.tsx:52-55`; `admin-actions.ts:137-138`; 2 applicants, 0 documents, 202 days                                                                | 🤖              |
| K5   | Real-visitor numbers in `/admin` (burst filter)                                                                                                         | 3   | 4   | S   | 3.0 | NORMAL | 212 of 434 listing views in 21 burst minutes; `metrics-queries.ts:383-388` counts every event                                                               | 🤖              |
| K9   | Host-supply funnel strip on `/admin/host-leads`                                                                                                         | 3   | 4   | S   | 3.0 | NORMAL | `features/host-leads/queries.ts:18` returns rows only; this review needed 10 queries for the numbers                                                        | 🤖              |
| K10  | Admin WhatsApp page says what happened (per-kind safe summary)                                                                                          | 3   | 4   | S   | 3.0 | HIGH   | 12-12 page read "Payment settlement anomaly · settle_anomaly" (`lib/admin-alerts.ts:187-203`); `host_lead_new` will read the same                           | 🤖 (`/approve`) |
| K11  | Shared failure-state helper that always echoes typed values + structural test                                                                           | 3   | 4   | S   | 3.0 | HIGH   | Helper is private (`features/admin/users/actions.ts:90`); open bugs #376, #373, #330, #239, #194, #489, #439                                                | 💻              |
| K14  | Cron passes always make progress (N+1 seeding tests; starts E11)                                                                                        | 3   | 4   | S   | 3.0 | HIGH   | Same-first-100 starvation #229, #228, #566 (P2), #560, #44; #555 hit it within a day (#562 → #563)                                                          | 💻              |
| K15  | Alert on watchdog-killed queries + a health row on `/admin`                                                                                             | 3   | 4   | S   | 3.0 | HIGH   | 21 kills in 30 days, 15 on `experiences`; rows purge after 30 days; no admin code reads `notification_deliveries`                                           | 💻              |
| K16  | `admin_alerts` retention and PII masking pass                                                                                                           | 3   | 4   | S   | 3.0 | HIGH   | 475 rows, 195 older than 90 days, 9 contain a Saudi mobile; outside the 12-month purge and 48 h IBAN mask (`maintenance/passes/comms.ts:234-268`)           | 💻              |
| K18  | VAT cannot be switched on until registration-day items are ticked                                                                                       | 3   | 3   | S   | 3.0 | HIGH   | Only the number format is checked (`features/admin/settings/schemas.ts:63-70`); ZATCA Wave 25 on 2027-02-01                                                 | 💻 🗄 🧑‍⚖️        |
| K22  | Pending applicant can finish in the WhatsApp chat                                                                                                       | 3   | 4   | S   | 3.0 | HIGH   | `tools-host-application.ts:307-312` tells a 0-document applicant "under review"; prefill path exists for rejected ones (`:334-336`)                         | 💻 (after K7)   |
| K6   | Hide Weekend/Weekday filter while no listing has weekdays                                                                                               | 2   | 5   | S   | 2.0 | NORMAL | `search.ts:309-312` always 0 results; empty state says "Try another date" (`en.json:3030`)                                                                  | 🤖              |
| K20  | Mark Drizzle snapshots as generated                                                                                                                     | 2   | 5   | S   | 2.0 | NORMAL | 39 snapshot files, 98k lines; 11,414 of #555's 16,876 inserted lines                                                                                        | 🤖              |
| K8   | Lead source attribution (source column, `?ref=` codes, QR prefill)                                                                                      | 4   | 4   | M   | 2.0 | HIGH   | 0 leads; `/hosting` 81 of 82 views no referrer, 0 UTM; `0037_host_leads.sql` has no source column                                                           | 💻 🗄           |
| K12  | Shared input-text module (`lib/zod-text.ts`): CRLF, Arabic-Indic digits, real dates, caps                                                               | 3   | 4   | M   | 1.5 | HIGH   | `boundedText` only in `features/reviews/schemas.ts:19-30`; ~18 open P3s (#455, #502, #519, #453, #351, #294, #296, #394…)                                   | 💻              |
| K13  | One booking view-state function                                                                                                                         | 3   | 4   | M   | 1.5 | HIGH   | ~12 open bugs mislabel unpaid/lapsed/under-review bookings (#378, #316, #554, #331, #293, #335, #513, #404…); 38 files compute "lapsed"                     | 💻              |
| K17  | Refund promise: stated working days, re-reminders, transfer reference                                                                                   | 3   | 3   | M   | 1.5 | HIGH   | "a few business days" 34× in `en.json`; refund-owed alert fires once (`maintenance/passes/holds.ts:207,264`); no transfer-reference column                  | 💻 🗄 🧑‍⚖️        |
| K19  | Retention schedule on `/privacy`, with an end date for approved hosts' ID scans                                                                         | 3   | 3   | M   | 1.5 | HIGH   | "as long as needed" (`en.json:4482-4484`); approved hosts' ID scans kept indefinitely (`maintenance/passes/retention.ts:113-115`); #555 added WhatsApp KYC  | 🧑‍⚖️ 💻           |
| K21  | SAR 5 payment-test listing out of the catalogue (or one real pay-refund rehearsal)                                                                      | 3   | 4   | S   | 3.0 | data   | Second most viewed listing (17% of real views); in `llms.txt` and feeds (SEO-26)                                                                            | 🧑‍⚖️              |
| Carr | G12 share card with hero · G11+N1 agent reads a listing · G10 Arabic default · F4 + per-folder floors · E5 · G14 · G15 · G13 · G21 · E10 · F8 · F2 · G6 | —   | —   | —   | —   | —      | Unchanged evidence; see the 12-01 plan                                                                                                                      | as before       |

**Dropped or linked instead:**

- "Resolving a ticket hands the thread back to the agent" is open bug #483 (P2); not re-planned.
- "Emergency/weather cancel returns non-withdrawable credit while the policy promises a 100% refund" is a defect: filed as a bug this run (see "Handed to the bug routine").
- Pre-launch bookings in impossible states (7 `completed` but unpaid, May–June) join Decision 5 (#279).
- G5 and #402: shipped.
- Voice-note transcription (0 audio messages ever) and a host-refers-host reward (4 hosts) are not recommended.

## Themes

1. **Unblock the pipeline** (K1, K2): the automation has built nothing in eight weeks; one session and one sentence fix that.
2. **Turn listing views into WhatsApp conversations, and count them** (K3, K4, K5, K6, then G12, G11+N1): 204 real listing views → 1 conversation.
3. **Feed the new host recruiter** (K7, K8, K9, K22): #555 built the pipe; nothing enters it and nobody can see where prospects come from.
4. **Let the founder see without opening `/admin`** (K10, K15, weekly brief): 75 unread reports; one real page that said nothing.
5. **Fix bugs by family, and keep promises** (K11–K14, K16–K19): 284 open bugs, ~60 in five families; refund, retention and VAT promises that code does not yet enforce.

**Balance:** Now holds 3 guest items (K3, K4, K6), 3 host items (K7, K8, K9), 2 admin items (K5, K10), 1 engineering item (K11) and the 2 pipeline asks. Checkout stays out on purpose: nothing is sellable.

## Now / Next / Later roadmap

### Now (weeks 1–2, alongside PM Top 3: #320, #101, #478)

| #   | Item                                                      | Theme | Size | Executor        | Depends on                    | Flags | Issue          |
| --- | --------------------------------------------------------- | ----- | ---- | --------------- | ----------------------------- | ----- | -------------- |
| 1   | K1 Land the queue + finish #555 go-live                   | 1     | S    | 🧑‍⚖️ 💻 🔑        | —                             | 🧑‍⚖️ 🔑 | #320 (updated) |
| 2   | K2 Fixer lane for NORMAL improvements + weekly class fix  | 1     | S    | 🧑‍⚖️              | —                             | 🧑‍⚖️    | #481 (updated) |
| 3   | K3 WhatsApp ask in the no-dates note + honest copy + link | 2     | S    | 🤖              | K2 or queue < 8               | —     | #101 (updated) |
| 4   | K4 One counted `/ask` route                               | 2     | S    | 🤖              | K2; after K3 (same link)      | —     | #477 (updated) |
| 5   | K7 Pending applicant can finish on the web                | 3     | S    | 🤖              | K2                            | —     | #478 (updated) |
| 6   | K5 Real-visitor numbers in `/admin`                       | 4     | S    | 🤖              | K2                            | —     | #571           |
| 7   | K6 Hide the day filter while no listing has weekdays      | 2     | S    | 🤖              | K2                            | —     | #572           |
| 8   | K9 Host-supply funnel strip                               | 3     | S    | 🤖              | K2                            | —     | #573           |
| 9   | K10 Admin WhatsApp page says what happened                | 4     | S    | 🤖 (`/approve`) | —                             | —     | #480 (updated) |
| 10  | K8 Lead source attribution                                | 3     | M    | 💻 🗄           | `pnpm db:preflight` on deploy | 🗄    | #574           |
| 11  | K11 Shared failure-state helper                           | 5     | S    | 💻              | —                             | —     | #575           |

**Capacity:** six 🤖 S cards, five expected NORMAL. With K2 answered they are six Fixer days; without it, none will start (four plans of evidence). K1 also opens the lane: merging the 5 PRs it names takes the queue from 16 to 11, and the other small HIGH fixes (#302, #284, #270, #520, #532) take it to 6, under the cap. K8 and K11 are 💻 sessions; K8 is the natural next session for the founder after #555.

### Next (weeks 3–6)

| #   | Item                                                       | Theme | Size | Executor        | Depends on                  | Flags |
| --- | ---------------------------------------------------------- | ----- | ---- | --------------- | --------------------------- | ----- |
| X1  | K22 Pending applicant finishes in chat                     | 3     | S    | 💻              | K7 helper                   | —     |
| X2  | G12 Listing share card with the hero photo (carried)       | 2     | S    | 🤖              | —                           | —     |
| X3  | G11 + N1 Agent reads one live listing (`experience_facts`) | 2     | S    | 🤖 (`/approve`) | K3 (link in prefill)        | —     |
| X4  | F2 Track the invisible pages (#368, carried)               | 2     | S    | 🤖              | —                           | —     |
| X5  | K12 Shared input-text module                               | 5     | M    | 💻              | K2 (class-fix lane)         | 🧑‍⚖️    |
| X6  | K13 One booking view-state function                        | 5     | M    | 💻              | E10 after #268/#399 merge   | —     |
| X7  | K14 Cron passes always make progress                       | 5     | S    | 💻              | —                           | —     |
| X8  | K15 Watchdog alert + `/admin` health row                   | 4     | S    | 💻              | —                           | —     |
| X9  | K16 `admin_alerts` retention and masking                   | 5     | S    | 💻              | #568 fix first              | —     |
| X10 | K18 VAT switch-on gate                                     | 5     | S    | 💻 🗄           | Decision 7 (accountant)     | 🧑‍⚖️ 🗄 |
| X11 | Weekly founder brief on WhatsApp (G7 second half, #480)    | 4     | M    | 💻              | K10, new template 🔑        | 🔑    |
| X12 | K17 Refund promise: days, reminders, transfer reference    | 5     | M    | 💻 🗄           | Decision 6                  | 🧑‍⚖️ 🗄 |
| X13 | K19 Retention schedule on `/privacy`                       | 5     | M    | 🧑‍⚖️ 💻           | Counsel; terms version bump | 🧑‍⚖️    |
| X14 | F4 Coverage ratchet + per-folder floors (#370, extended)   | 5     | S    | 🤖              | —                           | —     |
| X15 | K20 Drizzle snapshots marked generated                     | 5     | S    | 🤖              | —                           | —     |
| X16 | G14 Admin TOTP recovery codes (carried)                    | 5     | S    | 💻              | —                           | —     |
| X17 | E10 Booking-access resolver (carried)                      | 5     | M    | 💻              | K1 (#257, #268, #344, #399) | —     |

### Later (parked, with the trigger that would promote each)

- **G20 Ramadan schedule per listing:** promote the day the founder names a reopen date; Ramadan is about 2027-02-08 and the card needs ~3 weeks.
- **"Add a prospect" on `/admin/host-leads` (founder-started invite, new template):** promote after K8 ships and the first 5 leads show which sources work.
- **First listing drafted in the chat after approval:** promote at the first host approved through the chat.
- **Host earnings summary tool on WhatsApp:** promote after Decision 5 (#279).
- **Riyal earnings example on `/hosting` and in the agent:** promote with K18 (it is only wrong once VAT is on).
- **Founder's number as an operator on the WhatsApp line ("تم" acknowledges alerts):** promote after K10 has run for 2 weeks.
- **Review-hide reasons, host dispute response (legal C6), per-booking evidence pack:** promote at the first dispute or chargeback after dates reopen.
- **Women-only collection first + its own share card:** promote on Decision 8.
- **Stale-page version guard + atomic throttles (~15 bugs):** promote after K12 lands through the class-fix lane.
- **G15, G13, G21, F8, G6, G10, F3, F5/E7, E5, G16, G17–G19, F18, #11 notify-me:** triggers unchanged from the 12-01 plan.

## Build cards

### Now

#### K1 — Land the queue and finish #555's go-live list in one session (🧑‍⚖️ 💻 🔑)

- **Goal:** merge both P0 fixes, the P1 fixes and the Next.js security bump, and finish the three go-live steps #555 left open.
- **Why now:** 0 `/approve` since 10-31; #268 (P0 #264) waits 46 days, #399 (P0 #392) 26 days, both described in this public repo. The founder's last session shipped #555 (proof sessions work), but its own body lists unticked steps: Meta approval of `host_lead_followup` and `host_application_declined` with `TWILIO_WHATSAPP_CONTENT_SIDS` set; Twilio "HTTP Basic Authentication for media access"; `SUPPORT_WHATSAPP` in production. Until the media auth is on, applicants' ID scans are publicly fetchable at Twilio until the sweep deletes them (and #566 shows the sweep can stall).
- **Scope in:** paste into the next session: _"For each of #338, #268, #399, #344, #417, then #305, #302, #284, #270, #520, #532: read the merge gate's latest `Reviewed <sha>` review and its 'Before approving, check' list, confirm the head SHA and green CI, show me a one-paragraph diff summary, and wait for my 'yes'. Then post `/approve` as the whole comment body. Do not merge by hand."_ Then, in the Twilio console: switch on media basic auth; in Vercel: set `SUPPORT_WHATSAPP`; once Meta approves the templates, run `pnpm whatsapp:templates sids` and set `TWILIO_WHATSAPP_CONTENT_SIDS`.
- **Scope out:** #256 (needs the Fixer's conflict resolution and a fresh review first).
- **Acceptance:** #268 and #399 merged; queue < 8 on #262; #555's checklist all ✅; `select count(*) from admin_alerts where kind='config_missing' and created_at > now()-interval '1 day'` = 0.
- **Arabic/Saudi:** the recruiter's follow-ups are Arabic-first; without approved SIDs no Arabic follow-up is sent (`features/host-leads/followup.ts:101-102`).
- **Metric:** owner queue on #262; `host_leads` rows per week.
- **Size / executor:** S, founder session + two consoles. **Risks:** merges in sequence can conflict; the gate re-reviews any moved head.

#### K2 — A Fixer lane for NORMAL improvements and weekly class fixes (🧑‍⚖️)

- **Goal:** one sentence from the founder that lets the automation build again.
- **Why now:** 0 of 24 🤖 cards built across four plans; every one was blocked by the queue cap, not by the cards. 148 of 174 tiered bugs are HIGH, so fixes get copied into features instead of shared (`boundedText`, `toAsciiDigits`, `echoValues` each live in one place).
- **Scope in:** answer on #481 (or #20) with any of: (a) "NORMAL-tier `improvement` cards are exempt from the queue cap" (F1); (b) "the Fixer may open one class-fix PR a week past the cap when it closes ≥ 5 issues, and the Bug Hunter labels `class:*`"; (c) "a new pure module under `lib/` with its tests and no call sites is NORMAL; wiring it in is the HIGH PR" (G8 rule).
- **Acceptance:** the Fixer prompt and gate prompt carry the chosen rule; #93 shows a built improvement within 3 days.
- **Metric:** improvement PRs merged per week (0 today).
- **Size:** S. **Risks:** a NORMAL improvement still needs green CI and the gate's review, so the exposure is small.

#### K3 — WhatsApp ask inside the no-dates note on every breakpoint, honest copy, listing link (🤖)

- **Goal:** every visitor who reads "no open dates" sees a WhatsApp button next to that sentence, and the message names the listing.
- **Why now:** 145 real mobile listing views in 28 days → 1 conversation. On phones the dates-soon dock retracts when the inline note is on screen (`features/bookings/components/booking-request-form.tsx:413-427`: the IntersectionObserver hides the bar while `inlineSubmitRef` — the note — is visible), and the note at `:765-770` has no link. On desktop the dock is `lg:hidden`. The copy "new dates are added regularly, so check back soon" (`messages/en.json:3252`, `ar.json:3252`) is untrue for 64 days. The prefill (`en.json:3176`) carries the title only (research Q25).
- **Scope in:** (1) inside the `noDates` branch at `:765-770`, under the `<p>`, render the same WhatsApp anchor the dock uses (`supportHref`, `MessageCircle`, `t('askWhatsapp')`, `buttonVariants({ variant: 'secondary', size: 'sm' })`) when `supportHref` is set, visible at all breakpoints; (2) change `noDates` in both catalogs to: EN "Dates for this experience aren't open yet. Ask us on WhatsApp and we'll tell you when they are." / AR "لم تُفتح مواعيد هذه التجربة بعد. اسألنا عبر واتساب ونخبرك حين تُفتح."; (3) change `questionsPrefill` in both catalogs to take `{url}`: EN "Hi! I have a question about \"{title}\": {url}" / AR "مرحبًا، لدي سؤال عن تجربة \"{title}\": {url}", and pass the page's canonical listing URL (already built near `app/[locale]/(site)/experiences/[slug]/page.tsx:598`) in the `supportHref` call at `:674`.
- **Scope out:** counting taps (K4), the Originals "Dates soon" chip (stays in #101's remainder for a later card).
- **Acceptance:** [ ] with `availability_weekdays = '{}'`, a 390 px viewport shows a WhatsApp button inside the note while the dock is retracted; [ ] the same at 1280 px; [ ] the `wa.me` text contains the listing URL in both locales; [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test` green; existing form tests updated.
- **Arabic/RTL:** use logical classes only (`ms-`, `gap-`); the Arabic sentence ends with the URL so bidi does not reorder the title.
- **Metric:** WhatsApp conversations per week (`select count(*) from conversations where created_at > now()-interval '7 days'`), and K4's tap count once it ships.
- **Size:** S, NORMAL (`features/bookings/components/**`, `messages/*`, listing page). **Risks:** none on money paths; the anchor renders nothing when `supportHref` is null.

#### K4 — One counted `/ask` route for every WhatsApp ask (🤖)

- **Goal:** every WhatsApp tap passes through one Gharmish route that records it, then redirects to `wa.me`.
- **Why now:** WhatsApp is the only next step and the funnel cannot see it; `analytics_events.type` has no tap kind and the links are plain anchors.
- **Scope in:** a route handler `app/[locale]/ask/route.ts` taking `from` (one of `listing`, `host_profile`, `catalog_empty`, `hosting`, `about`) and optional `slug`; it rebuilds the message server-side from the same catalog keys (never takes free text from the query), records a `page_view` with `path = '/ask?from=<from>'` (and `experience_id` for listings) through the existing capture helper in `features/analytics/capture.ts`, then `redirect`s to `whatsappLink(...)` from `lib/whatsapp.ts`. Point the listing page `supportHref`, the `/hosting` links (`hosting/page.tsx:94`) and the K3 button at it. Add one ask button to the host profile header (`app/[locale]/(site)/hosts/[slug]/page.tsx`) and one in the catalogue empty state (`app/[locale]/(site)/experiences/(catalog)/page.tsx:278`).
- **Scope out:** a new enum value (that would need a migration); bot filtering (the capture helper already drops bot user agents).
- **Acceptance:** [ ] GET `/ar/ask?from=listing&slug=<live slug>` returns 307 to `wa.me` with the K3 text; [ ] unknown `from` or non-live slug falls back to the generic prefill, never 500; [ ] one `analytics_events` row per request; [ ] unit test for the param validation (zod).
- **Arabic/Saudi:** the redirect keeps the visitor's locale for the prefill.
- **Metric:** `select split_part(path,'from=',2) src, count(*) from analytics_events where path like '/ask%' and created_at > now()-interval '7 days' group by 1`.
- **Size:** S, NORMAL. **Depends:** after K3 (same link). **Risks:** an open redirect — the target is built only from the server's support number.

#### K7 — A pending applicant can finish the application on the web (#478) (🤖)

- **Goal:** an applicant whose pending application lacks documents or terms can add them on `/host/apply` without starting over, so the admin can approve.
- **Why now:** 2 applicants (05-27, 06-27) have 0 documents. The page renders a read-only status for every non-rejected application (`app/[locale]/(site)/host/apply/page.tsx:52-55`) and the admin's Approve is refused with `documents_incomplete` (`features/host-applications/admin-actions.ts:137-138`). #482 was closed 12-11 with no code change.
- **Scope in:** follow the card already on #478. In short: when `existing.status === 'pending'` and documents or terms are missing, render the documents step of the existing form (prefilled, read-only identity fields) with an action that only attaches documents and records terms, reusing `features/host-applications/lib/submit-core.ts`.
- **Scope out:** the chat path (K22).
- **Acceptance:** as on #478, plus: [ ] a pending application with all documents still shows the status page.
- **Metric:** `select count(*) from host_applications a where status='pending' and not exists (select 1 from host_application_documents d where d.application_id=a.id)` → 0.
- **Size:** S, NORMAL. **Risks:** KYC upload limits (#353, #467) — keep the existing 4 MB guards.

#### K5 — Real-visitor numbers in `/admin` (🤖)

- **Goal:** the admin dashboard's view counts exclude automated burst minutes.
- **Why now:** 212 of 434 listing views in 28 days came from 21 minutes with ≥ 4 events each, nearly all desktop. Every routine and plan has been reading inflated desktop numbers. `features/admin/dashboard/metrics-queries.ts:383-388` counts every event.
- **Scope in:** in `metrics-queries.ts`, wrap the `views_cur/prev` and `pviews_cur/prev` counts in a CTE that groups `analytics_events` by `date_trunc('minute', created_at)` and counts only minutes with fewer than 4 events (constant `BURST_MINUTE_THRESHOLD = 4` exported from `features/admin/dashboard/lib/`); show "real" as the main figure and "all" as a muted second line in the existing tile component. Add the same rule to the top-paths query near `:640`.
- **Scope out:** schema changes; changing capture.
- **Acceptance:** [ ] a query test seeds 5 events in one minute + 2 spread events and gets real = 2, all = 7; [ ] tiles render both numbers in EN and AR.
- **Arabic/RTL:** numbers use the existing locale formatter.
- **Metric:** the tile itself; spot-check against the SQL in this plan's funnel section.
- **Size:** S, NORMAL. **Risks:** the threshold is a heuristic; keep it a named constant.

#### K6 — Hide the Weekend/Weekday filter while no listing has weekdays (🤖)

- **Goal:** the catalogue never offers a filter that can only return zero.
- **Why now:** all 8 live listings have empty `availability_weekdays`; the `dayPreset` filter (`features/experiences/lib/search.ts:309-312`) then returns 0 and the empty state says "Try another date" (`messages/en.json:3030`), which is untrue.
- **Scope in:** in `features/experiences/components/filter-sheet.tsx` (`dayLegend` section at `:133-151`), compute `const anyDays = facets.some((f) => f.availabilityWeekdays.length > 0)` from `useCatalogFacets()` and render the section only when true. If a URL arrives with a day preset while `anyDays` is false, ignore the preset in the facet count shown (do not change server search).
- **Scope out:** server-side search; copy changes elsewhere.
- **Acceptance:** [ ] with all facets empty the day section is absent at mobile and desktop; [ ] with one listing that has `[5]` it appears; [ ] component test via `react-dom/server` (TEST-08 pattern).
- **Arabic/RTL:** no new copy.
- **Metric:** zero-result searches (`analytics_events` `type='search' and result_count=0`).
- **Size:** S, NORMAL. **Risks:** none; it comes back by itself when dates reopen.

#### K9 — Host-supply funnel strip on `/admin/host-leads` (🤖)

- **Goal:** the founder sees the host pipeline in one line: `/hosting` views → leads by stage → applications → approved → first live listing.
- **Why now:** #555 built the pipe and `host_leads` has 0 rows; nobody can see a first lead arrive without SQL. `features/host-leads/queries.ts:18` returns rows only.
- **Scope in:** add `getHostSupplyFunnel()` in `features/host-leads/queries.ts` (admin-guarded like `listHostLeadsForAdmin`) returning 28-day counts: `/hosting` page views (`analytics_events` `type='page_view' and path='/hosting'`), `host_leads` by `stage`, `host_applications` created and approved, pending applications with 0 documents, and verified hosts whose first `live` listing appeared in the window. Render it as a row of stat tiles above the list in `app/[locale]/admin/host-leads/page.tsx`, with EN/AR labels in the admin namespace.
- **Scope out:** charts; per-source split (comes with K8).
- **Acceptance:** [ ] query test against the pg-proxy builder used by the #555 tests; [ ] page renders with all zeros; [ ] no names or phones in the strip.
- **Metric:** the strip itself.
- **Size:** S, NORMAL (`features/host-leads/**` was NORMAL for #563). **Risks:** none.

#### K10 — The admin WhatsApp page says what happened (#480, re-scoped) (🤖, `/approve`)

- **Goal:** each admin WhatsApp alert carries a short, PII-free summary per alert kind.
- **Why now:** the rail is proven (1 delivery, 12-12, read), but the summary is built from five generic keys only (`lib/admin-alerts.ts:187-203`), so it read "Payment settlement anomaly · settle_anomaly", and `host_lead_new` will read the same.
- **Scope in:** a pure `summaryFor(kind, detail)` map in `lib/admin-alerts.ts`: `host_lead_new` → city · activity · locale; `settle_anomaly` → surface · count; `support_ticket_opened` → category · priority; `refund_due` → amount (SAR) · days owed; default → current behaviour. Only whitelisted fields; cap at 120 chars; never names, phones, IDs, IBANs or message text.
- **Scope out:** the weekly brief (Next X11); template changes.
- **Acceptance:** [ ] table test per kind; [ ] a test that a detail object with `name`, `phone`, `iban` keys never appears in the output.
- **Metric:** alerts acknowledged within 24 h (`acknowledged_at - created_at`).
- **Size:** S, HIGH (`lib/`). **Risks:** PII leakage — the whitelist test is the guard.

#### K8 — Know where every prospective host came from (💻 🗄)

- **Goal:** each `host_leads` row records its source, and the founder can hand out Arabic QR codes per channel.
- **Why now:** 0 leads; 81 of 82 `/hosting` views have no referrer and 0 UTM; recruiting in Aseer happens in person (souq, majlis, Discover Aseer events) and the winter window closes 12-31. `db/migrations/0037_host_leads.sql` has no source column and `features/host-leads/lead.ts:59-98` records none.
- **Scope in:** migration adding nullable `host_leads.source text` (`pnpm db:generate`); `/hosting?ref=<code>` passes the code into the WhatsApp prefill (via K4's `/ask?from=hosting&ref=`); the first `save_host_lead` parses a `[A-Z]{3}-[A-Z0-9]{2,8}` code from the first inbound message, else `hosting_prefill`, else `organic`; show the source column and a per-source count on `/admin/host-leads`; a short `docs/ops/host-recruiting-codes.md` listing codes and how to print a QR for `wa.me/<number>?text=<Arabic prefill + code>`.
- **Scope out:** outbound invites (Later); UTM capture site-wide.
- **Acceptance:** [ ] migration + snapshot committed, `db/schema-snapshot.test.ts` green; [ ] parsing table test; [ ] `pnpm db:preflight` green before deploy.
- **Arabic/Saudi:** QR prefill in Arabic; codes Latin so they survive keyboards.
- **Metric:** `select coalesce(source,'unknown'), count(*) from host_leads group by 1`.
- **Size:** M. **Risks:** a code typed mid-sentence; parse only the first message.

#### K11 — A shared failure-state helper that always echoes typed values (💻)

- **Goal:** one helper builds every action failure state with `values`, and a test fails any action that drops them.
- **Why now:** CLAUDE.md requires failure states to echo `values`, but the only helper is private (`features/admin/users/actions.ts:90`). Seven open bugs are this one mistake (#376, #373, #330, #239, #194, #489, #439); `features/host-bookings/actions.ts` alone has 8 failure returns without values.
- **Scope in:** `lib/action-state.ts` exporting `echoValues(formData, keys)` and `failure(message, { fields, formData, keys })`; move the admin helper there; a structural test that scans `features/**/actions.ts` for `success: false` returns in actions whose schema has string fields and requires `values`; fix the seven issues' call sites.
- **Scope out:** the `status`-machine actions (checkout, promo, MFA) except where a listed bug points.
- **Acceptance:** [ ] the seven issues closed with regression tests; [ ] structural test fails on a seeded counter-example.
- **Metric:** open bugs with "values not echoed" in the title → 0.
- **Size:** S–M, HIGH. **Risks:** broad diff; split into helper + 2 wiring PRs.

### Next (compact cards)

- **X1 K22 — Finish a pending application in chat.** Goal: `start_host_application` on a pending application with missing documents prefills from it and allows only `attach_application_document` + submit. Why: `features/support-agent/tools-host-application.ts:307-312`. Approach: reuse the rejected-refile prefill (`:334-336`) and K7's helper. AC: tool test for pending-with-docs (refused) and pending-without-docs (allowed). Metric: K7's query. Size S, HIGH, 💻 after K7. Risk: consent race #567 — fix first.
- **X2 G12 — Listing share card with the hero photo.** Carried from 12-01 with stronger evidence: Arabic mobile visitors land on listings (76 real Arabic mobile listing views vs 23 Arabic mobile home views). `app/[locale]/(site)/experiences/[slug]/opengraph-image.tsx`. Size S, 🤖.
- **X3 G11 + N1 — Agent reads one live listing.** A read-only `experience_facts(slug)` tool returning public fields and "dates not open yet"; K3 puts the URL in the first message. `features/support-agent/tools.ts`. Size S, HIGH.
- **X4 F2 — Track the invisible pages (#368).** Card on #368. Size S, 🤖.
- **X5 K12 — `lib/zod-text.ts`.** `boundedText` (CRLF once), `asciiDigits` preprocess, `isoDate` that rejects 2026-02-30, gateway/Twilio caps as named constants; a test scanning all `features/**/schemas.ts`. Closes ~18 P3s (#455, #502, #519, #453, #421, #260, #413, #198, #351, #150, #294, #296, #394, #549, #339, #159, #82, #410). Size M, HIGH; needs K2(c).
- **X6 K13 — `features/bookings/lib/booking-view.ts`.** Pure `bookingView(booking, now)` → label, tone, actions; table test; wire into `/me`, host Today, `/host/bookings`, and the agent's `list_host_bookings`. Closes ~12 bugs. Size M, after E10.
- **X7 K14 — Cron progress tests.** For each pass in `features/maintenance/passes/*`, a test that seeds batch+1 rows and asserts the last is reached; add `id > cursor` ordering where it is not. Size S, HIGH.
- **X8 K15 — Watchdog alert + health row.** A maintenance pass that reads `backend_watchdog_log` (`killed_at > last run`) and raises a quiet-windowed `admin_alerts` kind (no query text in the alert); an `/admin` row: last cron run, last admin delivery and its status, failed sends 7d, kills 7d. Metric: kills per week. Size S, HIGH.
- **X9 K16 — `admin_alerts` retention.** Delete acknowledged rows older than 180 days; mask phones/IDs/IBANs in `detail` older than 48 h with the existing `comms.ts` masker. After #568. Size S, HIGH.
- **X10 K18 — VAT switch-on gate.** A checklist (seller legal name, rounding rule, wallet VAT base, invoice numbering) stored in `platform_settings`; the VAT toggle refuses until all are ticked. Size S, 🗄, HIGH; needs Decision 7.
- **X11 Weekly founder brief (#480 second half).** Sunday 09:00 Riyadh WhatsApp: views (real), conversations, leads, applications, queue size. New template 🔑. Size M.
- **X12 K17 — Refund promise.** Owner sets N working days; a refund-owed alert repeats daily after N; `bookings.refund_transfer_ref` column shown to the guest on `/me`. Size M, 🗄.
- **X13 K19 — Retention schedule.** One `lib/retention.ts` table driving the maintenance passes and rendered on `/privacy`; an end date for approved hosts' ID scans. Needs counsel and a terms version bump. Size M.
- **X14 F4 — Coverage ratchet (#370) + per-folder floors** for `features/host-bookings` and `features/bookings/components`. Size S, 🤖.
- **X15 K20 — `.gitattributes`:** `db/migrations/meta/*.json linguist-generated=true -diff`. Size S, 🤖.
- **X16 G14, X17 E10:** cards unchanged from 12-01.

## Decisions needed from the founder

1. **K2 / F1 (fourth ask):** may the Fixer build NORMAL improvement cards past the queue cap, and one class-fix PR a week? One line on #481.
2. **K1:** one session for the queue (prompt in the card), plus Twilio media auth, `SUPPORT_WHATSAPP`, and the two template SIDs once Meta approves.
3. **G9 / #476:** may hosts reopen their own days? The agent now also tells live hosts to add days (`host-onboarding.ts:57`); the answer must change both.
4. **Emergency/weather cancellations:** the policy promises "refunded 100% of what you paid" (`messages/en.json:4337`), but an emergency cancel returns Gharmish Credit and the card refund is refused while refunds are manual (`features/wallet/refund-out-actions.ts:110`). Offer a bank transfer in that case? (Filed as #570.)
5. **#279:** are the 26 owed bookings (SAR 4,230 net) and the 7 `completed`-but-unpaid May–June bookings test traffic?
6. **K17:** how many working days do we promise for a manual refund?
7. **K18 / ZATCA:** accountant answers before 2027-02-01 (seller legal name, wallet VAT base, invoice numbers).
8. **SAR 5 test listing:** pause it, reprice it, or use it once for a real pay-and-refund rehearsal before dates reopen? It is the second most viewed listing.
9. **Women-only collection:** put it first and point the recruiter at women hosts? It takes 29% of real listing views with no promotion.

## Handed to the bug routine

- Filed this run: #570 (P2) — an emergency/weather cancellation refunds only as non-withdrawable credit while the published policy promises a 100% refund.
- Linked, not re-filed: #483 (resolve leaves thread `human`), #568 (raw ID/IBAN into `admin_alerts`), #566 (media sweep stall).

## Method and limitations

- Five read-only reviewers (guest, host, operations, engineering, trust) ran in parallel; every Now item was re-checked against HEAD `96ff0cf` by reading the cited lines or re-running the query.
- The "real visitor" split is a heuristic (≥ 4 events per minute); there is no session id, so per-visitor paths cannot be proven.
- WhatsApp taps are not recorded anywhere; the listing → WhatsApp drop is inferred from conversations started.
- Not verified: Meta template approval state, Twilio console settings and Vercel env values (not read, by design); the behaviour of #555's agent with the real model.
- Scores are estimates. Bug counts use issue labels; "~N bugs per family" comes from issue titles and may overlap.
