import type { Metadata } from 'next';
import { ArrowLeft, UserSearch } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { formatDate } from '@/lib/format';
import { HOST_LEADS_LIST_LIMIT, listHostLeadsForAdmin } from '@/features/host-leads/queries';
import type { AdminHostLeadRow, HostLeadStage } from '@/features/host-leads/types';

/**
 * Prospective-host pipeline (2026-12 host recruiter). Read-only: the
 * support agent's recruiter side saves a lead as it learns about someone
 * who asked about hosting on WhatsApp; this page is where the team sees
 * them and steps into the conversation.
 */

const DATE_TIME: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
};

const STAGE_TONE: Record<HostLeadStage, string> = {
  new: 'bg-info-surface text-info',
  qualified: 'bg-pending-surface text-pending',
  applying: 'bg-pending-surface text-pending',
  submitted: 'bg-info-surface text-info',
  approved: 'bg-success-surface text-success',
  lost: 'bg-mist-deep text-sarat-black-600',
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'admin.meta' });
  return { title: t('hostLeadsTitle'), robots: { index: false, follow: false } };
}

export default async function AdminHostLeadsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = locale as Locale;

  const [t, rows] = await Promise.all([getTranslations('admin'), listHostLeadsForAdmin()]);
  const eyebrowClassName = cn('text-sarat-black-600 text-eyebrow');
  const linkClassName =
    'text-sarat-black inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 transition-opacity duration-200 hover:underline hover:opacity-60';

  const renderRow = (row: AdminHostLeadRow) => (
    <li key={row.id} className="border-sarat-black/12 rounded-card flex flex-col gap-3 border p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sarat-black text-base font-medium" dir="auto">
          {row.name ?? row.profileName ?? t('hostLeads.unknownName')}
        </span>
        <span className="text-sarat-black-600 font-mono text-[13px]" dir="ltr">
          {row.address}
        </span>
        <Badge className={STAGE_TONE[row.stage]}>{t(`hostLeads.stage.${row.stage}`)}</Badge>
        {row.identityType && (
          <Badge className="bg-mist-deep text-sarat-black-600">
            {t(`hostLeads.type.${row.identityType}`)}
          </Badge>
        )}
      </div>
      <p className="text-sarat-black text-base leading-relaxed" dir="auto">
        {row.activity ?? t('hostLeads.activityUnknown')}
        <span className="text-sarat-black-600"> · {row.city ?? t('hostLeads.cityUnknown')}</span>
      </p>
      {row.notes && (
        <p className="text-sarat-black-600 text-sm leading-relaxed" dir="auto">
          <span className="font-medium">{t('hostLeads.notesLabel')}: </span>
          {row.notes}
        </p>
      )}
      <p className="text-sarat-black-600 text-[13px]">
        {row.lastInboundAt
          ? t('hostLeads.lastInbound', {
              date: formatDate(new Date(row.lastInboundAt), loc, 'gregory', DATE_TIME),
            })
          : t('hostLeads.firstSeen', {
              date: formatDate(new Date(row.createdAt), loc, 'gregory', DATE_TIME),
            })}
      </p>
      <div className="flex flex-wrap items-center gap-6">
        <Link href={`/admin/support/${row.conversationId}`} className={linkClassName}>
          {t('hostLeads.openConversation')}
        </Link>
        {row.applicationId && (
          <Link href={`/admin/host-applications/${row.applicationId}`} className={linkClassName}>
            {t('hostLeads.openApplication')}
          </Link>
        )}
      </div>
    </li>
  );

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-col gap-4">
        <Link
          href="/admin"
          className="text-sarat-black-600 inline-flex min-h-11 items-center gap-2 self-start text-sm font-medium transition-opacity duration-200 hover:opacity-60"
        >
          <ArrowLeft className="size-4 shrink-0 rtl:rotate-180" aria-hidden />
          {t('backToAdmin')}
        </Link>
        <p className={eyebrowClassName}>{t('hostLeads.eyebrow')}</p>
        <h1 className="text-h1">{t('hostLeads.title')}</h1>
        <p className="text-sarat-black-600 max-w-2xl text-base leading-relaxed">
          {t('hostLeads.intro')}
        </p>
      </div>

      {rows === null ? (
        <div className="border-sarat-black/12 rounded-card flex flex-col items-start gap-4 border p-12">
          <p className={eyebrowClassName}>{t('noDb.eyebrow')}</p>
          <h2 className="text-h2">{t('noDb.title')}</h2>
          <p className="text-sarat-black-600 max-w-xl text-base">{t('noDb.description')}</p>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={UserSearch}
          eyebrow={t('hostLeads.empty.eyebrow')}
          title={t('hostLeads.empty.title')}
          description={t('hostLeads.empty.description')}
        />
      ) : (
        <section className="flex flex-col gap-4">
          <p className="text-sarat-black-600 text-sm tabular-nums">
            {t('hostLeads.countLabel', { count: rows.length })}
          </p>
          <ul className="flex flex-col gap-4">{rows.map(renderRow)}</ul>
          {rows.length >= HOST_LEADS_LIST_LIMIT && (
            <p className="text-sarat-black-600 text-sm">
              {t('hostLeads.limitNote', { count: HOST_LEADS_LIST_LIMIT })}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
