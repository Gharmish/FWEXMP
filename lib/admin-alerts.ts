import { escapeHtml } from '@/lib/html';
import 'server-only';

import { and, eq, gte, sql } from 'drizzle-orm';
import { hasEmail, serverEnv } from '@/lib/env';
import { sendEmail } from '@/lib/email';
import { dispatchNotification } from '@/lib/notifications/dispatch';
import { whatsappPayload } from '@/lib/notifications/whatsapp';
import { SITE_URL } from '@/lib/site';
import { reportError } from '@/lib/log';
import { db } from '@/lib/db';
import { adminAlerts } from '@/db/schema';

/**
 * Operational alerts to the team inbox (`ADMIN_ALERT_EMAIL`). These are
 * the events an operator must hear about without polling the admin
 * panel: work arriving (applications, disputes), money owed (refund
 * fallbacks), and infrastructure trouble (settlement anomalies, cron
 * failures). Internal-only — plain English, no translation layer.
 *
 * Best-effort like every sender: never throws, silent no-op until both
 * Resend and the alert inbox are configured.
 */

export type { AdminAlertKind } from '@/db/schema';
import type { AdminAlertKind } from '@/db/schema';

const SUBJECTS: Record<AdminAlertKind, string> = {
  host_application_submitted: 'New host application',
  dispute_opened: 'New dispute opened',
  refund_due: 'Refund owed — manual reversal required',
  payout_clawback: 'Refund after payout — host clawback recorded',
  settle_anomaly: 'Payment settlement anomaly',
  settle_stuck: 'Payments stuck in processing for over 24h',
  cron_failed: 'Scheduled job failed',
  cron_stale: 'Maintenance cron has stopped running',
  vat_stamp_missing: 'VAT integrity — settled payments without a VAT stamp',
  vat_threshold: 'VAT registration threshold approaching',
  negative_take: 'Bookings settled at a negative platform take',
  guest_whatsapp_inbound: 'New WhatsApp message from a guest',
  support_ticket_opened: 'Support ticket opened',
  support_ticket_sla_breached: 'Support ticket past its SLA',
  config_missing: 'Production configuration is missing required secrets',
  support_daily_report: 'Daily support report',
  payment_ledger_anomaly: 'Money moved but the record did not — check before acting',
  host_lead_new: 'New prospective host on WhatsApp',
};

/** Amounts arrive as bare integers under `…Sar` keys; label the unit. */
function formatDetail(key: string, value: string | number): string {
  return typeof value === 'number' && /sar$/i.test(key) ? `SAR ${value}` : String(value);
}

export interface NotifyAdminOptions {
  /**
   * Collapse repeats (2026-09 engineering audit OPS-02): while an alert of
   * the same `kind` carrying this fingerprint was persisted within
   * `quietWindowMs`, the new alert is still recorded (with
   * `suppressed: 'quiet-window'` in its detail) but the email and WhatsApp
   * rails stay silent. Use it for alerts an OUTSIDER can trigger — e.g. a
   * webhook body that fails authentication — so a script cannot bury real
   * alerts under thousands of identical pages or burn provider spend.
   */
  fingerprint?: string;
  quietWindowMs?: number;
  /**
   * Whether a repeat inside the quiet window is still written to
   * `admin_alerts` (default true — the row is the history an operator
   * reads). Set false for alerts an UNAUTHENTICATED caller can raise at
   * will (the HyperPay webhook's failed-decrypt path): there, every
   * suppressed repeat is a database write and an inbox row a stranger
   * controls, so only the paged alert per window is kept and the rest
   * are logged (2026-10-17 scan, SECURITY-02).
   */
  persistSuppressed?: boolean;
}

