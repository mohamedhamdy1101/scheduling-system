import { Router } from 'express';
import {
  listTeachers,
  getTeacher,
  createTeacher,
  updateTeacher,
  deleteTeacher,
} from '../controllers/teacherController';
import { authenticate } from '../middleware/auth';
import { requireAdminOrScheduler } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);

router.get('/', listTeachers);
router.get('/:id', getTeacher);
router.post('/', requireAdminOrScheduler, createTeacher);
router.put('/:id', requireAdminOrScheduler, updateTeacher);
router.delete('/:id', requireAdminOrScheduler, deleteTeacher);

export default router;

