import { Router } from 'express';
import { listAssignments } from '../controllers/assignmentController';
import { authenticate } from '../middleware/auth';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);

router.get('/', listAssignments);

export default router;

