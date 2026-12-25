import { Request, Response } from 'express';
import { prismaNotificationService } from '../services/prismaNotificationService';
import logger from '../logger/logger';

export const notificationController = {
  async createNotification(req: Request, res: Response) {
    try {
      const notification = await prismaNotificationService.createNotification(req.body);
      if (!notification) {
        return res.status(404).json({ message: 'Target user not found or notification failed' });
      }
      res.status(201).json(notification);
    } catch (error) {
      logger.error("Error:", error);
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },

  async listNotifications(req: Request, res: Response) {
    try {
      const notifications = await prismaNotificationService.getNotifications({ to: req.user?.id });
      res.json(notifications);
    } catch (error) {
      logger.error("Error:", error);
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },

  async markAsRead(req: Request, res: Response) {
    try {
      const notification = await prismaNotificationService.markAsRead(req.params.id, req.user?.id);
      if (!notification) {
        return res.status(404).json({ message: 'Notification not found' });
      }
      res.json(notification);
    } catch (error) {
      logger.error("Error:", error);
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },

  async markAllAsRead(req: Request, res: Response) {
    try {
      if (!req.user?.id) {
        return res.status(401).json({ message: 'Unauthorized' });
      }
      const result = await prismaNotificationService.markAllAsRead(req.user.id);
      res.json({ updatedCount: result.count });
    } catch (error) {
      logger.error("Error:", error);
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },

  async deleteNotification(req: Request, res: Response) {
    try {
      const deleted = await prismaNotificationService.deleteNotification(req.params.id, req.user?.id);
      if (!deleted) {
        return res.status(404).json({ message: 'Notification not found' });
      }
      res.status(204).send();
    } catch (error) {
      logger.error("Error:", error);
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },

  // Message endpoints
  async sendMessage(req: Request, res: Response) {
    try {
      const message = await prismaNotificationService.sendMessage(req.body);
      res.status(201).json(message);
    } catch (error) {
      logger.error("Error:", error);
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },

  async listMessages(req: Request, res: Response) {
    try {
      const messages = await prismaNotificationService.getMessages({
        OR: [{ to: req.user?.id }, { from: req.user?.id }],
      });
      res.json(messages);
    } catch (error) {
      logger.error("Error:", error);
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },
};
