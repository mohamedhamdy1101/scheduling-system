import { Router } from 'express';
import {
  listTimeslots,
  getTimeslot,
  createTimeslot,
  updateTimeslot,
  deleteTimeslot,
} from '../controllers/timeslotController';
import { authenticate } from '../middleware/auth';
import { requireAdminOrScheduler } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);

router.get('/', listTimeslots);
router.get('/:id', getTimeslot);
router.post('/', requireAdminOrScheduler, createTimeslot);
router.put('/:id', requireAdminOrScheduler, updateTimeslot);
router.delete('/:id', requireAdminOrScheduler, deleteTimeslot);

export default router;

