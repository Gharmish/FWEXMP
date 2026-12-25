import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  ArrowLeft,
  Backpack,
  Cake,
  CalendarClock,
  Check,
  Clock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Star,
  Sunrise,
  Users,
  Venus,
  Zap,
} from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { cn } from '@/lib/utils';
import { durationHours, formatInteger, formatDate, formatTime } from '@/lib/format';
import { startInstant } from '@/features/bookings/lib/cancellation';

/**
 * Any Riyadh calendar day, used purely to turn an `HH:mm` catalogue
 * time into an instant `formatTime` can render. The date is discarded;
 * what matters is that the clock time is pinned to Asia/Riyadh, because
 * `formatTime` always formats IN Riyadh — so a server-local parse on a
 * UTC host printed every advertised start time three hours late.
 */
const RIYADH_CLOCK_ANCHOR = '2000-01-01';
import { Price } from '@/components/ui/price';
import { Link, ogAlternateLocaleFor, ogLocaleFor } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';
import { routing } from '@/lib/i18n';
import { SITE_URL, SITE_NAME } from '@/lib/site';
import { clampDescription } from '@/lib/meta-description';
import { JsonLd } from '@/components/seo/json-ld';
import { BookingRequestForm } from '@/features/bookings/components/booking-request-form';
import { consentLinkRenderers } from '@/features/bookings/components/consent-links';
import { ExperienceViewTracking } from '@/features/experiences/components/experience-view-tracking';
import { getKnownGuestDetails } from '@/features/account/guest-prefill';
import { HostByline } from '@/features/hosts/components/host-byline';
import { HostCard } from '@/features/hosts/components/host-card';
import { toArabicText } from '@/features/experiences/lib/arabic-content';
import { pickLocalized } from '@/lib/ar-placeholder';
import { CATEGORIES } from '@/features/experiences/lib/sample-data';
import {
  getExperienceBySlug,
  getExperienceBySlugForOwnerPreview,
} from '@/features/experiences/queries';
import { PhotoGallery } from '@/features/experiences/components/photo-gallery';
import { MeetingPointMap } from '@/features/experiences/components/meeting-point-map';
import { hasMeetingPoint } from '@/features/listings/schemas';
import { trackExperienceView, utmFromSearchParams } from '@/features/analytics/capture';
import { getScheduleDataBySlug } from '@/features/availability/queries';
import { freeHeldSeats, supersededHoldSeats } from '@/features/bookings/lib/request/supersede';
import {
  BOOKING_HORIZON_DAYS,
  addDays,
  bookableDates,
  closedDates,
  nowMinutesInRiyadh,
  todayInRiyadh,
} from '@/features/bookings/lib/availability';
import { bookingOptions } from '@/features/bookings/lib/policy';
import { getCancellationTiers } from '@/features/bookings/lib/cancellation-policy';
import { policyWindow } from '@/features/bookings/lib/policy-copy';
import { vatRatePercent } from '@/features/bookings/lib/vat';
import { getEnabledCategories, getPlatformSettings } from '@/lib/platform-settings';
import { whatsappLink } from '@/lib/whatsapp';
import { supportWhatsappE164 } from '@/lib/env';
import { getCompletedBookingsCountForExperience } from '@/features/bookings/queries';
import { getHostResponseStats } from '@/features/hosts/queries';
import { Badge } from '@/components/ui/badge';
import { ShareButton } from '@/components/ui/share-button';
import { ReviewsSection } from '@/features/reviews/components/reviews-section';
import { getReviewAggregateForExperience } from '@/features/reviews/queries';
import { RelatedExperiences } from '@/features/experiences/components/related-experiences';
import { CategoryLanding } from '@/features/experiences/components/category-landing';
import {
  categoryFromUrlSlug,
  enabledCategoryFromUrlSlug,
} from '@/features/experiences/lib/category-landing';
import { WishlistButton } from '@/features/wishlist/components/wishlist-button';
import { getWishlistSet } from '@/features/wishlist/queries';
import { PaymentMarks } from '@/components/layout/payment-marks';
import { Skeleton } from '@/components/ui/skeleton';
import { ExperienceCardSkeleton } from '@/features/experiences/components/experience-card-skeleton';
import { Draw, FadeIn, RiseIn, Stagger, StaggerItem } from '@/components/ui/motion';
import type { Category } from '@/features/experiences/types';

/**
 * Categories whose experiences run outdoors, where a weather call is a
 * live possibility — these get the weather note under the cancellation
 * policy. Category is a proxy (no per-experience flag): wellness or
 * heritage sessions can happen outside too, but the platform-wide
 * weather section on /cancellation-policy covers everyone regardless.
 */
const OUTDOOR_CATEGORIES: ReadonlySet<Category> = new Set<Category>(['nature', 'adventure']);

/**
 * Phone-only treatment for the back / share controls while they float over
 * the edge-to-edge photo: the same 44px white round button the wishlist
 * heart already is. From `sm` up the controls sit in a plain row above the
 * photo and keep their text-link look.
 */
