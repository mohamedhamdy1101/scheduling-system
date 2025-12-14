import { Response } from 'express';
import { RequestWithUser } from '../types';
import {
  generateMasterSchedule,
  generateGroupSchedule,
  generateTeacherSchedule,
  generateHallSchedule,
} from '../services/pdfService';

export async function getMasterSchedulePDF(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const { schedule_run_id } = req.params;
    const institutionId = req.user.role === 'super_admin' 
      ? parseInt(req.query.institution_id as string)
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    const pdf = await generateMasterSchedule(parseInt(schedule_run_id), institutionId);
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=master_schedule_${schedule_run_id}.pdf`);
    res.send(pdf);
  } catch (error: any) {
    console.error('Generate master schedule PDF error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate PDF' });
  }
}

export async function getGroupSchedulePDF(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const { group_id, schedule_run_id } = req.params;
    const institutionId = req.user.role === 'super_admin' 
      ? parseInt(req.query.institution_id as string)
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    const pdf = await generateGroupSchedule(parseInt(group_id), parseInt(schedule_run_id), institutionId);
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=group_schedule_${group_id}_${schedule_run_id}.pdf`);
    res.send(pdf);
  } catch (error: any) {
    console.error('Generate group schedule PDF error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate PDF' });
  }
}

export async function getTeacherSchedulePDF(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const { teacher_id, schedule_run_id } = req.params;
    
    // Teachers can only view their own schedule
    if (req.user.role === 'teacher') {
      const { queryOne } = await import('../db/query');
      const teacher = await queryOne(
        'SELECT id FROM teachers WHERE user_id = $1 AND institution_id = $2',
        [req.user.userId, req.user.institutionId]
      );
      
      if (!teacher || teacher.id !== parseInt(teacher_id)) {
        res.status(403).json({ error: 'You can only view your own schedule' });
        return;
      }
    }
    
    const institutionId = req.user.role === 'super_admin' 
      ? parseInt(req.query.institution_id as string)
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    const pdf = await generateTeacherSchedule(parseInt(teacher_id), parseInt(schedule_run_id), institutionId);
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=teacher_schedule_${teacher_id}_${schedule_run_id}.pdf`);
    res.send(pdf);
  } catch (error: any) {
    console.error('Generate teacher schedule PDF error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate PDF' });
  }
}

export async function getHallSchedulePDF(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const { hall_id, schedule_run_id } = req.params;
    const institutionId = req.user.role === 'super_admin' 
      ? parseInt(req.query.institution_id as string)
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    const pdf = await generateHallSchedule(parseInt(hall_id), parseInt(schedule_run_id), institutionId);
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=hall_schedule_${hall_id}_${schedule_run_id}.pdf`);
    res.send(pdf);
  } catch (error: any) {
    console.error('Generate hall schedule PDF error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate PDF' });
  }
}