export async function notifyAdmin(
  kind: AdminAlertKind,
  detail: Record<string, string | number | null | undefined>,
  options: NotifyAdminOptions = {},
): Promise<void> {
  const fingerprint = options.fingerprint ?? null;
  const quietWindowMs = options.quietWindowMs ?? 0;
  let suppressed = false;
  if (fingerprint && quietWindowMs > 0 && serverEnv.DATABASE_URL) {
    try {
      const since = new Date(Date.now() - quietWindowMs);
      const recent = await db
        .select({ id: adminAlerts.id })
        .from(adminAlerts)
        .where(
          and(
            eq(adminAlerts.kind, kind),
            gte(adminAlerts.createdAt, since),
            sql`${adminAlerts.detail}->>'fingerprint' = ${fingerprint}`,
            // Only a PAGED alert opens a window. A suppressed row also
            // carries the fingerprint; counting it let every hourly repeat
            // extend the silence indefinitely, so an outage lasting days
            // paged exactly once (third-round verification R2).
            sql`${adminAlerts.detail}->>'suppressed' is null`,
          ),
        )
        .limit(1);
      suppressed = recent.length > 0;
    } catch (error) {
      // Fail OPEN: a broken quiet-window lookup must never silence a real alert.
      reportError(error, { surface: 'admin-alerts:quiet-window', kind });
    }
  }
  const persisted = fingerprint
    ? { ...detail, fingerprint, ...(suppressed ? { suppressed: 'quiet-window' } : {}) }
    : detail;
  if (suppressed && options.persistSuppressed === false) return;

  // Persist first (2026-08-21): the rails below are fire-and-forget, so
  // this row is the only record that an alert ever happened — what the
  // admin acknowledges later and what SLA sweeps check. Best-effort.
  let alertId: string | null = null;
  try {
    if (serverEnv.DATABASE_URL) {
      const ticketId = typeof detail.ticketId === 'string' ? detail.ticketId : null;
      const [row] = await db
        .insert(adminAlerts)
        .values({ kind, subject: SUBJECTS[kind], detail: persisted, ticketId })
        .returning({ id: adminAlerts.id });
      alertId = row?.id ?? null;
    }
  } catch (error) {
    reportError(error, { surface: 'admin-alerts:persist', kind });
  }
  if (suppressed) return;

  // Two independent rails, each best-effort (2026-08-02 ops audit P0-7).
  // Email alone meant every operational alert rode Resend — the vendor
  // whose outage is itself one of the alerts. Each rail is inert until
  // its own config exists, and a failure on one never blocks the other.
  try {
    if (hasEmail() && serverEnv.ADMIN_ALERT_EMAIL) {
      const rows = Object.entries(detail).filter(
        (entry): entry is [string, string | number] => entry[1] != null && entry[1] !== '',
      );
      // Actionable destination: booking-shaped alerts land on the bookings
      // queue; everything else on the dashboard. Saves the operator a
      // UUID-paste round-trip.
      // A conversation is the place to reply, so it wins for every kind
      // (same order as the WhatsApp rail below).
      const adminUrl =
        typeof detail.conversationId === 'string'
          ? `${SITE_URL}/en/admin/support/${detail.conversationId}`
          : kind === 'guest_whatsapp_inbound' && typeof detail.from === 'string'
            ? `${SITE_URL}/en/admin/guests?q=${encodeURIComponent(detail.from)}`
            : kind.startsWith('support_ticket')
              ? `${SITE_URL}/en/admin/support`
              : 'bookingId' in detail || 'reference' in detail
                ? `${SITE_URL}/en/admin/bookings`
                : `${SITE_URL}/en/admin`;
      const subject = `[Gharmish admin] ${SUBJECTS[kind]}`;
      const text = [
        SUBJECTS[kind],
        ...rows.map(([k, v]) => `${k}: ${formatDetail(k, v)}`),
        '',
        adminUrl,
      ].join('\n');
      const html = [
        `<p><strong>${escapeHtml(SUBJECTS[kind])}</strong></p>`,
        '<ul>',
        ...rows.map(([k, v]) => `<li>${escapeHtml(k)}: ${escapeHtml(formatDetail(k, v))}</li>`),
        '</ul>',
        `<p><a href="${escapeHtml(adminUrl)}">Open the admin panel</a></p>`,
      ].join('');

      await sendEmail({ to: serverEnv.ADMIN_ALERT_EMAIL, subject, html, text });
    }
  } catch (error) {
    reportError(error, { surface: 'admin-alerts', kind });
  }

  try {
    // WhatsApp rail (`ADMIN_ALERT_WHATSAPP`): the registry's `admin_alert`
    // template through the dispatcher, so it is ledgered, deduped per
    // persisted alert row, and status-tracked like every other send.
    // The summary line is built from safe keys only — never detail rows
    // that could carry PII or secrets.
    const phone = serverEnv.ADMIN_ALERT_WHATSAPP;
    if (phone) {
      const summary = [
        detail.ticket,
        detail.reference,
        detail.priority,
        detail.category,
        detail.job,
      ]
        .filter((v): v is string | number => v != null && v !== '')
        .map(String)
        .join(' · ');
      await dispatchNotification({
        type: 'admin_alert',
        dedupeKey: alertId ? `admin_alert:${alertId}` : undefined,
        recipient: { kind: 'admin', phone, locale: 'en' },
        whatsapp: whatsappPayload('admin_alert', 'en', {
          subject: SUBJECTS[kind],
          summary: summary || kind,
          adminPath:
            typeof detail.conversationId === 'string'
              ? `en/admin/support/${detail.conversationId}`
              : kind.startsWith('support_ticket')
                ? 'en/admin/support'
                : 'en/admin',
        }),
      });
    }
  } catch (error) {
    reportError(error, { surface: 'admin-alerts:whatsapp', kind });
  }
}
