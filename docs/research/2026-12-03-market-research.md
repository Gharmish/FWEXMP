# Market research — 2026-12-03

> Ninth report in this series. It builds on the eight earlier reports in `docs/research/` (2026-10-12 to 2026-11-26), all on `main`. New IDs: **N15**, **N16** and **Q24**. **H1** comes back as **Revisited** because there is new evidence. The ID series continues from G11, H9, N16 and Q24. (The 12-01 development plan uses its own G1–G24 for plan items; research G9 is plan G20.)
> Research ran through web-search excerpts only, because full pages could not be opened from this environment. Every source therefore carries ★. Check the original before quoting a figure externally.
> The main news this week is security. None of the earlier reports covered it. Houthi strikes closed Riyadh's main airport from 10 to 25 October and hit the financial district on 19 and 24 November. The UK now advises against all but essential travel to the whole country, and it names Aseer. Gharmish's published policy has no rule for a guest who cannot reach Abha.

## الملخص التنفيذي

- **ضربات الحوثيين غيّرت سوق السفر في المملكة:** أُغلق مطار الملك خالد في الرياض من 10 إلى 25 أكتوبر بعد هجوم أودى بحياة 13 شخصاً، وأُلغيت نحو 86% من الرحلات المجدولة. ثم استُهدف المركز المالي في 19 و24 نوفمبر. علّقت عدة شركات طيران أجنبية رحلاتها إلى الرياض حتى يناير 2027.
- **السائح المحلي هو السوق الآن:** تنصح بريطانيا بعدم السفر إلى المملكة إلا للضرورة، وتذكر منطقة عسير بالاسم. يقول وزير السياحة إن السياحة المحلية تشكّل 60–65% من القطاع. هذا يدعم بند الخطة «العربية افتراضياً لزوار المملكة» (G10 في خطة 12-01).
- **ينقص غارميش بند «تعطّل السفر»:** سياسة الإلغاء المنشورة تغطّي الطقس وإلغاء المضيف، ولا تغطّي الضيف الذي أُلغيت رحلته إلى أبها أو أُغلق مطاره. نقترح بنداً واضحاً قبل إعادة فتح المواعيد: إذا أوقفت جهة رسمية السفر، يحصل الضيف على تغيير مجاني للموعد أو رصيد كامل. المسار الإداري لذلك موجود أصلاً (N15).
- **وكيل واتساب يحتاج قاعدة أمان:** لا يجوز أن يطمئن الوكيل أحداً بأن السفر آمن. أي سؤال عن الأمن يُحال إلى الفريق مع أرقام الطوارئ (Q24).
- **مواعيد ثابتة:** نافذة الشتاء في «اكتشف عسير» تُغلق بعد 28 يوماً، والفوترة الإلكترونية (الموجة 25) بعد 60 يوماً، ورمضان بعد نحو 67 يوماً. لم يصدر النص النهائي لتعديلات نظام حماية البيانات الشخصية بعد.

## Executive summary

- **Saudi travel was disrupted by strikes in Oct–Nov.** A Houthi strike closed Riyadh's King Khalid airport from 10 to 25 October; 13 people died and about 86% of scheduled departures were cancelled [1][2][3]. Riyadh hotel RevPAR fell 65% in October [1]. Strikes hit the financial district on 19 and 24 November [4][5]. Several foreign airlines have suspended Riyadh until early January 2027 [6].
- **Inbound demand is suppressed, so domestic guests are the market.** The UK FCDO has advised against all but essential travel to the whole country since 16 October. Aseer, Jizan and Najran were already on its list [7][8]. The tourism minister puts domestic travel at 60–65% of the sector [11]. This is new evidence for plan item G10 (Arabic by default for visitors in Saudi Arabia).
- **N15 (new): add a "travel disruption" rule to `/cancellation-policy` before dates reopen.** Most guests reach Abha by air. Today the policy covers weather and host cancellations only. Airbnb's Major Disruptive Events Policy refunds for binding government restrictions but not for advisories [13][14]. Gharmish can copy that line. The admin emergency-cancel flow that pays out the credit already exists.
- **Q24 (new): give the WhatsApp agent a safety rule.** It must never say travel is safe, and it should hand security questions to the team. **H1 Revisited:** Viator suppliers wrote in 2026 that payouts were held for months [15]. That strengthens the payout promise in #402, but the promise only works once Gharmish's first payout has been made.
- **Watch items:** SDAIA has not published final PDPL amendments; once published, they take effect 60 days later [22]. Q22 (breach runbook) is still not split from #254. Discover Aseer's winter window closes 31 Dec [21]. Ramadan is about 8 Feb 2027 [23].

