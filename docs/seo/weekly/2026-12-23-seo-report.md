# SEO weekly report: 2026-12-23

> **الملخص:** التقييم 80/100 (دون تغيير). لا تراجعات في 14 تعديلًا منذ الأسبوع الماضي، وخريطة الموقع مطابقة لقاعدة البيانات (8 تجارب و4 مضيفين). ارتفعت الزيارات العضوية من Google إلى 7 (مقابل 2)، كلها إنجليزية، ولا تزال الصفحات العربية بلا أي زيارة عضوية رغم تضاعف زياراتها الكلية ثلاث مرات تقريبًا.
> **ما يحتاج انتباهك:** تفعيل Google Search Console ما زال العائق الأكبر، و#305 (إصلاح خلاصة TikTok) بانتظار المراجعة منذ 7 أسابيع.

**HEAD audited:** `120b01f799d36032b409e2d938f6bc51d922e3cb` (`main`). Production deployment `dpl_7VmG35VranPymcQeCFhthP32h6Ey` is READY on this exact SHA.
**Catalog state:** unchanged since 2026-10-12. There are 8 `live` experiences, all with an empty `availability_weekdays` (live but unbookable, an owner decision), and 1 draft. Hosts: 4 `verified`, 1 `pending` and 1 `suspended`.

| Surface                                                                                                                                          | Source                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| robots.txt, sitemap.xml (`?cb=20261223`), llms.txt, `/ar/experiences/juniper-forest-dawn-walk-jabal-sawda`, `/en/experiences/zzzz-nope-20261223` | **Production** via the Vercel connector. Direct `curl` still fails with `CONNECT tunnel failed, response 403`. |
| All 54 sitemap page-locales, 62 internal links, 18 og:image URLs, JSON-LD types, private pages, 404s, redirects, Lighthouse, TTFB                | **Local** production build (`pnpm start`, sample-data mode: 6 experiences, 2 hosts)                            |

**Local build note:** `pnpm build` compiled and generated every page, then exited 1 with `SecurityFatalError` on Next.js 16.4.3 again (it was green last week). The output served normally, so the local audit ran. The Next.js bump is still open as #338 (`[high-risk]`, not SEO-owned). Production deploys are unaffected (the last 6 are READY).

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
| Performance          | 75     | 0     | **Held.** The sandbox `benchmarkIndex` is 905–1,788, far below the ~3,000 baseline, so lab numbers can't be compared.                      |
| Visibility           | 13     | +1    | **7 organic visits** (Google, EN), against 2. Still not found for any tracked keyword ★. No GSC. Arabic still has zero organic visits.     |
| **Overall**          | **80** | **0** | Mean of the 8 areas is 80.5, against 80.4 on 2026-12-16.                                                                                   |

## Fixed this run

**No fix PR this run.**

- No open P0–P2 finding has a safe SEO code fix. SEO-39 already has its fix in #305 (`[high-risk]`). SEO-08 and SEO-26 are host data and pricing, which only the host or admin can change.
- The new P3 (SEO-43) is in `features/analytics`, outside the SEO fix scope; it is reported, not changed.

## Findings by severity

