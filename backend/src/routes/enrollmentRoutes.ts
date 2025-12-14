import { Router } from 'express';
import {
  listEnrollments,
  getEnrollment,
  createEnrollment,
  updateEnrollment,
  deleteEnrollment,
} from '../controllers/enrollmentController';
import { authenticate } from '../middleware/auth';
import { requireAdminOrScheduler } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);

router.get('/', listEnrollments);
router.get('/:id', getEnrollment);
router.post('/', requireAdminOrScheduler, createEnrollment);
router.put('/:id', requireAdminOrScheduler, updateEnrollment);
router.delete('/:id', requireAdminOrScheduler, deleteEnrollment);

export default router;

