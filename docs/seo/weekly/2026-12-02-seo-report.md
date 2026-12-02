# SEO weekly report: 2026-12-02

> **الملخص:** التقييم 80/100 (دون تغيير). لا تراجعات في 37 تعديلًا منذ الأسبوع الماضي، بما فيها إعادة تصميم البطاقة ورمز الريال في الإنجليزية، وخريطة الموقع مطابقة لقاعدة البيانات (8 تجارب و4 مضيفين). عادت زيارتان عضويتان من Google (مقابل 0).
> **ما يحتاج انتباهك:** تفعيل Google Search Console ما زال العائق الأكبر، و#305 (إصلاح خلاصة TikTok) بانتظار المراجعة منذ 4 أسابيع. وتكرّرت مهلات الاتصال بقاعدة البيانات أثناء تحديث صفحات التجارب في الخلفية (SEO-41، رُفعت إلى P2).

**HEAD audited:** `c13dc0d0ecc94f17a6d20cd18c27ad900c264f9e` (`main`). Production deployment `dpl_6JKRge7ooofT4Xm142SGiS46k2b3` is READY on this exact SHA.
**Catalog state:** unchanged since 2026-10-12. There are 8 `live` experiences, all with an empty `availability_weekdays` (live but unbookable, an owner decision), and 1 draft. Hosts: 4 `verified`, 1 `pending` and 1 `suspended`.

| Surface                                                                                                                  | Source                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| robots.txt, sitemap.xml (`?cb=20261202`), llms.txt, `/ar`, `/ar/experiences/an-evening-with-the-flower-men`, a 404 probe | **Production** via the Vercel connector. Direct `curl` still fails with `CONNECT tunnel failed, response 403`. |
| All 54 sitemap page-locales, 62 internal links, 18 og:image URLs, private pages, redirects, Lighthouse, TTFB             | **Local** production build (`pnpm start`)                                                                      |
| Traffic, search demand, catalog                                                                                          | Production DB (read-only SELECT)                                                                               |

**Local build note:** `pnpm build` compiled and generated all 112 pages, then exited 1 with the same `SecurityFatalError` on Next.js 16.4.3 as the last two weeks. The output served normally. The Next.js bump is still open as #338 (`[high-risk]`, not SEO-owned).

## Needs the founder today

Nothing is 🔴.

## Scorecard