| ID     | Sev | Finding                                                     | Evidence (this run)                                                                                                                                                                                                                                                                                    | Status / owner                                         |
| ------ | --- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| SEO-39 | P1  | The TikTok feed says `in stock` for every live listing      | `app/api/catalog/tiktok.csv/route.ts` is unchanged (last touched in `b3092ac`, November). The DB has 8 of 8 live listings with empty weekdays. Production Product JSON-LD on `juniper-forest-dawn-walk-jabal-sawda` says `SoldOut` (honest).                                                           | Open, #303. Fix in #305 (`[high-risk]`), owner review  |
| SEO-08 | P2  | `/hosts/host` profile data                                  | Live `/llms.txt`: an Arabic name «رحلات وعي» on the EN entry, a bio that opens `We" offers…`, and 0 live experiences                                                                                                                                                                                   | Open. Host / admin data                                |
| SEO-26 | P2  | `asiri-coffee-ritual-and-saleeg-lunch` is priced at SAR 5   | Production DB `price_sar = 5`. Live `/llms.txt`: "Price: SAR 5 per person". `b4b1f2d` now refuses a zero price but SAR 5 is still allowed.                                                                                                                                                             | Open. Owner (pricing)                                  |
| SEO-43 | P3  | **New.** The SearchAction placeholder is logged as a search | Production `analytics_events`, 28 days: the only zero-result `search` is `q={search_term_string}` ×3. A crawler fetched the literal `urlTemplate` from `app/[locale]/(site)/page.tsx:185`. The page itself is fine: local `/ar/experiences?q={search_term_string}` canonicalises to `/ar/experiences`. | Report only. It pollutes the demand-gap signal         |
| SEO-09 | P3  | AR home lab LCP above EN                                    | **Median of 3 now taken:** `/ar` 4.8 s against `/en` 4.7 s (AR runs 4.8 / 4.8 / 5.1, EN 4.8 / 3.6 / 4.7). The 0.1 s gap is inside run-to-run noise on a very slow sandbox.                                                                                                                             | Watch. Close next week if the median gap stays ≤ 0.2 s |
| SEO-42 | P3  | AR category-landing editorial copy is near the floor        | Local AR word counts (main content), unchanged: women-only 134, wellness 139, family 144, food 147, heritage 159, adventure 168, nature 177. EN has 170–212.                                                                                                                                           | Watch. A fourth paragraph would need verified facts    |
| SEO-13 | P3  | Brand hosts are typed `Person`                              | «AURA\| أورا» (`aura`) and «رحلات وعي» (`host`) carry no company term                                                                                                                                                                                                                                  | Open                                                   |
| SEO-14 | P3  | Organization has no `sameAs`                                | Absent on local `/ar` and `/en`                                                                                                                                                                                                                                                                        | Needs social URLs from the owner                       |
| SEO-15 | P3  | `/experiences` streams behind a skeleton                    | Unchanged                                                                                                                                                                                                                                                                                              | Deferred (caching trade-off)                           |
| SEO-16 | P3  | a11y                                                        | Lighthouse a11y: home 96, experience 97, category 100 (unchanged)                                                                                                                                                                                                                                      | Open                                                   |
| SEO-27 | P3  | The AR title mixes grammatical gender                       | `plant-play-and-enjoy-a-barbecue-with-a-chef-dnrp9e` (host data)                                                                                                                                                                                                                                       | Open. Host data                                        |
| SEO-28 | P3  | The home h1 runs into the rotating word list                | Unchanged                                                                                                                                                                                                                                                                                              | Open. Touches the hero animation                       |
| SEO-29 | P3  | The language switcher keeps the query string                | Unchanged                                                                                                                                                                                                                                                                                              | Open                                                   |
| SEO-31 | P3  | The 404 shell has no `lang`/`dir` and no h1                 | Live `/en/experiences/zzzz-nope-20261223`: 404, `<html id="__next_error__">`, title "Page not found · Gharmish", `noindex`                                                                                                                                                                             | Deferred (no root loading/404 by design)               |
| SEO-33 | P3  | Referrer noise logged as page views                         | **Recurred:** `referrer_host` `64.29.17.1` ×2 and `216.198.79.1` ×2 in the last 7 days                                                                                                                                                                                                                 | Open. Not closed                                       |
| SEO-36 | P3  | `/hosting` links to `/host/apply` (disallowed, 307)         | Local `/en/host/apply` and `/ar/host/apply` → 307 to sign-in                                                                                                                                                                                                                                           | Open                                                   |
| SEO-37 | P3  | Bare `/` falls back to `/en` without `Accept-Language`      | Local `/` → 307 `/en`                                                                                                                                                                                                                                                                                  | Open                                                   |
| SEO-40 | P3  | An Arabic place name in the English feed                    | Live `/llms.txt`: `plant-play-…-dnrp9e` "Place: حي المنسك, Abha"                                                                                                                                                                                                                                       | Open. Host data                                        |

**No new issue opened.** #303 stays the single open `seo` issue (SEO-43 is P3, report only).

**Verified healthy this run:**

- **Production robots.txt:** allows `/{ar,en}/hosts` and `/{ar,en}/hosting`, disallows the 8 private prefixes in both locales, and has `Sitemap: https://gharmish.com/sitemap.xml`.
- **Production sitemap** (`?cb=20261223`) has 54 URLs, each with en, ar and x-default (→ `/ar`).
  - It lists exactly the 8 `live` slugs and the 4 `verified` hosts.
  - The draft `…-copy-uwb2cp`, the pending `mountain-roots-collective` and the suspended `sarawat-expeditions` are absent.
  - `lastmod` appears only on experiences and hosts.
