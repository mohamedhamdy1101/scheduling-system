import { Response } from 'express';
import { queryOne, queryMany, query } from '../db/query';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';

interface Course {
  id: number;
  institution_id: number;
  code: string;
  name: string;
  default_duration_minutes: number;
  weekly_sessions: number;
  requires_lab: boolean;
  created_at: Date;
}

export async function listCourses(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT * FROM courses';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    queryText += ' ORDER BY code';
    
    const courses = await queryMany<Course>(queryText, params);
    res.json(courses);
  } catch (error) {
    console.error('List courses error:', error);
    res.status(500).json({ error: 'Failed to list courses' });
  }
}

export async function getCourse(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'SELECT * FROM courses WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const course = await queryOne<Course>(queryText, params);
    
    if (!course) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }
    
    res.json(course);
  } catch (error) {
    console.error('Get course error:', error);
    res.status(500).json({ error: 'Failed to get course' });
  }
}

export async function createCourse(req: RequestWithUser, res: Response): Promise<void> {
  try {
    console.log('[DEBUG] createCourse - Request body:', JSON.stringify(req.body));
    
    if (!req.user) {
      console.log('[DEBUG] createCourse - No user found');
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    console.log('[DEBUG] createCourse - User:', { id: req.user.userId, role: req.user.role, institutionId: req.user.institutionId });
    
    const { code, name, default_duration_minutes, weekly_sessions, requires_lab } = req.body;
    console.log('[DEBUG] createCourse - Parsed fields:', { code, name, default_duration_minutes, weekly_sessions, requires_lab });
    
    if (!code || !name) {
      console.log('[DEBUG] createCourse - Missing required fields');
      res.status(400).json({ error: 'Code and name are required' });
      return;
    }
    
    // Normalize code (uppercase, trimmed)
    const normalizedCode = code.trim().toUpperCase();
    console.log('[DEBUG] createCourse - Normalized code:', normalizedCode);
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    console.log('[DEBUG] createCourse - Institution ID:', institutionId);
    
    if (!institutionId) {
      console.log('[DEBUG] createCourse - No institution ID');
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    // Check if a course with this code already exists (case-insensitive check)
    console.log('[DEBUG] createCourse - Checking for existing course with code:', normalizedCode);
    const existingCourse = await queryOne<Course>(
      'SELECT id FROM courses WHERE institution_id = $1 AND UPPER(TRIM(code)) = $2',
      [institutionId, normalizedCode]
    );
    
    console.log('[DEBUG] createCourse - Existing course check result:', existingCourse ? `Found ID: ${existingCourse.id}` : 'Not found');
    
    if (existingCourse) {
      res.status(400).json({ error: 'Course with this code already exists in this institution' });
      return;
    }
    
    console.log('[DEBUG] createCourse - Attempting insert with:', {
      institutionId,
      code: normalizedCode,
      name: name.trim(),
      default_duration_minutes: default_duration_minutes || 60,
      weekly_sessions: weekly_sessions || 1,
      requires_lab: requires_lab || false
    });
    
    const course = await queryOne<Course>(
      `INSERT INTO courses (institution_id, code, name, default_duration_minutes, weekly_sessions, requires_lab)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        institutionId,
        normalizedCode,
        name.trim(),
        default_duration_minutes || 60,
        weekly_sessions || 1,
        requires_lab || false,
      ]
    );
    
    console.log('[DEBUG] createCourse - Insert result:', course ? `Success - ID: ${course.id}` : 'Failed - no result');
    
    if (!course) {
      res.status(500).json({ error: 'Failed to create course' });
      return;
    }
    
    await logAction(req, 'COURSE_CREATE', 'course', course.id, { code, name });
    
    res.status(201).json(course);
  } catch (error: any) {
    console.error('[DEBUG] createCourse - Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      constraint: error.constraint,
      stack: error.stack
    });
    if (error.code === '23505') {
      res.status(400).json({ error: 'Course with this code already exists in this institution', details: error.detail });
      return;
    }
    res.status(500).json({ error: 'Failed to create course', details: error.message });
  }
}

export async function updateCourse(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { code, name, default_duration_minutes, weekly_sessions, requires_lab } = req.body;
    
    // First, get the current course to check if code is changing
    let checkQuery = 'SELECT * FROM courses WHERE id = $1';
    const checkParams: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      checkQuery += ' AND institution_id = $2';
      checkParams.push(req.user.institutionId);
    }
    
    const currentCourse = await queryOne<Course>(checkQuery, checkParams);
    
    if (!currentCourse) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }
    
    // Normalize code for comparison (uppercase, trimmed)
    // Only normalize if code is provided and not empty
    const normalizedCode = code && typeof code === 'string' && code.trim() ? code.trim().toUpperCase() : null;
    const normalizedCurrentCode = currentCourse.code && typeof currentCourse.code === 'string' ? currentCourse.code.trim().toUpperCase() : null;
    
    // If code is being changed (and provided), check if another course with that code exists
    if (normalizedCode && normalizedCode !== normalizedCurrentCode) {
      const institutionId = req.user && req.user.role !== 'super_admin' 
        ? req.user.institutionId 
        : currentCourse.institution_id;
      
      const existingCourse = await queryOne<Course>(
        'SELECT id FROM courses WHERE institution_id = $1 AND UPPER(TRIM(code)) = UPPER(TRIM($2)) AND id != $3',
        [institutionId, normalizedCode, id]
      );
      
      if (existingCourse) {
        res.status(400).json({ error: 'Course with this code already exists in this institution' });
        return;
      }
    }
    
    // Only update code if it's actually different (after normalization)
    // If code is the same (case-insensitive), use the current code to avoid unnecessary updates
    const codeToUpdate = normalizedCode && normalizedCode !== normalizedCurrentCode 
      ? normalizedCode 
      : currentCourse.code;
    
    // Build update query - only include fields that are actually being updated
    const updates: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;
    
    if (normalizedCode && normalizedCode !== normalizedCurrentCode) {
      updates.push(`code = $${paramIndex++}`);
      params.push(codeToUpdate);
    }
    
    if (name !== undefined && name !== null) {
      updates.push(`name = $${paramIndex++}`);
      params.push(typeof name === 'string' ? name.trim() : name);
    }
    
    if (default_duration_minutes !== undefined && default_duration_minutes !== null) {
      updates.push(`default_duration_minutes = $${paramIndex++}`);
      params.push(default_duration_minutes);
    }
    
    if (weekly_sessions !== undefined && weekly_sessions !== null) {
      updates.push(`weekly_sessions = $${paramIndex++}`);
      params.push(weekly_sessions);
    }
    
    if (requires_lab !== undefined && requires_lab !== null) {
      updates.push(`requires_lab = $${paramIndex++}`);
      params.push(requires_lab);
    }
    
    if (updates.length === 0) {
      // No changes, return current course
      res.json(currentCourse);
      return;
    }
    
    let queryText = `UPDATE courses SET ${updates.join(', ')} WHERE id = $${paramIndex++}`;
    params.push(id);
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ` AND institution_id = $${paramIndex++}`;
      params.push(req.user.institutionId);
    }
    
    queryText += ' RETURNING *';
    
    const course = await queryOne<Course>(queryText, params);
    
    if (!course) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }
    
    await logAction(req, 'COURSE_UPDATE', 'course', course.id, { code, name });
    
    res.json(course);
  } catch (error: any) {
    console.error('[DEBUG] updateCourse - Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      constraint: error.constraint,
      stack: error.stack
    });
    if (error.code === '23505') {
      res.status(400).json({ error: 'Course with this code already exists', details: error.detail });
      return;
    }
    res.status(500).json({ error: 'Failed to update course', details: error.message });
  }
}

export async function deleteCourse(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'DELETE FROM courses WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const result = await query(queryText, params);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Course not found' });
      return;
    }
    
    await logAction(req, 'COURSE_DELETE', 'course', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete course error:', error);
    res.status(500).json({ error: 'Failed to delete course' });
  }
}

