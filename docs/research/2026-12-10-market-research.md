# Market research — 2026-12-10

> Tenth report in this series. It builds on the nine earlier reports in `docs/research/` (2026-10-12 to 2026-12-03), all on `main`. New ID this week: **Q25**. **N1** and **N15** return as **Revisited** because there is new evidence. The ID series continues from G11, H9, N16 and Q25. (The 12-01 development plan has its own G1–G24 for plan items; research G9 is plan G20.)
> As in earlier weeks, research ran on web-search excerpts only, because full pages cannot be opened from this environment. Every source is marked ★. Check the original before quoting a figure outside the team.
> Competitors shipped little this week. The main item is Viator's winter update of 17 Nov, which adds an assistant that answers guest questions before booking. Gharmish's listing page already sends guests to WhatsApp with a question about the listing, but the agent that picks up the message cannot read that listing. Q25 is a one-line fix for that, and N1 (narrowed) is the follow-up build.

## الملخص التنفيذي

- **المنافسون يجيبون عن أسئلة الضيف قبل الحجز:** أطلقت «فياتور» في 17 نوفمبر مساعداً محادثاً يجيب عن أسئلة مثل نقطة اللقاء ومدى ملاءمة التجربة وشروط الإلغاء. في غارميش، يفتح زر «لدي سؤال» في صفحة التجربة محادثة واتساب، لكن الوكيل الآلي لا يملك أي أداة لقراءة بيانات التجربة، فيضطر إلى تحويل السؤال إلى الفريق.
- **إصلاح سريع (Q25):** نضيف رابط التجربة إلى الرسالة الجاهزة، فيعرف الفريق والوكيل أي تجربة يقصد الضيف دون سؤال إضافي. التعديل سطر واحد في النصوص وسطر في الصفحة.
- **أداة «بيانات التجربة» للوكيل (N1 مُعاد، بنطاق أضيق):** أداة قراءة فقط تعيد الحقول العامة لتجربة منشورة واحدة، مثل المدة والمكان وما يُحضَر والعمر الأدنى وفئة الإلغاء والسعر والمواعيد القادمة. تُبنى قبل إعادة فتح المواعيد.
- **الطيران ما زال مضطرباً:** تنصح بريطانيا بعدم السفر إلا للضرورة عبر جميع مطارات المملكة باستثناء المدينة المنورة، ومنها مطار أبها. هذا يقوّي توصية بند «تعطّل السفر» (N15) التي لم تُرفع بعد في أي تذكرة.
- **مواعيد ثابتة:** الإجازة المدرسية لمنتصف العام تبدأ قرابة 7 يناير، أي بعد نحو 28 يوماً، وقد استقطب موسم الرياض أكثر من 1.2 مليون زائر في إجازة الخريف وحدها. تُغلق نافذة «اكتشف عسير» الشتوية بعد 21 يوماً، وموعد الفوترة الإلكترونية (الموجة 25) بعد 53 يوماً، ورمضان بعد نحو 60 يوماً.

## Executive summary

