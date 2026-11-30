import {
  CalendarClock,
  CalendarDays,
  Castle,
  Coffee,
  Flower2,
  Leaf,
  MapPin,
  Mountain,
  Sparkle,
  Star,
  Users,
  Venus,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Avatar } from '@/components/ui/avatar';
import { durationHours, formatInteger, formatRating } from '@/lib/format';
import { Price } from '@/components/ui/price';
import { Link } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/i18n';
import type { Category } from '@/lib/colors';
import type { ExperienceSummary } from '@/features/experiences/types';
import { toArabicText } from '@/features/experiences/lib/arabic-content';
import { HoverLift } from '@/components/ui/motion';
import { PhotoCarousel } from '@/components/ui/photo-carousel';

/**
 * Presentational experience card — a 3:4 portrait photo card (owner
 * mockups, 2026-11-30). The listing's cover photo fills the card edge to
 * edge; its lower part melts into a warm espresso scrim with a progressive
 * blur behind the text, so the copy stays sharp on any photo. On the
 * scrim: title, place · duration with the rating at the row's end, a
 * hairline, then the host (portrait + "With {name}") at the start and the
 * price stacked over "per guest" at the end. One badge sits on the photo's top-start corner: the Gharmish
 * Original pill on featured listings, otherwise the booking state.
 *
 * The photo layer is the tap target (carousel slide link, or the
 * placeholder link when there is no photo yet); the text sits above it
 * with pointer events off, so a tap anywhere opens the listing and a
 * horizontal swipe anywhere pages the gallery. The text block is still a
 * real Link for keyboard and assistive tech.
 *
 * Deliberate departures from BRIEF §3, all asked for with the mockups:
 * the card carries the overlay shadow, the title and price are 600, the
 * Original sparkle is filled, and the content inset is 20px.
 */

/** Badge laid over the photo's top-start corner. */
const BADGE =
  'pointer-events-none absolute start-5 top-5 z-10 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium rtl:text-sm';

/**
 * Tonal wash per category for a listing with no photo yet (host approved
 * but photography session not shot): the category colour falls from the
 * top of the espresso card, so the tile reads as deliberate and stays
 * on-brand instead of an empty block. A white/8 base carries
 * background-color while the category stop rides background-image, so the
 * two layers don't collide.
 */
const CATEGORY_PLACEHOLDER: Record<Category, string> = {
  nature: 'bg-white/8 bg-linear-to-b from-juniper-green/50 to-transparent',
  heritage: 'bg-white/8 bg-linear-to-b from-al-qatt-red/50 to-transparent',
  food: 'bg-white/8 bg-linear-to-b from-saffron-gold/50 to-transparent',
  wellness: 'bg-white/8 bg-linear-to-b from-wadi-mint/50 to-transparent',
  adventure: 'bg-white/8 bg-linear-to-b from-soudah-sunset/50 to-transparent',
  family: 'bg-white/8 bg-linear-to-b from-sarawat-blue/50 to-transparent',
  women_only: 'bg-white/8 bg-linear-to-b from-tihama-coral/50 to-transparent',
};

/**
 * Category icons for the photo-less placeholder — mirrors the catalogue
 * strip's taxonomy (Castle for Aseer's fortress villages, not a foreign
 * temple). Kept local per that file's convention.
 */
const CATEGORY_ICON: Record<Category, LucideIcon> = {
  nature: Leaf,
  heritage: Castle,
  food: Coffee,
  wellness: Flower2,
  adventure: Mountain,
  family: Users,
  women_only: Venus,
};

export interface ExperienceCardProps {
  experience: ExperienceSummary;
  locale: Locale;
  /**
   * Optional content rendered absolutely positioned in the card's
   * top-end corner — wishlist heart today, room for share / quick-book
   * later. Lives outside the Link wrapper so its own click events
   * don't trigger card navigation.
   */
  actions?: React.ReactNode;
  /**
   * Eager-load the card's first photo. Set on cards rendered above the
   * fold (e.g. the catalog grid's first row) so the LCP image isn't
   * lazy-loaded. Featured cards are always eager.
   */
  priority?: boolean;
  /**
   * Set where the card sits in a two-column grid (the featured rows): from
   * `lg` up the card is square, because 3:4 on a half-page column is
   * taller than a laptop screen.
   */
  wide?: boolean;
}

