import { Router } from 'express';
import {
  listAvailability,
  getAvailability,
  createAvailability,
  updateAvailability,
  deleteAvailability,
} from '../controllers/availabilityController';
import { authenticate } from '../middleware/auth';
import { requireAdminOrScheduler, requireAuth } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);

// Teachers can read and manage their own availability
router.get('/', listAvailability);
router.get('/:id', getAvailability);
router.post('/', requireAuth, createAvailability);
router.put('/:id', requireAuth, updateAvailability);
router.delete('/:id', requireAuth, deleteAvailability);

export default router;