- **Viator answers questions before the guest books.** Its 17 Nov winter update added a conversational assistant. It answers questions about pickup points, whether an activity suits the guest, and cancellation terms. The same update added a paid "Cancel for Any Reason" option and listings that load in the browser's language [3][4]. Viator also runs as an app inside Gemini and Claude [5].
- **Gharmish already has the entry point, but the agent cannot read listings.** The listing page sends guests to the support WhatsApp line with "I have a question about "{title}"" (`app/[locale]/(site)/experiences/[slug]/page.tsx:673-676`). The support agent has 11 tools, and every one of them deals with bookings, hosts or tickets. None can read a listing (`features/support-agent/tools.ts:137-302`). The message does not include the listing link either.
- **Q25 (new, quick win): put the listing link in the prefilled WhatsApp message.** This is a copy change in two message files plus one argument in the page. The team and the agent can then tell which listing the guest means, in both languages. **N1 Revisited (narrowed):** add one read-only `experience_facts` tool so the agent can answer the questions Viator's assistant handles. Build it before dates reopen.
- **N15 Revisited:** the FCDO advises against all but essential travel through every Saudi airport except Medina, Abha included [7][8]. Still no ticket exists for N15 (the travel-disruption section) or Q24 (the agent's safety rule). Both stay in the Top 5.
- **Dates for the owner's reopen decision (context only; no recommendation to reopen):** Riyadh Season drew more than 1.2M visitors during the school autumn break (20–29 Nov) [9][10][11]. The mid-year break starts around 7–8 Jan 2027 [12][13]. Discover Aseer's winter window closes 31 Dec. The tour-guide licence transition ends about 10 Mar 2027 [14].

## Current state (re-verified 2026-12-10)

The inventories in earlier reports still hold. Changes on `main` since 2026-12-03:

- **Merged:** research 12-03 (#508), PM report 12-04 (#515), the earnings-preset upper bound (#514), read-only calendars on archived listings (#524), strict commission when a host creates a listing (#529), a rejected-date stale mark (#538) and the SEO report (#539).
- **Owner queue:** 17 open PRs, 13 of them `[high-risk]`. The P0 fixes #268 and #399 are still open. The issue tracker has no N15 or Q24 card, so neither has been filed since 12-03.
- **Plan 12-01 Now** (G1 founder session, G2 #101 remainder, G3 WhatsApp tap counting, G9 #476, F2, G4–G8): this report does not repeat any of it.

Facts checked for this report:

- **Listing question link:** `supportHref = whatsappLink(supportPhone, t('questionsPrefill', { title }))` (`app/[locale]/(site)/experiences/[slug]/page.tsx:673-676`). The copy is `messages/en.json:3136` ("Hi! I have a question about \"{title}\".") and `messages/ar.json:3136`. The message has no URL or slug, though the page builds `url` at `:598`.
- **Agent tools** (`features/support-agent/tools.ts`): `list_my_bookings`, `booking_detail`, `available_dates` (takes a booking reference), `cancel_booking`, `submit_refund_bank_details`, `reschedule_booking`, `list_host_bookings`, `decide_booking_request`, `verify_identity`, `open_ticket` and `escalate_to_human`. None reads a listing. `prompt.ts` and `knowledge.ts` carry no catalogue.
- **Public listing fields that exist today** (`db/schema.ts:505-600`): `slug`, `titleEn/Ar`, `durationMinutes`, `maxGroupSize`, `minAge`, `priceSar`, `city`, `placeName`, `inclusions(+Ar)`, `whatToBring(+Ar)`, `cancellationTier`, `bookingMode`, `startTime`, `availabilityWeekdays`, `status`.
- **Host dashboard:** has no per-listing view counts (`grep experience_view|listingViews` under `features/host-*` returns nothing). H2 is still not built.

## What changed in the market (since 2026-12-03, or not covered before)

### Global competitors

- **Viator / Tripadvisor winter update (17 Nov):**
  - A conversational assistant in the Viator app answers pre-booking questions, such as pickup location, whether the activity suits the guest, and cancellation terms [3][4].
  - Guests can buy "Cancel for Any Reason" at checkout for a fee, on eligible experiences [4].
  - Listing pages load in the browser's language, with reviews shown in that language [4].
  - Operators get more flexible Special Offers, including back-to-back promotions [3].
  - Viator has been a connected app on Google Gemini since 30 Jul [5].
- **Klook K.ai (3 Nov):** an agent for operators. It checks bookings and availability, updates inventory and prices, drafts listings from uploaded material, and turns reviews into insights. Klook says merchants who use it get 3.4× the monthly bookings, a company figure with causation unproven [2]. One operator told Skift that K.ai handles admin well, but what operators want is help selling: pricing advice, market price comparisons and booking-trend analysis [1]. (Research H9 already covers the listing drafter.)
- **Platform economics:** Skift's 1 Dec landscape compares revenue, profitability and business models for GetYourGuide, Klook, Viator, Civitatis and TUI Musement, using 2025 figures [6]. Only the introduction was available, so no figures are used here.
- **Airbnb, GetYourGuide, Headout:** no new product launches found this week.

### Saudi Arabia and the GCC

- **Advisories:** the FCDO advises against all but essential travel through all Saudi airports except Medina. It says more attacks on airports and further disruption are likely, and that travel insurance may be invalid against its advice [7][8]. This is broader than the 12-03 report, which cited the country-level advice and named Abha airport.
- **Domestic family demand follows school breaks:** the General Entertainment Authority says Riyadh Season had more than 1.2M visitors in the autumn break, with new family zones [9][10]. That break ran 20–29 Nov [11]. The next is the mid-year break, around 7–8 Jan 2027. 7 Jan is an extra school holiday [12], and a secondary calendar puts the break's start at 8 Jan [13].
- **Tour-guide regulation:** licensed guides can now contract with tourists directly, and one licence can cover more than one region. The amendments took effect 11 Sep 2026, and existing licence holders have 180 days to adjust, which ends about 10 Mar 2027 [14][15]. N8 and G1/H3 already cover this. The date is now firmer.
- **Supply:** active tourist-accommodation management registrations reached 20,560 by the end of Q3 2026, up 29% [16]. N16 already uses the lodge figure.
- **PDPL:** no final amendment text found. The consultation closed 5 Nov [17]. N13 is unchanged.
- **ZATCA:** Wave 25 integration is due 1 Feb 2027 for turnover above SAR 187,500 [18]. N11 is unchanged.

### Trends

- **Answer-before-booking is now standard.** Viator added it in-app [3][4], and Klook pairs a guest agent (Bee) with the operator agent [2]. Meta's 2026 study across 22 markets, KSA included, found that 72.4% of respondents are more likely to buy from a brand that offers messaging [19]. In Saudi Arabia, over 90% of men and women use WhatsApp [20].
- **Paid flexibility:** Viator's paid cancellation add-on [4] shows that platforms now sell flexibility. Gharmish should not copy it while refunds are wired by hand (owner decision). The free travel-disruption rule in N15 meets the same guest worry at no cost.

### Pain points (new evidence)

- **Guests:** in 2026, GetYourGuide reviewers describe guides who never came to the pickup point, wrong meeting spots in the app, operator cancellations the evening before, and refunds replaced by a 10% code [21]. These are self-selected reviews. They support the existing meeting-point item (G2) and N1: a guest who cannot get an answer before the day finds out on the day.
- **Operators:** they want demand and pricing insight more than admin automation [1]. This adds evidence to H2 (per-listing performance card). Its priority does not change while no listing is sellable.

## Recommendations

### Guest experience

**Q25 (new). Put the listing link in the "I have a question" WhatsApp message** (quick win, S, Daily Fixer)

- **What:** the prefilled WhatsApp text from a listing page gets the listing URL on its own line after the title. The agent and the team then know exactly which listing the guest means, whatever language or title edit is in play.
- **Why now:** Viator now answers pre-booking questions about a specific tour [3][4], and messaging drives purchases [19]. Gharmish's entry point exists, but it sends only a free-text title. Titles change, guests edit the text, and an Arabic title can arrive at an English-speaking team member.
- **Who it helps:** guests (one less round trip), admin and the agent (no need to ask "which experience?").
- **Impact / effort:** Med / S. It is one placeholder and one argument. It is also the prerequisite for N1 below.
- **Saudi fit:** WhatsApp is the default channel [20]. The link opens in the guest's locale (`/ar/` or `/en/`).
- **Card for the PM to paste** (`pm-priority` + `S`):
  - **Title:** Listing "question" WhatsApp message carries the listing link (en + ar).
  - **Change 1:** `messages/en.json:3136` → `"questionsPrefill": "Hi! I have a question about \"{title}\".\n{url}"`. `messages/ar.json:3136` → `"questionsPrefill": "مرحبًا، لدي سؤال عن تجربة \"{title}\".\n{url}"`.
  - **Change 2:** `app/[locale]/(site)/experiences/[slug]/page.tsx:675` → `t('questionsPrefill', { title, url })`, using the `url` already built at `:598` (`${SITE_URL}/${loc}/experiences/${exp.slug}`). It is in the same component body (`ExperienceDetailPage`, from `:195`), so it is in scope at `:675`.
  - **Do not touch:** `lib/whatsapp.ts` (it already URL-encodes), `features/support-agent/*`.
  - **Acceptance:** on a listing page, the WhatsApp link's `text=` decodes to the title line plus the canonical listing URL, in both locales. Typecheck, lint and tests pass. If a test pins the prefill string, update it.
  - **Tier:** expected NORMAL (`messages`, a `(site)` page). The gate decides.
- **Who executes:** the Daily Fixer.

**N15 Revisited. Travel-disruption section on `/cancellation-policy`** (S, owner yes, then Daily Fixer)

- **What changed:** the FCDO's advice now covers every Saudi airport except Medina, Abha included, and it warns of further disruption [7][8]. Viator now sells paid cancellation cover [4], so guests are being taught that flexibility has a price. A free, clearly written rule from Gharmish stands out.
- **What to do:** unchanged from 12-03. The card in `2026-12-03-market-research.md` (N15) is ready to paste after the owner's one-line yes. It is still not filed: there is no issue in the tracker.
- **Who executes:** owner (yes), then the Daily Fixer.

### Host experience

- **H2 (evidence only, no re-rank):** operators tell Skift they want pricing and booking-trend help, not more admin tools [1]. Keep H2 (per-listing performance card) for after dates reopen. It needs listing-view counts per host, which do not exist yet.
- No new host items. The host-side Now items in plan 12-01 (G4, G5, #478/#482) come first.

### New features and trends to catch

**N1 Revisited (narrowed). An `experience_facts` read-only tool for the WhatsApp agent** (M-small, a Claude Code session or the Daily Fixer if the planner files it as `S`; HIGH tier)

- **What:** one read-only tool. It takes a slug (from the Q25 link) or a title fragment and returns the public facts of one **live** listing:
  - title in the guest's language, `placeName`, `city`;
  - `durationMinutes`, `startTime`, `maxGroupSize`, `minAge`, whether it is women-only;
  - `priceSar` per person, `bookingMode` (request or instant);
  - `cancellationTier` as plain words, `whatToBring`, `inclusions`;
  - the next 3 bookable dates, or "no open dates";
  - the listing URL.

  It does no search, ranking or booking. That keeps it much smaller than the 10-12 N1 (catalogue search).

- **Why now:** Viator's assistant answers exactly these questions (pickup, suitability, cancellation) before booking [3][4]. GetYourGuide reviews show what happens when guests learn these answers on the day [21]. Today Gharmish's agent has to escalate every listing question, because it has no listing tool (`tools.ts:137-302`). With 0 WhatsApp conversations last week, the payoff starts only when dates reopen. Build it before then, not after.
- **Who it helps:** guests (an answer at 11pm in Arabic), admin (fewer escalations).
- **Impact / effort:** Med-High once dates reopen / M-small. The tool reads the `experiences` table plus the existing next-dates logic in `features/availability/lib`. The real work is the safety rules: return only `status = 'live'` rows, never return host contact details, treat titles as data (already a rule at `prompt.ts:41`), and add tests.
- **Saudi fit:** Arabic first, with women-only and minimum age stated plainly. Families ask "is it suitable for my children?" before they pay.
- **Where:**
  - `features/support-agent/tools.ts` (tool definition and handler);
  - `features/support-agent/prompt.ts` (one rule: "for questions about a specific experience, call experience_facts; never guess facts");
  - `features/support-agent/tools.test.ts`;
  - read helpers in `features/experiences` and `features/availability/lib`.
- **Acceptance (for the planner card):**
  - A paused, draft or archived slug returns "not available".
  - The output has no phone, email or host ID.
  - An Arabic guest gets the Arabic title, `whatToBringAr` and `inclusionsAr`.
  - Typecheck, lint and tests pass.
  - Tier: HIGH (`features/support-agent`), so it needs `/approve`.
- **Depends on:** Q25 (the slug in the message), and Q24 should merge first so both prompt changes land in order.

**Watch (no ID): paid "Cancel for Any Reason"** [4]. Do not build while refunds are manual (owner decision). Look at it again only after automated refunds exist.

### Quick wins (< 1 week)

- **Q25:** add the listing link to the WhatsApp prefill (Daily Fixer, copy plus one argument).
- **N15 (carried):** owner's one-line yes, then the copy-only card from 12-03.
- **Q24 (carried):** the agent's safety line (Daily Fixer, `/approve`). The card is in the 12-03 report.
- **Q22 (carried):** split the breach runbook out of #254 (PM, five minutes to file).

## Top 5 for next sprint (impact ÷ effort)

1. **N15 Revisited – Travel-disruption section on `/cancellation-policy`** (Med-High / S; owner yes, then Daily Fixer). The FCDO now advises against all Saudi airports except Medina, Abha included [7][8]. The card is in the 12-03 report.
2. **Q25 – Listing link in the "I have a question" WhatsApp prefill** (Med / S; Daily Fixer). The agent and the team know which listing the guest means. This is the first step toward Viator-style pre-booking answers [3][4].
3. **Q24 (carried) – Support agent never makes safety claims** (Med / S; Daily Fixer, `/approve`). The advisories name Abha's airport [7]. The card is in the 12-03 report.
4. **Q22 (carried) – Standalone breach runbook `docs/ops/breach-response.md`** (Med-High / S; Daily Fixer, docs only). It is still stuck inside #254. The final PDPL text could be published at any time [17].
5. **N1 Revisited (narrowed) – `experience_facts` read-only tool for the WhatsApp agent** (Med-High / M-small; a Claude Code session, or the Fixer if filed as `S`). Build it before dates reopen, so the first wave of listing questions is answered instead of escalated [3][21].

Still open from earlier reports, with deadlines:

- **N6 + N10:** Discover Aseer's winter window closes 31 Dec (21 days).
- **Mid-year school break:** about 7–8 Jan 2027 (28 days) [12][13]. This is context for the owner's reopen decision only.
- **N11:** ZATCA Wave 25, 1 Feb 2027 (53 days) [18].
- **G9 / plan G20:** Ramadan, about 8 Feb 2027 (60 days).
- **N8:** the tour-guide licence adjustment ends about 10 Mar 2027 [14].
- No deadline: H1 (#402), N13, N14, N16, N12, Q23, H9, G11, H8, Q21, G8, N5.

## Sources

★ = claim verified from a search excerpt only (full pages could not be opened from this environment).

1. ★ Skift, "Klook's AI Agent Handles the Admin, but Operators Want Help Selling", 17 Nov 2026 — https://skift.com/es/2026/11/17/klooks-ai-agent-handles-the-admin-but-operators-want-help-selling/
2. ★ Klook Newsroom, "Klook launches K.ai, an AI agent that manages merchants' back-office operations", 3 Nov 2026 — https://www.klook.com/newsroom/ai-agent-for-merchants/
3. ★ TravelPulse, "Tripadvisor Adds AI Planning Tools, Booking Flexibility and New Viator Features", 20 Nov 2026 — https://www.travelpulse.com/news/technology/tripadvisor-adds-ai-planning-tools-booking-flexibility-and-new-viator-features
4. ★ AirGuide, "Tripadvisor AI travel planning" (Winter Update, 17 Nov 2026; single secondary source for the paid cancellation option and browser-language pages) — https://airguide.info/tripadvisor-ai-travel-planning/
5. ★ Tripadvisor Mediaroom, "Viator Becomes Google's First Connected App for Travel Experiences", 30 Jul 2026 — https://tripadvisor.mediaroom.com/2026-07-30-Viator-Becomes-Googles-First-Connected-App-for-Travel-Experiences
6. ★ Skift, "The Surprising Economics of Travel's Biggest Experiences Platforms", 1 Dec 2026 — https://skift.com/2026/12/01/the-surprising-economics-of-travels-biggest-experiences-platforms/
7. ★ GOV.UK, FCDO Saudi Arabia travel advice — https://www.gov.uk/foreign-travel-advice/saudi-arabia
8. ★ GOV.UK, FCDO Saudi Arabia: warnings and insurance — https://gov.uk/foreign-travel-advice/saudi-arabia/warnings-and-insurance
9. ★ Saudi Gazette, "Riyadh Season draws over 1.2 million visitors during autumn break", 30 Nov 2026 — https://saudigazette.com.sa/article/666643/saudi-arabia/riyadh-season-draws-over-12-million-visitors-during-autumn-break
10. ★ Asharq Al-Awsat, "GEA Chairman: Over 1.2 Million Visitors to Riyadh Season During Autumn Break" — https://english.aawsat.com/node/5347400
11. ★ Saudi Gazette, "Saudi schools to begin 10-day autumn holiday on Nov. 20" — https://saudigazette.com.sa/article/666207
12. ★ Saudi Gazette, "First extra school holiday for students on Oct. 25" (lists 7 Jan 2027 as an additional holiday) — https://saudigazette.com.sa/article/665522/saudi-arabia/first-extra-school-holiday-for-students-on-oct-25
13. ★ Mdares, "Saudi Academic Calendar 1448 H" (secondary; mid-year break 8 Jan 2027) — https://mdares.ai/sa-en/calendar
14. ★ Sabq, "Tourism Ministry: Updated Tour Guide Regulation Allows Direct Contracting and a License Covering More Than One Region" — https://sabq.org/en/article/tourism-ministry-updated-tour-guide-regulation-allows-direct-contracting-and-a
15. ★ Saudi Gazette, "Saudi Arabia updates four tourism regulations covering travel, guides and hospitality" — https://saudigazette.com.sa/article/664494/saudi-arabia/saudi-arabia-updates-four-tourism-regulations-covering-travel-guides-and-hospitality
16. ★ Saudi Gazette, "Saudi tourist accommodation registrations rise 29% to 20,560 in Q3 2026" — https://saudigazette.com.sa/article/665548/saudi-arabia/saudi-tourist-accommodation-registrations-rise-29-to-20560-in-q3-2026
17. ★ Clyde & Co, "The SDAIA publishes draft amendments to the Implementing Regulations of the PDPL", Oct 2026 — https://www.clydeco.com/en/insights/2026/10/sdaia-publishes-draft-amendments-to-the-pdpl
18. ★ ZATCA, Wave 25 e-invoicing announcement — https://zatca.gov.sa/en/MediaCenter/News/Pages/Wave25-E-invoicing.aspx
19. ★ WhatsApp Business / Meta, "State of Business Messaging" (22 markets incl. KSA, fieldwork Apr–Sep 2025) — https://whatsappbusiness.com/resources/resource-library/state-of-business-messaging/
20. ★ Saudi Gazette, "WhatsApp dominates Saudi Arabia's messaging landscape, with over 94% users", 27 Aug 2026 — https://saudigazette.com.sa/article/664123/saudi-arabia/whatsapp-dominates-saudi-arabias-messaging-landscape-with-over-94-users
21. ★ Trustpilot, GetYourGuide reviews (self-selected reviews; not a rate) — https://uk.trustpilot.com/review/www.getyourguide.com?page=5