export async function ExperienceCard({
  experience,
  locale,
  actions,
  priority = false,
  wide = false,
}: ExperienceCardProps) {
  const t = await getTranslations('experience');
  const tr = await getTranslations('reviews');
  const title = locale === 'ar' ? experience.titleAr : experience.titleEn;
  const placeName = locale === 'ar' ? toArabicText(experience.placeName) : experience.placeName;
  const hostName = locale === 'ar' ? toArabicText(experience.hostName) : experience.hostName;

  // Hero-first photo set for the card carousel. `{n}` is a literal the
  // PhotoCarousel interpolates per slide, so the ICU template survives the
  // server→client boundary.
  const photos = experience.heroImage ? [experience.heroImage, ...(experience.images ?? [])] : [];
  const carouselCopy = {
    prev: t('photoPrev'),
    next: t('photoNext'),
    goTo: t('photoGoTo', { n: '{n}' }),
  };
  const href = `/experiences/${experience.slug}`;
  const PlaceholderIcon = CATEGORY_ICON[experience.category];

  // Duration copy: whole and half hours get proper ICU plural grammar
  // (Arabic needs ساعة/ساعتان/ساعات by count — "3 ساعة" is broken); any
  // other fraction (odd host-entered minutes) falls back to the numeric
  // form, where a decimal correctly takes the Arabic singular.
  const wholeHours = Math.floor(experience.durationMinutes / 60);
  const minuteRemainder = experience.durationMinutes % 60;
  const durationLabel =
    minuteRemainder === 0
      ? t('durationHours', { count: wholeHours })
      : minuteRemainder === 30
        ? t('durationHoursHalf', { count: wholeHours })
        : `${durationHours(experience.durationMinutes, locale)} ${t('hours')}`;

  // No recurring weekday means no date can open — the one "no dates" case
  // the summary can prove without the per-listing schedule read. The chip
  // then says so instead of advertising a booking mode nobody can use
  // (2026-11 UX audit P1-1). Blackouts / sold-out horizons still show the
  // mode chip; the detail page is where those are resolved.
  const datesSoon = experience.availabilityWeekdays.length === 0;

  const ratingDisplay =
    experience.ratingAverage !== null ? formatRating(experience.ratingAverage, locale) : null;
  const ratingCountDisplay = formatInteger(experience.ratingCount, locale);

  return (
    <div className="relative">
      <HoverLift>
        <div
          data-slot="card"
          className={cn(
            'group/card rounded-card bg-honey-amber-900 shadow-overlay relative isolate aspect-[3/4] w-full overflow-hidden text-white',
            wide && 'lg:aspect-square',
          )}
        >
          {/* Cover photo, edge to edge. Swipe/drag through the gallery; a
              tap navigates to the listing. Covers are mostly 4:5 with a
              few 16:9, so the image is drawn a little wider than the card
              and `sizes` asks for that width, not the column's. */}
          {photos.length > 0 ? (
            <PhotoCarousel
              images={photos}
              alt={title}
              locale={locale}
              href={href}
              linkLabel={title}
              sizes={
                wide
                  ? '(min-width: 1024px) 60vw, (min-width: 640px) 60vw, 110vw'
                  : '(min-width: 1024px) 40vw, (min-width: 640px) 60vw, 110vw'
              }
              aspectClassName="h-full"
              className="absolute inset-0"
              priority={priority || experience.featured}
              copy={carouselCopy}
              // A grid of independently auto-cycling cards violates WCAG
              // 2.2.2 (no pause mechanism) — cards stay still; swiping is
              // manual.
              autoAdvanceMs={0}
            />
          ) : (
            // Same tap target as the carousel branch. aria-hidden +
            // tabIndex -1: the text Link below carries the accessible
            // name, so this adds no duplicate tab stop for AT.
            <Link
              href={href}
              aria-hidden
              tabIndex={-1}
              className={cn('absolute inset-0', CATEGORY_PLACEHOLDER[experience.category])}
            >
              <span className="absolute inset-x-0 top-1/4 flex justify-center">
                <PlaceholderIcon className="size-12 text-white/40" strokeWidth={1.5} aria-hidden />
              </span>
            </Link>
          )}

          {/* One badge on the photo. It is decoration over the tap layer,
              so pointer-events pass through to the link beneath. */}
          {experience.featured ? (
            <span className={cn(BADGE, 'bg-saffron-gold-50 text-sarat-black')}>
              <Sparkle className="text-saffron-gold size-4 shrink-0 fill-current" aria-hidden />
              {t('originals')}
            </span>
          ) : (
            <span className={cn(BADGE, 'text-sarat-black bg-white/90')}>
              {datesSoon ? (
                <>
                  <CalendarDays className="size-4 shrink-0" aria-hidden />
                  {t('datesSoon')}
                </>
              ) : experience.bookingMode === 'instant' ? (
                <>
                  <Zap className="size-4 shrink-0" aria-hidden />
                  {t('instant')}
                </>
              ) : (
                <>
                  <CalendarClock className="size-4 shrink-0" aria-hidden />
                  {t('requestMode')}
                </>
              )}
            </span>
          )}

          {/* Text over the photo. The scrim is sized from the text block
              (it starts 96px above it), so a longer title lifts the blend
              with it and the copy never sits on bare photo. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0">
            {/* Progressive blur: a light pass that fades in from the top of
                the blend, then a slightly stronger one under the footer.
                Siblings of the copy, so the text itself stays sharp. Both
                are light on purpose — the photo should still read as a
                photo behind the title. */}
            <span
              aria-hidden
              className="absolute inset-x-0 -top-24 bottom-0 mask-t-from-40% backdrop-blur-[2px]"
            />
            <span aria-hidden className="absolute inset-0 mask-t-from-50% backdrop-blur-xs" />
            {/* Warm espresso tint, mixed from palette tokens only: Honey
                Amber 900, pulled toward brown with Saffron Gold 900 and
                deepened with Sarat Black. Translucent all the way down:
                the photo shows through behind the title and place line,
                and only the footer is close to solid. */}
            <span
              aria-hidden
              className="from-honey-amber-900/85 via-honey-amber-900/50 absolute inset-x-0 -top-24 bottom-0 bg-linear-to-t via-55% to-transparent"
            />
            <span
              aria-hidden
              className="from-saffron-gold-900/40 via-saffron-gold-900/20 absolute inset-x-0 -top-24 bottom-0 bg-linear-to-t via-55% to-transparent"
            />
            <span
              aria-hidden
              className="from-sarat-black/45 absolute inset-x-0 -top-24 bottom-0 bg-linear-to-t to-transparent"
            />

            <Link
              href={href}
              className={cn(
                // No ring of its own: the card-wide ring below stands in.
                // The soft text shadow keeps the copy legible where a bright
                // photo shows through the tint.
                'text-shadow-sarat-black/40 relative flex flex-col gap-3 p-5 text-shadow-xs focus-visible:shadow-none! focus-visible:outline-none!',
                // The pager dots sit in the card's bottom edge; give them a
                // row of their own under the footer.
                photos.length > 1 && 'pb-8',
              )}
            >
              <div className="flex flex-col gap-2">
                <h3 className="font-display line-clamp-3 text-2xl leading-7 font-semibold tracking-tight text-balance">
                  {title}
                </h3>
                {/* Place truncates, duration and rating never do: the row is
                    always one line, so the dot can't dangle at a line end.
                    The rating (when the listing has reviews) sits at the
                    row's far end, under the title's last word. */}
                <div className="flex items-center gap-2 text-sm text-white/85 rtl:text-base">
                  <MapPin className="size-4 shrink-0" aria-hidden />
                  <span className="truncate">{placeName}</span>
                  <span aria-hidden>·</span>
                  <span className="shrink-0">{durationLabel}</span>
                  {ratingDisplay && (
                    <span
                      role="img"
                      className="ms-auto flex shrink-0 items-center gap-1 ps-1"
                      // L11: sighted users see the review count next to the
                      // star; the label carries it too.
                      aria-label={tr('ratingLabelWithCount', {
                        rating: experience.ratingAverage ?? 0,
                        count: experience.ratingCount,
                      })}
                    >
                      <Star
                        className="text-saffron-gold size-3.5 shrink-0 fill-current"
                        aria-hidden
                      />
                      <span className="font-medium text-white">{ratingDisplay}</span>
                      <span>({ratingCountDisplay})</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-white/25 pt-3">
                <div className="flex min-w-0 items-center gap-2">
                  {/* The host's face (initials until a portrait lands) — hosts
                      are the product. Decorative: the name follows in text. */}
                  <Avatar
                    name={hostName}
                    src={experience.hostAvatar ?? undefined}
                    size="sm"
                    className="size-6 ring-1 ring-white/40"
                    aria-hidden
                  />
                  <span className="line-clamp-2 text-sm leading-tight text-white/85 rtl:text-base rtl:leading-snug">
                    {t('withHost', { name: hostName })}
                  </span>
                </div>
                <p className="flex shrink-0 flex-col items-end">
                  <Price
                    amount={experience.priceSar}
                    locale={locale}
                    className="text-xl leading-tight font-semibold"
                  />
                  <span className="text-sm leading-tight text-white/75 rtl:text-base">
                    {t('perPerson')}
                  </span>
                </p>
              </div>
            </Link>
          </div>

          {/* Keyboard focus ring for the whole card, shown when either of
              its links takes focus. It is a stand-in element on purpose: a
              ring drawn on the text link itself makes Chrome drop the blur
              and scrim above that link, and one on the photo link would
              sit under the scrim. Same geometry as `.focus-ring-inset`;
              the transparent outline is what forced-colors mode shows. */}
          <span
            aria-hidden
            className="rounded-card inset-ring-sarat-black/55 pointer-events-none absolute inset-0 z-20 hidden ring-4 inset-ring-2 ring-white outline-2 -outline-offset-2 outline-transparent ring-inset group-has-[a:focus-visible]/card:block"
          />
        </div>
      </HoverLift>
      {actions && <div className="absolute end-3 top-3 z-20">{actions}</div>}
    </div>
  );
}