| Area                 | Score  | Δ     | Deductions                                                                                                                                                                  |
| -------------------- | ------ | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Crawlability         | 98     | 0     | `/experiences` main content streams in behind a skeleton (SEO-15, −2).                                                                                                      |
| Indexability         | 95     | 0     | No GSC (−5). The sitemap regenerated on fetch (`x-vercel-cache: MISS`) and matches the DB.                                                                                  |
| Metadata             | 97     | 0     | `/en/hosts/host` data (−3, SEO-08).                                                                                                                                         |
| Structured data      | 94     | 0     | The TikTok feed says `in stock` (−3, SEO-39 / #303). No `sameAs` (−2, SEO-14). `aura` and `host` are still `Person` (−1).                                                   |
| Bilingual / hreflang | 98     | 0     | hreflang matches the sitemap on 54 of 54. `/en/hosts/host` shows an Arabic name (−1). English-only reviews appear on AR pages (−1).                                         |
| Content              | 74     | 0     | No first-party photos (−10). `/hosts/host` is thin (−6). SAR 5 price (−5, SEO-26). AR title grammar (−3, SEO-27). No nature Original (−2).                                  |
| Performance          | 75     | 0     | **Held.** The sandbox `benchmarkIndex` is 1,840–2,420, against about 3,000 for the baseline, so lab numbers can't be compared. All lab numbers improved anyway (see below). |
| Visibility           | 12     | +2    | **2 organic visits** (Google, EN), against 0. Still not found for any tracked keyword ★. No GSC.                                                                            |
| **Overall**          | **80** | **0** | Mean of the 8 areas is 80.4, against 80.1 on 2026-11-25.                                                                                                                    |

## Fixed this run

**No fix PR this run.**

- No open P0–P2 finding has a safe SEO code fix. SEO-39 already has its fix in #305 (`[high-risk]`). SEO-08 and SEO-26 are host data and pricing. SEO-41 is DB connectivity, not page code. SEO-09 is lab-only and can't be measured on this sandbox.
- The local `pnpm build` step is still red for a reason unrelated to SEO (#338), so `pnpm scan` can't be green before a push.

## Findings by severity

| ID     | Sev    | Finding                                                   | Evidence (this run)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Status / owner                                                                          |
| ------ | ------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| SEO-39 | P1     | The TikTok feed says `in stock` for every live listing    | `app/api/catalog/tiktok.csv/route.ts` is unchanged since `46fcd7a`. The DB has 8 of 8 live listings with empty weekdays. Production Product JSON-LD says `SoldOut`.                                                                                                                                                                                                                                                                                                                                                 | Open, #303. The fix is in #305 (`[high-risk]`), waiting for the owner for 4 weeks.      |
| SEO-41 | **P2** | ISR revalidation of experience pages fails on the DB      | **Recurred, so it moves up from P3.** Vercel runtime errors (7 days): 5 on 2026-12-01, all on `/[locale]/experiences/[slug].rsc` background revalidation. 3 are `CONNECT_TIMEOUT` to `aws-1-eu-central-1.pooler.supabase.com:6543` (04:38 and 10:03 UTC: `detailBySlug` for `sound-and-breath-wadi-mahala`, `liveSummaries`, `ratingsBySlug`). 2 are `DeadlineError` at 11:20 UTC (`detailBySlug` for `soudah-cliff-via-ferrata`, `ratingsBySlug`). The stale copy keeps serving and no HTML render has failed yet. | Open, watching. This is DB connectivity, not SEO code. Escalate if an HTML render 5xxs. |
| SEO-08 | P2     | `/hosts/host` profile data                                | Live `/llms.txt`: an Arabic name «رحلات وعي» on the EN entry, a bio that opens `We" offers…`, and 0 live experiences                                                                                                                                                                                                                                                                                                                                                                                                | Open, host data (admin)                                                                 |
| SEO-09 | P2     | AR home lab LCP is above EN                               | Median `/ar` 3.9 s and `/en` 3.6 s (gap 0.3 s), on a slower-than-baseline sandbox                                                                                                                                                                                                                                                                                                                                                                                                                                   | Open, watching                                                                          |
| SEO-26 | P2     | `asiri-coffee-ritual-and-saleeg-lunch` is priced at SAR 5 | Production DB `price_sar = 5`. Live `/llms.txt`: "Price: SAR 5 per person"                                                                                                                                                                                                                                                                                                                                                                                                                                          | Open, owner (pricing)                                                                   |
| SEO-13 | P3     | Brand hosts are typed `Person`                            | «AURA\| أورا» (`aura`) and «رحلات وعي» (`host`) carry no company term                                                                                                                                                                                                                                                                                                                                                                                                                                               | Open, data                                                                              |
| SEO-14 | P3     | Organization has no `sameAs`                              | Absent on production `/ar`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Open. Needs the owner's profile URLs.                                                   |
| SEO-15 | P3     | `/experiences` streams behind a skeleton                  | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Open, deferred (caching trade-off)                                                      |
| SEO-16 | P3     | a11y                                                      | Lighthouse a11y: home 96, experience 97, category 100 (unchanged after the card rewrite)                                                                                                                                                                                                                                                                                                                                                                                                                            | Open                                                                                    |
| SEO-27 | P3     | The AR title mixes grammatical gender                     | `plant-play-and-enjoy-a-barbecue-with-a-chef-dnrp9e` (host data)                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Open, host data                                                                         |
| SEO-28 | P3     | The home h1 runs into the rotating word list              | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Open                                                                                    |
| SEO-29 | P3     | The language switcher keeps the query string              | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Open                                                                                    |
| SEO-31 | P3     | The 404 shell has no `lang`/`dir` and no h1               | Live `/ar/experiences/zzzz-not-a-listing-20261202`: 404, `<html id="__next_error__">`, `noindex`, 0 h1                                                                                                                                                                                                                                                                                                                                                                                                              | Open, tied to the `force-dynamic` decision                                              |
| SEO-33 | P3     | Referrer noise logged as page views                       | None this week (last week `dataslug.com` ×1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Open, watching                                                                          |
| SEO-36 | P3     | `/hosting` links to `/host/apply` (disallowed, 307)       | Local `/en/host` → 307 to sign-in                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Open, by design                                                                         |
| SEO-37 | P3     | Bare `/` falls back to `/en` without `Accept-Language`    | Local `/` → 307 `/en`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Open                                                                                    |
| SEO-40 | P3     | An Arabic place name in the English feed                  | Live `/llms.txt`: `plant-play-…-dnrp9e` "Place: حي المنسك, Abha"                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Open, host data                                                                         |

**Closed this run:** none.

**No new issue opened.** #303 stays the single open `seo` issue. SEO-41 is P2 and stays in the report only.

**Verified healthy this run:**

- **Production robots.txt:** allows `/{ar,en}/hosts` and `/{ar,en}/hosting`, disallows the 8 private prefixes in both locales, and has `Sitemap: https://gharmish.com/sitemap.xml`.
- **Production sitemap** (`?cb=20261202`, `x-vercel-cache: MISS`) has 54 URLs, each with en, ar and x-default (→ `/ar`).
  - It lists exactly the 8 `live` slugs and the 4 `verified` hosts.
  - The draft `…-copy-uwb2cp`, the pending `mountain-roots-collective` and the suspended `sarawat-expeditions` are absent.
  - `lastmod` appears only on experiences and hosts.
- **Production `/llms.txt`** returns 200 `text/plain` with 8 experiences and 4 hosts, each with EN and AR URLs.
- **Production `/ar`:** `lang="ar" dir="rtl"`, one h1, a self-canonical, en/ar/x-default hreflang, `og:image` `/ar/opengraph-image`, `og:locale` `ar_SA`. Organization, WebSite and ItemList (8 items).
- **Production `/ar/experiences/an-evening-with-the-flower-men`:** one h1, an Arabic title and description, a self-canonical, and hreflang identical to the sitemap. Product has `image` and `offers` of 480 `SAR`, `SoldOut` and `url`, and `aggregateRating` 5/1 review, which is backed by a visible review that a second block joins by `@id`. BreadcrumbList has 3 levels. og:image is `card.png`.
- **Local crawl, 54 of 54 page-locales, 0 problems:**
  - All return 200 with the correct `lang`/`dir` and exactly one h1.
  - Titles are 15–60 characters and descriptions 70–160, with no duplicates. No Latin-script AR titles or descriptions.
  - Every page is self-canonical, with 3 hreflang links matching the sitemap. None is `noindex`.
  - og:title, og:description, og:locale, og:image and `twitter:card` are present. Every JSON-LD block parses. No `<img>` lacks `alt`.
  - 18 of 18 og:image URLs return `200 image/png`. 62 of 62 internal links resolve.
- **Private pages:** `/en/me`, `/en/wishlist`, `/en/sign-in`, `/en/dev` and `/ar/me` are `noindex, nofollow`. `/en/host` and `/en/admin` 307 to sign-in. `/en/book/x` returns 404 with `noindex`. All are disallowed in robots.txt.
- **404s and redirects:**
  - 404s are real: live `/ar/experiences/zzzz-not-a-listing-20261202`, and local `/en/experiences/zzzz-nope` and `/en/hosts/zzzz-nope`.
  - The legacy `/en/hosts/faisal-al-qahtani` 308s to `/en/hosts/abdulaziz-alasmari` in one hop.
- **Verification tags:** `app/[locale]/layout.tsx` is unchanged since the last run (Facebook and Saudi Business Center tags, no Google).
- **Not checked:** http→https and apex/www redirects. The connector follows same-origin redirects only, and direct `curl` is blocked.

## Regressions since last run

`git log 504f4e3..c13dc0d` has 37 commits (19 non-merge). None touches robots, sitemap, llms.txt, `components/seo`, the locale layout or the TikTok feed. The SEO-relevant ones:

| Change                                                                                                       | Effect                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `d4bc7bd`, `2d8dcb4`, `fe8deed`, `e938b18`: portrait photo card rewrite (466 lines in `experience-card.tsx`) | **No regression.** The card keeps an `h3` title, a link to the listing and `alt={title}` on the photo. All 54 pages still have exactly one h1, 62 of 62 links resolve. |
| `85364cb`: the riyal symbol in English prices (`components/ui/price.tsx`)                                    | Display only. Metadata, JSON-LD (`priceCurrency: SAR`) and llms.txt keep "SAR". The `aria-label` keeps "SAR".                                                          |
| `6a9edd7`: the home Originals skeleton uses the wide card shape                                              | Fits the CLS result (0 on `/ar` and `/en`).                                                                                                                            |
| Terms and privacy copy (30 November update dates), host dashboard "no open dates" copy                       | Public copy changed in both locales. Key parity holds (the crawl shows no missing strings). No SEO effect.                                                             |

**No regressions.**

## Organic traffic and demand gaps

| Window (rolling, to 04:05 UTC) | AR  | EN  | Total | WoW |
| ------------------------------ | --- | --- | ----- | --- |
| Organic, last 7 days           | 0   | 2   | **2** | +2  |
| Organic, previous 7 days       | 0   | 0   | 0     | —   |

- **Both organic visits came from `google.com` (EN):** 1 on `/` (mobile), 1 on `/experiences` (desktop). So Google does have at least the EN home page and catalog indexed and sends clicks.
- **No other referrers** this week. The spam referrer from last week (SEO-33) did not return.
- **All page views:** 451, against 426 (+6%).
  - Arabic slipped: 105, against 115 (−9%).
  - English rose: 346, against 311 (+11%).
- **Zero-result searches (28 days):** none. There are no free-text zero-result queries, so there are no new keyword seeds.

## SERP presence (★ = from search excerpts only)

| Keyword              | gharmish.com seen? | Who holds the excerpts                                                                                                                                  |
| -------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site:gharmish.com`  | No ★               | Operator not honoured. Unrelated results (GitHub, Hugging Face, krishaweb).                                                                             |
| «gharmish غارميش»    | Not found ★        | Gharmi people (Wikipedia mirrors), Qurmish (Iran), Kūh-e Garmesh (geonames), Gharm                                                                      |
| تجارب أبها           | Not found ★        | holafly blog, alwatan, ajsrp blog, platinumlist, sabq, Wikipedia, saudipedia                                                                            |
| أنشطة في أبها        | Not found ★        | excursionmania, platinumlist, alyaum                                                                                                                    |
| سياحة عسير تجارب     | Not found ★        | ajel, alwatan, arabic.slowfood.com (Aseer PDF), discoveraseer.com, sayidaty, sabq, al-jazirah                                                           |
| things to do in Abha | Not found ★        | Expedia (many country sites), trip.com, flydubai, smartertravel, Travelocity, mercure.accor.com                                                         |
| Abha experiences     | Not found ★        | Expedia, trip.com, **global.almosafer.com** (new), remotelands, wingie, **book.visitsaudi.com**, **experiencesbyroam.com** (new), **tickets.jarir.com** |
| Aseer tours          | Not found ★        | Expedia, discoveraseer.com, **book.visitsaudi.com**, visitsaudi.com, euronews, ootlah, **peek.com**, wego blog, tradearabia (new)                       |
| Soudah tours         | Not found ★        | Expedia (many), Travelocity, seyaha.net, AAA tripcanvas, **tourhq.com**, dailytoursegypt                                                                |
| رحلات السودة         | Not found ★        | alukah, sabq, excursionmania. Editorial and off-topic (Sudan), no booking platform.                                                                     |

## Performance signals

| Page (local, Lighthouse 12 mobile, median of 3) | Perf | SEO | A11y | LCP   | CLS   | TBT    | benchmarkIndex |
| ----------------------------------------------- | ---- | --- | ---- | ----- | ----- | ------ | -------------- |
| `/ar`                                           | 85   | 100 | 96   | 3.9 s | 0     | 173 ms | 1,837–1,981    |
| `/en`                                           | 85   | 100 | 96   | 3.6 s | 0     | 277 ms | 2,157–2,422    |
| `/ar/experiences/soudah-cliff-via-ferrata`      | 79   | 100 | 97   | 4.4 s | 0     | 217 ms | 1,866–2,079    |
| `/ar/experiences/nature`                        | 80   | 100 | 100  | 5.1 s | 0.001 | 154 ms | 1,926–1,997    |

- **Held at 75.** The `benchmarkIndex` is 1,840–2,420. That is faster than last week (~1,600) but still below the ~3,000 baseline, so no score change. Home Perf rose from 72/76 to 85/85 and TBT roughly halved, which fits the faster machine. The 5.1 s LCP on the category page is one sample set on this sandbox. Watch it, don't score it.
- **CLS:** ≤ 0.001 in all 12 runs, including the new portrait card and its skeleton.
- **TTFB, local, median of 5:** `/ar` 33 ms and `/ar/experiences` 25 ms. Production TTFB is not measured because the proxy blocks direct requests.
- **Vercel runtime errors (7 days):** the 5 ISR revalidation failures in SEO-41, 2 `AuthApiError` refresh-token misses on `/middleware`, and 1 admin metrics `DeadlineError`. None is on a public HTML render.
- **Deployments:** the last 8 production deploys are all READY, and production is on HEAD.

## Deferred and accepted items

| Item                                                            | Status                                                                                                                    |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `force-dynamic` locale layout, no root `loading.tsx`            | Owner decision, kept so 404s stay real. Caching is deferred, never a P0 (SEO-15 and SEO-31).                              |
| Experience photography                                          | Quarantined since 2026-08. The fix is a photo shoot (owner task). The new portrait card makes the photo slot even bigger. |
| x-default → Arabic                                              | Owner decision. Verified on 54 of 54.                                                                                     |
| Live but unbookable listings (empty weekdays)                   | Owner decision. JSON-LD (`SoldOut`) and the cards are honest. The feed isn't (SEO-39, #303, fix in #305).                 |
| `asir-adventures-co` / `asiri-coffee-*` slugs, "Aseer" spelling | Kept on purpose                                                                                                           |
| `accepted:` list                                                | Empty                                                                                                                     |

## Decisions for the founder

1. **Verify Google Search Console and Bing Webmaster Tools.** `verification` in `app/[locale]/layout.tsx` still has no `google` key. Google sent 2 visits this week, so the site is at least partly indexed. GSC would show which queries those were, and why Arabic gets none. This is a standing item.
2. **Review #305, the fix for #303 (TikTok feed availability).** It has waited since 2026-11-04. Until it lands, the feed advertises 8 listings that have no bookable date.
3. **Share the official social profile URLs** (Instagram, X, TikTok). They let SEO-14 add `sameAs` to the Organization JSON-LD.

## Next-run watchlist

- SEO-41: if a pooler `CONNECT_TIMEOUT` or `DeadlineError` reaches an HTML render (a 5xx to a crawler), escalate to P1 and open an issue.
- Lab performance: check `benchmarkIndex` first. Score only when it's near 3,000. Re-check `/ar/experiences/nature` LCP (5.1 s this run).
- #338: the local `pnpm build` is still red on the Next.js advisory, which blocks any SEO fix PR from a green `pnpm scan`.
- #305: once it merges, confirm `out of stock` for empty-weekday listings and retire SEO-39.
- Organic: 2 EN Google visits after 0. Arabic still has no organic visits at all. Track whether `/ar` gets any.
- SERP: global.almosafer.com, experiencesbyroam.com and tradearabia are new holders for the Abha and Aseer queries.