const ON_PHOTO_CONTROL =
  'max-sm:border-sarat-black/12 max-sm:text-sarat-black max-sm:size-11 max-sm:justify-center max-sm:rounded-full max-sm:border max-sm:bg-white/85';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  // Category landings share this URL level (see category-landing.ts) —
  // their metadata is editorial, self-canonical, and locale-alternated.
  if (categoryFromUrlSlug(slug)) {
    // A category the platform has switched off has no page (the page
    // itself answers 404), so it gets no title either.
    const landingCategory = enabledCategoryFromUrlSlug(slug, await getEnabledCategories());
    if (!landingCategory) return {};
    const t = await getTranslations({ locale, namespace: 'categoryLanding' });
    const landingPath = (l: string) => `${SITE_URL}/${l}/experiences/${slug}`;
    // A dedicated ≤155-char line: the on-page intro runs 170–340 characters
    // and was truncated mid-sentence in search results.
    const description = t(`${landingCategory}.metaDescription`);
    return {
      title: t(`${landingCategory}.title`),
      description,
      alternates: {
        canonical: landingPath(locale),
        languages: {
          ...Object.fromEntries(routing.locales.map((l) => [l, landingPath(l)])),
          'x-default': landingPath('ar'),
        },
      },
      openGraph: {
        title: t(`${landingCategory}.title`),
        description,
        url: landingPath(locale),
        type: 'website',
        locale: ogLocaleFor(locale),
        alternateLocale: ogAlternateLocaleFor(locale),
        images: [{ url: `${SITE_URL}/${locale}/opengraph-image`, width: 1200, height: 630 }],
      },
      twitter: {
        card: 'summary_large_image',
        title: t(`${landingCategory}.title`),
        description,
        images: [`${SITE_URL}/${locale}/opengraph-image`],
      },
    };
  }
  const exp = await getExperienceBySlug(slug);
  if (!exp) return {};
  // Same TODO(ar)-safe pick host bios use — a pending-translation marker
  // must never become the SERP title/description.
  const title = pickLocalized(locale, exp.titleEn, exp.titleAr);
  const description = clampDescription(pickLocalized(locale, exp.descriptionEn, exp.descriptionAr));
  const url = `${SITE_URL}/${locale}/experiences/${slug}`;
  // The layout template appends ` · Gharmish`; on a long listing title that
  // pushes the SERP title past ~60 characters, where Google cuts it mid-word
  // (2026-10-21 SEO audit, SEO-34). Drop the suffix there, never the title.
  const tSite = await getTranslations({ locale, namespace: 'siteMeta' });
  const templatedLength = title.length + ` · ${tSite('name')}`.length;
  return {
    title: templatedLength > 60 ? { absolute: title } : title,
    description,
    alternates: {
      canonical: url,
      languages: {
        ...Object.fromEntries(
          routing.locales.map((l) => [l, `${SITE_URL}/${l}/experiences/${slug}`]),
        ),
        // Arabic-first market: unmatched languages default to /ar, same as
        // the category-landing branch and the sitemap's x-default.
        'x-default': `${SITE_URL}/ar/experiences/${slug}`,
      },
    },
    openGraph: {
      title,
      description,
      url,
      type: 'website',
      locale: ogLocaleFor(locale),
      alternateLocale: ogAlternateLocaleFor(locale),
      // Point og:image at the `.png` alias, not the opengraph-image
      // convention route: both render the same card, but only the alias
      // carries ISR + a long CDN cache, and the convention URL was the one
      // every WhatsApp/X/Slack preview fetched — re-rendering Satori per
      // fetch (2026-09 engineering audit GAPB-05).
      images: [{ url: `${url}/card.png`, width: 1200, height: 630 }],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function ExperienceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const loc = locale as Locale;
  // Category landing dispatch — `/experiences/nature` etc. share this URL
  // level with listing slugs (one dynamic segment name per level); a
  // category match renders the editorial landing, anything else falls
  // through to the detail flow and its 404 semantics.
  if (categoryFromUrlSlug(slug)) {
    // Switched off in admin settings → a real 404, not a landing page for
    // something Gharmish no longer offers (2026-12-25 scan). The settings
    // read degrades to "all enabled" on a database error, so a blip never
    // takes these pages down.
    const landingCategory = enabledCategoryFromUrlSlug(slug, await getEnabledCategories());
    if (!landingCategory) notFound();
    return <CategoryLanding category={landingCategory} locale={loc} />;
  }
  const sp = await searchParams;
  const showAllReviews = (Array.isArray(sp.reviews) ? sp.reviews[0] : sp.reviews) === 'all';

  // "Change date or guests" from the payment step carries the held
  // booking's choices back so the guest edits, not restarts. Validated
  // here (shape) and again in the form (must still be bookable).
  const spDate = Array.isArray(sp.date) ? sp.date[0] : sp.date;
  const initialDate = spDate && /^\d{4}-\d{2}-\d{2}$/.test(spDate) ? spDate : undefined;
  const spParty = Number(Array.isArray(sp.party) ? sp.party[0] : sp.party);
  const initialPartySize =
    Number.isInteger(spParty) && spParty >= 1 ? Math.min(spParty, 50) : undefined;
  // Edit-instead-of-duplicate: the payment page's "change date or guests"
  // link carries the held booking's reference so the new request supersedes
  // the hold rather than stacking a second one. Shape-validated here; the
  // action re-verifies ownership.
  const spSupersedes = Array.isArray(sp.supersedes) ? sp.supersedes[0] : sp.supersedes;
  const supersedesReference =
    spSupersedes &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(spSupersedes)
      ? spSupersedes
      : undefined;
  // The superseded booking's signed link token — the action releases the
  // old hold only on proof of THIS reference (token or same-device
  // cookie), never on the reference alone.
  const spSupersedesToken = Array.isArray(sp.supersedesToken)
    ? sp.supersedesToken[0]
    : sp.supersedesToken;
  const supersedesToken =
    supersedesReference && typeof spSupersedesToken === 'string' ? spSupersedesToken : undefined;

  // Owner pre-publish preview: `?preview=1` reads the row regardless of
  // status, but only for the listing's own host (or an admin). Anyone else
  // falls back to the public, live-only read: a draft still 404s exactly
  // like a missing slug, but a host who shares the preview URL of a live
  // listing no longer sends every guest to a 404.
  const previewRequested = (Array.isArray(sp.preview) ? sp.preview[0] : sp.preview) === '1';
  const ownerPreview = previewRequested
    ? await getExperienceBySlugForOwnerPreview(slug)
    : undefined;
  const previewMode = ownerPreview !== undefined;
  const exp = ownerPreview ?? (await getExperienceBySlug(slug));
  if (!exp) notFound();

  // Funnel signal (view side of view->request conversion). Not fired for
  // owner previews - those are hosts checking their own draft, not demand.
  if (!previewMode) {
    await trackExperienceView({
      experienceSlug: exp.slug,
      locale: loc,
      utm: utmFromSearchParams(sp),
    });
  }

  // Everything below depends only on the slug/host/locale — one parallel
  // fan-out instead of the previous chain of sequential awaits, which
  // stacked ~4 extra DB round-trips of latency onto every view (2026-07
  // audit M10). The aggregate feeds JSON-LD + the reviews section; the
  // schedule builds the guest date picker (open weekday, not
  // blackout/stop-sell/past, with capacity) over the next ~8 weeks.
  const todayRiyadh = todayInRiyadh();
  // Current KSA wall-clock (minutes since midnight) so the picker greys out
  // today's slot once it's within the booking cutoff of its start time —
  // mirroring the same server-side gate in `requestBooking`.
  const nowMinutesRiyadh = nowMinutesInRiyadh();
  // DB reads go out in WAVES OF ≤4, never one wide Promise.all — the same
  // rule the admin dashboard already follows. The postgres.js pool is
  // `max: 5` per lambda (lib/db.ts), and a `boundedQuery` deadline starts
  // when its promise is CREATED, not when it acquires a connection. So a
  // fan-out wider than the pool makes the queued tail burn its whole 8s
  // deadline waiting for a slot, time out, and abandon the connection —
  // which is precisely how this page came to render in ~9s while every
  // query it runs measures under 20ms server-side (2026-08-08).
  //
  // Translations are not DB work and hold no connection, so they ride
  // along with the first wave for free.
  const [t, te, tb, tTiers, tFooter, tSite] = await Promise.all([
    getTranslations('experienceDetail'),
    getTranslations('experience'),
    getTranslations('bookingRequest'),
    getTranslations('cancellationTiers'),
    getTranslations('footer'),
    getTranslations('siteMeta'),
  ]);
  // Wave 1 — the four reads the page cannot render without. Each of these
  // is one connection at a time (getReviewAggregate/getScheduleDataBySlug
  // issue their lookup then their aggregate sequentially inside).
  const [ratingAggregate, schedule, settings, policyTiers] = await Promise.all([
    getReviewAggregateForExperience(slug, exp.id),
    getScheduleDataBySlug(slug, todayRiyadh, addDays(todayRiyadh, BOOKING_HORIZON_DAYS), exp.id),
    getPlatformSettings(),
    // DB-backed tier parameters — the same rows booking creation snapshots.
    getCancellationTiers(),
  ]);
  // "Change date or guests": give the guest's own hold back to the
  // calendar so their date and party size aren't blocked by their own
  // seats (#77). One extra read, on that path only.
  const heldSeats = supersedesReference
    ? await supersededHoldSeats(supersedesReference, supersedesToken, exp.id)
    : null;
  const bookedByDate = schedule ? freeHeldSeats(schedule.bookedByDate, heldSeats) : {};
  // Wave 2 — social proof and prefill. Nothing above depends on these, so
  // they are deferred rather than dropped.
  const [completedCount, hostResponseStats, knownGuest, wishlistSaved] = await Promise.all([
    getCompletedBookingsCountForExperience(exp.slug, exp.id),
    getHostResponseStats(exp.hostSlug),
    // Prefill for a returning/signed-in guest so they don't retype contact
    // details. Empty for a first-time visitor. Not needed in preview mode
    // (booking form is disabled), but cheap enough to always resolve.
    getKnownGuestDetails(),
    // One read serves the header heart AND RelatedExperiences' hearts —
    // this used to be a fifth serial round trip awaited inline in JSX.
    getWishlistSet(),
  ]);
  // The tier's parameters — what new bookings will snapshot; drives the
  // cancellation section, the free-cancellation trust chip, and the
  // per-date deadline notes below. The `moderate` fallback covers detail
  // objects cached (unstable_cache) before the tier field existed.
  const policyView = policyTiers[exp.cancellationTier] ?? policyTiers.moderate;

  // The exact cancellation deadline a booking made NOW on a given date
  // would carry — the same `bookingOptions` projection the payment page
  // renders, so "until 24 hours before" becomes a concrete date + time
  // the moment the guest picks a day. One `now` for the whole list keeps
  // the notes mutually consistent within the request.
  const projectionNow = new Date();
  const formatDeadline = (deadline: Date) =>
    loc === 'ar'
      ? `${formatDate(deadline, loc)}، ${formatTime(deadline, loc)}`
      : `${formatDate(deadline, loc)}, ${formatTime(deadline, loc)}`;
  const cancellationNoteFor = (dateStr: string, startTime: string): string => {
    const projected = bookingOptions({
      status: 'confirmed',
      // Projected as already paid so the note covers the post-booking
      // grace and the tier's partial step — never just the free window.
      paymentStatus: 'paid',
      dateStr,
      startTime,
      createdAt: projectionNow,
      // The note speaks in percentages, not amounts (the total depends on
      // the party size the guest hasn't picked yet) — the refund base is
      // irrelevant here.
      totalAmountSar: 0,
      snapshot: policyView,
      rescheduleCount: 0,
      now: projectionNow,
    }).cancel;
    if (!projected.allowed) return tb('cancellationNoRefund');
    if (projected.refund === 'full' || projected.refund === 'none_needed') {
      return tb('cancellationFreeUntil', { deadline: formatDeadline(projected.fullRefundUntil) });
    }
    if (projected.refund === 'partial' && projected.partialDeadline) {
      return tb('cancellationPartialUntil', {
        percent: policyView.partialRefundBps / 100,
        deadline: formatDeadline(projected.partialDeadline),
      });
    }
    return tb('cancellationNoRefund');
  };

  const availableDates = (
    schedule
      ? bookableDates({
          fromStr: todayRiyadh,
          days: BOOKING_HORIZON_DAYS + 1,
          availabilityWeekdays: schedule.availabilityWeekdays,
          blackoutDates: schedule.blackoutDates,
          stopSellDates: schedule.stopSellDates,
          maxGroupSize: schedule.maxGroupSize,
          bookedByDate,
          startTime: schedule.startTime,
          nowMinutes: nowMinutesRiyadh,
          cutoffMinutes: schedule.bookingCutoffHours * 60,
        })
      : []
  ).map((d) => ({
    value: d.date,
    label: formatDate(new Date(`${d.date}T12:00:00Z`), loc, 'gregory', {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }),
    remaining: d.remaining,
    // ICU-format the count server-side; passing the raw template to the
    // client and formatting there breaks next-intl's placeholder handling.
    // Scarcity only reads as scarcity when it's true: a raw "14 spots left"
    // is an abundance signal, so the count only shows at <= 4 remaining.
    spotsLabel: d.remaining <= 4 ? tb('spotsLeft', { count: d.remaining }) : tb('available'),
    // `schedule` is necessarily non-null when the list has entries, but the
    // narrowing doesn't cross the callback boundary — re-check instead of `!`.
    cancellationNote: schedule ? cancellationNoteFor(d.date, schedule.startTime) : undefined,
  }));

  // The non-bookable complement over the same window, classified for the
  // calendar UI (full / cutoff / closed) — same inputs as `bookableDates`.
  const closedDateOptions = schedule
    ? closedDates({
        fromStr: todayRiyadh,
        days: BOOKING_HORIZON_DAYS + 1,
        availabilityWeekdays: schedule.availabilityWeekdays,
        blackoutDates: schedule.blackoutDates,
        stopSellDates: schedule.stopSellDates,
        maxGroupSize: schedule.maxGroupSize,
        bookedByDate,
        startTime: schedule.startTime,
        nowMinutes: nowMinutesRiyadh,
        cutoffMinutes: schedule.bookingCutoffHours * 60,
      })
    : [];

  // Same TODO(ar)-safe bilingual pick host bios use (lib/ar-placeholder) —
  // a pending-translation marker or an empty side must never render.
  const title = pickLocalized(loc, exp.titleEn, exp.titleAr);
  const description = pickLocalized(loc, exp.descriptionEn, exp.descriptionAr);
  // Optional editorial story — null/undefined (sample path) hides the section.
  const story = pickLocalized(loc, exp.storyEn ?? '', exp.storyAr ?? '').trim() || null;
  const placeName = loc === 'ar' ? toArabicText(exp.placeName) : exp.placeName;
  const city = loc === 'ar' ? toArabicText(exp.city) : exp.city;
  const region = loc === 'ar' ? toArabicText(exp.region) : exp.region;
  const location = loc === 'ar' ? `${city}، ${region}` : `${city}, ${region}`;
  // Admin-authored Arabic lists win; the seed dictionary is the fallback
  // for listings whose Arabic hasn't been written yet.
  const inclusions =
    loc === 'ar'
      ? exp.inclusionsAr.length > 0
        ? exp.inclusionsAr
        : exp.inclusions.map(toArabicText)
      : exp.inclusions;
  const whatToBring =
    loc === 'ar'
      ? exp.whatToBringAr.length > 0
        ? exp.whatToBringAr
        : exp.whatToBring.map(toArabicText)
      : exp.whatToBring;
  const maxGroupSize = formatInteger(exp.maxGroupSize, loc);
  const minAge = formatInteger(exp.minAge, loc);
  // Instant book and request-to-book share one form, but the copy must not
  // leak between modes: an instant listing never says "request", a request
  // listing never promises immediate confirmation.
  const isInstant = exp.bookingMode === 'instant';
  const bookingCopy = {
    title: isInstant ? tb('titleInstant') : tb('title'),
    editDetails: tb('editDetails'),
    name: tb('name'),
    phone: tb('phone'),
    email: tb('email'),
    emailHint: tb('emailHint'),
    noteLabel: tb('noteLabel'),
    noteHint: tb('noteHint'),
    notePlaceholder: tb('notePlaceholder'),
    noteTooLong: tb('noteTooLong'),
    emailInvalid: tb('emailInvalid'),
    preferredDate: isInstant ? tb('preferredDateInstant') : tb('preferredDate'),
    partySize: tb('partySize'),
    phoneHint: tb('phoneHint'),
    countryLabel: tb('countryLabel'),
    phonePlaceholder: tb('phonePlaceholder'),
    phoneInvalid: tb('phoneInvalid'),
    preferredDateHint: isInstant
      ? tb('preferredDateHintInstant')
      : tb('preferredDateHint', { hours: settings.approvalWindowHours }),
    partySizeHint: tb('partySizeHint', { max: exp.maxGroupSize }),
    submit: isInstant ? tb('submitInstant') : tb('submit'),
    pending: isInstant ? tb('pendingInstant') : tb('pending'),
    validation: tb('validation'),
    server: tb('server'),
    notFound: tb('notFound'),
    suspended: tb('suspended'),
    tooMany: tb('tooMany'),
    tooManyFinish: tb('tooManyFinish'),
    tooManyHint: tb('tooManyHint'),
    tooManyStatusPayment: tb('tooManyStatusPayment'),
    tooManyStatusApproval: tb('tooManyStatusApproval'),
    tooManyStatusConfirmed: tb('tooManyStatusConfirmed'),
    required: tb('required'),
    nameRequired: tb('nameRequired'),
    phoneRequired: tb('phoneRequired'),
    emailRequired: tb('emailRequired'),
    datePast: tb('datePast'),
    dateUnavailable: tb('dateUnavailable'),
    dateCutoff: tb('dateCutoff'),
    dateFull: tb('dateFull'),
    partySizeTooLarge: tb('partySizeTooLarge'),
    datePlaceholder: tb('datePlaceholder'),
    total: tb('total'),
    // Null while the VAT toggle is off — the form renders no VAT line.
    vatIncluded: settings.vatEnabled
      ? tb('vatIncluded', { pct: vatRatePercent(settings.vatRateBps) })
      : null,
    decrease: tb('decrease'),
    increase: tb('increase'),
    // `schedule === null` means the availability QUERY failed (degraded
    // read), not that eight weeks are sold out — say so instead of the
    // definitive sell-out copy (2026-08-28 audit).
    noDates: schedule ? tb('noDates') : t('availabilityError'),
    prevMonth: tb('prevMonth'),
    nextMonth: tb('nextMonth'),
    womenOnlyLabel: tb('womenOnlyLabel'),
    womenOnlyRequired: tb('womenOnlyRequired'),
    minAgeLabel: tb('minAgeLabel', { age: exp.minAge }),
    minAgeRequired: tb('minAgeRequired'),
    termsRequired: tb('termsRequired'),
    marketingConsentLabel: tb('marketingConsentLabel'),
  };
  // Clickwrap consent line with inline links to each binding document —
  // required at the booking step, not only at checkout (2026-08-02 legal
  // audit): request-to-book guests may never reach the payment page.
  const consentLinkClassName =
    'font-medium underline underline-offset-4 transition-opacity duration-200 hover:opacity-60';
  // New tab: an in-tab navigation here would discard everything the guest
  // typed into the booking form just to read a policy.
  const tCommon = await getTranslations('common');
  const consentLinks = consentLinkRenderers(consentLinkClassName, tCommon('opensInNewTab'));
  const termsLabel = tb.rich('termsLabel', consentLinks);
  // The request-mode note names the real approval window so guest
  // expectations match the platform setting, not stale copy. The
  // cancellation chip reflects the platform-wide refund rule (the one
  // the cancel action actually enforces).
  const modeNote = isInstant
    ? tb('modeInstant')
    : tb('modeRequest', { hours: settings.approvalWindowHours });
  const BOOKED_COUNT_MIN = 10; // owner-approved social-proof floor
  const bookedCountChip =
    completedCount >= BOOKED_COUNT_MIN
      ? t('bookedCount', { count: Math.floor(completedCount / 10) * 10 })
      : null;

  // Set date expectations up front: when an experience runs only on certain
  // weekdays, name them so the mostly-greyed calendar reads as intentional.
  // 2024-01-07 is a Sunday (UTC); weekday index 0=Sun..6=Sat.
  const weekdaySet = schedule?.availabilityWeekdays ?? [];
  const scheduleNote =
    availableDates.length > 0 && weekdaySet.length > 0 && weekdaySet.length < 7
      ? tb('runsOn', {
          // Mapped, not the raw param: see hostLanguagesLabel.
          days: new Intl.ListFormat(loc === 'ar' ? 'ar' : 'en', {
            style: 'long',
            type: 'conjunction',
          }).format(
            [...weekdaySet]
              .sort((a, b) => a - b)
              .map((wd) =>
                formatDate(new Date(Date.UTC(2024, 0, 7 + wd, 12)), loc, 'gregory', {
                  weekday: 'long',
                  timeZone: 'UTC',
                }),
              ),
          ),
        })
      : undefined;
  const eyebrowClassName = cn('text-sarat-black-600 text-eyebrow');
  const category = CATEGORIES.find((c) => c.key === exp.category);
  const categoryLabel = category
    ? loc === 'ar'
      ? category.labelAr
      : category.labelEn
    : exp.category;

  // Icon-led "at a glance" facts — the at-a-glance contract a guest scans
  // before reading prose (duration / start / group / age). Values are
  // ICU/locale-formatted here so the client never re-formats.
  const highlights = [
    {
      key: 'duration',
      Icon: Clock,
      label: t('highlights.duration'),
      value: `${durationHours(exp.durationMinutes, loc)} ${te('hours')}`,
    },
    {
      key: 'starts',
      Icon: Sunrise,
      label: t('highlights.starts'),
      value: formatTime(startInstant(RIYADH_CLOCK_ANCHOR, exp.startTime), loc),
    },
    {
      key: 'group',
      Icon: Users,
      label: t('highlights.group'),
      value: t('highlights.groupValue', { count: maxGroupSize }),
    },
    {
      key: 'age',
      Icon: Cake,
      label: t('highlights.age'),
      // "Min age 0" reads as a data glitch — say what it means instead.
      value: exp.minAge > 0 ? minAge : t('highlights.ageAll'),
    },
  ];

  const url = `${SITE_URL}/${loc}/experiences/${exp.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        '@id': `${url}#product`,
        name: title,
        description,
        category: categoryLabel,
        url,
        // `image` is REQUIRED for Product rich results (2026-08-02 ops
        // audit) — without it Google never shows price/stars in the
        // SERP. Hero when it's an absolute URL; otherwise the rendered
        // OG card, which always exists for a live listing.
        image: [exp.heroImage?.startsWith('http') ? exp.heroImage : `${url}/card.png`],
        brand: { '@type': 'Organization', name: SITE_NAME },
        offers: {
          '@type': 'Offer',
          price: exp.priceSar,
          priceCurrency: 'SAR',
          // Honest stock signal (2026-08-02 ops audit): hardcoded
          // InStock told crawlers a fully stop-sold/booked-out listing
          // was buyable — a structured-data-mismatch penalty risk. And
          // honest the other way too: a failed availability read
          // (`schedule === null`) omits the field rather than asserting
          // SoldOut to crawlers on a transient error.
          ...(schedule
            ? {
                availability:
                  availableDates.length > 0
                    ? 'https://schema.org/InStock'
                    : 'https://schema.org/SoldOut',
              }
            : {}),
          url,
        },
        ...(ratingAggregate.count > 0 && ratingAggregate.average !== null
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: Number(ratingAggregate.average.toFixed(1)),
                reviewCount: ratingAggregate.count,
                bestRating: 5,
                worstRating: 1,
              },
            }
          : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: tSite('name'),
            item: `${SITE_URL}/${loc}`,
          },
          // The middle level earns the SERP breadcrumb trail ("Gharmish ›
          // Experiences › …") and links equity back to the catalog hub.
          {
            '@type': 'ListItem',
            position: 2,
            name: t('breadcrumbCatalog'),
            item: `${SITE_URL}/${loc}/experiences`,
          },
          { '@type': 'ListItem', position: 3, name: title, item: url },
        ],
      },
    ],
  };

  // Staffed Gharmish WhatsApp support line, prefilled with this listing's
  // title — the pre-booking question link in the host section and the
  // next step on the dates-soon dock. Null when support isn't configured.
  const supportPhone = supportWhatsappE164();
  const supportHref = supportPhone
    ? whatsappLink(supportPhone, t('questionsPrefill', { title }))
    : null;

  return (
    <article className="mx-auto w-full max-w-6xl px-6 pb-12 sm:pt-12">
      {/* Draft content emits no structured data — crawlers shouldn't see it. */}
      {!previewMode && <JsonLd data={jsonLd} />}
      {previewMode && (
        <p
          role="status"
          className="border-saffron-gold/50 bg-saffron-gold/10 text-sarat-black rounded-card mb-6 border p-4 text-sm leading-relaxed max-sm:mt-6"
        >
          {t('preview.banner')}
        </p>
      )}
      {/* Controls + first screen. On phones the photo runs edge to edge
          directly under the site header and the controls float over it as
          round buttons (the row is absolutely positioned inside this
          wrapper); from `sm` up they are an ordinary row above the photo. */}
      <div className="relative">
        <div className="absolute -inset-x-2 top-4 z-20 flex items-center justify-between gap-4 max-sm:pointer-events-none sm:static sm:mb-4">
          <Link
            href="/experiences"
            className={cn(
              'text-sarat-black-600 pointer-events-auto inline-flex min-h-11 items-center gap-2 text-sm transition-opacity duration-200 hover:opacity-60',
              ON_PHOTO_CONTROL,
            )}
          >
            <ArrowLeft className="size-4 shrink-0 max-sm:size-5 rtl:rotate-180" aria-hidden />
            <span className="max-sm:sr-only">{t('back')}</span>
          </Link>
          {/* Draft previews are only readable by their owner — a shared
              link would 404 for everyone else, so no share affordance. */}
          {!previewMode && (
            <div className="pointer-events-auto flex items-center gap-2">
              {/* Save-for-later at the exact moment of hesitation — the
                  catalog and home already offer it; losing it on click-through
                  was a gap. */}
              <WishlistButton
                slug={exp.slug}
                isSaved={wishlistSaved.has(exp.slug)}
                surface="light"
              />
              <ShareButton
                url={`${SITE_URL}/${loc}/experiences/${exp.slug}`}
                title={title}
                contentType="experience"
                analyticsId={exp.slug}
                className={ON_PHOTO_CONTROL}
                labelClassName="max-sm:sr-only"
              />
            </div>
          )}
        </div>
        {/* Four blocks in reading order — photo, header, content, booking
            panel — which IS the phone/tablet layout. From `lg` the same
            DOM becomes two columns by placement alone: the photo spans
            rows 1–2 of the left column, the header takes row 1 of the
            right column and the booking panel rows 2–3 beneath it, so the
            title, host, price and booking action all sit beside the photo
            on the first screen. Row 2 is the only flexible track: it
            absorbs whatever the photo is taller than the header by, so
            the panel starts right under the header instead of under the
            photo. */}
        {/* Both tracks are minmax(0,…), never a bare `1fr` or an implicit
              `auto`. A grid item defaults to `min-width: auto`, i.e. it refuses
              to shrink below its own min-content, and an `auto`/`1fr` track
              honours that floor — so one long unbreakable string anywhere in
              this subtree widens the column past its container and the whole
              document scrolls sideways. Flooring at 0 makes the track win and
              the content wrap instead. Latent until some copy trips it, which
              is why it must not depend on today's strings (2026-08-08). */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-y-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr_auto] lg:gap-x-12">
          {/* Photo. One frame for every photo count (see PhotoGallery); the
              lightbox shows every photo in full via object-contain, which
              is where mixed portrait/landscape orientation belongs. */}
          <div className="-mx-6 sm:mx-0 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-start">
            <PhotoGallery
              heroImage={exp.heroImage}
              images={exp.images}
              alt={title}
              category={exp.category}
              locale={loc}
              copy={{
                open: t('gallery.open'),
                count: t('gallery.count'),
                close: t('gallery.close'),
                prev: t('gallery.prev'),
                next: t('gallery.next'),
                goTo: t('gallery.goTo', { n: '{n}' }),
              }}
            />
          </div>

          <header className="flex min-w-0 flex-col gap-3 lg:col-start-2 lg:row-start-1">
            <span className={eyebrowClassName}>
              {exp.featured ? te('originals') : categoryLabel}
            </span>
            {/* text-h1-sm (30→36px): the title shares the first screen with
                the photo, and from `lg` it sets in the 360px column. */}
            <h1 className="text-h1-sm">{title}</h1>
            <p className="text-sarat-black-600 flex items-center gap-2 text-base">
              <MapPin className="size-4 shrink-0" aria-hidden />
              <span>
                {placeName} · {location}
              </span>
            </p>
            {/* Rating above the fold: the catalog card shows stars, so losing
                them on click-through inverted the social-proof gradient. Anchor
                links straight to the reviews section. Hidden at zero reviews —
                no fake proof. */}
            {ratingAggregate.count > 0 && ratingAggregate.average !== null && (
              <a
                href="#reviews"
                className="flex items-center gap-2 self-start text-sm font-medium underline-offset-4 transition-opacity duration-200 hover:opacity-60"
              >
                <Star className="text-saffron-gold size-4 shrink-0 fill-current" aria-hidden />
                {t('ratingSummary', {
                  rating: ratingAggregate.average.toFixed(1),
                  count: ratingAggregate.count,
                })}
              </a>
            )}
            {/* Women-only experiences flag the restriction up front — before the
                guest invests in the booking flow (the booking form also requires
                an eligibility acknowledgment). Category tint per BRIEF §3. */}
            {exp.category === 'women_only' && (
              <Badge className="bg-tihama-coral/20 text-tihama-coral-800 self-start">
                <Venus aria-hidden />
                {t('womenOnlyBadge')}
              </Badge>
            )}
            {/* The host's face on the first screen — the host is the way
                in. Jumps to the full host section below. */}
            <HostByline host={exp.host} locale={loc} href="#host" />
          </header>

          {/* Left: content. `min-w-0` is load-bearing, not cosmetic: a grid
                item defaults to `min-width: auto` and so refuses to shrink below
                its own min-content, overflowing the track no matter how the
                track is sized. Flooring the track alone does NOT fix that —
                measured. */}
          <div className="flex min-w-0 flex-col gap-12 lg:col-start-1 lg:row-start-3">
            {/* Icon-led quick facts — duration / start time / group / min age were
                previously buried in a dot-separated run-on string or the booking
                panel's small print. Surfacing them as a scannable row is the
                at-a-glance contract a guest reads before committing. */}
            <section
              aria-label={t('highlights.heading')}
              className="border-sarat-black/12 grid grid-cols-2 gap-x-6 gap-y-6 border-y py-6 sm:grid-cols-4"
            >
              {highlights.map(({ key, Icon, label, value }) => (
                <div key={key} className="flex items-center gap-3">
                  <Icon className="text-saffron-gold size-5 shrink-0" aria-hidden />
                  <div className="flex flex-col">
                    <span className="text-sarat-black-600 text-xs">{label}</span>
                    <span className="text-sm font-medium">{value}</span>
                  </div>
                </div>
              ))}
            </section>
            <section className="flex flex-col gap-3">
              <h2 className="text-h2">{t('about')}</h2>
              {/* ~65–75ch measure: long prose past 80ch is fatiguing to track.
                  pre-line keeps the host's own paragraph breaks — the same
                  text renders pre-line in the host/admin views. */}
              <p className="text-sarat-black-600 max-w-[68ch] text-lg leading-relaxed whitespace-pre-line">
                {description}
              </p>
            </section>

            {/* The story behind this experience — optional editorial prose;
                renders only when real content exists (no fabrication). */}
            {story && (
              <section className="flex flex-col gap-3">
                <h2 className="text-h2">{t('story')}</h2>
                <p className="text-sarat-black-600 max-w-[68ch] text-lg leading-relaxed whitespace-pre-line">
                  {story}
                </p>
              </section>
            )}

            {/* Your host — the person early in the read (brand hierarchy:
                guest → host → place; the host is the way in, not a footnote
                below the cancellation policy). */}
            <section id="host" className="flex scroll-mt-20 flex-col gap-4">
              <h2 className="text-h2">{t('hostedBy')}</h2>
              <HostCard host={exp.host} locale={loc} responseStats={hostResponseStats} />
              {/* Pre-booking question path: the staffed Gharmish WhatsApp
                  support line (not the host's personal number — hosts keep
                  their privacy; support relays). Resolved via the shared
                  helper so it tracks the configured number and hides itself
                  when support isn't set up. Quiet secondary link. */}
              {supportHref && (
                <a
                  href={supportHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sarat-black-600 inline-flex min-h-11 w-fit items-center gap-2 text-sm underline-offset-4 transition-opacity duration-200 hover:underline hover:opacity-60"
                >
                  <MessageCircle className="size-4 shrink-0" aria-hidden />
                  {t('questionsLink')}
                </a>
              )}
            </section>

            {exp.moments.length > 0 && (
              <section className="flex flex-col gap-6">
                <FadeIn>
                  <h2 className="text-h2">{t('timeline')}</h2>
                </FadeIn>
                {/* Each moment springs in in sequence; the connector rail draws
                    itself down as it scrolls into view — one read-as-a-journey
                    timeline. */}
                <Stagger>
                  <ol className="flex flex-col">
                    {exp.moments.map((m, i, arr) => (
                      <li key={m.orderIndex}>
                        <StaggerItem className="grid grid-cols-[auto_1fr] gap-x-4">
                          <div className="flex flex-col items-center" aria-hidden>
                            <span className="bg-saffron-gold ring-saffron-gold/15 mt-1.5 size-2.5 shrink-0 rounded-full ring-4" />
                            {i < arr.length - 1 && (
                              <Draw className="mt-1 w-px flex-1">
                                <span className="bg-sarat-black/10 block size-full" />
                              </Draw>
                            )}
                          </div>
                          <div className={cn('flex flex-col gap-1', i < arr.length - 1 && 'pb-8')}>
                            {/* P3-6: this is a real content label (time of
                                day), not a decorative eyebrow — 12px is the
                                floor, so it gets its own class instead of
                                sharing eyebrowClassName's 11px. */}
                            <span className={cn('text-sarat-black-600 text-eyebrow')}>
                              {loc === 'ar' ? toArabicText(m.timeOfDay) : m.timeOfDay}
                            </span>
                            <span className="text-lg font-medium">
                              {loc === 'ar' ? m.titleAr : m.titleEn}
                            </span>
                            <span className="text-sarat-black-600 max-w-[68ch] text-base">
                              {loc === 'ar' ? m.descriptionAr : m.descriptionEn}
                            </span>
                          </div>
                        </StaggerItem>
                      </li>
                    ))}
                  </ol>
                </Stagger>
              </section>
            )}

            {inclusions.length > 0 && (
              <section className="flex flex-col gap-3">
                <h2 className="text-h2">{t('included')}</h2>
                <ul className="text-sarat-black-600 flex flex-col gap-3 text-base">
                  {inclusions.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <Check className="text-saffron-gold mt-0.5 size-4 shrink-0" aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {whatToBring.length > 0 && (
              <section className="flex flex-col gap-3">
                <h2 className="text-h2 flex items-center gap-3">
                  <Backpack className="text-sarat-black-600 size-5 shrink-0" aria-hidden />
                  {t('bring')}
                </h2>
                <ul className="text-sarat-black-600 flex flex-col gap-3 text-base">
                  {whatToBring.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <span
                        className="bg-sarat-black-400 mt-2 size-1.5 shrink-0 rounded-full"
                        aria-hidden
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* A draft previewed before its pin is placed has sentinel
                coordinates — no map rather than one pointing at the Gulf
                of Guinea. Live listings always pass the readiness gate. */}
            {hasMeetingPoint(exp.lat, exp.lng) && (
              <section className="flex flex-col gap-3">
                <h2 className="text-h2 flex items-center gap-3">
                  <MapPin className="text-sarat-black-600 size-5 shrink-0" aria-hidden />
                  {t('meetingPoint.heading')}
                </h2>
                {/* exact={false}: pre-booking, the map shows the area only —
                    no pin, no coordinate deep link. The confirmed page keeps
                    the exact default. */}
                <MeetingPointMap
                  lat={exp.lat}
                  lng={exp.lng}
                  placeName={placeName}
                  location={location}
                  exact={false}
                />
              </section>
            )}

            <section className="flex flex-col gap-3">
              <h2 className="text-h2 flex items-center gap-3">
                <ShieldCheck className="text-sarat-black-600 size-5 shrink-0" aria-hidden />
                {t('cancellation')}
              </h2>
              {/* Single source of truth: the line is DERIVED from the
                  experience's policy tier — the exact parameters every new
                  booking snapshots and the cancel/reschedule actions
                  enforce. Free text is never rendered here. */}
              <p className="text-sarat-black-600 text-base">
                {policyView.partialRefundBps > 0
                  ? t('cancellationTierLine', {
                      freeWindow: policyWindow(policyView.freeCancelHours, tTiers),
                      partialPct: policyView.partialRefundBps / 100,
                      partialWindow: policyWindow(policyView.partialRefundHours, tTiers),
                      rescheduleWindow: policyWindow(policyView.rescheduleCutoffHours, tTiers),
                    })
                  : t('cancellationTierLineNoPartial', {
                      freeWindow: policyWindow(policyView.freeCancelHours, tTiers),
                      rescheduleWindow: policyWindow(policyView.rescheduleCutoffHours, tTiers),
                    })}
              </p>
              {OUTDOOR_CATEGORIES.has(exp.category) && (
                <p className="text-sarat-black-600 text-base">
                  {t.rich('weatherNote', { policy: consentLinks.cancellation })}
                </p>
              )}
            </section>

            {/* Below-the-fold + self-fetching: streamed behind Suspense so the
                review list never blocks first byte. Safe with the deliberate
                no-loading.tsx rule — this sits below the notFound() decision,
                so the response status is committed before fallbacks flush. */}
            <Suspense fallback={<ReviewsSectionFallback locale={loc} />}>
              <ReviewsSection
                experienceSlug={exp.slug}
                locale={loc}
                // Reuse the wave-1 aggregate the JSON-LD above already needed,
                // instead of letting this section re-read it.
                aggregate={ratingAggregate}
                showAll={showAllReviews}
                showAllHref={`/experiences/${exp.slug}?reviews=all#reviews`}
                // The section emits the visible reviews as JSON-LD Review
                // entries merged onto the page's Product node by `@id`.
                // Never on previews (drafts emit no structured data).
                productId={previewMode ? undefined : `${url}#product`}
              />
            </Suspense>
          </div>

          {/* Right: sticky price / booking panel. On short viewports the panel
              can be taller than the screen, so it scrolls within itself —
              keeping the submit button reachable without scrolling the page. */}
          <aside className="min-w-0 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-2 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto">
            {/* RiseIn, not MountFade: the panel is conversion-critical, so it
                must SSR visible (transform-only settle; opacity stays 1 —
                no invisible-until-hydration on mid-range 4G devices). */}
            <RiseIn className="rounded-card border-sarat-black/12 flex flex-col gap-6 border p-6">
              <h2 className="text-h2">{bookingCopy.title}</h2>
              <p className="text-2xl font-medium">
                <Price amount={exp.priceSar} locale={loc} />
                <span className="text-sarat-black-600 text-base font-normal">
                  {' '}
                  {te('perPerson')}
                </span>
              </p>
              {/* Same above-the-fold rating as the header — the panel is where
                  the commit decision happens, so proof belongs beside price. */}
              {ratingAggregate.count > 0 && ratingAggregate.average !== null && (
                <a
                  href="#reviews"
                  className="-mt-3 flex items-center gap-2 self-start text-sm font-medium underline-offset-4 transition-opacity duration-200 hover:opacity-60"
                >
                  <Star className="text-saffron-gold size-4 shrink-0 fill-current" aria-hidden />
                  {t('ratingSummary', {
                    rating: ratingAggregate.average.toFixed(1),
                    count: ratingAggregate.count,
                  })}
                </a>
              )}
              {/* Trust chips — booking type, refund rule, social proof. */}
              <div className="flex flex-wrap gap-2">
                {isInstant ? (
                  <Badge className="bg-saffron-gold/20 text-sarat-black">
                    <Zap aria-hidden />
                    {t('instantBadge')}
                  </Badge>
                ) : (
                  <Badge variant="neutral">
                    <CalendarClock aria-hidden />
                    {t('requestBadge')}
                  </Badge>
                )}
                <Badge className="bg-success-surface text-success">
                  <ShieldCheck aria-hidden />
                  {/* Multi-day windows read as days ("7 days", like the tier
                      copy everywhere else), never as "168h" — policyWindow
                      owns that rule. */}
                  {t('freeCancellationBadge', {
                    window: policyWindow(policyView.freeCancelHours, tTiers),
                  })}
                </Badge>
                {bookedCountChip && (
                  <Badge variant="neutral">
                    <Users aria-hidden />
                    {bookedCountChip}
                  </Badge>
                )}
              </div>
              <div className="text-sarat-black-600 flex flex-col gap-2 text-sm">
                <span className="flex items-center gap-2">
                  <Sunrise className="size-4 shrink-0" aria-hidden />
                  {t('startsAt', {
                    time: formatTime(startInstant(RIYADH_CLOCK_ANCHOR, exp.startTime), loc),
                  })}
                </span>
                <span className="flex items-center gap-2">
                  <Users className="size-4 shrink-0" aria-hidden />
                  {t('groupSizeUpTo', { count: maxGroupSize })}
                </span>
                <span className="flex items-center gap-2">
                  <Cake className="size-4 shrink-0" aria-hidden />
                  {exp.minAge > 0 ? t('minAge', { age: minAge }) : t('minAgeAll')}
                </span>
              </div>
              {!previewMode && <ExperienceViewTracking slug={exp.slug} priceSar={exp.priceSar} />}
              {previewMode ? (
                <p className="text-sarat-black-600 text-sm leading-relaxed">
                  {t('preview.bookingDisabled')}
                </p>
              ) : (
                <BookingRequestForm
                  experienceSlug={exp.slug}
                  locale={loc}
                  maxGroupSize={String(exp.maxGroupSize)}
                  priceSar={exp.priceSar}
                  known={knownGuest}
                  minDate={todayRiyadh}
                  maxDate={addDays(todayRiyadh, BOOKING_HORIZON_DAYS)}
                  availableDates={availableDates}
                  closedDates={closedDateOptions}
                  modeNote={modeNote}
                  scheduleNote={scheduleNote}
                  initialDate={initialDate}
                  initialPartySize={initialPartySize}
                  supersedesReference={supersedesReference}
                  supersedesToken={supersedesToken}
                  vatRateBps={settings.vatEnabled ? settings.vatRateBps : null}
                  requireWomenOnly={exp.category === 'women_only'}
                  requireMinAge={exp.minAge > 0}
                  termsLabel={termsLabel}
                  showDatesSoon={schedule !== null}
                  supportHref={supportHref}
                  copy={bookingCopy}
                />
              )}
              {/* Accepted-payment marks at the decision point — previously
                  only on the pay page and footer, i.e. after the commitment. */}
              {!previewMode && (
                <PaymentMarks
                  label={tFooter('paymentsLabel')}
                  names={{
                    mada: tFooter('brandMada'),
                    visa: tFooter('brandVisa'),
                    mastercard: tFooter('brandMastercard'),
                    applePay: tFooter('brandApplePay'),
                  }}
                />
              )}
            </RiseIn>
          </aside>
        </div>
      </div>

      {/* Cross-sell where journeys otherwise dead-end: below the fold for
          browsing guests, and the only forward path when every date is sold
          out. Never shown on owner previews (draft catalogs are private). */}
      {!previewMode && (
        <Suspense fallback={<RelatedExperiencesFallback />}>
          <RelatedExperiences
            excludeSlug={exp.slug}
            city={exp.city}
            category={exp.category}
            locale={loc}
            // Reuse the wave-2 wishlist read instead of a second fetch.
            saved={wishlistSaved}
          />
        </Suspense>
      )}
    </article>
  );
}

/** Section-shaped placeholder mirroring ReviewsSection — no reflow on stream. */
function ReviewsSectionFallback({ locale }: { locale: Locale }) {
  return (
    <section
      aria-busy="true"
      className="border-sarat-black/12 flex scroll-mt-20 flex-col gap-8 border-t pt-12"
    >
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className={cn('h-8 max-w-full', locale === 'ar' ? 'w-36' : 'w-48')} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="rounded-card border-sarat-black/12 flex flex-col gap-3 border p-6"
          >
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Card-strip placeholder mirroring RelatedExperiences' three-up grid. */
function RelatedExperiencesFallback() {
  return (
    <section aria-busy="true" className="mt-16 flex flex-col gap-6">
      <Skeleton className="h-8 w-64 max-w-full" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <ExperienceCardSkeleton key={i} />
        ))}
      </div>
    </section>
  );
}
