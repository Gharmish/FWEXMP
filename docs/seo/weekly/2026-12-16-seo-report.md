# SEO weekly report: 2026-12-16

> **الملخص:** التقييم 80/100 (دون تغيير). لا تراجعات في 20 تعديلًا منذ الأسبوع الماضي، وخريطة الموقع مطابقة لقاعدة البيانات (8 تجارب و4 مضيفين)، وأصبح رابط التصنيف المكرر `/experiences/women_only` يعيد 404 حقيقيًا في الإنتاج. انخفضت الزيارات العضوية من Google إلى 2 (مقابل 4)، ولا تزال الصفحات العربية بلا أي زيارة عضوية.
> **ما يحتاج انتباهك:** تفعيل Google Search Console ما زال العائق الأكبر، و#305 (إصلاح خلاصة TikTok) بانتظار المراجعة منذ 6 أسابيع.

**HEAD audited:** `9746315f275eabdbf1e87e659cb148016c1e5da2` (`main`). Production deployment `dpl_HEAn3AtZ5ThWzLiku2NhmkqDsXpS` is READY on this exact SHA.
**Catalog state:** unchanged since 2026-10-12. There are 8 `live` experiences, all with an empty `availability_weekdays` (live but unbookable, an owner decision), and 1 draft. Hosts: 4 `verified`, 1 `pending` and 1 `suspended`.

| Surface                                                                                                                                                                                       | Source                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| robots.txt, sitemap.xml (`?cb=20261216`), llms.txt, `/ar/hosting` (changed this week), `/ar/experiences/soudah-cliff-via-ferrata`, the old duplicate `/en/experiences/women_only` (404 probe) | **Production** via the Vercel connector. Direct `curl` still fails with `CONNECT tunnel failed, response 403`. |
| All 54 sitemap page-locales, 64 internal links, 18 og:image URLs, JSON-LD types, private pages, 404s, redirects, Lighthouse, TTFB                                                             | **Local** production build (`pnpm start`, sample-data mode: 6 experiences, 2 hosts)                            |

**Local build note:** `pnpm build` is **green this week** (exit 0, 114 of 114 pages). The `SecurityFatalError` seen for four weeks did not occur, although `next` is still 16.4.3 and #338 is still open. A fix PR could now pass a local build; none was needed this run.

## Needs the founder today

Nothing is 🔴.

## Scorecard

