import { Response } from 'express';
import { queryOne, queryMany, query } from '../db/query';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';

interface Enrollment {
  id: number;
  institution_id: number;
  group_id: number;
  course_id: number;
  teacher_id: number | null;
  preferred_teacher_id: number | null;
  sessions_required: number | null;
  created_at: Date;
}

export async function listEnrollments(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT * FROM enrollments';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    queryText += ' ORDER BY created_at DESC';
    
    const enrollments = await queryMany<Enrollment>(queryText, params);
    res.json(enrollments);
  } catch (error) {
    console.error('List enrollments error:', error);
    res.status(500).json({ error: 'Failed to list enrollments' });
  }
}

export async function getEnrollment(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'SELECT * FROM enrollments WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const enrollment = await queryOne<Enrollment>(queryText, params);
    
    if (!enrollment) {
      res.status(404).json({ error: 'Enrollment not found' });
      return;
    }
    
    res.json(enrollment);
  } catch (error) {
    console.error('Get enrollment error:', error);
    res.status(500).json({ error: 'Failed to get enrollment' });
  }
}

export async function createEnrollment(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const { group_id, course_id, teacher_id, preferred_teacher_id, sessions_required } = req.body;
    
    if (!group_id || !course_id) {
      res.status(400).json({ error: 'group_id and course_id are required' });
      return;
    }
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    const enrollment = await queryOne<Enrollment>(
      `INSERT INTO enrollments (institution_id, group_id, course_id, teacher_id, preferred_teacher_id, sessions_required)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        institutionId,
        group_id,
        course_id,
        teacher_id || null,
        preferred_teacher_id || null,
        sessions_required || null,
      ]
    );
    
    if (!enrollment) {
      res.status(500).json({ error: 'Failed to create enrollment' });
      return;
    }
    
    await logAction(req, 'ENROLLMENT_CREATE', 'enrollment', enrollment.id, { group_id, course_id });
    
    res.status(201).json(enrollment);
  } catch (error: any) {
    if (error.code === '23505') {
      res.status(400).json({ error: 'Enrollment already exists for this group and course' });
      return;
    }
    console.error('Create enrollment error:', error);
    res.status(500).json({ error: 'Failed to create enrollment' });
  }
}

export async function updateEnrollment(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { teacher_id, preferred_teacher_id, sessions_required } = req.body;
    
    const params: any[] = [teacher_id, preferred_teacher_id, sessions_required, id];
    let whereClause = 'WHERE id = $4';
    
    if (req.user && req.user.role !== 'super_admin') {
      whereClause += ' AND institution_id = $5';
      params.push(req.user.institutionId);
    }
    
    const queryText = `
      UPDATE enrollments 
      SET teacher_id = COALESCE($1, teacher_id),
          preferred_teacher_id = COALESCE($2, preferred_teacher_id),
          sessions_required = COALESCE($3, sessions_required)
      ${whereClause}
    `;
    
    queryText += ' RETURNING *';
    
    const enrollment = await queryOne<Enrollment>(queryText, params);
    
    if (!enrollment) {
      res.status(404).json({ error: 'Enrollment not found' });
      return;
    }
    
    await logAction(req, 'ENROLLMENT_UPDATE', 'enrollment', enrollment.id);
    
    res.json(enrollment);
  } catch (error) {
    console.error('Update enrollment error:', error);
    res.status(500).json({ error: 'Failed to update enrollment' });
  }
}

export async function deleteEnrollment(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'DELETE FROM enrollments WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const result = await query(queryText, params);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Enrollment not found' });
      return;
    }
    
    await logAction(req, 'ENROLLMENT_DELETE', 'enrollment', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete enrollment error:', error);
    res.status(500).json({ error: 'Failed to delete enrollment' });
  }
}

