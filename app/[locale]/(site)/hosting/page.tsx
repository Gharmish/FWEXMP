import type { Metadata } from 'next';
import { ArrowRight, ChevronDown, MessageCircle } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, routing, ogAlternateLocaleFor, ogLocaleFor } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/motion';
import { JsonLd } from '@/components/seo/json-ld';
import { getPlatformSettings } from '@/lib/platform-settings';
import { SITE_URL } from '@/lib/site';
import { trackPageView, utmFromSearchParams } from '@/features/analytics/capture';
import { HOSTING_FAQ_KEYS, hostingFaqValues } from '@/features/hosting/faq';
import { hostingCommissionValues } from '@/features/hosting/commission';
import { supportWhatsappE164 } from '@/lib/env';
import { whatsappLink } from '@/lib/whatsapp';

/**
 * Public, indexable host-recruitment landing page. Unlike `/host/apply`
 * (the auth-gated application form, `noindex`), this page is the crawlable
 * marketing surface: who can host, how the partnership works, what applying
 * involves, what documents to prepare, payouts, liability, and an FAQ. It
 * closes with a CTA into the gated form.
 */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'hosting' });
  const title = t('meta.title');
  const description = t('meta.description');
  return {
    title,
    description,
    alternates: {
      canonical: `${SITE_URL}/${locale}/hosting`,
      languages: {
        ...Object.fromEntries(routing.locales.map((l) => [l, `${SITE_URL}/${l}/hosting`])),
        // Arabic-first market: unmatched languages get the Arabic variant.
        'x-default': `${SITE_URL}/ar/hosting`,
      },
    },
    // Without an explicit openGraph block, Next's shallow metadata merge
    // keeps the root layout's generic brand og:title/og:description, so a
    // shared /hosting link read like a plain brand share. Declaring the
    // block replaces the parent's resolved openGraph WHOLESALE — including
    // the [locale]-level opengraph-image file convention — so the brand
    // card must be re-attached explicitly here.
    openGraph: {
      title,
      description,
      url: `${SITE_URL}/${locale}/hosting`,
      type: 'website',
      locale: ogLocaleFor(locale),
      alternateLocale: ogAlternateLocaleFor(locale),
      images: [{ url: `${SITE_URL}/${locale}/opengraph-image`, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [`${SITE_URL}/${locale}/opengraph-image`],
    },
  };
}

export default async function HostingPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await trackPageView({ path: '/hosting', locale, utm: utmFromSearchParams(await searchParams) });

  const [t, tFaq, settings] = await Promise.all([
    getTranslations('hosting'),
    getTranslations('helpFaq'),
    getPlatformSettings(),
  ]);
  // Every argument the FAQ items and the stages copy interpolate — pinned to
  // the catalogs by features/hosting/faq.test.ts.
  const faqValues = hostingFaqValues(settings);

  // A would-be host can ask first instead of filing the form cold: the
  // link opens the support line, where the agent's recruiter side picks
  // the conversation up. Null (and the button falls back to "Browse
  // experiences") when no support number is configured.
  const supportNumber = supportWhatsappE164();
  const whatsappHref = supportNumber ? whatsappLink(supportNumber, t('whatsappPrefill')) : null;

  const eyebrowClassName = cn('text-sarat-black-600 text-eyebrow');
  const darkEyebrowClassName = cn('text-saffron-gold-800 text-eyebrow');

  const stageKeys = ['apply', 'review', 'build', 'earn'] as const;
  const audienceKeys = ['individuals', 'companies'] as const;
  const pillarKeys = ['photography', 'training', 'distribution'] as const;
  const documentKeys = ['identity', 'licence', 'vat', 'iban'] as const;

  // Same strings as the visible FAQ so rich results can't drift from copy.
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: HOSTING_FAQ_KEYS.map((key) => ({
      '@type': 'Question',
      name: tFaq(`items.${key}.q`, faqValues),
      acceptedAnswer: {
        '@type': 'Answer',
        text: tFaq(`items.${key}.a`, faqValues),
      },
    })),
  };

  return (
    <>
      <JsonLd data={faqJsonLd} />
      <div className="flex flex-col">
        {/* Hero */}
        <section className="mx-auto w-full max-w-3xl px-6 pt-20 pb-16 sm:pt-24">
          <FadeIn className="flex flex-col gap-6">
            <p className={eyebrowClassName}>{t('hero.eyebrow')}</p>
            <h1 className="text-h1-lg">{t('hero.title')}</h1>
            <p className="text-sarat-black-600 max-w-2xl text-lg leading-relaxed">
              {t('hero.intro')}
            </p>
            <p className="text-sarat-black-600 max-w-2xl text-sm leading-relaxed">
              {t('hero.meta')}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Link
                href="/host/apply"
                className={cn(buttonVariants({ variant: 'primary', size: 'lg' }))}
              >
                {t('hero.primaryCta')}
              </Link>
              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'gap-2')}
                >
                  <MessageCircle className="size-5 shrink-0" aria-hidden />
                  {t('hero.whatsappCta')}
                </a>
              ) : (
                <Link
                  href="/experiences"
                  className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }))}
                >
                  {t('hero.secondaryCta')}
                </Link>
              )}
            </div>
          </FadeIn>
        </section>

        {/* Who can host */}
        <section className="mx-auto w-full max-w-3xl px-6 py-16">
          <div className="border-sarat-black/12 flex flex-col gap-6 border-t pt-12">
            <h2 className="text-h2-responsive">{t('audience.heading')}</h2>
            <p className="text-sarat-black-600 max-w-2xl text-base leading-relaxed">
              {t('audience.intro')}
            </p>
            <div className="mt-2 grid gap-6 sm:grid-cols-2">
              {audienceKeys.map((key) => (
                <div
                  key={key}
                  className="border-sarat-black/12 rounded-card flex flex-col gap-2 border p-6"
                >
                  <h3 className="text-base font-medium">{t(`audience.${key}.title`)}</h3>
                  <p className="text-sarat-black-600 text-sm leading-relaxed">
                    {t(`audience.${key}.body`)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How the partnership works */}
        <section className="mx-auto w-full max-w-3xl px-6 py-16">
          <div className="border-sarat-black/12 flex flex-col gap-6 border-t pt-12">
            <h2 className="text-h2-responsive">{t('partnership.heading')}</h2>
            <p className="text-sarat-black-600 max-w-2xl text-base leading-relaxed">
              {t('partnership.intro')}
            </p>
            <dl className="mt-2 grid gap-x-8 gap-y-6 sm:grid-cols-3">
              {pillarKeys.map((key) => (
                <div key={key} className="flex flex-col gap-2">
                  <dt className="text-base font-medium">{t(`partnership.${key}.title`)}</dt>
                  <dd className="text-sarat-black-600 text-sm leading-relaxed">
                    {t(`partnership.${key}.body`)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* How applying works — numbered stages */}
        <section className="mx-auto w-full max-w-3xl px-6 py-16">
          <div className="border-sarat-black/12 flex flex-col gap-6 border-t pt-12">
            <h2 className="text-h2-responsive">{t('stages.heading')}</h2>
            <ol className="flex list-none flex-col gap-6">
              {stageKeys.map((key, i) => (
                <li key={key} className="flex items-start gap-4">
                  <span
                    className="border-sarat-black/12 text-sarat-black flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-medium"
                    aria-hidden
                  >
                    {i + 1}
                  </span>
                  <div className="flex flex-col gap-1 pt-1">
                    <h3 className="text-base font-medium">{t(`stages.${key}.title`)}</h3>
                    <p className="text-sarat-black-600 text-sm leading-relaxed">
                      {t(`stages.${key}.body`, faqValues)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* What you'll need — documents */}
        <section className="mx-auto w-full max-w-3xl px-6 py-16">
          <div className="border-sarat-black/12 flex flex-col gap-6 border-t pt-12">
            <h2 className="text-h2-responsive">{t('documents.heading')}</h2>
            <p className="text-sarat-black-600 max-w-2xl text-base leading-relaxed">
              {t('documents.intro')}
            </p>
            <ul className="mt-2 flex flex-col gap-4">
              {documentKeys.map((key) => (
                <li key={key} className="border-sarat-black/12 flex flex-col gap-1 border-b pb-4">
                  <span className="text-base font-medium">{t(`documents.${key}.title`)}</span>
                  <span className="text-sarat-black-600 text-sm leading-relaxed">
                    {t(`documents.${key}.body`)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-sarat-black-600 max-w-2xl text-sm leading-relaxed">
              {t('documents.privacy')}
            </p>
          </div>
        </section>

        {/* Payouts & liability */}
        <section className="mx-auto w-full max-w-3xl px-6 py-16">
          <div className="border-sarat-black/12 flex flex-col gap-6 border-t pt-12">
            <h2 className="text-h2-responsive">{t('payout.heading')}</h2>
            <div className="text-sarat-black-600 flex flex-col gap-3 text-base leading-relaxed">
              <p>
                {t('payout.revenueShare', hostingCommissionValues(settings.defaultCommissionBps))}
              </p>
              <p>{t('payout.payouts')}</p>
              <p>{t('payout.liability')}</p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto w-full max-w-3xl px-6 py-16">
          <div className="border-sarat-black/12 flex flex-col gap-6 border-t pt-12">
            <h2 className="text-h2-responsive">{t('faq.heading')}</h2>
            <div className="border-sarat-black/12 flex flex-col border-t">
              {HOSTING_FAQ_KEYS.map((key) => (
                <details key={key} className="border-sarat-black/12 group border-b">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-6 text-lg font-medium [&::-webkit-details-marker]:hidden">
                    {tFaq(`items.${key}.q`, faqValues)}
                    <ChevronDown
                      className="text-sarat-black-600 size-5 shrink-0 transition-transform duration-200 group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <p className="text-sarat-black-600 pb-6 text-base leading-relaxed">
                    {tFaq(`items.${key}.a`, faqValues)}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA band — Originals treatment, pointed at hosts. */}
        <section className="bg-sarat-black text-white">
          <FadeIn className="mx-auto flex w-full max-w-3xl flex-col items-start gap-6 px-6 py-20">
            <p className={darkEyebrowClassName}>{t('cta.eyebrow')}</p>
            <h2 className="text-h2-xl max-w-2xl text-balance">{t('cta.title')}</h2>
            <p className="max-w-xl text-lg leading-relaxed text-white/70">{t('cta.body')}</p>
            <Link
              href="/host/apply"
              className={cn(buttonVariants({ variant: 'premium', size: 'lg' }), 'mt-2 gap-2')}
            >
              {t('cta.button')}
              <ArrowRight className="size-5 shrink-0 rtl:rotate-180" aria-hidden />
            </Link>
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-white/70 underline-offset-4 transition-opacity duration-200 hover:underline hover:opacity-80"
              >
                <MessageCircle className="size-4 shrink-0" aria-hidden />
                {t('cta.whatsappLink')}
              </a>
            )}
          </FadeIn>
        </section>
      </div>
    </>
  );
}
