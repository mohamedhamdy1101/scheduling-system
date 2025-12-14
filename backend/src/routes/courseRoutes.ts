import { Router } from 'express';
import {
  listCourses,
  getCourse,
  createCourse,
  updateCourse,
  deleteCourse,
} from '../controllers/courseController';
import { authenticate } from '../middleware/auth';
import { requireAdminOrScheduler } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);

// Read access for all authenticated users
router.get('/', listCourses);
router.get('/:id', getCourse);

// Write access requires admin or scheduler
router.post('/', requireAdminOrScheduler, createCourse);
router.put('/:id', requireAdminOrScheduler, updateCourse);
router.delete('/:id', requireAdminOrScheduler, deleteCourse);

export default router;

