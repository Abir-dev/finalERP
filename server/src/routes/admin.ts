import { Router } from 'express';
import { adminController } from '../controllers/adminController';
import { authenticateUser } from '../middleware/auth';
import { checkRole } from '../middleware/rbac';
import { validateAdminPasswordChange, validateAdminRegistration } from '../middleware/validation';

const router = Router();

// Route to create initial admin (no auth required)
router.post('/setup', validateAdminRegistration, adminController.createInitialAdmin);

// Protected admin routes
router.post(
  '/users',
  authenticateUser,
  checkRole('admin'),
  validateAdminRegistration,
  adminController.createUser
);

router.put(
  '/users/:userId/password',
  authenticateUser,
  checkRole('admin'),
  validateAdminPasswordChange,
  adminController.changeUserPassword
);

router.post(
  '/users/:userId/force-logout',
  authenticateUser,
  checkRole('admin'),
  adminController.forceLogoutUser
);

router.get(
  '/session-settings',
  authenticateUser,
  checkRole('admin'),
  adminController.getSessionSettings
);

router.put(
  '/session-settings',
  authenticateUser,
  checkRole('admin'),
  adminController.updateSessionSettings
);

export default router; 