- **Production `/llms.txt`** returns 200 `text/plain` with 8 experiences and 4 hosts, each with EN and AR URLs.
- **Production `/ar/experiences/juniper-forest-dawn-walk-jabal-sawda`:** 200, `lang="ar" dir="rtl"`, title «مشي الفجر بين عرعر جبل السودة · غارميش», self-canonical, hreflang en/ar/x-default, Product `availability` `SoldOut`, og:image `card.png`.
- **Production 404:** `/en/experiences/zzzz-nope-20261223` returns a real 404 with `noindex`.
- **Local crawl, 54 of 54 page-locales:**
  - All return 200 with the correct `lang`/`dir` and exactly one h1.
  - Titles are 15–60 characters and descriptions 70–160, with no duplicates. No Latin-script AR titles or descriptions.
  - Every page is self-canonical, with 3 hreflang links matching the sitemap. None is `noindex`.
  - og:title, og:description, og:locale, og:image and `twitter:card` are present. Every JSON-LD block parses. No `<img>` lacks `alt`.
  - 18 of 18 og:image URLs return `200 image/png`. 60 of 62 internal links return 200. The other 2 are `/{ar,en}/host/apply` (SEO-36).
  - `messages/en.json` and `messages/ar.json` have identical key sets (0 differences).
- **JSON-LD by page type (local):** home Organization + WebSite/SearchAction + ItemList; `/experiences` and `/hosts` ItemList; category landings ItemList + 3-level BreadcrumbList; `/abha` ItemList + 2-level BreadcrumbList; host pages Person/Organization + 3-level BreadcrumbList; experience pages Product + 3-level BreadcrumbList; `/about` AboutPage; `/help` and `/hosting` FAQPage (visible FAQs).
- **Private pages:** `/en/me`, `/en/wishlist`, `/en/sign-in`, `/en/dev` and `/ar/me` are `noindex, nofollow`. `/en/host` and `/en/admin` 307 to sign-in. `/en/book/x` returns 404 with `noindex`. All are disallowed in robots.txt.
- **404s and redirects:** local `/en/experiences/zzzz-nope`, `/ar/experiences/zzzz-nope`, `/en/hosts/zzzz-nope` and `/en/experiences/women_only` return 404. The legacy `/en/hosts/faisal-al-qahtani` 308s to `/en/hosts/abdulaziz-alasmari` in one hop.
- **Verification tags:** `app/[locale]/layout.tsx:76-85` is unchanged (Facebook and Saudi Business Center tags, no Google).
- **Not checked:** http→https and apex/www redirects. The connector follows same-origin redirects only, and direct `curl` is blocked.

## Regressions since last run

`git log 9746315..120b01f` has 14 commits (7 non-merge). None touches robots, sitemap, llms.txt, `components/seo`, the locale layout, `lib/site.ts`, `proxy.ts`, `next.config.ts` or the TikTok feed.

| Change                                                                                             | Effect                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bc88e7e`: map the locale before `Intl.ListFormat` (`experiences/[slug]/page.tsx`, `languages.ts`) | **A win.** It fixes the only runtime error group of the week: `RangeError: Incorrect locale information provided` ×64 on `/[locale]/experiences/[slug]` (one client, 2026-12-19 09:10 UTC, malformed locale segment). None since the fix deployed. |
| `b4b1f2d`: refuse a blank or zero price on a live or paused listing                                | Host form only. The `priceNegative` copy changed in both locales; key parity holds. SAR 5 (SEO-26) still passes.                                                                                                                                   |
| `4f11db9`: duplicated title stays within the cap in UTF-16 units                                   | Host dashboard only (private).                                                                                                                                                                                                                     |
| `a305aee`: pin `semver`                                                                            | Build tooling only. It does not clear the Next.js `SecurityFatalError` (#338).                                                                                                                                                                     |

**No regressions.**

## Organic traffic and demand gaps

| Window (rolling, to 04:05 UTC) | AR  | EN  | Total | WoW |
| ------------------------------ | --- | --- | ----- | --- |
| Organic, last 7 days           | 0   | 7   | **7** | +5  |
| Organic, previous 7 days       | 0   | 2   | 2     | —   |

- **All 7 organic visits came from `google.com`, EN, landing on `/`:** 6 desktop, 1 mobile, on 2026-12-16 (×4) and 2026-12-17 (×3). The cluster on two days may be very few people.
- **Arabic still has zero organic visits** after 10 weeks of tracking.
- **All page views:** 410, against 256 (+60%). Arabic 94, against 32 (+194%). English 316, against 224 (+41%).
- **Other referrers (7 days):** `(none)` 398, `google.com` 7, `64.29.17.1` 2, `216.198.79.1` 2, `each.co.in` 1.
- **Zero-result searches (28 days):** only `q={search_term_string}` ×3 (SEO-43, a crawler, not demand). No new keyword seeds.

## SERP presence (★ = from search excerpts only)

| Keyword              | gharmish.com seen? | Who holds the excerpts                                                                                                                                        |
| -------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site:gharmish.com`  | No ★               | Operator not honoured. Unrelated results (GitHub, Hugging Face, krishaweb).                                                                                   |
| تجارب أبها           | Not found ★        | holafly blog, alwatan, ajsrp blog, platinumlist, sabq, Wikipedia, saudipedia                                                                                  |
| أنشطة في أبها        | Not found ★        | excursionmania, platinumlist, alyaum, sabq                                                                                                                    |
| سياحة عسير تجارب     | Not found ★        | sabq, alwatan, ajel, arabic.slowfood.com, discoveraseer.com, sayidaty, al-jazirah                                                                             |
| things to do in Abha | Not found ★        | Expedia (many country sites), flydubai, smartertravel, Travelocity, mercure.accor.com, trip.com, **thrillophilia.com**                                        |
| Abha experiences     | Not found ★        | Expedia, **au.trip.com/things-to-do/experiences**, almosafer, remotelands, **aaa.com/tripcanvas** (new), **book.visitsaudi.com**, wingie, expatexchange       |
| Aseer tours          | Not found ★        | Expedia, **discoveraseer.com/en/experiences**, **book.visitsaudi.com** (SAR 665), **ootlah**, euronews, visitsaudi.com, tradearabia (new), **peek.com**, wego |
| Soudah tours         | Not found ★        | Expedia (many), Travelocity, **discoveraseer.com** (mountain abseiling, new), seyaha.net, AAA tripcanvas, **tourhq.com**                                      |
| رحلات السودة         | Not found ★        | alukah, sabq, excursionmania, plus off-topic (Sudan). No booking platform.                                                                                    |

