import { Router } from 'express';
import { listAuditLogs } from '../controllers/auditLogController';
import { authenticate } from '../middleware/auth';
import { requireSuperAdmin } from '../middleware/rbac';

const router = Router();

// All routes require super admin
router.use(authenticate);
router.use(requireSuperAdmin);

router.get('/', listAuditLogs);

export default router;