| Area                 | Score  | Δ     | Deductions                                                                                                                                 |
| -------------------- | ------ | ----- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Crawlability         | 98     | 0     | `/experiences` main content streams in behind a skeleton (SEO-15, −2).                                                                     |
| Indexability         | 95     | 0     | No GSC (−5). The sitemap content matches the DB.                                                                                           |
| Metadata             | 97     | 0     | `/en/hosts/host` data (−3, SEO-08).                                                                                                        |
| Structured data      | 94     | 0     | The TikTok feed says `in stock` (−3, SEO-39 / #303). No `sameAs` (−2, SEO-14). `aura` and `host` are still `Person` (−1).                  |
| Bilingual / hreflang | 98     | 0     | hreflang matches the sitemap on 54 of 54. `/en/hosts/host` shows an Arabic name (−1). English-only reviews appear on AR host pages (−1).   |
| Content              | 74     | 0     | No first-party photos (−10). `/hosts/host` is thin (−6). SAR 5 price (−5, SEO-26). AR title grammar (−3, SEO-27). No nature Original (−2). |
| Performance          | 75     | 0     | **Held.** The sandbox `benchmarkIndex` is 2,348–2,528, below the ~3,000 baseline, so lab numbers can't be compared.                        |
| Visibility           | 12     | −1    | **2 organic visits** (Google, EN), against 4. Still not found for any tracked keyword ★. No GSC. Arabic still has zero organic visits.     |
| **Overall**          | **80** | **0** | Mean of the 8 areas is 80.4, against 80.5 on 2026-12-09.                                                                                   |

## Fixed this run

**No fix PR this run.**

- No open P0–P2 finding has a safe SEO code fix. SEO-39 already has its fix in #305 (`[high-risk]`). SEO-08 and SEO-26 are host data and pricing, which only the host or admin can change.
- The P3s left are host data, owner inputs (social URLs for SEO-14), or the hero animation (SEO-28), which earlier runs ruled out of a safe-fix PR.

## Findings by severity

| ID     | Sev | Finding                                                   | Evidence (this run)                                                                                                                                                                                       | Status / owner                                        |
| ------ | --- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| SEO-39 | P1  | The TikTok feed says `in stock` for every live listing    | `app/api/catalog/tiktok.csv/route.ts` is unchanged since last run. The DB has 8 of 8 live listings with empty weekdays. Production Product JSON-LD on `soudah-cliff-via-ferrata` says `SoldOut` (honest). | Open, #303. Fix in #305 (`[high-risk]`), owner review |
| SEO-08 | P2  | `/hosts/host` profile data                                | Live `/llms.txt`: an Arabic name «رحلات وعي» on the EN entry, a bio that opens `We" offers…`, and 0 live experiences                                                                                      | Open. Host / admin data                               |
| SEO-26 | P2  | `asiri-coffee-ritual-and-saleeg-lunch` is priced at SAR 5 | Production DB `price_sar = 5`. Live `/llms.txt`: "Price: SAR 5 per person"                                                                                                                                | Open. Owner (pricing)                                 |
| SEO-09 | P3  | AR home lab LCP above EN                                  | **Recurred on a single run:** `/ar` 4.7 s against `/en` 4.0 s (last week AR was faster). One run per page, on a slow sandbox.                                                                             | Watch. Needs a median of 3 before it moves            |
| SEO-42 | P3  | AR category-landing editorial copy is near the floor      | Local AR word counts (main content): women-only 134, wellness 139, family 144, food 147, heritage 159, adventure 168, nature 177. EN has 170–212.                                                         | Watch. A fourth paragraph would need verified facts   |
| SEO-13 | P3  | Brand hosts are typed `Person`                            | «AURA\| أورا» (`aura`) and «رحلات وعي» (`host`) carry no company term                                                                                                                                     | Open                                                  |
| SEO-14 | P3  | Organization has no `sameAs`                              | Absent on local `/ar`, `/ar/about` and the experience pages                                                                                                                                               | Needs social URLs from the owner                      |
| SEO-15 | P3  | `/experiences` streams behind a skeleton                  | Local `/en/experiences` and `/ar/experiences`: 0 words in the server `<main>`                                                                                                                             | Deferred (caching trade-off)                          |
| SEO-16 | P3  | a11y                                                      | Lighthouse a11y: home 96, experience 97, category 100 (unchanged)                                                                                                                                         | Open                                                  |
| SEO-27 | P3  | The AR title mixes grammatical gender                     | `plant-play-and-enjoy-a-barbecue-with-a-chef-dnrp9e` (host data)                                                                                                                                          | Open. Host data                                       |
| SEO-28 | P3  | The home h1 runs into the rotating word list              | Local `/ar` h1 text: «…يعرفونه أكثر.تجارب المغامرةالطبيعةالعافية…»                                                                                                                                        | Open. Touches the hero animation                      |
| SEO-29 | P3  | The language switcher keeps the query string              | Unchanged                                                                                                                                                                                                 | Open                                                  |
| SEO-31 | P3  | The 404 shell has no `lang`/`dir` and no h1               | Live `/en/experiences/women_only`: 404, `<html id="__next_error__">`, title "Page not found · Gharmish"                                                                                                   | Deferred (no root loading/404 by design)              |
| SEO-33 | P3  | Referrer noise logged as page views                       | **Not seen this week:** no bare-IP `referrer_host`. New referrer `linksdirectory.net` ×2 (a link directory, not a search engine).                                                                         | Watch. Close after a second clean week                |
| SEO-36 | P3  | `/hosting` links to `/host/apply` (disallowed, 307)       | Local `/en/host/apply` and `/ar/host/apply` → 307 to sign-in                                                                                                                                              | Open                                                  |
| SEO-37 | P3  | Bare `/` falls back to `/en` without `Accept-Language`    | Local `/` → 307 `/en`                                                                                                                                                                                     | Open                                                  |
| SEO-40 | P3  | An Arabic place name in the English feed                  | Live `/llms.txt`: `plant-play-…-dnrp9e` "Place: حي المنسك, Abha"                                                                                                                                          | Open. Host data                                       |

**Closed this run:**

- **SEO-41** (ISR revalidation failed on the DB). Second clean week: Vercel `get_runtime_errors` (7 days) has no error on a public route. The only error group is one `cron-release-holds` timeout on `/api/cron/release-holds` (2026-12-12 23:00 UTC), which is not crawlable.

**No new issue opened.** #303 stays the single open `seo` issue.

**Verified healthy this run:**

- **Production robots.txt:** allows `/{ar,en}/hosts` and `/{ar,en}/hosting`, disallows the 8 private prefixes in both locales (incl. `/admin`, which covers the new `/admin/host-leads`), and has `Sitemap: https://gharmish.com/sitemap.xml`.
- **Production sitemap** (`?cb=20261216`) has 54 URLs, each with en, ar and x-default (→ `/ar`).
  - It lists exactly the 8 `live` slugs and the 4 `verified` hosts.
  - The draft `…-copy-uwb2cp`, the pending `mountain-roots-collective` and the suspended `sarawat-expeditions` are absent.
  - `lastmod` appears only on experiences and hosts.
- **Production `/llms.txt`** returns 200 `text/plain` with 8 experiences and 4 hosts, each with EN and AR URLs.
- **Production `/ar/hosting`** (changed by `088ea15` / `6352588`): 200, `lang="ar" dir="rtl"`, one h1, title «كن مضيفًا في أبها وعسير · غارميش», self-canonical, hreflang identical to the sitemap, og:image `/ar/opengraph-image`. The commission line renders in Arabic («عمولة غارميش 15% من كل حجز، والباقي لك…»), and the WhatsApp prefill is Arabic.
- **Production `/ar/experiences/soudah-cliff-via-ferrata`:** title in Arabic, self-canonical, Product `offers` in `SAR` with `SoldOut`, og:image `card.png`.
- **Production `/en/experiences/women_only` → 404** (fix `83a3da8`, #545). The DB-key spelling no longer renders a second self-canonical copy of `/women-only`. Local `/ar/experiences/women_only` → 404 too.
- **Local crawl, 54 of 54 page-locales:**
  - All return 200 with the correct `lang`/`dir` and exactly one h1.
  - Titles are 15–60 characters and descriptions 70–160, with no duplicates. No Latin-script AR titles.
  - Every page is self-canonical, with 3 hreflang links matching the sitemap. None is `noindex`.
  - og:title, og:description, og:locale, og:image and `twitter:card` are present. Every JSON-LD block parses. No `<img>` lacks `alt`.
  - 18 of 18 og:image URLs return `200 image/png`. 62 of 64 internal links return 200. The other 2 are `/{ar,en}/host/apply` (SEO-36).
  - `messages/en.json` and `messages/ar.json` have identical key sets (0 differences), including the new `hosting.*` and `admin.hostLeads.*` keys.
- **JSON-LD by page type (local):** `/ar` Organization + WebSite/SearchAction + ItemList; `/en/experiences` ItemList; `/ar/experiences/nature` ItemList + 3-level BreadcrumbList; `/ar/abha` ItemList + 2-level BreadcrumbList; host page Person + 3-level BreadcrumbList; experience pages Product (image, offers SAR, url, aggregateRating only with reviews) + 3-level BreadcrumbList; `/ar/help` and `/ar/hosting` FAQPage (visible FAQs). Locally `availability` is omitted because sample mode has no schedule (by design, `app/[locale]/(site)/experiences/[slug]/page.tsx:619-630`).
- **Private pages:** `/en/me`, `/en/wishlist`, `/en/sign-in`, `/en/dev` and `/ar/me` are `noindex, nofollow`. `/en/host`, `/en/admin` and `/en/admin/host-leads` 307 to sign-in. `/en/book/x` returns 404 with `noindex`. All are disallowed in robots.txt.
- **404s and redirects:** local `/en/experiences/zzzz-nope`, `/ar/experiences/zzzz-nope` and `/en/hosts/zzzz-nope` return 404. The legacy `/en/hosts/faisal-al-qahtani` 308s to `/en/hosts/abdulaziz-alasmari` in one hop.
- **Verification tags:** `app/[locale]/layout.tsx` is unchanged (Facebook and Saudi Business Center tags, no Google).
- **Not checked:** http→https and apex/www redirects. The connector follows same-origin redirects only, and direct `curl` is blocked.

## Regressions since last run

`git log 59e7f2d..9746315` has 20 commits (11 non-merge). None touches robots, sitemap, llms.txt, `components/seo`, the locale layout, `lib/site.ts`, `proxy.ts`, `next.config.ts` or the TikTok feed.

| Change                                                                                  | Effect                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `83a3da8`: category landing resolves only its canonical slug (`category-landing.ts`)    | **A win.** `/{en,ar}/experiences/women_only` was a self-canonical duplicate of `/women-only`; it is now a real 404 on production.                                                                                                               |
| `6352588`, `088ea15`, `32adddd`: WhatsApp host recruiter, `/hosting` CTA and commission | **No regression.** `/hosting` keeps its metadata, canonical, hreflang and FAQPage. When a support number is set, the hero's secondary CTA becomes a WhatsApp link instead of "Browse experiences"; `/experiences` stays linked from the header. |
| `app/[locale]/admin/host-leads/page.tsx` (new)                                          | Private. Behind `/admin` (307 to sign-in, robots-disallowed).                                                                                                                                                                                   |
| `c1194a3`: host slug trims a trailing dash                                              | Affects new host slugs only. No existing verified slug changed (DB checked).                                                                                                                                                                    |
| `messages/*.json`: terms/privacy "Last updated 12 December 2026"                        | Copy only. Key parity holds.                                                                                                                                                                                                                    |

**No regressions.**

## Organic traffic and demand gaps

| Window (rolling, to 04:05 UTC) | AR  | EN  | Total | WoW |
| ------------------------------ | --- | --- | ----- | --- |
| Organic, last 7 days           | 0   | 2   | **2** | −2  |
| Organic, previous 7 days       | 0   | 4   | 4     | —   |

- **Both organic visits came from `google.com`, EN:** `/` (mobile) and `/hosting` (desktop). This is the first organic landing on `/hosting`.
- **Arabic still has zero organic visits** after 9 weeks of tracking.
- **All page views:** 256, against 359 (−29%). Arabic 32, against 57 (−44%). English 224, against 302 (−26%).
- **Other referrers (7 days):** `(none)` 251, `google.com` 2, `linksdirectory.net` 2, `lm.facebook.com` 1.
- **Zero-result searches (28 days):** none, so there are no new keyword seeds.

## SERP presence (★ = from search excerpts only)

| Keyword              | gharmish.com seen? | Who holds the excerpts                                                                                                                                                                     |
| -------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `site:gharmish.com`  | No ★               | Operator not honoured. Unrelated results (GitHub, Hugging Face, krishaweb).                                                                                                                |
| تجارب أبها           | Not found ★        | holafly blog, alwatan, platinumlist, sabq, Wikipedia, saudipedia, en.wikivoyage.org                                                                                                        |
| أنشطة في أبها        | Not found ★        | excursionmania, platinumlist, alyaum, sabq                                                                                                                                                 |
| سياحة عسير تجارب     | Not found ★        | sabq (strawberry and berry farm agritourism), alwatan, ajel, arabic.slowfood.com, discoveraseer.com, sayidaty, al-jazirah                                                                  |
| things to do in Abha | Not found ★        | Expedia (many country sites), flydubai, smartertravel, Travelocity, trip.com, mercure.accor.com, **thrillophilia.com** (new)                                                               |
| Abha experiences     | Not found ★        | Expedia, **au/us.trip.com/things-to-do/experiences**, almosafer, remotelands, **book.visitsaudi.com** (private-home dinner in Abha), wingie, expatexchange                                 |
| Aseer tours          | Not found ★        | Expedia, **discoveraseer.com/en/experiences**, **book.visitsaudi.com** (new listing: "Explore Aseer's flavours & history in Abha", SAR 665), euronews, **ootlah**, **peek.com**, wego blog |
| Soudah tours         | Not found ★        | Expedia (many), Travelocity, seyaha.net, AAA tripcanvas, **tourhq.com**, dailytoursegypt                                                                                                   |
| رحلات السودة         | Not found ★        | alukah, sabq, excursionmania, plus off-topic (Sudan). No booking platform.                                                                                                                 |

**Bold** = a bookable-experience competitor. book.visitsaudi.com now shows two Abha experiences in the excerpts; its "flavours & history" tour overlaps with `asiri-coffee-ritual-and-saleeg-lunch`.

## Performance signals

| Page (local, Lighthouse 12 mobile, 1 run)  | Perf | SEO | A11y | LCP   | CLS   | TBT    | benchmarkIndex |
| ------------------------------------------ | ---- | --- | ---- | ----- | ----- | ------ | -------------- |
| `/ar`                                      | 77   | 100 | 96   | 4.7 s | 0     | 280 ms | 2,348          |
| `/en`                                      | 85   | 100 | 96   | 4.0 s | 0.001 | 170 ms | 2,431          |
| `/ar/experiences/soudah-cliff-via-ferrata` | 84   | 100 | 97   | 4.4 s | 0.001 | 130 ms | 2,528          |
| `/ar/experiences/nature`                   | 85   | 100 | 100  | 4.2 s | 0.001 | 130 ms | 2,352          |

- **Held at 75.** The `benchmarkIndex` (2,348–2,528) is faster than last week but still below the ~3,000 baseline, and this run measured once per page (not a median of 3).
- **SEO 100 on all 4 pages. CLS ≤ 0.001 everywhere.**
- **TTFB, local, median of 5:** `/ar` 25 ms and `/ar/experiences` 23 ms. Production TTFB is not measured (proxy blocks direct requests).
- **Vercel runtime errors (7 days):** none on public routes. One `cron-release-holds` timeout (not crawlable).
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

1. **Verify Google Search Console and Bing Webmaster Tools.** `verification` in `app/[locale]/layout.tsx` still has no `google` key. Google sent 2 EN visits this week (one to `/hosting`) and Arabic has none in 9 weeks. GSC is the only way to see whether `/ar` is indexed. This is a standing item.
2. **Review #305, the fix for #303 (TikTok feed availability).** It has waited since 2026-11-04. Until it lands, the feed advertises 8 listings that have no bookable date.
3. **Share the official social profile URLs** (Instagram, X, TikTok) so SEO-14 can add `sameAs` to the Organization JSON-LD.

## Next-run watchlist

- SEO-09: run Lighthouse 3× per page; if AR LCP stays above EN on the median, keep it open.
- SEO-33: close after a second week with no bare-IP referrers. Watch `linksdirectory.net` (a directory backlink, not a finding yet).
- Local build: confirm it stays green without #338; if so, safe fixes can ship again.
- #305: once it merges, confirm `out of stock` for empty-weekday listings and retire SEO-39.
- Organic: track the first `/ar` organic visit and whether `/hosting` keeps getting Google landings.
- SERP: book.visitsaudi.com now lists two Abha experiences; thrillophilia is a new holder for "things to do in Abha".
