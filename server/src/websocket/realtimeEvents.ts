import prisma from '../config/prisma';
import logger from '../logger/logger';
import { prismaNotificationService } from '../services/prismaNotificationService';
import { wsManager } from './wsServer';

export type RealtimeModule =
  | 'projects'
  | 'tasks'
  | 'non-billables'
  | 'material-requests'
  | 'material-indane'
  | 'material-transfers'
  | 'inventory'
  | 'warehouse'
  | 'purchase-orders'
  | 'grn'
  | 'client-bills'
  | 'invoices'
  | 'payments'
  | 'issue-reports'
  | 'designs'
  | 'tenders'
  | 'bids'
  | 'vehicles'
  | 'progress-reports'
  | 'store-staff'
  | 'events'
  | 'users';

export type RealtimeAction =
  | 'created'
  | 'updated'
  | 'deleted'
  | 'approved'
  | 'rejected'
  | 'completed'
  | 'status_changed'
  | 'assigned'
  | 'low_stock';

export interface EntityUpdatePayload {
  module: RealtimeModule;
  action: RealtimeAction;
  entityId?: string;
  data?: any;
  actorId?: string;
}

/**
 * Broadcast an entity update event over WebSockets so open UI views can refresh in real time.
 */
export function emitEntityUpdate(
  module: RealtimeModule,
  action: RealtimeAction,
  options?: {
    entityId?: string;
    data?: any;
    actorId?: string;
    targetRoles?: string[];
    targetUserIds?: string[];
  }
): void {
  try {
    const message = {
      type: 'entity:updated',
      payload: {
        module,
        action,
        entityId: options?.entityId,
        data: options?.data,
        actorId: options?.actorId,
      } satisfies EntityUpdatePayload,
    };

    if (options?.targetUserIds && options.targetUserIds.length > 0) {
      wsManager.sendToUsers(options.targetUserIds, message);
      return;
    }

    if (options?.targetRoles && options.targetRoles.length > 0) {
      wsManager.sendToRole(options.targetRoles, message);
      return;
    }

    wsManager.broadcast(message);
  } catch (error) {
    logger.warn('Failed to emit realtime entity update:', error);
  }
}

/**
 * Create persistent notifications for all users matching any of the given roles and push them in real time.
 * Never throws so primary business requests never fail due to notification delivery.
 */
export async function notifyRoles(
  roles: string[],
  type: string,
  message: string,
  excludeUserId?: string
): Promise<void> {
  try {
    const prismaRoles = roles.map((r) => r.replace(/-/g, '_')) as any[];
    const users = await prisma.user.findMany({
      where: {
        role: { in: prismaRoles },
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
      select: { id: true },
    });

    await Promise.allSettled(
      users.map((user) =>
        prismaNotificationService.createNotification({
          to: user.id,
          type,
          message,
        })
      )
    );
  } catch (error) {
    logger.warn(`Failed to notify roles [${roles.join(', ')}]:`, error);
  }
}

/**
 * Safely create a notification for a specific user (and push via WebSocket).
 * Swallows errors if the target user does not exist.
 */
export async function notifyUser(
  userId: string | null | undefined,
  type: string,
  message: string
): Promise<void> {
  if (!userId) return;
  try {
    await prismaNotificationService.createNotification({
      to: userId,
      type,
      message,
    });
  } catch (error) {
    logger.warn(`Failed to notify user ${userId}:`, error);
  }
}