**Bold** = a bookable-experience competitor. discoveraseer.com now surfaces a Soudah abseiling listing, which overlaps with `soudah-cliff-via-ferrata`.

## Performance signals

| Page (local, Lighthouse 12 mobile)                 | Perf | SEO | A11y | LCP   | CLS | TBT    | benchmarkIndex |
| -------------------------------------------------- | ---- | --- | ---- | ----- | --- | ------ | -------------- |
| `/ar` (median of 3)                                | 70   | 100 | 96   | 4.8 s | 0   | 480 ms | 1,056–1,359    |
| `/en` (median of 3)                                | 77   | 100 | 96   | 4.7 s | 0   | 340 ms | 905–1,552      |
| `/ar/experiences/soudah-cliff-via-ferrata` (1 run) | 84   | 100 | 97   | 2.6 s | 0   | 480 ms | 1,788          |
| `/ar/experiences/nature` (1 run)                   | 77   | 100 | 100  | 5.4 s | 0   | 170 ms | 1,661          |

- **Held at 75.** The `benchmarkIndex` (905–1,788) is roughly half last week's and a third of the ~3,000 baseline; TBT and Perf drops track the slower CPU, not the code (no performance-relevant commit this week).
- **SEO 100 on all 4 pages. CLS 0 everywhere.**
- **TTFB, local, median of 5:** `/ar` 35 ms and `/ar/experiences` 38 ms. Production TTFB is not measured (proxy blocks direct requests).
- **Vercel runtime errors (7 days):** one group, the `RangeError` on a malformed locale (2026-12-19), fixed by `bc88e7e`. Not a crawlable URL.
- **Deployments:** the last 6 production deploys are all READY, and production is on HEAD.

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

1. **Verify Google Search Console and Bing Webmaster Tools.** `verification` in `app/[locale]/layout.tsx` still has no `google` key. Google sent 7 EN visits this week and Arabic has none in 10 weeks, even though Arabic page views tripled. GSC is the only way to see whether `/ar` is indexed. This is a standing item.
2. **Review #305, the fix for #303 (TikTok feed availability).** It has waited since 2026-11-04. Until it lands, the feed advertises 8 listings that have no bookable date.
3. **Share the official social profile URLs** (Instagram, X, TikTok) so SEO-14 can add `sameAs` to the Organization JSON-LD.

## Next-run watchlist

- SEO-09: one more median of 3; close if the AR–EN LCP gap stays ≤ 0.2 s.
- SEO-43: if the placeholder keeps appearing, propose filtering a literal `{search_term_string}` in `trackSearch` (analytics owner).
- SEO-33: the bare-IP referrers are back; keep open.
- Local build: the `SecurityFatalError` is back this week; #338 is the fix.
- #305: once it merges, confirm `out of stock` for empty-weekday listings and retire SEO-39.
- Organic: track the first `/ar` organic visit; watch whether the 2026-12-16/17 Google cluster repeats.
