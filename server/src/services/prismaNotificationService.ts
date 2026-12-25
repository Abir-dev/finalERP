import prisma from '../config/prisma';
import { Prisma } from '@prisma/client';
import logger from '../logger/logger';
import { wsManager } from '../websocket/wsServer';

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  avatar: true,
};

export const prismaNotificationService = {
  async createNotification(data: Prisma.NotificationUncheckedCreateInput) {
    try {
      // Ensure target user exists so non-user IDs (e.g. Client.id) don't crash callers with FK errors
      const targetUser = await prisma.user.findUnique({
        where: { id: data.to },
        select: { id: true },
      });

      if (!targetUser) {
        logger.warn(`Skipping notification creation: target user ${data.to} does not exist`);
        return null;
      }

      const notification = await prisma.notification.create({
        data,
        include: {
          user: { select: SAFE_USER_SELECT },
        },
      });

      wsManager.sendToUser(notification.to, {
        type: 'notification:new',
        payload: notification,
      });

      return notification;
    } catch (error) {
      logger.error('Failed to create/push notification:', error);
      return null;
    }
  },

  async getNotifications(filter: any = {}) {
    return prisma.notification.findMany({
      where: filter,
      include: {
        user: { select: SAFE_USER_SELECT },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  },

  async markAsRead(id: string, userId?: string) {
    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }
    if (userId && existing.to !== userId) {
      return null;
    }

    const updated = await prisma.notification.update({
      where: { id },
      data: { read: true },
    });

    wsManager.sendToUser(updated.to, {
      type: 'notification:read',
      payload: { id: updated.id },
    });

    return updated;
  },

  async markAllAsRead(userId: string) {
    const result = await prisma.notification.updateMany({
      where: { to: userId, read: false },
      data: { read: true },
    });

    wsManager.sendToUser(userId, {
      type: 'notification:read_all',
      payload: { count: result.count },
    });

    return result;
  },

  async deleteNotification(id: string, userId?: string) {
    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }
    if (userId && existing.to !== userId) {
      return null;
    }

    await prisma.notification.delete({ where: { id } });

    wsManager.sendToUser(existing.to, {
      type: 'notification:deleted',
      payload: { id },
    });

    return existing;
  },

  // Message management
  async sendMessage(data: Prisma.MessageUncheckedCreateInput) {
    const message = await prisma.message.create({
      data,
      include: {
        sender: { select: SAFE_USER_SELECT },
        receiver: { select: SAFE_USER_SELECT },
      },
    });

    wsManager.sendToUsers([message.to, message.from], {
      type: 'message:new',
      payload: message,
    });

    return message;
  },

  async getMessages(filter: any = {}) {
    return prisma.message.findMany({
      where: filter,
      include: {
        sender: { select: SAFE_USER_SELECT },
        receiver: { select: SAFE_USER_SELECT },
      },
      orderBy: { createdAt: 'desc' },
    });
  },
};
