import { Router } from 'express';
import {
  listGroups,
  getGroup,
  createGroup,
  updateGroup,
  deleteGroup,
} from '../controllers/groupController';
import { authenticate } from '../middleware/auth';
import { requireAdminOrScheduler } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);

router.get('/', listGroups);
router.get('/:id', getGroup);
router.post('/', requireAdminOrScheduler, createGroup);
router.put('/:id', requireAdminOrScheduler, updateGroup);
router.delete('/:id', requireAdminOrScheduler, deleteGroup);

export default router;

