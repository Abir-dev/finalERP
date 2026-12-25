import { Request, Response } from 'express';
import { prismaUserService } from '../services/prismaUserService';
import { sessionService } from '../services/sessionService';
import { redisStore } from '../config/redis';
import { UserRole } from '../utils/constants';
import logger from '../logger/logger';
import { emitEntityUpdate, notifyUser } from '../websocket/realtimeEvents';

export const adminController = {
  async createUser(req: Request, res: Response): Promise<void> {
    try {
      const { email, password, role, name } = req.body;

      // Only admin can create users
      const adminRole = req.user?.role;
      if (adminRole !== 'admin') {
        res.status(403).json({ error: 'Only admin can create users' });
        return;
      }

      const user = await prismaUserService.register(name, email, password, role as UserRole);
      res.status(201).json({
        message: 'User created successfully',
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          name: user.name
        }
      });
    } catch (error) {
      logger.error("Error:", error);
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },

  async createInitialAdmin(req: Request, res: Response): Promise<void> {
    try {
      const { email, password, name } = req.body;
      
      // Check if any user exists
      const usersExist = await prismaUserService.checkIfUsersExist();
      
      // If users exist, prevent creating initial admin
      if (usersExist) {
        res.status(403).json({ 
          error: 'Initial admin can only be created when no users exist' 
        });
        return;
      }

      const user = await prismaUserService.register(name, email, password, 'admin');
      res.status(201).json({
        message: 'Initial admin created successfully',
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          name: user.name
        }
      });
    } catch (error) {
      logger.error("Error:", error);
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },

  async changeUserPassword(req: Request, res: Response): Promise<void> {
    try {
      const adminRole = req.user?.role;
      if (adminRole !== 'admin') {
        res.status(403).json({ error: 'Only admin can change user passwords' });
        return;
      }

      const { userId } = req.params;
      const { newPassword, confirmPassword } = req.body;

      if (!userId) {
        res.status(400).json({ error: 'User ID is required' });
        return;
      }

      if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
        res.status(400).json({ error: 'New password must be at least 6 characters long' });
        return;
      }

      if (confirmPassword !== undefined && newPassword !== confirmPassword) {
        res.status(400).json({ error: 'Passwords do not match' });
        return;
      }

      const updatedUser = await prismaUserService.adminChangePassword(userId, newPassword);

      emitEntityUpdate('users', 'updated', {
        entityId: updatedUser.id,
        actorId: req.user?.id,
      });

      if (updatedUser.id !== req.user?.id) {
        await notifyUser(
          updatedUser.id,
          'system',
          'Your account password was changed by an administrator.'
        );
      }

      res.status(200).json({
        message: `Password updated successfully for ${updatedUser.name}`,
        user: updatedUser,
      });
    } catch (error) {
      logger.error("Error changing user password:", error);
      if (error instanceof Error && error.message === 'User not found') {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },

  async getSessionSettings(req: Request, res: Response): Promise<void> {
    try {
      const settings = await sessionService.getSettings();
      const store = redisStore.getStatus();
      res.status(200).json({
        ...settings,
        store,
      });
    } catch (error) {
      logger.error("Error getting admin session settings:", error);
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },

  async updateSessionSettings(req: Request, res: Response): Promise<void> {
    try {
      const { idleTimeoutSeconds, promptTimeoutSeconds } = req.body;

      const idle = Number(idleTimeoutSeconds);
      const prompt = Number(promptTimeoutSeconds);

      if (!Number.isFinite(idle) || idle < 10 || idle > 86400) {
        res.status(400).json({ error: 'idleTimeoutSeconds must be between 10 and 86400 seconds' });
        return;
      }

      if (!Number.isFinite(prompt) || prompt < 5 || prompt > 600) {
        res.status(400).json({ error: 'promptTimeoutSeconds must be between 5 and 600 seconds' });
        return;
      }

      const updated = await sessionService.updateSettings({
        idleTimeoutSeconds: idle,
        promptTimeoutSeconds: prompt,
        updatedBy: req.user?.id,
      });

      res.status(200).json({
        message: 'Session timeout settings updated',
        ...updated,
        store: redisStore.getStatus(),
      });
    } catch (error) {
      logger.error("Error updating admin session settings:", error);
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },

  async forceLogoutUser(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;
      if (!userId) {
        res.status(400).json({ error: 'User ID is required' });
        return;
      }

      const terminatedCount = await sessionService.destroyAllUserSessions(
        userId,
        'admin_force_logout'
      );

      res.status(200).json({
        message: 'User logged out successfully',
        terminatedSessions: terminatedCount,
      });
    } catch (error) {
      logger.error("Error forcing user logout:", error);
      res.status(500).json({
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },
}; 