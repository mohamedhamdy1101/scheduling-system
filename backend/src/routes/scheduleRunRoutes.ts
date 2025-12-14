import { Router } from 'express';
import {
  listScheduleRuns,
  getScheduleRun,
  createScheduleRun,
  approveScheduleRun,
  rejectScheduleRun,
  publishScheduleRun,
  deleteScheduleRun,
} from '../controllers/scheduleRunController';
import { authenticate } from '../middleware/auth';
import { requireScheduler, requireAdmin } from '../middleware/rbac';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);

router.get('/', listScheduleRuns);
router.get('/:id', getScheduleRun);
router.post('/', requireScheduler, createScheduleRun); // Only schedulers can create
router.post('/:id/approve', requireAdmin, approveScheduleRun); // Only admins can approve
router.post('/:id/reject', requireAdmin, rejectScheduleRun); // Only admins can reject
router.post('/:id/publish', requireAdmin, publishScheduleRun); // Only admins can publish
router.delete('/:id', requireScheduler, deleteScheduleRun); // Only schedulers can delete

export default router;

