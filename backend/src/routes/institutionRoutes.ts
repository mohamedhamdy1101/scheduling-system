import { Router } from 'express';
import {
  listInstitutions,
  getInstitution,
  createInstitution,
  updateInstitution,
  deleteInstitution,
} from '../controllers/institutionController';
import { authenticate } from '../middleware/auth';
import { requireSuperAdmin } from '../middleware/rbac';

const router = Router();

// All routes require super admin
router.use(authenticate);
router.use(requireSuperAdmin);

router.get('/', listInstitutions);
router.get('/:id', getInstitution);
router.post('/', createInstitution);
router.put('/:id', updateInstitution);
router.delete('/:id', deleteInstitution);

export default router;

