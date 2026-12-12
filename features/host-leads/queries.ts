import 'server-only';

import { desc, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { conversations, hostLeads } from '@/db/schema';
import { reportError } from '@/lib/log';
import { adminGuard } from '@/features/admin/guard';
import type { AdminHostLeadRow } from '@/features/host-leads/types';

/**
 * Admin read for the prospective-host pipeline (`/admin/host-leads`).
 * Gated like every admin query; null = no database configured, so the
 * page shows the explicit notice instead of an empty pipeline.
 */

export const HOST_LEADS_LIST_LIMIT = 300;

export async function listHostLeadsForAdmin(): Promise<readonly AdminHostLeadRow[] | null> {
  const guard = await adminGuard();
  if (guard?.reason === 'no_db') return null;
  if (guard) return [];
  try {
    const rows = await db
      .select({
        id: hostLeads.id,
        stage: hostLeads.stage,
        name: hostLeads.name,
        city: hostLeads.city,
        activity: hostLeads.activity,
        identityType: hostLeads.identityType,
        notes: hostLeads.notes,
        applicationId: hostLeads.applicationId,
        createdAt: hostLeads.createdAt,
        updatedAt: hostLeads.updatedAt,
        conversationId: conversations.id,
        address: conversations.address,
        profileName: conversations.profileName,
        locale: conversations.locale,
        lastInboundAt: conversations.lastInboundAt,
      })
      .from(hostLeads)
      .innerJoin(conversations, eq(conversations.id, hostLeads.conversationId))
      .orderBy(desc(hostLeads.updatedAt))
      .limit(HOST_LEADS_LIST_LIMIT);
    return rows.map((r) => ({
      ...r,
      lastInboundAt: r.lastInboundAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  } catch (error) {
    // Rethrow: an empty list on error would read as "no leads"; the
    // admin error boundary owns failures (2026-09 UX audit P1-7).
    reportError(error, { surface: 'host-leads:list' });
    throw error;
  }
}
