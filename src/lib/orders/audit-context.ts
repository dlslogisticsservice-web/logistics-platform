/**
 * Audit context extraction for order status changes.
 * Used by all API routes to enrich OrderTimeline with actor/source information.
 */

import type { AppSession } from '@/lib/auth';
import type { TimelineMetadata } from '@/lib/orders/validation';

export interface AuditContext {
  actorId: string | null;
  actorType: string;
  source: string;
  organizationId: string | null;
  tenantId: string | null;
  metadata?: TimelineMetadata | null;
}

/**
 * Extract audit context from API request context.
 * Determines actor and source based on session role and endpoint.
 */
export function extractAuditContext(params: {
  session: AppSession & { user: NonNullable<AppSession['user']> };
  tenantId: string | null;
  organizationId: string | null;
  source?: string; // explicit source override (e.g., 'BULK_IMPORT', 'DRIVER_APP')
  actorType?: string; // explicit actor type override
  metadata?: TimelineMetadata | null;
}): AuditContext {
  const { session, tenantId, organizationId, source, actorType, metadata } = params;

  // Determine actor ID from session (userId)
  const actorId = session.user?.id || 'SYSTEM';

  // Determine actor type from session role if not explicitly provided
  let resolvedActorType = actorType;
  if (!resolvedActorType) {
    const role = session.user?.role || 'UNKNOWN';
    switch (role) {
      case 'SUPER_ADMIN':
        resolvedActorType = 'ADMIN';
        break;
      case 'ADMIN':
        resolvedActorType = 'ADMIN';
        break;
      case 'DISPATCHER':
        resolvedActorType = 'DISPATCHER';
        break;
      case 'DRIVER':
        resolvedActorType = 'DRIVER';
        break;
      case 'MERCHANT':
        resolvedActorType = 'MERCHANT';
        break;
      default:
        resolvedActorType = 'SYSTEM';
    }
  }

  // Use provided source or default to API
  const resolvedSource = source || 'API';

  return {
    actorId,
    actorType: resolvedActorType,
    source: resolvedSource,
    organizationId,
    tenantId,
    metadata,
  };
}

/**
 * Extract audit context for system/background processes (no session).
 * Used by jobs, webhooks, etc.
 */
export function extractSystemAuditContext(params: {
  organizationId: string | null;
  tenantId: string | null;
  source: string; // SYSTEM | WEBHOOK | AUTO_DISPATCH | BULK_IMPORT | etc.
  actorId?: string; // optional: job ID, webhook ID, etc.
  metadata?: TimelineMetadata | null;
}): AuditContext {
  const { organizationId, tenantId, source, actorId, metadata } = params;

  return {
    actorId: actorId || 'SYSTEM',
    actorType: 'SYSTEM',
    source,
    organizationId,
    tenantId,
    metadata,
  };
}
