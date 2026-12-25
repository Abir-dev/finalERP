import { Router } from 'express';
import { authController } from '../controllers/authController';
import { authenticateUser } from '../middleware/auth';
import { validateUserUpdate } from '../middleware/validation';

const router = Router();

router.post('/register', authController.register as any);
router.post('/login', authController.login as any);
router.post('/logout', authController.logout as any);
router.post('/heartbeat', authenticateUser as any, authController.heartbeat as any);
router.get('/session-settings', authenticateUser as any, authController.getSessionSettings as any);
router.get('/session-status', authenticateUser as any, authController.getSessionStatus as any);
router.get('/profile', authenticateUser as any, authController.getProfile as any);
router.patch('/profile', authenticateUser as any, validateUserUpdate, authController.updateProfile as any);
router.post('/change-password', authenticateUser as any, authController.changePassword as any);

export default router; 