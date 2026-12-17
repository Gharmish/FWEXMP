# Market research — 2026-12-17

> Eleventh report in this series. It builds on the ten earlier reports in `docs/research/` (2026-10-12 to 2026-12-10), all on `main`. New ID this week: **Q26**. **N15** and **Q24** return as **Revisited** because there is new evidence. The ID series continues from G11, H9, N16 and Q26. (Plans use their own letters; the 12-15 plan uses K1–K22.)
> Research ran on web-search excerpts only, because full pages cannot be opened from this environment. Every source is marked ★. Check the original before quoting a figure outside the team.
> The main news this week is not from competitors. Strikes reached Aseer itself: a drone hit a gas station in Khamis Mushait on 8 Dec, after an earlier attempt on 30 Nov. Riyadh was hit on 3, 6 and 9 Dec. Gharmish has an admin announcement band for exactly this kind of notice, but it shows only on the home page. Most Arabic visitors land on listing pages instead. Q26 fixes that.

## الملخص التنفيذي

- **الأحداث وصلت إلى عسير:** استهدفت مسيّرة محطة غاز في خميس مشيط في 8 ديسمبر، بعد محاولة سابقة في 30 نوفمبر. وأُصيب 13 شخصاً في هجوم على برج المملكة بالرياض في 9 ديسمبر. ما زالت بريطانيا تنصح بعدم السفر إلا للضرورة، ومدّدت بعض شركات الطيران إلغاء رحلات الرياض حتى يناير.
- **إصلاح سريع جديد (Q26):** لدى غارميش شريط إعلانات يتحكم فيه المشرف من الإعدادات، لكنه يظهر في الصفحة الرئيسية فقط. نقترح إظهاره أيضاً أعلى صفحة كل تجربة، لأن الزوار العرب يدخلون من صفحات التجارب أكثر من الرئيسية. التعديل سطران في الصفحة وتحديث نص التلميح في الإعدادات.
- **سياسة «تعطّل السفر» (N15) وقاعدة السلامة للوكيل (Q24):** لم تُرفع أي منهما في تذكرة بعد. الأحداث الآن داخل منطقة الإطلاق نفسها، فأصبحتا الأولوية الأولى والثالثة.
- **الطلب المحلي هو السوق:** نمت الرحلات المحلية 16% في الربع الأول من 2026، وتراجع القادمون من الخارج 13%. أطلقت «ويبوك» مساعد حجز ذكياً يعمل داخل واتساب وإنستغرام وإكس، وهذا دليل إضافي لبند أداة «بيانات التجربة» للوكيل (N1).
- **مواعيد ثابتة:** تؤكد وزارة التعليم أن إجازة منتصف العام تبدأ 8 يناير 2027، أي بعد 22 يوماً. تُغلق نافذة «اكتشف عسير» الشتوية بعد 14 يوماً، وموعد الفوترة الإلكترونية (الموجة 25) بعد 46 يوماً، ورمضان بعد نحو 53 يوماً.

## Executive summary

- **The security situation reached the launch region.** A Houthi drone hit a gas station in Khamis Mushait, Aseer's largest city and next to Abha, on 8 Dec [5][6]. Reports differ on injuries [7]. An earlier attempt came on 30 Nov [5]. In Riyadh, a strike on the Kingdom Centre injured 13 people on 9 Dec [1][2], after incidents on 3 and 6 Dec [3][4]. The FCDO's advice against all but essential travel still stood on 15 Dec [8].
- **Q26 (new, quick win): show the admin announcement band on listing pages.** The band (`platform_settings.announcementEn/Ar`) renders only on the home page (`app/[locale]/(site)/page.tsx:136,198`). Real Arabic visitors open listing pages more often than the home page (94 vs 60 in 28 days, plan 12-15). The listing page already loads the settings (`experiences/[slug]/page.tsx:299-302`), so this is about two lines.
- **N15 and Q24 Revisited:** neither has an issue yet. The travel-disruption rule and the agent's safety line now matter in Aseer itself, not only for flights into Riyadh. The N15 remedy wording must match the owner's answer on bug #570 (emergency cancels pay out credit only).
- **Domestic demand is the market.** Q1 2026 domestic trips rose 16% to 28.9M while inbound arrivals fell 13% [10][11]. Webook, the main Saudi events and experiences platform, now books through an AI assistant inside WhatsApp, Instagram and X [12]. This is new local evidence for N1 (`experience_facts` tool). It does not change N1's rank.
- **Dates (context only, no recommendation to reopen):** the Ministry of Education's calendar puts the mid-year break start at 8 Jan 2027 [14], about 9 days long [15]. Discover Aseer's winter window closes 31 Dec. ZATCA Wave 25 is on 1 Feb 2027. PDPL amendments were still in draft on 29 Nov [19].

