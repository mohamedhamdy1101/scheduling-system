import { Response } from 'express';
import { queryMany } from '../db/query';
import { RequestWithUser } from '../types';

interface Assignment {
  id: number;
  schedule_run_id: number;
  course_id: number;
  group_id: number;
  teacher_id: number;
  hall_id: number;
  timeslot_id: number;
  week_index: number;
  created_at: Date;
}

export async function listAssignments(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const { schedule_run_id, teacher_id, group_id, hall_id } = req.query;
    
    let queryText = `
      SELECT a.* FROM assignments a
      JOIN schedule_runs sr ON a.schedule_run_id = sr.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIndex = 1;
    
    if (req.user.role !== 'super_admin') {
      queryText += ` AND sr.institution_id = $${paramIndex++}`;
      params.push(req.user.institutionId);
    }
    
    if (schedule_run_id) {
      queryText += ` AND a.schedule_run_id = $${paramIndex++}`;
      params.push(schedule_run_id);
    }
    
    if (teacher_id) {
      queryText += ` AND a.teacher_id = $${paramIndex++}`;
      params.push(teacher_id);
    }
    
    if (group_id) {
      queryText += ` AND a.group_id = $${paramIndex++}`;
      params.push(group_id);
    }
    
    if (hall_id) {
      queryText += ` AND a.hall_id = $${paramIndex++}`;
      params.push(hall_id);
    }
    
    // Teachers and students can only see published schedules
    if (req.user.role === 'teacher' || req.user.role === 'student') {
      queryText += ` AND sr.status = 'PUBLISHED'`;
    }
    
    queryText += ' ORDER BY a.week_index, a.timeslot_id';
    
    const assignments = await queryMany<Assignment>(queryText, params);
    res.json(assignments);
  } catch (error) {
    console.error('List assignments error:', error);
    res.status(500).json({ error: 'Failed to list assignments' });
  }
}

