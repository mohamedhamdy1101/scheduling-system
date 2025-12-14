import { Router } from 'express';
import {
  listDepartments,
  getDepartment,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from '../controllers/departmentController';
import { authenticate } from '../middleware/auth';
import { requireAdmin, requireSuperAdmin } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

// All routes require authentication
router.use(authenticate);
router.use(requireTenant);

// GET routes accessible to all authenticated users in tenant
router.get('/', listDepartments);
router.get('/:id', getDepartment);

// CUD operations require admin or super admin
const requireAdminOrSuperAdmin = (req: any, res: any, next: any) => {
  if (req.user?.role === 'admin' || req.user?.role === 'super_admin') {
    next();
  } else {
    res.status(403).json({ error: 'Insufficient permissions' });
  }
};

router.post('/', requireAdminOrSuperAdmin, createDepartment);
router.put('/:id', requireAdminOrSuperAdmin, updateDepartment);
router.delete('/:id', requireAdminOrSuperAdmin, deleteDepartment);

export default router;