## Current state (re-verified 2026-12-17)

The inventories in earlier reports still hold. Changes on `main` since 2026-12-10:

- **Merged:** #555 (WhatsApp host recruiter, in-chat host application, lead follow-ups, `/admin/host-leads`; it also shipped the `/hosting` WhatsApp button and the 15% line, so research H1/#402 is done), #563 (lead follow-up batch fix), #559, #544, #546, PM report 12-11 (#551), plan 12-15 (#576), SEO report (#580), dependency pin (#584).
- **Open PRs:** 18. The P0 fixes #268 and #399 are still open.
- **Plan 12-15 Now** (K1 founder session, K2 Fixer lane, K3 WhatsApp ask in the no-dates note, which now includes research Q25's listing link, K4 counted `/ask` route, K7 pending applicant can finish): this report does not repeat any of them. Q25 is now K3, so it leaves this report's Top 5.
- **Not filed:** there is still no issue for N15, Q24 or Q22 (checked the issues API, newest 100). Bug #570 (emergency cancel refunds only as credit while the policy promises a 100% refund) is open and touches N15's remedy.

Facts checked for this report:

- **Announcement band:** columns `announcementEn` and `announcementAr` (`db/schema.ts:1744-1749`, comment: "Eid hours / Soudah road closed notices"). Edited in `/admin/settings` (`admin-settings-form.tsx:268-293`). Rendered only by `app/[locale]/(site)/page.tsx:198` through `components/marketing/announcement-ticker.tsx` (a client component that takes `text` as a prop). No other page imports `AnnouncementTicker`. The admin hint says "at the top of the home page" (`messages/en.json:481-482`, `ar.json:481-482`).
- **Listing page:** `settings` from `getPlatformSettings()` is already in scope (`experiences/[slug]/page.tsx:299-302`). The page returns `<article>` at `:678-679`.
- **Agent:** the safety escalation rule exists for incidents (`features/support-agent/prompt.ts:56`). There is no rule about statements on whether an area is safe. `knowledge.ts` facts array is at `:55-66` (the 12-03 card said `:45-55`; the line numbers moved).
- **`/cancellation-policy`:** still has no disruption section. The weather section is at `cancellation-policy/page.tsx:139-149`. The emergency-cancel admin copy is at `messages/en.json:1140`.

## What changed in the market (since 2026-12-10)

### Saudi Arabia and the GCC

- **Strikes in Aseer:** a drone set fire to a gas station in Khamis Mushait on 8 Dec. The coalition and SPA reported four workers injured [5][6]. Saudi Gazette's report says no civilian casualties [7], so the injury count is disputed. An attack on a gas facility in the same city on 30 Nov caused no casualties [5].
- **Strikes in Riyadh:** debris from an intercepted missile injured four on 3 Dec [3]. A drone hit the Faisaliah Tower on 6 Dec with no injuries [4]. A strike on the Kingdom Centre on 9 Dec injured 13 people, after the Houthis issued an evacuation warning for the building [1][2].
- **Advisories and flights:** the FCDO still advises against all but essential travel to Saudi Arabia, and the page was reported current on 15 Dec [8]. One report says Etihad has cancelled Riyadh and Dammam flights to 31 Dec and Lufthansa to 7 Jan [9]. That is a single secondary source.
- **Domestic demand:** Q1 2026 had 28.9M domestic trips (+16%) and SAR 34.7bn domestic spend, while inbound arrivals fell 13% to 8.3M [10][11]. Aseer is aiming for more than 3M visitors in its 2026 season [22], and an AGBI analysis says the conflict is testing the southern tourism push [23].
- **Local competitor, Webook:** it launched an AI booking assistant that recommends and books events inside X, Instagram and WhatsApp, with in-app and TikTok to follow [12]. It also sells helicopter sightseeing tours with The Helicopter Company (Oct) [13].
- **School calendar:** the Ministry of Education's page counts down to the mid-year break on 30 Rajab 1448, which is 8 Jan 2027 [14]. A secondary calendar shows the break ending 8 Sha'ban, about 9 days [15].
- **Regulation:** the September package of four tourism regulations is unchanged. One commentary says the travel-services rules require booking documents that state prices, payment terms, cancellations and refunds [21]. Research G1 already covers this. PDPL amendments were still a draft on 29 Nov, and would take effect 60 days after publication in the Official Gazette [19]. N13 and Q22 are unchanged.
- **BNPL:** Tabby and Tamara financing in Saudi Arabia reached SAR 13bn [20]. N4 is unchanged: BNPL waits until sellable listings exist.

### Global competitors

- **No new product launches found this week** from Airbnb, GetYourGuide, Viator, Klook or Headout.
- **GetYourGuide's 2026 releases (context):** the spring release added AI review summaries on activity pages and a supplier "Performance" section tied to recommendations [16]. The fall release (15 Sep) led with "sharper visibility into performance" for operators [17]. Its summer trends report found activity bookings after 5pm up almost 40% year on year [18]. Research G5 (review summary) and H2 (per-listing performance card) already cover these. Neither moves while no listing is sellable.

### Pain points (new evidence)

- **Operators:** comparison write-ups for 2026 say operator complaints centre on slow support and the monthly payout cycle [24]. One Viator supplier wrote of payouts held from July with no date given [25]. This is self-selected and anecdotal. It supports H1's rule: publish a payout promise only once Gharmish keeps it (0 `payouts` rows ever, #279).
- **Guests in a disruption:** no new data source. The evidence for N15 is the events themselves.

## Recommendations

### Guest experience

**Q26 (new). Show the admin announcement band on every listing page** (quick win, S, Daily Fixer)

- **What:** the one-line notice the admin sets in `/admin/settings` also appears at the top of each listing page, not only on the home page. The owner can then post "Flights to Abha are disrupted; read our travel rule" or "Experiences paused this week" where visitors actually land.
- **Why now:** strikes reached Khamis Mushait on 30 Nov and 8 Dec [5][6], and Riyadh was hit three times in a week [1][3][4]. When something happens, the owner needs one place to say so on the site. The tool exists, but it reaches only home-page visitors, and real Arabic visitors open listings more than the home page (94 vs 60, plan 12-15 funnel). Most real listing traffic is mobile (71%), and those visitors never see the home page.
- **Who it helps:** guests (they see the notice where they decide), admin (one setting covers the whole guest path).
- **Impact / effort:** Med / S. It reuses the existing component and the settings already loaded on the page. No schema change.
- **Saudi fit:** the per-locale text keeps Arabic first. It also serves Eid hours and Ramadan schedules (plan G20 / research G9), which is what the band was built for.
- **Card for the PM to paste** (`pm-priority` + `S`):
  - **Title:** Admin announcement band also shows on listing pages (en + ar).
  - **Change 1:** `app/[locale]/(site)/experiences/[slug]/page.tsx`. Import `AnnouncementTicker` from `@/components/marketing/announcement-ticker`. After the settings read (`:299-302`), add `const announcement = loc === 'ar' ? settings.announcementAr : settings.announcementEn;` (the same expression as `app/[locale]/(site)/page.tsx:136`). Render `{announcement && !previewMode && <AnnouncementTicker text={announcement} />}` directly before the `<article>` at `:679`, wrapping both in a fragment, so the band spans the full width as it does on home.
  - **Change 2:** `messages/en.json:481-482` → `"announcementLabel": "Site announcement"`, `"announcementHint": "A short notice band at the top of the home page and every experience page — Eid hours, road closures, travel disruption. Leave empty to hide."`. `messages/ar.json:481-482` → `"announcementLabel": "إعلان الموقع"`, `"announcementHint": "شريط إشعار قصير أعلى الصفحة الرئيسية وكل صفحة تجربة — مواعيد العيد، إغلاق الطرق، تعطّل السفر. اتركه فارغًا لإخفائه."`.
  - **Change 3:** the comment on `announcementEn` in `lib/platform-settings.ts:35` → "Announcement band (home and listing pages), per locale."
  - **Do not touch:** `db/schema.ts` (no migration), `features/admin/settings/*` (validation unchanged), the ticker component itself.
  - **Acceptance:** with `announcementAr` set and `announcementEn` empty, `/ar/experiences/<slug>` shows the band and `/en/experiences/<slug>` does not. With both empty, no band and no extra wrapper element. Draft preview never shows the band. Typecheck, lint and tests pass. If a structural test lists the ticker's allowed importers, update it.
  - **Tier:** expected NORMAL (`(site)` page, `messages`, a comment in `lib`). The gate decides.
- **Who executes:** the Daily Fixer. Optional follow-up for a later card (HIGH tier, `/approve`): add the current announcement to the agent's platform facts in `features/support-agent/knowledge.ts:55-66`, so the WhatsApp agent repeats what the site says.

**N15 Revisited. Travel-disruption section on `/cancellation-policy`** (S, owner yes, then Daily Fixer)

- **What changed:** the disruption is now inside Aseer as well as on the flight path: Khamis Mushait on 30 Nov and 8 Dec [5][6], next to Abha. Riyadh, the main domestic hub, was hit on 3, 6 and 9 Dec [1][3][4]. Airlines are cancelling Riyadh flights into January [9]. The 12-03 card still has no issue.
- **What to do:** the card in `2026-12-03-market-research.md` (N15) is ready to paste after the owner's yes, with three updates:
  1. Add "an official closure or security order covering the area of the experience" to the qualifying events. The 12-03 wording ("an authority or Civil Defence orders a closure") already covers it; the Arabic `body1` draft should name it plainly.
  2. **Remedy must match bug #570.** The 12-03 card offers "one free date move, or the full payment as Gharmish Credit". #570 says the emergency cancel pays out credit only, while the policy promises a 100% refund. The owner should answer both together: if #570 is fixed so that emergencies refund to the card, N15's `body2` should say "a full refund" instead of "Gharmish Credit".
  3. The admin copy line is now `messages/en.json:1140` (was `:1135`).
- **Who executes:** owner (one answer covering N15 and #570), then the Daily Fixer.

### Host experience

- **H1 (evidence only):** operator complaints about held or monthly payouts continue [24][25]. Keep the rule from 12-03: no payout-timing promise until the first payout is made (#279). No new item.
- **No new host items.** Plan 12-15 Now already holds K7 (pending applicant can finish) and K8 (lead source), and #555 is days old with 0 leads.

### New features and trends to catch

**Q24 Revisited. The support agent never says whether an area is safe** (S, Daily Fixer, HIGH tier so `/approve`)

- **What changed:** the strikes are now in Aseer [5][6]. A guest who asks "Is Abha safe this weekend?" on WhatsApp gets an answer from a model with no rule on this. `prompt.ts:56` covers incidents (injury, emergency), not questions about safety in general.
- **What to do:** paste the 12-03 card (Q24) with one fix: the `facts` array in `features/support-agent/knowledge.ts` is now at `:55-66`, not `:45-55`. The disruption line in that card waits for N15.
- **Who executes:** the Daily Fixer, after the PM files it.

**N1 (evidence only, no re-rank).** Webook, the leading Saudi events platform, now recommends and books inside WhatsApp, Instagram and X with an AI assistant [12]. This is the first local competitor doing in-chat booking. The narrowed N1 from 12-10 (`experience_facts` read-only tool) stays as written and stays fifth.

**Watch (no ID):** GetYourGuide's after-5pm booking growth [18] fits Aseer's winter evenings (sunset viewpoints, coffee by the fire). Revisit as a listing-creation prompt for hosts once dates reopen. Do not build a time-of-day filter now; the owner chose day presets.

### Quick wins (< 1 week)

- **Q26:** announcement band on listing pages (Daily Fixer, about two lines plus copy).
- **N15 (carried):** owner's one answer (with #570), then the copy-only card from 12-03.
- **Q24 (carried):** the agent's safety line (Daily Fixer, `/approve`), card in 12-03 with the line fix above.
- **Q22 (carried):** split the breach runbook out of #254 (PM, five minutes to file). The PDPL text can still be published at any time [19].

## Top 5 for next sprint (impact ÷ effort)

1. **N15 Revisited – Travel-disruption section on `/cancellation-policy`** (Med-High / S; owner answer with #570, then Daily Fixer). Strikes reached Khamis Mushait, next to Abha [5][6]; airlines are cancelling Riyadh flights into January [9]. The card is in the 12-03 report.
2. **Q26 – Admin announcement band on every listing page** (Med / S; Daily Fixer). The owner's only site-wide notice tool reaches home-page visitors only, while real visitors land on listings. The card is above.
3. **Q24 Revisited – Support agent never says whether an area is safe** (Med / S; Daily Fixer, `/approve`). The card is in the 12-03 report; the `facts` array is now at `knowledge.ts:55-66`.
4. **Q22 (carried) – Standalone breach runbook `docs/ops/breach-response.md`** (Med-High / S; Daily Fixer, docs only). PDPL amendments are still a draft and take effect 60 days after publication [19].
5. **N1 (carried, narrowed) – `experience_facts` read-only tool for the WhatsApp agent** (Med-High / M-small; a Claude Code session, or the Fixer if filed as `S`). Webook now books inside WhatsApp [12]. Build it before dates reopen. The card is in the 12-10 report.

Still open from earlier reports, with deadlines:

- **N6 + N10:** Discover Aseer's winter window closes 31 Dec (14 days).
- **Mid-year school break:** 8 Jan 2027 (22 days) [14]. Context for the owner's reopen decision only. Plan and PM both say not to reopen before P0 fixes #268 and #399 merge.
- **N11:** ZATCA Wave 25, 1 Feb 2027 (46 days); plan K18 covers the VAT switch.
- **G9 / plan G20:** Ramadan, about 8 Feb 2027 (53 days). Q26 also gives the owner a place to post Ramadan hours.
- **N8:** the tour-guide licence adjustment ends about 10 Mar 2027.
- No deadline: N13, N14, N16, N12, Q23, H9, G11, H8, Q21, G8, N5, H2, G5.

## Sources

★ = claim verified from a search excerpt only (full pages could not be opened from this environment).

1. ★ CNBC, "Houthi strike on Riyadh tower injures 13 as U.S. doubles down on Iran oil sanctions", 9 Dec 2026 — https://www.cnbc.com/2026/12/09/iran-trump-war-oil-hormuz.html
2. ★ Asharq Al-Awsat, "13 Injured in Houthi Attack on Riyadh Tower" — https://english.aawsat.com/gulf/5350698-13-injured-houthi-attack-riyadh-tower
3. ★ Al Jazeera, "Four hurt in Saudi Arabia as debris from Houthi missile hits Riyadh tower", 3 Dec 2026 — https://www.aljazeera.com/news/2026/12/3/four-hurt-in-saudi-arabia-as-debris-from-houthi-missile-hits-riyadh-tower
4. ★ Al Jazeera, "Houthi drone strikes iconic Riyadh tower", 6 Dec 2026 — https://www.aljazeera.com/news/2026/12/6/houthi-drone-strikes-iconic-riyadh-tower
5. ★ The National, "Four workers injured as Houthi drone attack causes fire at Saudi gas station", 8 Dec 2026 — https://www.thenationalnews.com/news/gulf/2026/12/08/four-workers-injured-as-houthi-drone-attack-causes-fire-at-saudi-gas-station/
6. ★ Sabq, "Coalition: Houthi Drone Targets Gas Station in Khamis Mushait, Injuring Four" — https://sabq.org/en/article/coalition-houthi-drone-targets-gas-station-in-khamis-mushait-injuring-four
7. ★ Saudi Gazette, "Houthi drone targets private gas station in Khamis Mushait; No civilian casualties" (conflicts with [5][6] on injuries) — https://saudigazette.com.sa/article/666647/saudi-arabia/houthi-drone-targets-private-gas-station-in-khamis-mushait-no-civilian-casualties
8. ★ GOV.UK, FCDO Saudi Arabia travel advice (reported current on 15 Dec 2026 by a secondary page) — https://www.gov.uk/foreign-travel-advice/saudi-arabia ; secondary: https://www.telcomia.com/en/travel-safety/saudi-arabia
9. ★ TravelTourister, "Riyadh Kingdom Tower attack: flights and travel advice" (single secondary source for Etihad to 31 Dec and Lufthansa to 7 Jan) — https://www.traveltourister.com/news/riyadh-kingdom-tower-attack-december-9-2026-houthi-13-injured-etihad-december-31-lufthansa-january-7-smartraveller-do-not-travel-flights-guide/
10. ★ Saudi Gazette, "Saudi domestic tourism hits 28.9 million in Q1 2026, spending reaches SR34.7 billion" — https://saudigazette.com.sa/article/660359/saudi-arabia/saudi-domestic-tourism-hits-289-million-in-q1-2026-spending-reaches-sar-347-billion
11. ★ Enterprise AM, "Domestic demand props up Saudi tourism headcount as war dents high-spending foreign arrivals", 21 Sep 2026 — https://enterpriseam.com/ksa/2026/09/21/domestic-demand-props-up-saudi-tourism-headcount-as-war-dents-high-spending-foreign-arrivals/
12. ★ GCC Business News, "webook.com launches AI booking assistant across social platforms" (no launch date in the excerpt; single source) — https://www.gccbusinessnews.com/webook-com-launches-ai-booking-assistant/
13. ★ TradeArabia / TTN, "The Helicopter Company, webook.com join forces to boost Saudi aerial tourism" — https://tradearabia.com/News/487517/The-Helicopter-Company-webook.com-join-forces-to-boost-Saudi-aerial-tourism/TTN
14. ★ Ministry of Education, academic calendar (mid-year break from 30 Rajab 1448 = 8 Jan 2027) — https://moe.gov.sa/en/education/generaleducation/pages/academiccalendar.aspx
15. ★ Mdares, "Saudi Academic Calendar 1448 H" (secondary; break to 8 Sha'ban) — https://mdares.ai/sa-en/calendar
16. ★ Skift, "GetYourGuide's AI Updates Target the Gap Between Planning and Booking", 22 Apr 2026 — https://skift.com/2026/04/22/getyourguide-ai-updates/
17. ★ GetYourGuide Press, fall release 2026, "new tools to help tour and attraction operators sharpen performance" — https://www.getyourguide.press/blog/fallrelease2026
18. ★ GlobeNewswire, "GetYourGuide unveils summer 2026's three defining travel trends", 2 Jun 2026 — https://www.globenewswire.com/news-release/2026/06/02/3305456/0/en/getyourguide-unveils-summer-2026-s-three-defining-travel-trends.html
19. ★ Saudi Compliance, "Saudi PDPL Implementing Regulations: SDAIA's 2026 Draft" (status: draft as of 29 Nov 2026) — https://saudicompliance.com/en/insights/sdaia-pdpl-implementing-regulation-draft-amendments/
20. ★ Jawlah, "Tabby and Tamara financing jumps to SAR 13 billion in Saudi Arabia" — https://jawlah.co/en/69281
21. ★ Saudi Tourism Consulting, "Four new rulebooks: Saudi tourism regulations 2026" (commentary) — https://sauditourismconsulting.com/insights/articles/four-new-rulebooks-saudi-tourism-regulations-2026-and-the-high-stakes-shift-for-operators-and-investors
22. ★ TTN, "Aseer eyes 3m tourists as hospitality sector expands" — https://www.ttnworldwide.com/ArticleTA/463949/aseer-eyes-3m-tourists-as-hospitality-sector-expands
23. ★ AGBI, "Reality of war tests Saudi hopes for southern tourism", Sep 2026 — https://www.agbi.com/analysis/tourism/2026/09/reality-of-war-tests-saudi-hopes-for-southern-tourism/
24. ★ Kong, "GetYourGuide vs Viator vs Klook for Tour Operators (2026)" (vendor blog) — https://bookwithkong.com/blog/getyourguide-vs-viator-vs-klook
25. ★ Trustpilot, Viator reviews (self-selected; supplier payout complaint) — https://uk.trustpilot.com/review/www.viator.com?page=10
