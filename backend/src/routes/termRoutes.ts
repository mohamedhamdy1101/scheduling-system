import { Router } from 'express';
import {
  listTerms,
  getTerm,
  createTerm,
  updateTerm,
  deleteTerm,
} from '../controllers/termController';
import { authenticate } from '../middleware/auth';
import { requireAdminOrScheduler } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);

router.get('/', listTerms);
router.get('/:id', getTerm);
router.post('/', requireAdminOrScheduler, createTerm);
router.put('/:id', requireAdminOrScheduler, updateTerm);
router.delete('/:id', requireAdminOrScheduler, deleteTerm);

export default router;

