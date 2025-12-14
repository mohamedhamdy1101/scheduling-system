import { Router } from 'express';
import {
  listWeekPatterns,
  getWeekPattern,
  createWeekPattern,
  updateWeekPattern,
  deleteWeekPattern,
} from '../controllers/weekPatternController';
import { authenticate } from '../middleware/auth';
import { requireAdminOrScheduler } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);

router.get('/', listWeekPatterns);
router.get('/:id', getWeekPattern);
router.post('/', requireAdminOrScheduler, createWeekPattern);
router.put('/:id', requireAdminOrScheduler, updateWeekPattern);
router.delete('/:id', requireAdminOrScheduler, deleteWeekPattern);

export default router;

