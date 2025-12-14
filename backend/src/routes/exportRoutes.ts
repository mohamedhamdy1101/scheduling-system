import { Router } from 'express';
import {
  exportTeachers,
  exportCourses,
  exportGroups,
  exportHalls,
  exportTimeslots,
  exportEnrollments,
  exportAvailability,
  getCSVTemplate,
} from '../controllers/exportController';
import { authenticate } from '../middleware/auth';
import { requireAdminOrScheduler } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);
router.use(requireAdminOrScheduler);

router.get('/template/:type', getCSVTemplate);
router.get('/teachers', exportTeachers);
router.get('/courses', exportCourses);
router.get('/groups', exportGroups);
router.get('/halls', exportHalls);
router.get('/timeslots', exportTimeslots);
router.get('/enrollments', exportEnrollments);
router.get('/availability', exportAvailability);

export default router;

