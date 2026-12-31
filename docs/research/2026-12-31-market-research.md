# Market research — 2026-12-31

> Thirteenth report in this series. It builds on the twelve earlier reports in `docs/research/` (2026-10-12 to 2026-12-24), all on `main`. **No new ID this week.** **N1**, **G9** and **N15** return as **Revisited** with new evidence, and **Q24** gains a second bug (#653). The ID series continues from G11, H9, N16 and Q27. (Plans use their own letters; the 12-15 plan uses K1–K22.)
> Research ran on web-search excerpts only, because full pages cannot be opened from this environment. Every source is marked ★. Check the original before quoting a figure outside the team.
> Competitors were quiet again. The useful news is about getting to Aseer: foreign airlines still have no date for Abha, and the visa rules changed on 25 Dec. None of last week's five cards has been filed, so this report keeps them and updates their line numbers instead of adding new ones.

## الملخص التنفيذي

- **رحلات أبها ما زالت معلّقة لدى شركات أجنبية:** العربية للطيران بلا موعد لاستئناف الشارقة–أبها (12 ديسمبر)، وأجّلت «طيران ناس» خط أبها–أديس أبابا إلى 1 فبراير على الأقل، وفلاي دبي أوقفت أبها حتى 31 ديسمبر، والاتحاد مدّدت إيقاف الرياض والدمام إلى 20 يناير. نقترح أن تضيف سياسة «تعطّل السفر» (N15) إلغاء شركة الطيران لرحلة الضيف إلى المنطقة سبباً مؤهلاً، بقرار من المالك.
- **مسار السلامة العاجل فيه خللان الآن:** إلى جانب #618 (سقف التذاكر يبتلع بلاغ السلامة)، وجد صائد الأخطاء #653: مهلة الـ15 دقيقة للتذاكر العاجلة لا تُفحص إلا كل ساعة. نقترح إصلاحهما مع Q24 في طلب واحد.
- **الذكاء الاصطناعي يحوّل الأسئلة إلى حجوزات:** تقول «إكسبيديا» إن من استخدم وكيل الأنشطة كان أكثر احتمالاً للحجز بمرتين خلال 7 أيام، وأضافت «فياتور» مساعداً يجيب قبل الحجز عن نقطة الالتقاء والملاءمة والإلغاء. وكيل غارميش لا يستطيع قراءة أي تجربة حتى الآن، وهذا ما يعالجه N1.
- **رمضان بعد 39 يوماً:** الخطة لا تبدأ جدول رمضان (G9 / بند الخطة G20) إلا حين يحدد المالك موعد إعادة الفتح، والبطاقة تحتاج نحو 3 أسابيع، فآخر موعد عملي هو 18 يناير. إن لم يُحدَّد موعد، فشريط الإعلانات (Q26) هو الطريق الوحيد لإبلاغ الزوار بخطة رمضان.
- **تأشيرة السياحة:** منذ 25 ديسمبر صارت مدة الإقامة بتأشيرة الدخول الواحد 90 يوماً بدل 30، ورُفع قيد المهنة عن مقيمي دول الخليج. هذا سياق لجمهور السنة الثانية، ولا يتطلب بناءً الآن.

## Executive summary

- **Abha is still hard to reach by air from abroad.** Air Arabia's Sharjah–Abha flights had no restart date on 12 Dec [1], flynas pushed Abha–Addis Ababa to 1 Feb 2027 at the earliest [2], flydubai cancelled Abha to 31 Dec [3], and Etihad extended its Riyadh and Dammam suspension to 20 Jan [4]. **N15 Revisited:** the owner should decide whether "your airline cancelled your flight into the region" counts as a qualifying event.
- **Q24 Revisited: the urgent path has two bugs, not one.** Besides #618 (the ticket cap swallows safety escalations), #653 (P3, 12-31) shows that a breached 15-minute urgent SLA is re-paged only at the top of each hour, so up to about 60 minutes late. Fix #618, #653 and Q24 in one HIGH PR.
- **N1 Revisited: AI assistants answer pre-booking questions.** Expedia says travellers who used its activity agent were twice as likely to book an activity within 7 days [5]. Viator's app assistant answers questions on pickup, suitability and cancellation, and Viator now also sits inside Google Gemini, ChatGPT and Claude [6][7]. Gharmish's agent has no tool that reads a listing (`features/support-agent/tools.ts:173-382`).
- **G9 Revisited: the Ramadan deadline is now 18 days away.** Ramadan starts about 8 Feb [8]. The plan promotes G20 only once the owner names a reopen date (`docs/plans/2026-12-15-development-plan.md:182`). AlUla is already marketing Ramadan day tours and night programmes, and Riyadh hotels are selling iftar group bookings [9][10].
- **Context only:** the single-entry tourist visa now allows 90 days, not 30, and GCC residents no longer face a profession restriction (Umm Al-Qura, 25 Dec) [11][12]. Aseer's 2026 winter season is running with a 3M-visitor target [13]. No new launches were found from Airbnb, GetYourGuide, Klook or Headout. The Airbnb–Viator integration still has no confirmed go-live date [14].

## Current state (re-verified 2026-12-31)

Inventories in earlier reports still hold. Changes on `main` since 2026-12-24:

- **Merged:** #627 (PM report 12-25), #628 (12-25 project-scan fixes, which also touched `app/llms.txt/route.ts`), #642, #643, #644 (Bug Hunter fixes), #651 (SEO report 12-30), #655 (admin city form echoes values), #656 (js-yaml override).
- **Open:** the 17 HIGH PRs from PM 12-25, plus #645 and #646 (dependency bumps, HIGH). P0 fixes #268 and #399 are still open.
- **Not filed (issues since 12-23):** N15, Q24, Q26, Q27 and Q22 still have no issue. The Fixer's budget rule (queue ≥ 8) still blocks new PRs, so filing them only queues them. When one owner action clears the queue, they are ready.
- **New bugs relevant to this report:** #653 (P3, urgent SLA re-paged only hourly), #647 (P3, a part-credit cancel tells the guest the whole refund goes to the bank). #570 (P2, emergency cancels refund only as credit) is still open and is the N15 dependency.

Facts checked for this report:

- **Agent tools:** `list_my_bookings`, `booking_detail`, `available_dates`, `cancel_booking`, `submit_refund_bank_details`, `reschedule_booking`, `list_host_bookings`, `host_onboarding_status`, `decide_booking_request`, `save_host_lead`, `verify_identity`, `open_ticket`, `escalate_to_human` (`tools.ts:173-382`). None reads a listing by slug. `available_dates` needs a booking reference (`:192-203`). `knowledge.ts` has no listing facts (`facts` starts at `:55`).
- **Refund timing:** guest copy promises "a few business days" throughout (`messages/en.json:3347-3517`), and the `refund_due` admin alert exists (`db/schema.ts:31`). No gap to recommend here.
- **Q26:** `AnnouncementTicker` is still imported only by `app/[locale]/(site)/page.tsx`. The listing page's `<article>` is now at `experiences/[slug]/page.tsx:694` (was `:683`).
- **Q27:** `app/llms.txt/route.ts` moved after #628: the `## About` list ends with `Total live experiences` at `:64`, the bookings line is `:63`, and the experience loop starts at `:71` with `Price` at `:79`.
- **N15:** the emergency-cancel admin copy is now at `messages/en.json:1138-1139`.
- **Ramadan:** `grep -rli ramadan features db app lib components` still returns nothing.

## What changed in the market (since 2026-12-24)

### Saudi Arabia and the GCC

- **Security:** the coalition said it destroyed a drone aimed at the Riyadh region and a cruise missile aimed at western Saudi Arabia on 23 Dec [15]. No new Aseer incident was found after 8 Dec. Khamis Mushait and Abha had civil-defence alerts in the September–October wave [16].
- **Flights into Aseer:** Air Arabia (Sharjah–Abha) had no restart date on 12 Dec [1]. flynas moved Abha–Addis Ababa from 4 Jan to 1 Feb 2027 at the earliest (8 Dec update) [2]. flydubai cancelled Abha to 31 Dec and gave no later update [3]. Etihad's 24 Dec notice keeps Riyadh and Dammam suspended to 20 Jan [4]. No Saudia or flynas domestic suspension for Abha was found, so domestic guests may still fly in. Check before relying on this.
- **Visa (25 Dec):** single-entry tourist visas now allow a 90-day stay (was one month), with three-month validity kept. GCC residents no longer face profession restrictions, and reports say credit-card holders and event-ticket holders can apply [11][12].
- **Season:** the Aseer governor launched the 2026 Aseer winter season, and Aseer targets more than 3M visitors with more than 14,000 licensed accommodation units [13]. The national Saudi Winter calendar launched on 29 Oct [17].
- **Regulation:** PDPL amendments are still a draft. The consultation closed on 5 Nov and no Gazette publication was found [18]. The November tour-guide regulation (direct contracting, multi-region licence) was covered in the 11-26 report. No new Ministry of Tourism licensing rule was found for December [19].
- **Calendar:** Ramadan 1448 is expected to start on about 8 Feb 2027 and end on about 8 Mar [8].

### Global competitors

- **Viator (Tripadvisor), Nov 2026:** a conversational assistant in the Viator app answers questions before booking, such as pickup points, suitability and cancellation terms. Viator is also bookable inside Google Gemini, on top of ChatGPT and Claude [6][7].
- **Expedia:** on its earnings call, Expedia said travellers who used its activity agent were twice as likely to book an activity within seven days. It also said travellers plan with AI agents but still book direct with brands they trust [5]. An Expedia integration with Meta's Muse agent was expected to go live in the US [5]. Klook has a similar Muse deal for Asia [20].
- **Airbnb × Viator:** announced 11 Aug 2026 for "later this year". No go-live report was found by 31 Dec [14].
- **GetYourGuide:** no December launch. H1 2026 GMV grew 27% year on year, and the company passed €1bn revenue in FY2025 [21].
- **Klook and Headout:** no November or December launches found. Klook's latest is Kreator Shops for 30,000+ creators (Sep 2026) [20].

### Trends

- **AI turns questions into bookings.** Expedia's 2× figure [5] and Viator's pre-booking assistant [6] point the same way: the assistant has to answer listing questions before the guest commits. Webook already books inside WhatsApp, Instagram and X [22].
- **Ramadan products are being sold already.** AlUla runs Ramadan offers with daytime Hegra and Old Town tours plus night programmes after iftar [9]. Riyadh hotels sell iftar and suhoor as group or private bookings, from SAR 190 per person for groups in one listing [10]. flynas published a Ramadan destinations guide on 6 Dec [23]. No 2027 demand figures were found.

### Pain points (new evidence)

- **Guests, refunds:** a 5 Dec Trustpilot review says GetYourGuide promised a refund in 3–5 working days and had paid nothing and answered no email after 3 weeks [21]. Viator's BBB complaints centre on refunds refused after an operator did not show up [24]. These are self-selected and anecdotal. Gharmish already has the `refund_due` alert and states "a few business days", so this is no new item. It is a reason to keep #570 and #647 moving.
- **Suppliers, ranking:** tour operators complain about Viator's paid "enhanced visibility" program, which gives more exposure for a higher commission [25]. This supports H1's "no paid ranking" line on `/hosting` (carried, #402).

## Recommendations

### Guest experience

**N15 Revisited. Travel-disruption section on `/cancellation-policy`, now with an airline clause for the owner to decide** (S, owner answer, then Daily Fixer)

- **What changed:** foreign carriers still have no date for Abha [1][2][3], and Etihad pushed Riyadh and Dammam to 20 Jan [4]. A guest from the Gulf whose flight is cancelled has no way into Aseer, and the 12-24 card does not cover that case.
- **What to do:** paste the 12-03 card with the 12-17 and 12-24 updates (remedy: one free move within 14 days of normal service resuming, or a full refund). The owner makes one more choice:
  - **Option A (recommended):** add to the qualifying events "the airline cancels your flight into the region and offers no alternative on the same day" (en) / «إلغاء شركة الطيران رحلتك إلى المنطقة دون بديل في اليوم نفسه» (ar). Proof: the airline's cancellation notice, sent on WhatsApp. This is narrow, it follows the Saudia March 2026 waiver model (12-24 report), and refunds are manual, so the team checks each case.
  - **Option B:** leave flights out and say so in one line: "Flight changes are covered by your airline's policy, not this one."
- **Copy line for admin:** `messages/en.json:1138-1139` (moved from `:1140`).
- **Who it helps:** guests (a clear rule before paying), admin (one rule to apply by hand).
- **Impact / effort:** Med-High / S. Copy only, after the #570 answer and this choice.
- **Saudi fit:** matches what Saudia and flynas customers already know. Arabic first.
- **Who executes:** owner (#570 + Option A/B in one comment), then the Daily Fixer.

**Q26 (carried). Admin announcement band on every listing page** (S, Daily Fixer)

- Card in `2026-12-17-market-research.md`. **One line fix:** the `<article>` is now at `experiences/[slug]/page.tsx:694`, not `:683`. Still not filed. It is now also the fallback channel for Ramadan news (see G9 below).

### Host experience

- **No new host items.** The recruiter (#555) still has 0 leads (PM 12-25). Plan Now holds K7.
- **Ramadan supply:** AlUla's split of daytime tours and night programmes after iftar [9] is the format Aseer hosts can copy: a sunset walk that ends at iftar, or a night coffee and storytelling session. When the owner talks to the 4 verified hosts about a reopen, this is the brief. No build.

### New features and trends to catch

**N1 Revisited. `experience_facts` read-only tool for the WhatsApp agent** (M-small; a Claude Code session, or the Daily Fixer if the planner files it as `S`; HIGH tier)

- **What changed:** Expedia's 2× booking figure for activity-agent users [5] is the first number tied to this pattern. Viator's assistant answers exactly the questions N1 targets [6], and it is now inside Gemini as well [7].
- **What to do:** unchanged from the 12-10 card (one tool, one published listing by slug, public fields only: duration, area, what to bring, minimum age, women-only flag, cancellation tier, price, next open dates or "none"). Code anchors: tools are declared at `features/support-agent/tools.ts:173-382`, and listing reads go through `getExperienceBySlug` (`features/experiences/queries.ts:258`). It needs plan K3/Q25 first (the listing link in the prefilled message), so the agent knows which listing the guest means.
- **Who it helps:** guests (answers at 2 a.m., in Arabic), admin (fewer hand-offs).
- **Impact / effort:** Med / M-small. It matters once dates reopen. Before then, the "none open" answer keeps the agent honest.
- **Saudi fit:** WhatsApp-first, Arabic-first; families ask about age and women-only.
- **Who executes:** the planner decides S or M. Not before K3.

**Q24 Revisited. One HIGH PR: #618 + #653 + the "never say an area is safe" rule** (S, Daily Fixer, one `/approve`)

- **What changed:** #653 (12-31) shows that `sweepTicketSla` (`features/support/tickets.ts:138`) is the only code that re-pages a breached ticket, and it runs once an hour (`supabase/reminders-hourly-cron.sql:33-35`). Meanwhile the agent tells the guest `team_will_respond_by` = the 15-minute due time (`tools.ts:1036`). Together with #618, a safety report can be dropped (#618) or answered up to an hour late (#653).
- **What to do:** the PM files one card that covers (1) #618: urgent escalations bypass the per-conversation cap; (2) #653: page an urgent ticket on creation and re-check it on a 5-minute schedule, or stop quoting a 15-minute time the system cannot keep (the Bug Hunter's issue has the options); (3) the 12-03 Q24 rule in `knowledge.ts` (`facts` at `:55`). Add one line to (3): "The agent never says whether flights to Abha are running; it points the guest to their airline." Airline status is changing week to week [1][2][3][4].
- **Impact / effort:** Med / S each, one review.
- **Who executes:** Daily Fixer after the PM files it; HIGH tier, so it needs `/approve`.

**G9 Revisited. Ramadan schedule per listing (plan G20): the decision point is 18 Jan** (M, Claude Code session)

- **What changed:** Ramadan is now 39 days away [8]. The plan starts G20 only when the owner names a reopen date (`docs/plans/2026-12-15-development-plan.md:182`), and the card needs about 3 weeks. AlUla and Riyadh hotels are already selling Ramadan products [9][10].
- **What to do:** nothing to build this week. The PM should record in the Friday report that G20 cannot land before Ramadan unless the trigger fires by about 18 Jan. If it does not fire, the fallback is Q26: one admin band line on every listing page, such as "Ramadan times are announced on WhatsApp" / «مواعيد رمضان تُعلن عبر واتساب». That needs Q26 shipped first.
- **Who executes:** owner (decision), PM (record it), planner (G20 if the trigger fires).

**Q27 (carried). `/llms.txt` says when a listing has no open dates** (quick win, S, Daily Fixer; plan F13)

- Card in `2026-12-24-market-research.md`. **Line updates after #628:** the experience loop starts at `app/llms.txt/route.ts:71` (was `:62`), the `Price` line is `:79`, the `## About` list ends with `Total live experiences` at `:64`, and the doc comment is `:9-18`. Viator inside Gemini, ChatGPT and Claude [7] shows how many assistants now read catalogue facts before they recommend.

### Quick wins (< 1 week)

- **N15:** one owner comment (#570 + Option A/B), then copy.
- **Q26:** listing-page announcement band (`<article>` at `:694`).
- **#618 + #653 + Q24:** one HIGH PR, one `/approve`.
- **Q27:** `/llms.txt` date line (loop at `:71`).
- **Q22 (carried):** split the breach runbook out of #254 into `docs/ops/breach-response.md` (docs only). PDPL is still a draft and takes effect 60 days after publication [18].

## Top 5 for next sprint (impact ÷ effort)

1. **N15 Revisited – Travel-disruption section on `/cancellation-policy`** (Med-High / S; one owner comment on #570 + the airline option, then Daily Fixer). Foreign carriers still have no date for Abha [1][2][3]; remedy as in 12-24: one free move within 14 days, or a full refund.
2. **Q24 Revisited – One HIGH PR for #618 + #653 + the "never say an area is safe" rule** (Med / S; Daily Fixer, one `/approve`). A safety report can be dropped (#618) or re-paged up to an hour late (#653).
3. **Q26 (carried) – Admin announcement band on every listing page** (Med / S; Daily Fixer). Card 12-17, `<article>` now at `experiences/[slug]/page.tsx:694`. It is also the Ramadan fallback.
4. **Q27 (carried) – `/llms.txt` says when a listing has no open dates** (Low-Med / S; Daily Fixer, NORMAL tier). Card 12-24, loop now at `route.ts:71`.
5. **Q22 (carried) – Standalone breach runbook `docs/ops/breach-response.md`** (Med-High / S; Daily Fixer, docs only). PDPL amendments still a draft [18].

Still open, with deadlines:

- **Mid-year school break:** 8 Jan 2027 (8 days). Context for the owner's reopen decision only.
- **G9 / plan G20 (Ramadan schedule):** trigger needed by about 18 Jan (18 days); Ramadan about 8 Feb (39 days) [8].
- **N11:** ZATCA Wave 25, 1 Feb 2027 (32 days); plan K18 covers the VAT switch.
- **N8:** tour-guide licence adjustment ends about 10 Mar 2027.
- **N6 + N10:** Discover Aseer's winter window closed today (31 Dec). Drop from the deadline list.
- No deadline: N1 (after K3), N13, N14, N16, N12, Q23, H9, G11, H8, Q21, G8, N5, H2, H1 (#402), G5.

## Sources

★ = claim verified from a search excerpt only (full pages could not be opened from this environment).

1. ★ Khaleej Times, "Saudi flight suspensions: some airlines extend cancellations, others resume select routes" (Air Arabia Sharjah–Abha, no restart date, 12 Dec 2026) — https://www.khaleejtimes.com/saudi-flight-suspensions-some-airlines-extend-cancellations-others-resume-select-routes
2. ★ Aeroroutes, "flynas to resume Abha – Addis Ababa in 1Q27" (8 Dec 2026) — https://www.aeroroutes.com/eng/261208-xy1q27ahbadd
3. ★ Khaleej Times, "Flydubai extends Riyadh and Abha flight cancellations until December" (27 Nov 2026) — https://www.khaleejtimes.com/business/flydubai-extends-riyadh-and-abha-flight-cancellations-until-december
4. ★ Khaleej Times, "Etihad extends flight cancellations to Riyadh, Dammam until January 20" (24 Dec 2026 advisory) — https://khaleejtimes.com/business/aviation/etihad-extends-flight-cancellations-riyadh-dammam-january-20
5. ★ PYMNTS, "Expedia says travelers plan with AI agents but book direct" (activity-agent users 2× as likely to book within 7 days; Muse integration) — https://www.pymnts.com/earnings/2026/expedia-says-travelers-plan-with-ai-agents-but-book-direct/
6. ★ TravelPulse, "Tripadvisor adds AI planning tools, booking flexibility and new Viator features" (Nov 2026) — https://www.travelpulse.com/news/technology/tripadvisor-adds-ai-planning-tools-booking-flexibility-and-new-viator-features
7. ★ AirGuide, "Tripadvisor AI travel planning" (Viator assistant answers pickup, suitability, cancellation; Viator in Gemini, ChatGPT, Claude) — https://airguide.info/tripadvisor-ai-travel-planning/
8. ★ Four Seasons AMAALA, Ramadan 2027 (about 8 Feb – 8 Mar, subject to moon sighting) — https://www.fourseasons.com/amaalaredsea/seasonal/ramadan/
9. ★ Wego, "Ramadan lights up AlUla and Red Sea with unmissable offers" (day tours plus night programmes) — https://blog.wego.com/ramadan-lights-up-alula-and-red-sea-with-unmissable-offers/
10. ★ Arab News, "Saudi Arabia's standout iftar and sahoor destinations for Ramadan 2026" (group iftar bookings; SAR 190 example) — https://www.arabnews.pk/node/2633835/saudi-arabia ; Four Seasons Riyadh Ramadan (2027 events TBC) — https://www.fourseasons.com/riyadh/seasonal/ramadan/
11. ★ Khaleej Times, "Saudi Arabia scraps tourist visas' profession requirement for GCC residents" (Umm Al-Qura, 25 Dec 2026) — https://www.khaleejtimes.com/gulf/saudi-arabia-tourist-visas-single-entry-gcc-residents-profession-requirment
12. ★ Saudi Gazette, "Saudi Arabia extends single-entry tourist visa stay to 90 days" (resolution 1448/1836) — https://saudigazette.com.sa/article/667224/saudi-arabia/saudi-arabia-extends-single-entry-tourist-visa-stay-to-90-days-expands-eligibility ; Zawya — https://www.zawya.com/en/business/saudi-arabia-extends-single-entry-tourist-visa-stay-to-90-days-lifts-profession-restrictions-for-gcc-residents-3258147
13. ★ Zawya, "Saudi's Aseer eyes 3mln tourists as hospitality sector expands" — https://www.zawya.com/en/world/middle-east/saudis-aseer-eyes-3mln-tourists-as-hospitality-sector-expands-harwim8b ; Arab News, "Winter season begins in Asir region" — https://www.arabnews.pk/saudi-arabia/winter-season-begins-in-asir-region-3008288
14. ★ Hospitality Net, "Tripadvisor Group and Airbnb announce experiences partnership" (11 Aug 2026) — https://www.hospitalitynet.org/news/4133917/tripadvisor-group-and-airbnb-announce-experiences-partnership ; Skift — https://skift.com/2026/08/11/airbnb-partners-with-tripadvisor-experiences-drops-build-your-own-strategy/
15. ★ Sabq, "Coalition: Houthi drone launched toward Riyadh region intercepted and destroyed" (23 Dec 2026) — https://sabq.org/en/article/coalition-houthi-drone-launched-toward-riyadh-region-intercepted-and-destroyed
16. ★ Gulf News, "Saudi Arabia intercepts Houthi drones headed for Riyadh, missile near Khamis Mushait" (alerts for Khamis Mushait and Abha) — https://gulfnews.com/world/gulf/saudi/saudi-arabia-intercepts-houthi-drones-headed-for-riyadh-missile-near-khamis-mushait-1.500688371
17. ★ Saudi Gazette, "Tourism minister launches 'Saudi Winter' events calendar" (29 Oct 2026) — https://saudigazette.com.sa/article/665811/saudi-arabia/tourism-minister-launches-saudi-winter-events-calendar
18. ★ Digital Policy Alert, SDAIA closes PDPL consultation (5 Nov 2026) — https://digitalpolicyalert.org/event/45044-saudi-data-and-artificial-intelligence-authority-closes-consultation-on-proposed-amendments-to-the-implementing-regulation-of-the-personal-data-protection-law-including-data-protection-regulations ; Clyde & Co, draft amendments (60 days after publication) — https://www.clydeco.com/en/insights/2026/10/sdaia-publishes-draft-amendments-to-the-pdpl
19. ★ Sabq, "Tourism Ministry: updated tour guide regulation allows direct contracting and a license covering more than one region" — https://sabq.org/en/article/tourism-ministry-updated-tour-guide-regulation-allows-direct-contracting-and-a
20. ★ Klook newsroom, "Klook partners with Meta's Muse to bring agentic travel experiences booking to Asia" — https://www.klook.com/newsroom/klook-meta-muse-agentic-travel-booking/ ; AAP, "Klook takes creator commerce beyond influence with Kreator Shops" (31 Aug 2026) — https://www.aap.com.au/aapreleases/cision20260831ae36931/
21. ★ Skift, "The surprising economics of travel's biggest experiences platforms" (GetYourGuide past €1bn revenue in 2025; 1 Dec 2026) — https://skift.com/2026/12/01/the-surprising-economics-of-travels-biggest-experiences-platforms/ ; PhocusWire, GetYourGuide H1 2026 +27% — https://www.phocuswire.com/news/technology/tour-operators-question-ota-rankings-ai-changes-travel-discovery ; Trustpilot, GetYourGuide reviews (self-selected; 5 Dec 2026 refund delay) — https://www.trustpilot.com/review/getyourguide.it
22. ★ Zawya, "webook.com launches AI booking assistant across X, Instagram, WhatsApp and its app" — https://www.zawya.com/en/press-release/companies-news/webook.com-launches-ai-booking-assistant-across-x-instagram-whatsapp-and-its-app-423332
23. ★ flynas blog, "Best places to visit during Ramadan" (6 Dec 2026) — https://www.flynas.com/en/blog/travel-ideas/best-places-to-visit-during-ramadan-4-top-destinations/
24. ★ BBB, Viator complaints (self-selected) — https://prod.bbb.org/us/ma/needham/profile/tour-operators/viator-inc-0021-541464/complaints
25. ★ PhocusWire, "Tour operators question OTA rankings as AI changes travel discovery" (Viator enhanced visibility) — https://www.phocuswire.com/news/technology/tour-operators-question-ota-rankings-ai-changes-travel-discovery