## Current state (re-verified 2026-12-03)

The inventories in earlier reports still hold. Changes on `main` since 2026-11-26:

- **Founder-session card work merged:** portrait card redesign (#462), card photo pager (#463), riyal symbol in English (#464), card black fade (#475) and UX-audit P1 fixes (#461). Plus about 10 routine `fix` PRs (for example #466, #491, #493, #505, #506), a dependency pin (#507), the SEO report (#497) and the 12-01 development plan (#488).
- **Plan 12-01 Now** is G1 (merge P0s from a founder session), G9 (#476, can hosts reopen days?), G2 (finish #101), G3 (count WhatsApp taps), F2, G4, G5, G6, G7 and G8. This report does not repeat any of them.
- **Owner queue:** 15 open PRs. #254 (PDPL runbook + agent code) has had 0 comments since 10-30, so Q22 is still unsplit. #402 (H1) has 1 comment and no owner answer yet.

Facts checked for this report:

- **Cancellation policy page** (`app/[locale]/(site)/cancellation-policy/page.tsx:76-151`) has five sections: free window, requests, refunds, host cancellations, weather. None covers a guest who cannot travel because of an official disruption (`grep -n 'disrupt' messages/en.json` returns nothing).
- **The mechanics exist:** admin emergency cancel (`app/[locale]/admin/bookings/emergency-cancel-button.tsx`, `features/admin/bookings/actions.ts`) returns the full payment as Gharmish Credit and requires a recorded reason. Its admin copy is limited to "weather, host no-show, safety" (`messages/en.json:1135`).
- **Support agent facts** (`features/support-agent/knowledge.ts:45-55`) list the policies and the emergency numbers 911, 997 and 998. There is no rule on safety or security questions.
- **Market:** every listing is in Abha, Aseer (`db/schema.ts:406-407,534-535`). Most domestic guests from Riyadh, Jeddah or Dammam fly in.

## What changed in the market (since 2026-11-26, or not covered before)

### Saudi Arabia and the GCC: security and demand

- **Riyadh airport:** closed after a 10 Oct strike that killed 13 and injured more than 300. It partly reopened on 25 Oct, with Saudi carriers first. Reuters/Cirium counted about 86% of scheduled departures cancelled between 8 and 25 Oct [1][2][3].
- **Financial district:** a strike damaged the PIF Tower on 19 Nov. A second strike on 24 Nov injured 11 [4][5]. Air France suspended Riyadh until 4 Jan, and British Airways moved its Heathrow–Riyadh restart to 11 Jan 2027 [6].
- **Advisories:** on 16 Oct the FCDO widened its advice to all but essential travel for the whole country. It already listed Aseer, Jizan, Najran and Abha airport, and it advises against all travel within 10 km of the Yemen border [7][8]. Canada advises against all travel to Jizan, Najran and Asir [7]. Travel insurance may not cover trips made against official advice [8].
- **Hotels:** Riyadh occupancy fell to 34.3% in October, from 69% a year earlier. STR expects Q4 RevPAR across Riyadh, Jeddah, Dubai and Abu Dhabi to be about 30% below Q4 2025 [1][9]. Investors keep building on the bet that domestic and religious travel carries the market [10].
- **Domestic:** the minister says domestic travel is 60–65% of the business [11]. Domestic tourists grew 16% in Q1 2026 [12]. Q3 2026 national figures are not out.
- **Supply signal:** commercial registrations for tourist lodges rose about 52% year on year to 18,115 by the end of Q3 2026. These are Ministry of Commerce registrations, not tourism licences [18][19]. Aseer is targeting 3M+ visitors for the 2026 season [20].
- **Saudi Winter:** the minister launched the 2026 calendar ("Just the way you like it") on 29 Oct. It has 1,800+ tourism products and is published on the ministry's site [17]. N6 already covers joining it.
- **PDPL:** no final amendment text yet. Consultation closed 5 Nov. Changes take effect 60 days after publication in the Official Gazette [22]. N13 is unchanged.

### Global competitors

- **Airbnb:** Chesky reports Experiences growth of 6x year on year and says "we've now started to crack locals", meaning residents booking experiences in their own city (Paris first) [16]. No December launches found.
- **GetYourGuide, Viator, Klook, Headout:** no new product launches found since 11-26.
- **Disruption policies:** Airbnb's Major Disruptive Events Policy covers homes, services and experiences in regional versions. It refunds or credits guests for binding government restrictions, such as evacuation orders, whatever the host's policy says. Non-binding travel advisories are excluded [13][14].

### Trends

- **Regional disruption is now a planning input for Gulf travel.** Operators across the Gulf report knock-on cancellations [24]. Guests will ask "what if my flight is cancelled?" before they pay.
- **Locals as the growth segment:** Airbnb's locals push [16] and Saudi domestic growth [11][12] point the same way. Abha and Khamis Mushait residents, and visitors who drive in, can be reached without flights.

### Pain points (new evidence)

- **Hosts:** Viator suppliers wrote on Trustpilot in 2026 that payouts were pending since January, that payment-method verification took months, and that commissions run 20–40% [15].
- **Guests:** on Viator and GetYourGuide, travellers complain about cancellations they were not told about and refunds they had to chase between the platform and the operator [15].

## Recommendations

### Guest experience

**N15 (new). A "travel disruption" rule on `/cancellation-policy`, in place before dates reopen** (S, owner decision, then Daily Fixer)

- **What:** add a sixth section to the cancellation-policy page. If an official, binding event stops the guest from reaching the experience, the guest gets one free date move, or the full payment as Gharmish Credit. Qualifying events: the guest's airport is closed, the airline cancels the guest's flight to Abha, or an authority or Civil Defence orders a closure in the area. Advisories alone do not qualify, which matches Airbnb [13][14]. The admin uses the existing emergency-cancel flow.
- **Why now:** Riyadh's airport was shut for 15 days and 86% of departures were cancelled [1][3]. New strikes came on 19 and 24 Nov [4][5], and airlines have suspended routes into January [6]. Before booking a mountain trip they must fly to, guests will check what happens if the flight is cancelled. The page answers that for weather today, but not for a disruption.
- **Who it helps:** guests (they can book with confidence), hosts (a clear rule instead of case-by-case arguments), admin (one written rule for emergency cancels).
- **Impact / effort:** Med-High / S. It is copy plus one section. The money mechanics already exist.
- **Saudi fit:** families booking for several relatives carry the most flight risk. Credit, not cash, keeps the value on the platform. Arabic first.
- **Owner decision (one line, in the issue):** (a) qualifying events as listed above; (b) the remedy is a free move first, then full Gharmish Credit; (c) the host is not penalised, because this is not a host cancellation. Answer "yes" or edit.
- **Card for the PM to paste** (`pm-priority` + `S`, after the owner's yes):
  - **Title:** Cancellation policy: travel-disruption section (en + ar).
  - **Change 1:** `messages/en.json` and `messages/ar.json`. Add `cancellationPolicyPage.disruption` with `heading`, `body1` (what qualifies: airport closure, airline cancellation of the guest's flight to Abha, an official closure order; advisories alone do not qualify), `body2` (the remedy: one free date move, or the full payment as Gharmish Credit; contact support on WhatsApp with the airline notice), `body3` (hosts are not penalised).
    - Arabic draft for `heading`: «إذا تعطّل السفر لأسباب رسمية».
    - Arabic draft for `body1`: «إذا أُغلق مطارك، أو ألغت شركة الطيران رحلتك إلى أبها، أو صدر أمر رسمي بإغلاق منطقة التجربة، فلن تخسر شيئاً. التحذيرات العامة وحدها لا تدخل في ذلك.»
  - **Change 2:** `app/[locale]/(site)/cancellation-policy/page.tsx`. Add a section after `weather` (same pattern as `:138-150`), with a comment noting that the mechanics are the admin emergency cancel.
  - **Change 3:** `messages/{en,ar}.json` `admin…emergencyCancel.description` (`en.json:1135`). Add "or an official travel disruption (airport closure, airline cancellation, closure order)" to the list of emergencies.
  - **Do not touch:** `features/admin/bookings/*`, `lib/legal.ts`, `features/support-agent/*` (that is Q24).
  - **Acceptance:** the page shows the new section in both languages; en and ar keys are added together; `pnpm typecheck`, `pnpm lint` and `pnpm test` are green.
  - **Tier:** expected NORMAL (`messages`, a `(site)` page). The gate decides.
- **Who executes:** owner (the decision), then the Daily Fixer.

### Host experience

**H1 Revisited (#402). The payout promise only counts once it is kept**

- **What changed:** Viator suppliers wrote on Trustpilot in 2026 that payouts were held for months and that payment-method verification was stuck [15]. Payout reliability is now a reason operators pick one platform over another, alongside the commission rate.
- **What to do:** keep #402 as written (15%, payout timing, no paid ranking). Do not publish a payout-timing line until the owner has made Gharmish's first host payout. The 12-01 plan shows SAR 4,810 owed to 2 hosts, 0 with an IBAN, and 0 `payouts` rows ever (plan E2, #279).
- **Who executes:** owner (E2 verdict and #402 answers), then the Daily Fixer.

**N16 (new). Ask newly registered Aseer lodges to list their experiences** (owner, S, after dates reopen)

- **What:** the owner contacts licensed tourist lodges (نُزل سياحية) in Aseer and invites them to list guided walks, farm visits or dinners as company hosts. They can also show Gharmish to their own guests.
- **Why now:** tourist-lodge registrations rose about 52% year on year in Q3 2026 [18][19]. Aseer has about 14,000 accommodation units and a 3M+ visitor target [20]. Gharmish has had no host application since 09-27 (plan 12-01).
- **Impact / effort:** Med / S. Licensed businesses get through KYC faster than individuals. Company hosts are already supported (#430).
- **Saudi fit:** lodges already host families, and their guests are domestic.
- **Who executes:** owner (operations). It goes after plan G4 and G5 so applications can be completed.

### New features and trends to catch

**Q24 (new). Safety rule for the WhatsApp support agent** (S, Daily Fixer, HIGH tier so `/approve`)

- **What:** add two platform facts to the agent's knowledge. (1) Never say whether travel or an area is safe. For security questions, give the official emergency numbers and hand the thread to the team. (2) After N15 ships, one line that summarises the travel-disruption rule.
- **Why now:** there are active advisories that name Aseer [7][8] and repeated strikes [4][5]. Without a rule, the agent might reassure a guest about safety, and Gharmish would own that answer.
- **Who it helps:** guests, admin (liability).
- **Impact / effort:** Med / S.
- **Card for the PM to paste** (`pm-priority` + `S`):
  - **Title:** Support agent: safety and security questions go to the team.
  - **Change:** in `features/support-agent/knowledge.ts`, add to the `facts` array (`:45-55`): "- Never state or imply that travel to Saudi Arabia, Aseer or any area is safe or unsafe. For safety or security questions, give the emergency numbers above, suggest official sources, and hand the conversation to the team." When N15 has merged, add: "- Travel disruption: if an airport closure, airline cancellation or official closure order stops the guest reaching the experience, they get one free date move or the full payment as Gharmish Credit; the team arranges it."
  - **Test:** add a `knowledge.test.ts` case (only `knowledge-faq.test.ts` exists today) asserting that the safety line is in the prompt text.
  - **Acceptance:** typecheck, lint and tests green.
  - **Tier:** HIGH (`features/support-agent`), so it needs `/approve`.
- **Who executes:** the Daily Fixer.

**For the planner: domestic-first is now the evidence-based default.** With inbound suppressed [1][6][7] and domestic at 60–65% [11], plan G10 (Arabic by default for visitors in Saudi Arabia) and N14 (Almosafer, domestic OTA) gain priority. Plan G20 (Ramadan schedule, research G9) also leans domestic, because Ramadan trips are mostly made at home [23]. This needs no new ID.

### Quick wins (< 1 week)

- **N15:** owner's one-line decision, then a copy-only card (Daily Fixer).
- **Q24:** a two-line knowledge change (Daily Fixer, `/approve`).
- **Q22 (carried):** split the breach runbook out of #254 (PM, 5 minutes to file).
- **H1:** no payout-timing line until the first payout is made (owner).

## Top 5 for next sprint (impact ÷ effort)

1. **N15 – Travel-disruption section on `/cancellation-policy`** (Med-High / S; owner yes, then Daily Fixer). Airport closures, flight cancellations and airline suspensions into January [1][3][6]. The admin credit path already exists.
2. **Q24 – Support agent never makes safety claims; security questions go to the team** (Med / S; Daily Fixer, `/approve`). Advisories name Aseer [7][8].
3. **Q22 (carried) – Standalone breach runbook `docs/ops/breach-response.md`** (Med-High / S; Daily Fixer, docs only). It is still stuck inside #254 (0 comments since 10-30). The final PDPL text could be published at any time [22].
4. **H1 Revisited (#402) – Publish the rate and "no paid ranking" now; add payout timing after the first payout is made** (Med / S; owner answers, then Daily Fixer). Supplier payout delays at Viator [15].
5. **N14 (carried) – Almosafer activities marketplace, domestic channel** (Med / S; owner). Domestic travel is now 60–65% of the market [11]. Go live only after #268 and #399 merge.

Still open from earlier reports, with deadlines: **N6 + N10** (Discover Aseer's winter window closes 31 Dec, 28 days [21]), **N11** (ZATCA Wave 25 due 1 Feb 2027, 60 days), **G9 / plan G20** (Ramadan about 8 Feb 2027, 67 days [23]; needs about 3 weeks of lead time once the owner names a reopen date), N13, N16, N12, Q23, H9, G11, H8, Q21, G8, N8, N5.

## Sources

★ = claim verified from a search excerpt only (full pages could not be opened from this environment).

1. ★ Skift, "Airport Shutdown Wiped 65% Off Riyadh Hotel RevPAR in October", Nov 2026 — https://skift.com/?p=849837
2. ★ Al-Monitor, "Riyadh airport resumes flights following Houthi attacks", Oct 2026 — https://www.al-monitor.com/originals/2026/10/riyadh-airport-resumes-flights-following-houthi-attacks
3. ★ Honolulu Star-Advertiser (AP), "Saudis say Riyadh airport partly reopens despite renewed Houthi threats", 25 Oct 2026 — https://www.staradvertiser.com/2026/10/25/breaking-news/saudis-say-riyadh-airport-partly-reopens-despite-renewed-houthi-threats/
4. ★ The Saudi Guides, "Houthi attack hits Riyadh financial district; PIF Tower damaged", 21 Nov 2026 — https://www.thesaudiguides.com/news/2026-11-21-houthi-attack-riyadh-financial-district-pif-tower/
5. ★ Particle, "Houthi strike hits Riyadh financial district tower, injures 11" — https://particle.news/story/houthi-strike-hits-riyadh-financial-district-tower-injures-11
6. ★ Travelling for Business, "Riyadh financial district attack: what travellers should know" (airline suspensions) — https://travellingforbusiness.co.uk/news/riyadh-financial-district-attack/
7. ★ The Ops Con, "Saudi Arabia: FCDO now advises against all but essential travel to the whole country", 17 Oct 2026 — https://theopscon.com/intelligence/saudi-arabia-fcdo-now-advises-against-all-but-essential-travel-to-the-whole-country-17-oct-2026
8. ★ GOV.UK, FCDO Saudi Arabia travel advice — https://gov.uk/foreign-travel-advice/saudi-arabia/terrorism
9. ★ Skift, "Houthi Attacks Gut Riyadh's Peak Season" — https://skift.com/?p=850624
10. ★ Skift, "Saudi Hotel Builders Keep Going as Attacks Scare Off Foreign Visitors" — https://skift.com/?p=848561
11. ★ Arab News, "Strong Ramadan and Hajj results eased impact of Iran war, Saudi tourism minister says" — https://www.arabnews.com/node/2647758
12. ★ Arab News, "Middle East tensions drive Saudi domestic tourism to double-digit growth" — https://www.arabnews.com/node/2639886/amp
13. ★ Airbnb Help Centre, Major Disruptive Events Policy — https://www.airbnb.com/help/article/1320
14. ★ Airbnb Newsroom, "An update on our Major Disruptive Events Policy" — https://news.airbnb.com/an-update-on-our-major-disruptive-events-policy
15. ★ Trustpilot, Viator supplier reviews (self-selected reviews; not a rate) — https://uk.trustpilot.com/review/supplier.viator.com
16. ★ Skift, "Brian Chesky's Contrarian Approach to Airbnb Experiences: 'We've Now Started to Crack Locals'", 27 Sep 2026 — https://skift.com/2026/09/27/brian-cheskys-contrarian-approach-to-airbnb-experiences-weve-now-started-to-crack-locals/
17. ★ Saudi Gazette, "Tourism minister launches 'Saudi Winter' events calendar", 29 Oct 2026 — https://saudigazette.com.sa/article/665811/saudi-arabia/tourism-minister-launches-saudi-winter-events-calendar
18. ★ TradeArabia, "Saudi Arabia records 52pc growth in tourist lodge registrations in Q3 2026" — https://tradearabia.com/News/489171/Saudi-Arabia-records-52pc-growth-in-tourist-lodge-registrations-in-Q3-2026
19. ★ Infor Capital, "Saudi tourism registrations surge 52 percent to 18,115" — https://inforcapital.com/news/saudi-tourism-registrations-surge-52-percent-to-18115-as-tourism-businesses-expand/
20. ★ Saudi Gazette, "Asir targets more than 3 million visitors during this season" — https://saudigazette.com.sa/article/662370/saudi-arabia/asir-targets-more-than-3-million-visitors-during-this-season
21. ★ Discover Aseer, Winter season (1 Nov – 31 Dec) — https://discoveraseer.com/en/event/event-seasons/winter-season
22. ★ Akin Gump, "Saudi Data and AI Authority proposes amendments to implementing regulations of the PDPL – 10 key proposed changes" — https://www.akingump.com/en/insights/alerts/saudi-data-and-ai-authority-proposes-amendments-to-implementing-regulations-of-the-pdpl-10-key-proposed-changes
23. ★ Khaleej Times, "Eid holidays in 2027: why you could start travel planning months in advance" — https://www.khaleejtimes.com/travel/eid-2027-uae-travel-planning-early-bookings-flights
24. ★ Skift, "Saudi Strikes Spill Over Into Gulf Tourism, Operators Say", 22 Oct 2026 — https://skift.com/2026/10/22/saudi-strikes-spill-over-into-gulf-tourism-operators-say/
