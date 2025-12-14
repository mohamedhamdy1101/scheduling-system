import { Router } from 'express';
import {
  listHalls,
  getHall,
  createHall,
  updateHall,
  deleteHall,
} from '../controllers/hallController';
import { authenticate } from '../middleware/auth';
import { requireAdminOrScheduler } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);

router.get('/', listHalls);
router.get('/:id', getHall);
router.post('/', requireAdminOrScheduler, createHall);
router.put('/:id', requireAdminOrScheduler, updateHall);
router.delete('/:id', requireAdminOrScheduler, deleteHall);

export default router;

