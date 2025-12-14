import { Response } from 'express';
import { queryOne, queryMany, query } from '../db/query';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';

interface Teacher {
  id: number;
  institution_id: number;
  user_id: number | null;
  employee_id: string | null;
  max_daily_load_minutes: number;
  max_weekly_load_minutes: number;
  created_at: Date;
}

export async function listTeachers(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT * FROM teachers';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    queryText += ' ORDER BY employee_id';
    
    const teachers = await queryMany<Teacher>(queryText, params);
    res.json(teachers);
  } catch (error) {
    console.error('List teachers error:', error);
    res.status(500).json({ error: 'Failed to list teachers' });
  }
}

export async function getTeacher(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'SELECT * FROM teachers WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const teacher = await queryOne<Teacher>(queryText, params);
    
    if (!teacher) {
      res.status(404).json({ error: 'Teacher not found' });
      return;
    }
    
    res.json(teacher);
  } catch (error) {
    console.error('Get teacher error:', error);
    res.status(500).json({ error: 'Failed to get teacher' });
  }
}

export async function createTeacher(req: RequestWithUser, res: Response): Promise<void> {
  try {
    console.log('[DEBUG] createTeacher - Request body:', JSON.stringify(req.body));
    
    if (!req.user) {
      console.log('[DEBUG] createTeacher - No user found');
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    console.log('[DEBUG] createTeacher - User:', { id: req.user.userId, role: req.user.role, institutionId: req.user.institutionId });
    
    const { user_id, employee_id, max_daily_load_minutes, max_weekly_load_minutes } = req.body;
    console.log('[DEBUG] createTeacher - Parsed fields:', { user_id, employee_id, max_daily_load_minutes, max_weekly_load_minutes });
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    console.log('[DEBUG] createTeacher - Institution ID:', institutionId);
    
    if (!institutionId) {
      console.log('[DEBUG] createTeacher - No institution ID');
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    // Normalize employee_id (trimmed)
    const normalizedEmployeeId = employee_id && typeof employee_id === 'string' ? employee_id.trim() : (employee_id || null);
    console.log('[DEBUG] createTeacher - Normalized employee_id:', normalizedEmployeeId);
    
    // Check if a teacher with this employee_id already exists (case-insensitive, trimmed comparison)
    // The database constraint is on (institution_id, employee_id), so we need to check for duplicates
    if (normalizedEmployeeId) {
      console.log('[DEBUG] createTeacher - Checking for existing teacher with employee_id:', normalizedEmployeeId);
      const existingTeacher = await queryOne<Teacher>(
        'SELECT id FROM teachers WHERE institution_id = $1 AND employee_id IS NOT NULL AND TRIM(employee_id) = $2',
        [institutionId, normalizedEmployeeId]
      );
      
      console.log('[DEBUG] createTeacher - Existing teacher check result:', existingTeacher ? `Found ID: ${existingTeacher.id}` : 'Not found');
      
      if (existingTeacher) {
        res.status(400).json({ error: 'Teacher with this employee_id already exists in this institution' });
        return;
      }
    } else {
      console.log('[DEBUG] createTeacher - No employee_id provided, skipping duplicate check');
    }
    
    console.log('[DEBUG] createTeacher - Attempting insert with:', {
      institutionId,
      user_id: user_id || null,
      employee_id: normalizedEmployeeId,
      max_daily_load_minutes: max_daily_load_minutes || 480,
      max_weekly_load_minutes: max_weekly_load_minutes || 2400
    });
    
    const teacher = await queryOne<Teacher>(
      `INSERT INTO teachers (institution_id, user_id, employee_id, max_daily_load_minutes, max_weekly_load_minutes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        institutionId,
        user_id || null,
        normalizedEmployeeId,
        max_daily_load_minutes || 480,
        max_weekly_load_minutes || 2400,
      ]
    );
    
    console.log('[DEBUG] createTeacher - Insert result:', teacher ? `Success - ID: ${teacher.id}` : 'Failed - no result');
    
    if (!teacher) {
      res.status(500).json({ error: 'Failed to create teacher' });
      return;
    }
    
    await logAction(req, 'TEACHER_CREATE', 'teacher', teacher.id, { employee_id });
    
    res.status(201).json(teacher);
  } catch (error: any) {
    console.error('[DEBUG] createTeacher - Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      constraint: error.constraint,
      stack: error.stack
    });
    if (error.code === '23505') {
      res.status(400).json({ error: 'Teacher with this employee_id already exists in this institution', details: error.detail });
      return;
    }
    res.status(500).json({ error: 'Failed to create teacher', details: error.message });
  }
}

export async function updateTeacher(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { user_id, employee_id, max_daily_load_minutes, max_weekly_load_minutes } = req.body;
    
    const params: any[] = [
      user_id,
      typeof employee_id === 'string' ? employee_id.trim() : employee_id,
      max_daily_load_minutes,
      max_weekly_load_minutes,
      id
    ];
    let whereClause = 'WHERE id = $5';
    
    if (req.user && req.user.role !== 'super_admin') {
      whereClause += ' AND institution_id = $6';
      params.push(req.user.institutionId);
    }
    
    const queryText = `
      UPDATE teachers 
      SET user_id = COALESCE($1, user_id),
          employee_id = COALESCE($2, employee_id),
          max_daily_load_minutes = COALESCE($3, max_daily_load_minutes),
          max_weekly_load_minutes = COALESCE($4, max_weekly_load_minutes)
      ${whereClause}
    `;
    
    queryText += ' RETURNING *';
    
    const teacher = await queryOne<Teacher>(queryText, params);
    
    if (!teacher) {
      res.status(404).json({ error: 'Teacher not found' });
      return;
    }
    
    await logAction(req, 'TEACHER_UPDATE', 'teacher', teacher.id, { employee_id });
    
    res.json(teacher);
  } catch (error: any) {
    if (error.code === '23505') {
      res.status(400).json({ error: 'Teacher with this employee_id already exists' });
      return;
    }
    console.error('Update teacher error:', error);
    res.status(500).json({ error: 'Failed to update teacher' });
  }
}

export async function deleteTeacher(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'DELETE FROM teachers WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const result = await query(queryText, params);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Teacher not found' });
      return;
    }
    
    await logAction(req, 'TEACHER_DELETE', 'teacher', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete teacher error:', error);
    res.status(500).json({ error: 'Failed to delete teacher' });
  }
}

