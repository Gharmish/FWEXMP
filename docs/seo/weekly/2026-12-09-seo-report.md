# SEO weekly report: 2026-12-09

> **الملخص:** التقييم 80/100 (دون تغيير). لا تراجعات في 20 تعديلًا منذ الأسبوع الماضي، وخريطة الموقع مطابقة لقاعدة البيانات (8 تجارب و4 مضيفين)، ولم تُسجَّل أي أخطاء تشغيل خلال 7 أيام. ارتفعت الزيارات العضوية من Google إلى 4 (مقابل 2)، كلها للصفحة الرئيسية الإنجليزية.
> **ما يحتاج انتباهك:** تفعيل Google Search Console ما زال العائق الأكبر، و#305 (إصلاح خلاصة TikTok) بانتظار المراجعة منذ 5 أسابيع. ولا تزال الصفحات العربية بلا أي زيارة عضوية.

**HEAD audited:** `59e7f2d9a56ff7f386846ce683f5d44b75c1012a` (`main`). Production deployment `dpl_B3ZYYv9j9gxMkE62oGDm2v86Gnt3` is READY on this exact SHA.
**Catalog state:** unchanged since 2026-10-12. There are 8 `live` experiences, all with an empty `availability_weekdays` (live but unbookable, an owner decision), and 1 draft. Hosts: 4 `verified`, 1 `pending` and 1 `suspended`.

| Surface                                                                                                                                                         | Source                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| robots.txt, sitemap.xml (`?cb=20261209`), llms.txt, `/ar/experiences/juniper-forest-dawn-walk-jabal-sawda?preview=1`, a 404 probe (`/ar/hosts/zzzz-…-20261209`) | **Production** via the Vercel connector. Direct `curl` still fails with `CONNECT tunnel failed, response 403`. |
| All 54 sitemap page-locales, 62 internal links, 18 og:image URLs, JSON-LD types, private pages, redirects, Lighthouse, TTFB                                     | **Local** production build (`pnpm start`, sample-data mode)                                                    |

**Local build note:** `pnpm build` compiled and generated all 112 pages, then exited 1 with the same `SecurityFatalError` on Next.js 16.4.3 as the last three weeks. The output served normally. The Next.js bump is still open as #338 (`[high-risk]`, not SEO-owned).

## Needs the founder today

Nothing is 🔴.

## Scorecard

