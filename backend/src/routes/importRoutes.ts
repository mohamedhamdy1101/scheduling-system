import { Router } from 'express';
import {
  uploadMiddleware,
  importTeachers,
  importCourses,
  importGroups,
  importHalls,
  importTimeslots,
  importEnrollments,
  importAvailability,
  checkImportStatus,
} from '../controllers/importController';
import { authenticate } from '../middleware/auth';
import { requireAdminOrScheduler } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);
router.use(requireAdminOrScheduler);

router.get('/status', checkImportStatus);
router.post('/teachers', uploadMiddleware, importTeachers);
router.post('/courses', uploadMiddleware, importCourses);
router.post('/groups', uploadMiddleware, importGroups);
router.post('/halls', uploadMiddleware, importHalls);
router.post('/timeslots', uploadMiddleware, importTimeslots);
router.post('/enrollments', uploadMiddleware, importEnrollments);
router.post('/availability', uploadMiddleware, importAvailability);

export default router;

