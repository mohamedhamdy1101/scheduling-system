import { Router } from 'express';
import { login, register, getCurrentUser } from '../controllers/authController';
import { authenticate, requireSuperAdmin } from '../middleware/auth';
import { requireSuperAdmin as requireSuperAdminRBAC } from '../middleware/rbac';

const router = Router();

router.post('/login', login);
router.post('/register', authenticate, requireSuperAdminRBAC, register);
router.get('/me', authenticate, getCurrentUser);

export default router;

