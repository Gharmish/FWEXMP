# Market research — 2026-12-24

> Twelfth report in this series. It builds on the eleven earlier reports in `docs/research/` (2026-10-12 to 2026-12-17), all on `main`. New ID this week: **Q27**. **N15** and **Q24** return as **Revisited** with new evidence. The ID series continues from G11, H9, N16 and Q27. (Plans use their own letters; the 12-15 plan uses K1–K22.)
> Research ran on web-search excerpts only, because full pages cannot be opened from this environment. Every source is marked ★. Check the original before quoting a figure outside the team.
> This was a quiet week for competitors: no new launches from Airbnb, GetYourGuide, Viator, Klook or Headout. The news is still the security situation, plus two items that help Gharmish's open cards: airline refund precedents for N15, and a new P2 bug (#618) that breaks the agent's safety path that Q24 relies on.

## الملخص التنفيذي

- **الاعتداءات مستمرة:** اعترضت الدفاعات الجوية مسيّرات وصواريخ متجهة إلى الرياض في 12 و13 و15 و23 ديسمبر، وصدر تنبيه طوارئ للرياض في 21 ديسمبر، واستُهدف رصيف في ميناء جازان في 20 ديسمبر. وأُجّل منتدى مستقبل المعادن من يناير إلى نوفمبر 2027 بسبب الأوضاع.
- **سياسة «تعطّل السفر» (N15) لها الآن سابقة واضحة:** عرضت الخطوط السعودية في مارس 2026 تغيير الموعد مجاناً خلال 14 يوماً من استئناف الرحلات أو استرداداً بلا رسوم، وعرضت «إير إنديا» تغييراً مجانياً واحداً أو استرداداً كاملاً. نقترح أن يتبع غارميش الصيغة نفسها: نقل موعد مجاني واحد أو استرداد كامل.
- **خلل جديد يمسّ السلامة (#618):** إذا تجاوزت المحادثة ثلاث تذاكر في 24 ساعة، فإن بلاغ السلامة العاجل لا يُنشئ تذكرة ولا يُفعّل مهلة الاستجابة. يجب إصلاحه قبل قاعدة «الوكيل لا يحكم على أمان منطقة» (Q24) أو معها.
- **بند جديد سريع (Q27):** ملف `/llms.txt` الذي تقرؤه أدوات الذكاء الاصطناعي يعرض التجارب الثماني بأسعارها ويقول إن الحجز الفوري يتأكد عند الدفع، ولا يذكر أنه لا توجد مواعيد. نقترح سطراً واحداً لكل تجربة يقول «لا مواعيد مفتوحة الآن».
- **مواعيد ثابتة:** إجازة منتصف العام في 8 يناير (بعد 15 يوماً)، والموجة 25 من الفوترة الإلكترونية في 1 فبراير (39 يوماً)، ورمضان نحو 8 فبراير (46 يوماً)، وبطاقة جدول رمضان (G20) تحتاج نحو 3 أسابيع، فآخر موعد لبدئها نحو 18 يناير.

## Executive summary

- **Attacks continue.** Air defences intercepted drones and missiles aimed at Riyadh on 12, 13, 15 and 23 Dec [1][2][3], an emergency alert was issued for Riyadh on 21 Dec [4], and a pier at Jazan port was hit on 20 Dec [5]. Saudi Arabia moved the Future Minerals Forum from January to Nov–Dec 2027 [6]. FCDO advice against all but essential travel stands, and it warns that insurance may not cover trips made against it [7].
- **N15 Revisited: the remedy now has precedents.** Saudia's March 2026 waiver gave free date changes within 14 days of resumption and fee-free refunds [8]. Air India offered one free date change or a full refund for Saudi routes [9]. N15's guest remedy should copy that shape: one free date move or a full refund. This also answers how to settle bug #570.
- **Q24 Revisited: fix #618 first.** The Bug Hunter found that the agent's daily cap of 3 tickets per conversation also blocks `safety_incident` escalations (`features/support-agent/tools.ts:89,943-995`). Q24 adds a safety rule to a path that can fail silently today. Ship #618 before or with Q24.
- **Q27 (new, quick win): make `/llms.txt` date-honest.** The AI-readable manifest lists all 8 live listings with prices and says instant-book confirms at payment (`app/llms.txt/route.ts:54,70`). It never says that no listing has dates. The listing JSON-LD already says `SoldOut` in this case (`experiences/[slug]/page.tsx:624-635`), so only the manifest is out of step. This is plan item F13; this report gives it a card.
- **Market context:** Saudi Arabia counted about 122M visitors in 2025, against the 150M target for 2030 [10][11]. Food is the leading 2027 experience trend: in Bókun's survey 40% of travellers plan a 2027 trip around local food, and 46% would add a food tour after seeing one on social media [12][13]. Gharmish's only food listing is the SAR 5 payment-test listing (plan K21, SEO-26).

## Current state (re-verified 2026-12-24)

Inventories in earlier reports still hold. Changes on `main` since 2026-12-17:

- **Merged:** #591 (PM report 12-18), #597 (duplicate-title cap in UTF-16), #599 (locale mapped before `Intl.ListFormat`), #608 (refuse a blank or zero price on a live or paused listing), #617 (SEO report 12-23), #619 (dependency override).
- **Open PRs:** 18. P0 fixes #268 and #399 and the Next.js bump #585 are still open.
- **Not filed (issues API, newest 100):** N15, Q24, Q26 and Q22 still have no issue. PM 12-18 ranked Q26 3rd, N15 4th and Q24 9th, all "not filed".
- **New bug relevant to this report:** #618 (P2, 12-23): the agent's ticket cap swallows safety escalations.
- **Plan 12-15 Now** (K1 founder session, K2, K3 WhatsApp ask in the no-dates note, K4 `/ask` route, K6, K7 pending applicant can finish): not repeated here.

Facts checked for this report:

- **Announcement band (Q26):** still rendered only by `app/[locale]/(site)/page.tsx` (the only importer of `AnnouncementTicker`). The listing page reads settings at `experiences/[slug]/page.tsx:299-302`; `<article>` is now at `:683` (was `:679`). Admin hint still says "home page" (`messages/en.json:481-482`).
- **Cancellation policy (N15):** `cancellation-policy/page.tsx` has no disruption or security section. Emergency-cancel admin copy is still at `messages/en.json:1140`.
- **Agent (Q24):** the only safety rule is the incident rule at `features/support-agent/prompt.ts:56`. The `facts` array in `knowledge.ts` starts at `:55`.
- **`/llms.txt` (Q27):** `app/llms.txt/route.ts` builds each experience block at `:62-71` from `getExperiences()`. `ExperienceSummary` already carries `availabilityWeekdays` (`features/experiences/queries.ts:93`). The route never reads it.
- **Ramadan:** `grep -rli ramadan features db app lib components` returns nothing. G9 / plan G20 is unbuilt.

## What changed in the market (since 2026-12-17)

### Saudi Arabia and the GCC

- **Riyadh:** two ballistic missiles and two drones were intercepted on 12 Dec, another drone on 13 Dec [2], a missile and three drones on 15 Dec [3], and five drones on 23 Dec [1]. Counts for 23 Dec differ between outlets [1]. Authorities issued an emergency alert for Riyadh on 21 Dec and later said the threat had passed [4].
- **South and west:** a pier at Jazan port was hit on 20 Dec, causing a limited fire [5]. A strike on the Jazan refinery killed a worker on 26 Nov [5]. No new Aseer incident was found after 8 Dec.
- **Events:** the Future Minerals Forum moved from 12–14 Jan 2027 to 30 Nov–2 Dec 2027, citing regional hostilities [6]. Al-Monitor describes Saudis adjusting daily life to the attacks [4].
- **Advisories:** the FCDO's last dated change found is 12 Nov. It advises against all but essential travel to the whole country and all travel within 10 km of the Yemen border, and warns that insurance may be invalid against its advice [7]. Etihad and IndiGo kept Riyadh and Dammam flights cancelled to 31 Dec [9].
- **Refund precedents:** Saudia's March 2026 waiver allowed free date changes within 14 days of resumption and refunds without fees [8]. Air India gave one free date change or a full refund to Saudi bookings issued by 27 Nov [9]. No December waiver from Saudia or flynas was found [8].
- **Demand:** preliminary figures put 2025 visits at about 122M (+5%), against the revised 2030 target of 150M (70M international, 80M domestic) [10][11]. Almosafer reports domestic trips at 46% of its bookings (Jan–Jul 2026), and families pairing Umrah with a domestic break [14]. No Q3 2026 official domestic figures were found.
- **Regulation:** PDPL amendments are still a draft. The consultation closed 5 Nov and no final text was found [15]. N13 and Q22 are unchanged.
- **Calendar:** Ramadan 1448 is expected to start on 8 Feb 2027 (Umm al-Qura), Eid al-Fitr about 9 Mar [16].

### Global competitors

- **No product launches found this week** from Airbnb, GetYourGuide, Viator, Klook or Headout.
- **Scale (context):** Skift's 1 Dec comparison: GetYourGuide and TUI Musement each passed €1bn revenue in 2025, Viator $924M, Klook $541M, Headout over $200M, Civitatis €90M with a net margin near 15% [17]. Gharmish's 15% commission sits within the range these platforms charge. No action.
- **AI booking:** Google's AI Mode books restaurants, event tickets and (since Aug 2026) hotels, but no tours or activities were found [18]. This keeps N3 on watch. It also shows that AI agents read public facts before they book, which is the case for Q27.

### Trends

- **Food is the 2027 lead trend.** Bókun's 2026/27 culinary report (about 6,000 respondents, US and Europe) says 40% plan a 2027 trip around local food, and 46% would add a food tour after seeing it on social media [12][13]. Booking.com's 2027 predictions lead with emotional fulfilment and unplanned experiences [19]. Gharmish's food and coffee category page already names haneeth, areekah and saleeg (`messages/en.json:4022-4027`). The gap is supply, not copy: the only food listing is the SAR 5 payment-test listing (plan K21).

### Pain points (new evidence)

- **Guests and AI:** no new survey this week. The 11-19 report found 55% of AI users got at least one wrong recommendation, such as a sold-out tour. That is still the evidence for Q27.
- **Hosts:** 2026 Trustpilot reviews of Airbnb include hosts saying support sides with guests [20]. This is anecdotal and self-selected. No new item.

## Recommendations

### Guest experience

**N15 Revisited. Travel-disruption section on `/cancellation-policy`, with the airline-style remedy** (S, owner yes, then Daily Fixer)

- **What changed:** strikes on Riyadh continued on four days in the past fortnight [1][2][3], an emergency alert was issued on 21 Dec [4], and an international forum was moved for security reasons [6]. More useful for the card: Saudi airlines already have a standard remedy. Saudia offered free date changes within 14 days of resumption, or a fee-free refund [8]. Air India offered one free date change or a full refund [9].
- **What to do:** paste the 12-03 N15 card with the 12-17 updates, and change the remedy:
  1. **Qualifying events:** keep the 12-03 list and add "an official emergency alert, closure or security order covering the experience area" (en) / «تنبيه طوارئ رسمي أو إغلاق أو أمر أمني يشمل منطقة التجربة» (ar).
  2. **Remedy (`body2`):** "You can move to another date once, free, within 14 days of normal service resuming, or get a full refund to your original payment method." Arabic: «يمكنك نقل حجزك إلى موعد آخر مرة واحدة مجاناً خلال 14 يوماً من عودة الأوضاع، أو استرداد المبلغ كاملاً بطريقة الدفع الأصلية.» This copy requires #570 to be settled as "emergency cancels refund to the card". If the owner wants credit instead, `body2` must say "the full amount as Gharmish Credit" and the policy's 100% refund promise must change too. One decision covers both.
  3. Admin copy line: `messages/en.json:1140` (unchanged since 12-17).
- **Who it helps:** guests (a clear rule before they pay), admin (one rule to apply by hand, since refunds are manual).
- **Impact / effort:** Med-High / S. Copy-only, after one owner answer.
- **Saudi fit:** mirrors what Saudia and flynas customers already know. Arabic first.
- **Who executes:** owner (one answer on #570 + N15), then the Daily Fixer.

**Q26 (carried, unchanged). Admin announcement band on every listing page** (S, Daily Fixer)

- Card in `2026-12-17-market-research.md`, with one line fix: the `<article>` is now at `experiences/[slug]/page.tsx:683`, not `:679`. Still not filed. With an emergency alert in Riyadh on 21 Dec [4], the owner still has no notice channel on the pages visitors actually open.

### Host experience

- **No new host items.** The recruiter (#555) still has 0 leads (PM 12-18), and plan Now holds K7.
- **Food supply (evidence for plan K21 and for recruiting):** food is the strongest 2027 trend [12][13], and Gharmish's only food listing is a SAR 5 test listing. When the owner settles K21, the recruiter's first targets should be food and coffee hosts (Khawlani coffee, honey, family-table meals). No build; this is a sourcing priority for the owner.

### New features and trends to catch

**Q24 Revisited. The support agent never says whether an area is safe; land #618 first** (S, Daily Fixer, HIGH tier so `/approve`)

- **What changed:** #618 (P2, 12-23) shows that a conversation with 3 tickets in 24 hours (including system "agent could not answer" tickets) cannot open a `safety_incident` ticket: no urgent priority, no 15-minute SLA, no re-page (`features/support-agent/tools.ts:89,950-961`; `features/support/tickets.ts:36-37`). A guest who asks "is it safe?" and then reports a real incident in the same thread could fall through this gap.
- **What to do:** the PM files #618's fix (exempt urgent escalations from the cap) as the first card, then the 12-03 Q24 card (the `facts` array in `knowledge.ts` starts at `:55`). Both touch `features/support-agent`, so they are HIGH tier and need `/approve`. Filing them as one PR halves the approval cost.
- **Impact / effort:** Med / S each.
- **Who executes:** Daily Fixer, after the PM files them.

**Q27 (new). `/llms.txt` says when a listing has no open dates** (quick win, S, Daily Fixer; this is plan item F13)

- **What:** each experience block in `/llms.txt` gains one line saying whether dates are open. While no listing has weekdays, AI assistants that read the manifest stop telling people they can book a listing that cannot be booked.
- **Why now:** AI agents now book inside chat. Webook books in WhatsApp, Instagram and X (12-17 report), and Google's AI Mode books restaurants, tickets and hotels [18]. The manifest is the one public surface that still implies the 8 listings are bookable: "instant-book experiences confirm at payment" plus a price per listing (`route.ts:54,70`). The JSON-LD is already honest (`SoldOut`). The 11-19 report found 55% of AI users got a wrong recommendation such as a sold-out tour.
- **Who it helps:** guests (no dead-end referrals), admin (fewer "why can't I book" WhatsApp questions).
- **Impact / effort:** Low-Med / S. One field the route already receives.
- **Saudi fit:** neutral. The manifest is English-only by design (Arabic `llms.txt` is parked).
- **Card for the PM to paste** (`pm-priority` + `S`, or the planner as `improvement` + `S`):
  - **Title:** `/llms.txt`: state whether each experience has open dates.
  - **Change 1:** `app/llms.txt/route.ts`. In the experience loop (`:62-71`), after the `Price` line, push `exp.availabilityWeekdays.length > 0 ? '- Dates: open; see the experience page for the next available date' : '- Dates: none open right now; the page explains how to ask the team on WhatsApp'`.
  - **Change 2:** in the `## About` list (`:49-57`), after `Total live experiences`, add `` `- Experiences with open dates: ${experiences.filter((e) => e.availabilityWeekdays.length > 0).length}` ``.
  - **Change 3:** extend the doc comment at `:9-18` with "and whether dates are open (weekday schedule only; stop-sells and cutoffs are on the page)".
  - **Do not touch:** the JSON-LD, `getExperiences()`, the cache header.
  - **Acceptance:** with every listing at `availability_weekdays = '{}'`, the manifest shows "Experiences with open dates: 0" and every block shows "Dates: none open right now…". With one listing given a weekday in sample-data mode, that block alone says "Dates: open…". Add or extend a route test if one exists. Typecheck, lint and tests pass.
  - **Tier:** expected NORMAL (`app/llms.txt` only). The gate decides.
- **Who executes:** Daily Fixer.

### Quick wins (< 1 week)

- **N15:** one owner answer (with #570), then copy. Remedy wording above.
- **Q26:** listing-page announcement band (card 12-17, `<article>` now at `:683`).
- **#618 + Q24:** one HIGH PR, one `/approve`.
- **Q27:** `/llms.txt` date line (card above).
- **Q22 (carried):** split the breach runbook out of #254 (PM, five minutes to file). PDPL still draft [15].

## Top 5 for next sprint (impact ÷ effort)

1. **N15 Revisited – Travel-disruption section on `/cancellation-policy`** (Med-High / S; owner answer with #570, then Daily Fixer). Riyadh strikes on 12, 13, 15 and 23 Dec and an emergency alert on 21 Dec [1][2][3][4]. New: use the airline remedy, one free date move within 14 days of resumption or a full refund [8][9].
2. **Q26 (carried) – Admin announcement band on every listing page** (Med / S; Daily Fixer). Card in the 12-17 report; `<article>` is now at `experiences/[slug]/page.tsx:683`.
3. **Q24 Revisited, with bug #618 – safety escalations are never capped, and the agent never says an area is safe** (Med / S; Daily Fixer, one `/approve`). #618 shows the urgent path can be dropped today.
4. **Q27 (new) – `/llms.txt` says when a listing has no open dates** (Low-Med / S; Daily Fixer, NORMAL tier). The card is above. AI agents now book inside chat [18].
5. **Q22 (carried) – Standalone breach runbook `docs/ops/breach-response.md`** (Med-High / S; Daily Fixer, docs only). PDPL amendments are still a draft and take effect 60 days after publication [15].

Still open from earlier reports, with deadlines:

- **N6 + N10:** Discover Aseer's winter window closes 31 Dec (7 days).
- **Mid-year school break:** 8 Jan 2027 (15 days). Context for the owner's reopen decision only.
- **G9 / plan G20 (Ramadan schedule per listing):** Ramadan about 8 Feb 2027 (46 days) [16]. The plan says the card needs about 3 weeks, so the latest start is about 18 Jan.
- **N11:** ZATCA Wave 25, 1 Feb 2027 (39 days); plan K18 covers the VAT switch.
- **N8:** tour-guide licence adjustment ends about 10 Mar 2027.
- No deadline: N1 (Webook-style in-chat booking; card 12-10), N13, N14, N16, N12, Q23, H9, G11, H8, Q21, G8, N5, H2, G5.

## Sources

★ = claim verified from a search excerpt only (full pages could not be opened from this environment).

1. ★ Arab News, "Saudi air defenses intercept Houthi drones launched toward Riyadh" (23 Dec 2026; counts differ from SANA) — https://www.arabnews.com/saudi-arabia/saudi-air-defenses-intercept-houthi-drones-launched-toward-riyadh-3017507 ; SANA — https://sana.sy/en/middle-east/2371022/
2. ★ ABC News (AP), "Saudi Arabia intercepts Houthi missile and drones headed for Riyadh" (12 Dec 2026) — https://abcnews.com/International/wireStory/saudi-arabia-intercepts-houthi-missile-headed-riyadh-mideast-138933086 ; A News, 13 Dec 2026 — https://www.anews.com.tr/middle-east/2026/12/13/saudi-led-coalition-says-houthi-drone-intercepted-over-riyadh
3. ★ Khaleej Times, "Saudi Arabia intercepts Houthi missile, drone attacks on December 15" — https://www.khaleejtimes.com/gulf/saudi-arabia-houthi-missile-drone-attacks-december-15
4. ★ Anadolu Agency, "Saudi Arabia issues emergency alert for capital Riyadh, surrounding region" (21 Dec 2026) — https://aa.com.tr/en/middle-east/saudi-arabia-issues-emergency-alert-for-capital-riyadh-surrounding-region/4165458 ; Al-Monitor, "Loss of innocence: Saudis adjust life in shadow of war" — https://al-monitor.com/originals/2026/12/loss-innocence-saudis-adjust-life-shadow-war
5. ★ OilPrice, "Houthis hit Saudi Red Sea port as attacks intensify" (Jazan port, 20 Dec 2026) — https://oilprice.com/Latest-Energy-News/World-News/Houthis-Hit-Saudi-Red-Sea-Port-as-Attacks-Intensify.html ; Al Jazeera, Jazan refinery, 26 Nov 2026 — https://www.aljazeera.com/news/2026/11/26/attack-on-saudi-aramcos-jazan-refinery-kills-worker-disrupts-operations
6. ★ Gulf Business, "Saudi Arabia postpones Future Minerals Forum until November 2027 amid regional hostilities" — https://gulfbusiness.com/en/2026/saudi-arabia/saudi-arabia-postpones-future-minerals-forum-until-november-2027-amid-regional-hostilities/
7. ★ GOV.UK, FCDO Saudi Arabia travel advice — https://www.gov.uk/foreign-travel-advice/saudi-arabia ; Sahara Reporters on the 12 Nov 2026 update — https://saharareporters.com/2026/11/12/uk-warns-british-nationals-against-non-essential-travel-saudi-arabia
8. ★ Wego, "Saudia flight cancellation: what to do (2026 guide)" (March 2026 waiver terms; no December waiver) — https://blog.wego.com/saudi-airlines-flight-cancellation-what-to-do-if-your-flight-is-cancelled-2026-guide/ ; Curly Tales, "Saudia announces free rebooking, refunds during regional disruptions" — https://curlytales.com/middle-east/travel/saudia-airlines-announces-free-rebooking-refunds-during-regional-disruptions/
9. ★ AirHelp, "Etihad, IndiGo Saudi Arabia flight cancellations" (9 Dec 2026) — https://www.airhelp.com/en/flight-disruptions/etihad-indigo-saudi-arabia-flight-cancellations-09122026/ ; Business Today, Air India Saudi flights cancelled to 31 Dec, refund and free rescheduling (29 Nov 2026) — https://www.businesstoday.in/india/story/air-india-saudi-flights-cancelled-till-december-31-amid-regional-security-concerns-check-refund-free-rescheduling-rules-570140-2026-11-29
10. ★ Arab News Japan, "Saudi Arabia nears 2030 tourism target as visitor numbers hit 122m in 2025" (3 Dec 2026) — https://www.arabnews.jp/en/business/saudi-arabia-nears-2030-tourism-target-as-visitor-numbers-hit-122m-in-2025-162800
11. ★ OECD Tourism Trends and Policies 2026, Saudi Arabia (122.6M overnight visitors in 2025) — https://www.oecd.org/en/publications/oecd-tourism-trends-and-policies-2026_3fd3cd75-en/full-report/saudi-arabia_3e805919.html
12. ★ Euronews, "Food tours are the new sightseeing: why culinary tourism is set to boom in 2027" (15 Dec 2026, Bókun report) — https://euronews.com/2026/12/15/food-tours-are-the-new-sightseeing-why-culinary-tourism-is-set-to-boom-in-2027
13. ★ Nomad Lawyer, Bókun culinary tourism survey methodology (6,006 adults, 26 Oct–3 Nov 2026) — https://www.nomadlawyer.org/culinary-tourism-2027-bokun-survey-food-tours-eatinaries-guide
14. ★ Enterprise AM, "Saudi travel proves resilient as Almosafer wagers on the connected trip" (18 Aug 2026) — https://enterpriseam.com/ksa/2026/08/18/saudi-travel-proves-resilient-as-almosafer-wagers-on-the-connected-trip-ceo-says/
15. ★ Clyde & Co, "SDAIA publishes draft amendments to the Implementing Regulations of the PDPL" (Oct 2026) — https://www.clydeco.com/en/insights/2026/10/sdaia-publishes-draft-amendments-to-the-pdpl ; Digital Policy Alert, consultation closed 5 Nov 2026 — https://digitalpolicyalert.org/event/45044-saudi-data-and-artificial-intelligence-authority-closes-consultation-on-proposed-amendments-to-the-implementing-regulation-of-the-personal-data-protection-law-including-data-protection-regulations
16. ★ Gulf News, "When does Ramadan 2027 begin?" — https://gulfnews.com/uae/ramadan/when-does-ramadan-2027-begin-everything-you-need-to-know-1.500630523 ; Wego, "Ramadan 2027 calendar for Saudi Arabia" — https://blog.wego.com/saudi-arabia-ramadan-calendar/
17. ★ Skift, "The surprising economics of travel's biggest experiences platforms" (1 Dec 2026) — https://skift.com/2026/12/01/the-surprising-economics-of-travels-biggest-experiences-platforms/
18. ★ Skift, "Google's agentic hotel booking tool comes to AI Mode" (27 Aug 2026) — https://skift.com/2026/08/27/googles-agentic-hotel-booking-tool-comes-to-ai-mode/ ; TechCrunch, AI Mode event tickets and beauty appointments — https://techcrunch.com/2025/11/04/googles-ai-mode-gets-new-agentic-capabilities-to-help-book-event-tickets-and-beauty-appointments/
19. ★ Hospitality Net, "Booking.com's 2027 travel predictions reveal the ultimate travel flex: going off-script" — https://www.hospitalitynet.org/news/4134900/bookingcoms-2027-travel-predictions-reveal-the-ultimate-travel-flex-going-off-script
20. ★ Trustpilot, Airbnb reviews (self-selected; host complaint about support) — https://uk.trustpilot.com/review/airbnb.co.uk
