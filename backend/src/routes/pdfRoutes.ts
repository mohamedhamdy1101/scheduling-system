import { Router } from 'express';
import {
  getMasterSchedulePDF,
  getGroupSchedulePDF,
  getTeacherSchedulePDF,
  getHallSchedulePDF,
} from '../controllers/pdfController';
import { authenticate } from '../middleware/auth';
import { requireTenant } from '../middleware/tenant';

const router = Router();

router.use(authenticate);
router.use(requireTenant);

router.get('/master/:schedule_run_id', getMasterSchedulePDF);
router.get('/group/:group_id/:schedule_run_id', getGroupSchedulePDF);
router.get('/teacher/:teacher_id/:schedule_run_id', getTeacherSchedulePDF);
router.get('/hall/:hall_id/:schedule_run_id', getHallSchedulePDF);

export default router;