| Area                 | Score  | Δ     | Deductions                                                                                                                                         |
| -------------------- | ------ | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Crawlability         | 98     | 0     | `/experiences` main content streams in behind a skeleton (SEO-15, −2).                                                                             |
| Indexability         | 95     | 0     | No GSC (−5). The sitemap regenerated on fetch (`x-vercel-cache: MISS`) and matches the DB.                                                         |
| Metadata             | 97     | 0     | `/en/hosts/host` data (−3, SEO-08).                                                                                                                |
| Structured data      | 94     | 0     | The TikTok feed says `in stock` (−3, SEO-39 / #303). No `sameAs` (−2, SEO-14). `aura` and `host` are still `Person` (−1).                          |
| Bilingual / hreflang | 98     | 0     | hreflang matches the sitemap on 54 of 54. `/en/hosts/host` shows an Arabic name (−1). English-only reviews appear on AR host pages (−1).           |
| Content              | 74     | 0     | No first-party photos (−10). `/hosts/host` is thin (−6). SAR 5 price (−5, SEO-26). AR title grammar (−3, SEO-27). No nature Original (−2).         |
| Performance          | 75     | 0     | **Held.** The sandbox `benchmarkIndex` is 1,358–2,022, against about 3,000 for the baseline, so lab numbers can't be compared.                     |
| Visibility           | 13     | +1    | **4 organic visits** (Google, EN, all on `/`), against 2. Still not found for any tracked keyword ★. No GSC. Arabic still has zero organic visits. |
| **Overall**          | **80** | **0** | Mean of the 8 areas is 80.5, against 80.4 on 2026-12-02.                                                                                           |

## Fixed this run

**No fix PR this run.**

- No open P0–P2 finding has a safe SEO code fix. SEO-39 already has its fix in #305 (`[high-risk]`). SEO-08 and SEO-26 are host data and pricing, which only the host or admin can change.
- The local `pnpm build` step is still red for a reason unrelated to SEO (#338), so `pnpm scan` can't be green before a push.

## Findings by severity

| ID     | Sev    | Finding                                                       | Evidence (this run)                                                                                                                                                                                                                                        | Status / owner                                        |
| ------ | ------ | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| SEO-39 | P1     | The TikTok feed says `in stock` for every live listing        | `app/api/catalog/tiktok.csv/route.ts` last changed in `b57d82e` (before #303). The DB has 8 of 8 live listings with empty weekdays. Production Product JSON-LD says `SoldOut`.                                                                             | Open, #303. Fix in #305 (`[high-risk]`), owner review |
| SEO-08 | P2     | `/hosts/host` profile data                                    | Live `/llms.txt`: an Arabic name «رحلات وعي» on the EN entry, a bio that opens `We" offers…`, and 0 live experiences                                                                                                                                       | Open. Host / admin data                               |
| SEO-26 | P2     | `asiri-coffee-ritual-and-saleeg-lunch` is priced at SAR 5     | Production DB `price_sar = 5`. Live `/llms.txt`: "Price: SAR 5 per person"                                                                                                                                                                                 | Open. Owner (pricing)                                 |
| SEO-41 | **P3** | ISR revalidation of experience pages failed on the DB         | **Not recurred, so it moves down from P2.** Vercel `get_runtime_errors` (7 days): "No runtime errors found". Last week there were 5 pooler `CONNECT_TIMEOUT` / `DeadlineError` failures on `/[locale]/experiences/[slug].rsc`.                             | Watch. Close after a second clean week                |
| SEO-09 | **P3** | AR home lab LCP above EN                                      | **Not reproduced, so it moves down from P2.** This run: median `/ar` 3.9 s and `/en` 4.2 s (AR is now faster), on a slow sandbox.                                                                                                                          | Watch. Close after a second week                      |
| SEO-42 | P3     | **New.** AR category-landing editorial copy is near the floor | `categoryLanding.*` in `messages/ar.json`: 113 (women-only), 121 (wellness), 126 (family), 129 (food), 137 (heritage), 146 (adventure) and 158 (nature) words. EN has 151–192. AR is a faithful translation, so the gap is mostly how Arabic counts words. | Watch. A fourth paragraph would need verified facts   |
| SEO-13 | P3     | Brand hosts are typed `Person`                                | «AURA\| أورا» (`aura`) and «رحلات وعي» (`host`) carry no company term                                                                                                                                                                                      | Open                                                  |
| SEO-14 | P3     | Organization has no `sameAs`                                  | Absent on local `/ar` (Organization, WebSite, ItemList)                                                                                                                                                                                                    | Needs social URLs from the owner                      |
| SEO-15 | P3     | `/experiences` streams behind a skeleton                      | Unchanged                                                                                                                                                                                                                                                  | Deferred (caching trade-off)                          |
| SEO-16 | P3     | a11y                                                          | Lighthouse a11y: home 96, experience 97, category 100 (unchanged)                                                                                                                                                                                          | Open                                                  |
| SEO-27 | P3     | The AR title mixes grammatical gender                         | `plant-play-and-enjoy-a-barbecue-with-a-chef-dnrp9e` (host data)                                                                                                                                                                                           | Open. Host data                                       |
| SEO-28 | P3     | The home h1 runs into the rotating word list                  | Unchanged                                                                                                                                                                                                                                                  | Open                                                  |
| SEO-29 | P3     | The language switcher keeps the query string                  | Unchanged                                                                                                                                                                                                                                                  | Open                                                  |
| SEO-31 | P3     | The 404 shell has no `lang`/`dir` and no h1                   | Live `/ar/hosts/zzzz-not-a-host-20261209`: 404, `<html id="__next_error__">`, `noindex`, 0 h1, title «الصفحة غير موجودة · غارميش»                                                                                                                          | Deferred (no root loading/404 by design)              |
| SEO-33 | P3     | Referrer noise logged as page views                           | **Recurred.** Last 7 days: `64.29.17.1` ×2 and `216.198.79.1` ×2 as `referrer_host` (bare IPs, not search engines)                                                                                                                                         | Open                                                  |
| SEO-36 | P3     | `/hosting` links to `/host/apply` (disallowed, 307)           | Local `/en/host/apply` and `/ar/host/apply` → 307 to sign-in                                                                                                                                                                                               | Open                                                  |
| SEO-37 | P3     | Bare `/` falls back to `/en` without `Accept-Language`        | Local `/` → 307 `/en`                                                                                                                                                                                                                                      | Open                                                  |
| SEO-40 | P3     | An Arabic place name in the English feed                      | Live `/llms.txt`: `plant-play-…-dnrp9e` "Place: حي المنسك, Abha"                                                                                                                                                                                           | Open. Host data                                       |

**Closed this run:** none.

**No new issue opened.** #303 stays the single open `seo` issue. Every other finding is P2 or P3 and stays in this report.

**Verified healthy this run:**

- **Production robots.txt:** allows `/{ar,en}/hosts` and `/{ar,en}/hosting`, disallows the 8 private prefixes in both locales, and has `Sitemap: https://gharmish.com/sitemap.xml`.
- **Production sitemap** (`?cb=20261209`, `x-vercel-cache: MISS`) has 54 URLs, each with en, ar and x-default (→ `/ar`).
  - It lists exactly the 8 `live` slugs and the 4 `verified` hosts.
  - The draft `…-copy-uwb2cp`, the pending `mountain-roots-collective` and the suspended `sarawat-expeditions` are absent.
  - `lastmod` appears only on experiences and hosts.
- **Production `/llms.txt`** returns 200 `text/plain` with 8 experiences and 4 hosts, each with EN and AR URLs.
- **Production `/ar/experiences/juniper-forest-dawn-walk-jabal-sawda?preview=1`**, the new public fallback from `2432ad7`:
  - It returns 200 with `lang="ar" dir="rtl"`, one h1 and an Arabic title and description.
  - The canonical is the clean URL without `?preview=1`, so the shared preview link can't become a duplicate.
  - hreflang is identical to the sitemap. og:image is `card.png`.
  - Product has `offers` of 320 `SAR`, `SoldOut` and `url`, and BreadcrumbList has 3 levels.
- **Local crawl, 54 of 54 page-locales:**
  - All return 200 with the correct `lang`/`dir` and exactly one h1.
  - Titles are 15–60 characters and descriptions 70–160, with no duplicates. No Latin-script AR titles or descriptions.
  - Every page is self-canonical, with 3 hreflang links matching the sitemap. None is `noindex`.
  - og:title, og:description, og:locale, og:image and `twitter:card` are present. Every JSON-LD block parses. No `<img>` lacks `alt`.
  - 18 of 18 og:image URLs return `200 image/png`. 60 of 62 internal links return 200. The other 2 are `/{ar,en}/host/apply` (SEO-36).
- **JSON-LD by page type (local):**
  - `/ar` has Organization, WebSite and ItemList.
  - `/ar/experiences` has ItemList. `/ar/experiences/nature` has ItemList and a 3-level BreadcrumbList.
  - `/ar/abha` has ItemList and a 2-level BreadcrumbList.
  - The host page has Person and a 3-level BreadcrumbList.
  - The experience page has Product with a 3-level BreadcrumbList.
  - `/ar/help` has FAQPage (10 visible questions).
- **Private pages:** `/en/me`, `/en/wishlist`, `/en/sign-in`, `/en/dev` and `/ar/me` are `noindex, nofollow`. `/en/host` and `/en/admin` 307 to sign-in. `/en/book/x` returns 404 with `noindex`. All are disallowed in robots.txt.
- **404s and redirects:**
  - 404s are real: live `/ar/hosts/zzzz-not-a-host-20261209`, and local `/en/experiences/zzzz-nope`, `/ar/experiences/zzzz-nope` and `/en/hosts/zzzz-nope`.
  - The legacy `/en/hosts/faisal-al-qahtani` 308s to `/en/hosts/abdulaziz-alasmari` in one hop.
- **Verification tags:** `app/[locale]/layout.tsx` is unchanged (Facebook and Saudi Business Center tags, no Google).
- **Not checked:** http→https and apex/www redirects. The connector follows same-origin redirects only, and direct `curl` is blocked.

## Regressions since last run

`git log c13dc0d..59e7f2d` has 20 commits (10 non-merge). None touches robots, sitemap, llms.txt, `components/seo`, the locale layout, `messages/`, `lib/site.ts`, `proxy.ts`, `next.config.ts` or the TikTok feed.

| Change                                                                                                            | Effect                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `2432ad7`: `?preview=1` falls back to the public read (`app/[locale]/(site)/experiences/[slug]/page.tsx:248-253`) | **No regression, a small win.** A shared preview link to a live listing used to 404. It now renders 200 with the clean canonical and full JSON-LD. Drafts still 404 for strangers. Verified on production above. |
| `49224bf`: pins `cross-spawn`, `glob` and `terser` past advisories                                                | Build tooling only. It does not clear the Next.js `SecurityFatalError` (#338).                                                                                                                                   |
| Host earnings, calendar, settings-read and booking fixes                                                          | Private (`/host`, `/admin`, `/book`) surfaces only. No SEO effect.                                                                                                                                               |

**No regressions.**

## Organic traffic and demand gaps

| Window (rolling, to 04:05 UTC) | AR  | EN  | Total | WoW |
| ------------------------------ | --- | --- | ----- | --- |
| Organic, last 7 days           | 0   | 4   | **4** | +2  |
| Organic, previous 7 days       | 0   | 2   | 2     | —   |

- **All 4 organic visits came from `google.com` to EN `/`:** 2 on desktop and 2 on mobile. Last week's 2 were `/` and `/experiences`.
- **Top organic landing paths:** `/` (4). No other path got an organic visit.
- **Arabic still has zero organic visits** after 8 weeks of tracking. This is the clearest gap, and GSC would show whether `/ar` is indexed at all.
- **All page views:** 359, against 451 (−20%).
  - Arabic: 57, against 105 (−46%).
  - English: 302, against 346 (−13%).
  - The previous week contained a one-off spike (2026-11-30: 97, 2026-12-01: 202). Daily AR events are still logged every day (0 to 18 a day), so the drop is lower demand, not broken tracking.
- **Other referrers (7 days):** `(none)` 351, `google.com` 4, and the bare IPs `64.29.17.1` ×2 and `216.198.79.1` ×2 (SEO-33).
- **Zero-result searches (28 days):** none. There are no free-text zero-result queries, so there are no new keyword seeds.

## SERP presence (★ = from search excerpts only)

| Keyword              | gharmish.com seen? | Who holds the excerpts                                                                                                                                                                                                  |
| -------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site:gharmish.com`  | No ★               | Operator not honoured. Unrelated results (GitHub, Hugging Face, krishaweb).                                                                                                                                             |
| «gharmish غارميش»    | Not found ★        | Gharmi people (Wikipedia mirrors), Qurmish (Iran), Kūh-e Garmesh (geonames), Gharm                                                                                                                                      |
| تجارب أبها           | Not found ★        | holafly blog, alwatan, platinumlist, sabq, Wikipedia, saudipedia, **en.wikivoyage.org** (new)                                                                                                                           |
| أنشطة في أبها        | Not found ★        | excursionmania, platinumlist, alyaum                                                                                                                                                                                    |
| سياحة عسير تجارب     | Not found ★        | sabq (×2, incl. a strawberry-farm agritourism piece), alwatan, ajel, arabic.slowfood.com, sayidaty, discoveraseer.com, al-jazirah                                                                                       |
| things to do in Abha | Not found ★        | Expedia (many country sites), trip.com, flydubai, smartertravel, Travelocity, mercure.accor.com                                                                                                                         |
| Abha experiences     | Not found ★        | Expedia, trip.com (incl. **au.trip.com/things-to-do/experiences**, new), global.almosafer.com, remotelands, wingie, **book.visitsaudi.com** (a private-home dinner in Abha), **tickets.jarir.com**, expatexchange (new) |
| Aseer tours          | Not found ★        | Expedia, **discoveraseer.com/en/experiences**, **book.visitsaudi.com**, visitsaudi.com, euronews, ootlah, **peek.com**, tradearabia, wego blog                                                                          |
| Soudah tours         | Not found ★        | Expedia (many), Travelocity, seyaha.net, AAA tripcanvas, **tourhq.com**, dailytoursegypt                                                                                                                                |
| رحلات السودة         | Not found ★        | alukah, sabq, excursionmania, plus off-topic (Sudan). No booking platform.                                                                                                                                              |

No zero-result searches, so no new keywords this run. **Bold** = a bookable-experience competitor. book.visitsaudi.com sells an Abha private-home dinner, which is the same format as `an-evening-with-the-flower-men`.

## Performance signals

| Page (local, Lighthouse 12 mobile, median of 3) | Perf | SEO | A11y | LCP   | CLS   | TBT    | benchmarkIndex |
| ----------------------------------------------- | ---- | --- | ---- | ----- | ----- | ------ | -------------- |
| `/ar`                                           | 77   | 100 | 96   | 3.9 s | 0     | 301 ms | 1,746–1,966    |
| `/en`                                           | 83   | 100 | 96   | 4.2 s | 0.001 | 201 ms | 1,647–1,776    |
| `/ar/experiences/soudah-cliff-via-ferrata`      | 77   | 100 | 97   | 5.2 s | 0     | 205 ms | 1,358–1,955    |
| `/ar/experiences/nature`                        | 79   | 100 | 100  | 5.4 s | 0     | 132 ms | 1,724–2,022    |

- **Held at 75.** The `benchmarkIndex` is 1,358–2,022, below last week's 1,840–2,420 and far below the ~3,000 baseline. The slightly lower Perf scores match the slower machine, so they are not scored as a regression.
- **SEO 100 on all 12 runs. CLS ≤ 0.001 on all 12 runs.**
- **TTFB, local, median of 5:** `/ar` 27 ms and `/ar/experiences` 36 ms. Production TTFB is not measured because the proxy blocks direct requests.
- **Vercel runtime errors (7 days):** none. That includes no ISR pooler timeouts (SEO-41) and no `DeadlineError`.
- **Deployments:** the last 8 production deploys are all READY, and production is on HEAD.

## Deferred and accepted items

| Item                                                            | Status                                                                                                            |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `force-dynamic` locale layout, no root `loading.tsx`            | Owner decision, kept so 404s stay real. Caching is deferred, never a P0 (SEO-15 and SEO-31).                      |
| Experience photography                                          | Quarantined since 2026-08. The fix is a photo shoot (owner task). It remains the largest Content deduction (−10). |
| x-default → Arabic                                              | Owner decision. Verified on 54 of 54.                                                                             |
| Live but unbookable listings (empty weekdays)                   | Owner decision. JSON-LD (`SoldOut`) and the cards are honest. The feed isn't (SEO-39, #303, fix in #305).         |
| `asir-adventures-co` / `asiri-coffee-*` slugs, "Aseer" spelling | Kept on purpose                                                                                                   |
| `accepted:` list                                                | Empty                                                                                                             |

## Decisions for the founder

1. **Verify Google Search Console and Bing Webmaster Tools.** `verification` in `app/[locale]/layout.tsx` still has no `google` key. Google sent 4 EN visits this week and Arabic has none. GSC is the only way to see whether `/ar` is indexed and what queries the EN visits came from. This is a standing item.
2. **Review #305, the fix for #303 (TikTok feed availability).** It has waited since 2026-11-04. Until it lands, the feed advertises 8 listings that have no bookable date.
3. **Share the official social profile URLs** (Instagram, X, TikTok). They let SEO-14 add `sameAs` to the Organization JSON-LD.

## Next-run watchlist

- SEO-41: close it after a second week with no ISR pooler errors. Reopen at P1 if one reaches an HTML render (a 5xx to a crawler).
- SEO-09: close it if AR LCP stays at or below EN for a second week.
- Lab performance: check `benchmarkIndex` first. Score only when it's near 3,000.
- #338: the local `pnpm build` is still red on the Next.js advisory, which blocks any SEO fix PR from a green `pnpm scan`.
- #305: once it merges, confirm `out of stock` for empty-weekday listings and retire SEO-39.
- Organic: track whether `/ar` gets its first organic visit, and whether Google sends visits beyond EN `/`.
- SERP: au.trip.com experiences and en.wikivoyage.org are new holders. book.visitsaudi.com sells a private-home dinner in Abha, which overlaps with the flower-men Original.
