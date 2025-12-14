import { Response } from 'express';
import { queryOne, queryMany, query } from '../db/query';
import { RequestWithUser, AvailabilityKind } from '../types';
import { logAction } from '../services/auditLog';

interface Availability {
  id: number;
  institution_id: number;
  kind: AvailabilityKind;
  entity_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_available: boolean;
  created_at: Date;
}

export async function listAvailability(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT * FROM availability';
    const params: any[] = [];
    const conditions: string[] = [];
    
    if (req.user.role !== 'super_admin') {
      conditions.push('institution_id = $1');
      params.push(req.user.institutionId);
    }
    
    // Teachers can only see their own availability
    if (req.user.role === 'teacher') {
      // Get teacher_id from user_id
      const teacher = await queryOne<{ id: number }>(
        'SELECT id FROM teachers WHERE user_id = $1 AND institution_id = $2',
        [req.user.userId, req.user.institutionId]
      );
      
      if (teacher) {
        conditions.push('(kind = \'teacher\' AND entity_id = $' + (params.length + 1) + ')');
        params.push(teacher.id);
      } else {
        // Teacher not found, return empty
        res.json([]);
        return;
      }
    }
    
    if (conditions.length > 0) {
      queryText += ' WHERE ' + conditions.join(' AND ');
    }
    
    queryText += ' ORDER BY kind, entity_id, day_of_week, start_time';
    
    const availability = await queryMany<Availability>(queryText, params);
    res.json(availability);
  } catch (error) {
    console.error('List availability error:', error);
    res.status(500).json({ error: 'Failed to list availability' });
  }
}

export async function getAvailability(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'SELECT * FROM availability WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
      
      // Teachers can only see their own
      if (req.user.role === 'teacher') {
        const teacher = await queryOne<{ id: number }>(
          'SELECT id FROM teachers WHERE user_id = $1 AND institution_id = $2',
          [req.user.userId, req.user.institutionId]
        );
        
        if (teacher) {
          queryText += ' AND (kind != \'teacher\' OR entity_id = $3)';
          params.push(teacher.id);
        } else {
          res.status(404).json({ error: 'Availability not found' });
          return;
        }
      }
    }
    
    const availability = await queryOne<Availability>(queryText, params);
    
    if (!availability) {
      res.status(404).json({ error: 'Availability not found' });
      return;
    }
    
    res.json(availability);
  } catch (error) {
    console.error('Get availability error:', error);
    res.status(500).json({ error: 'Failed to get availability' });
  }
}

export async function createAvailability(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const { kind, entity_id, day_of_week, start_time, end_time, is_available } = req.body;
    
    if (!kind || entity_id === undefined || day_of_week === undefined || !start_time || !end_time) {
      res.status(400).json({ error: 'kind, entity_id, day_of_week, start_time, and end_time are required' });
      return;
    }
    
    if (day_of_week < 0 || day_of_week > 6) {
      res.status(400).json({ error: 'day_of_week must be between 0 and 6' });
      return;
    }
    
    if (end_time <= start_time) {
      res.status(400).json({ error: 'end_time must be after start_time' });
      return;
    }
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    // Teachers can only create their own availability
    if (req.user.role === 'teacher' && kind === 'teacher') {
      const teacher = await queryOne<{ id: number }>(
        'SELECT id FROM teachers WHERE user_id = $1 AND institution_id = $2',
        [req.user.userId, req.user.institutionId]
      );
      
      if (!teacher || teacher.id !== entity_id) {
        res.status(403).json({ error: 'Teachers can only set their own availability' });
        return;
      }
    }
    
    const availability = await queryOne<Availability>(
      `INSERT INTO availability (institution_id, kind, entity_id, day_of_week, start_time, end_time, is_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        institutionId,
        kind,
        entity_id,
        day_of_week,
        start_time,
        end_time,
        is_available !== undefined ? is_available : true,
      ]
    );
    
    if (!availability) {
      res.status(500).json({ error: 'Failed to create availability' });
      return;
    }
    
    await logAction(req, 'AVAILABILITY_CREATE', 'availability', availability.id, { kind, entity_id });
    
    res.status(201).json(availability);
  } catch (error) {
    console.error('Create availability error:', error);
    res.status(500).json({ error: 'Failed to create availability' });
  }
}

export async function updateAvailability(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { day_of_week, start_time, end_time, is_available } = req.body;
    
    // Check existing availability
    let checkQuery = 'SELECT * FROM availability WHERE id = $1';
    const checkParams: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      checkQuery += ' AND institution_id = $2';
      checkParams.push(req.user.institutionId);
    }
    
    const existing = await queryOne<Availability>(checkQuery, checkParams);
    if (!existing) {
      res.status(404).json({ error: 'Availability not found' });
      return;
    }
    
    // Teachers can only update their own
    if (req.user?.role === 'teacher' && existing.kind === 'teacher') {
      const teacher = await queryOne<{ id: number }>(
        'SELECT id FROM teachers WHERE user_id = $1 AND institution_id = $2',
        [req.user.userId, req.user.institutionId]
      );
      
      if (!teacher || teacher.id !== existing.entity_id) {
        res.status(403).json({ error: 'Teachers can only update their own availability' });
        return;
      }
    }
    
    if (day_of_week !== undefined && (day_of_week < 0 || day_of_week > 6)) {
      res.status(400).json({ error: 'day_of_week must be between 0 and 6' });
      return;
    }
    
    if (start_time && end_time && end_time <= start_time) {
      res.status(400).json({ error: 'end_time must be after start_time' });
      return;
    }
    
    let queryText = `
      UPDATE availability 
      SET day_of_week = COALESCE($1, day_of_week),
          start_time = COALESCE($2, start_time),
          end_time = COALESCE($3, end_time),
          is_available = COALESCE($4, is_available)
      WHERE id = $5
    `;
    const params: any[] = [day_of_week, start_time, end_time, is_available, id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $6';
      params.push(req.user.institutionId);
    }
    
    queryText += ' RETURNING *';
    
    const availability = await queryOne<Availability>(queryText, params);
    
    if (!availability) {
      res.status(404).json({ error: 'Availability not found' });
      return;
    }
    
    await logAction(req, 'AVAILABILITY_UPDATE', 'availability', availability.id);
    
    res.json(availability);
  } catch (error) {
    console.error('Update availability error:', error);
    res.status(500).json({ error: 'Failed to update availability' });
  }
}

export async function deleteAvailability(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    // Check existing availability
    let checkQuery = 'SELECT * FROM availability WHERE id = $1';
    const checkParams: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      checkQuery += ' AND institution_id = $2';
      checkParams.push(req.user.institutionId);
    }
    
    const existing = await queryOne<Availability>(checkQuery, checkParams);
    if (!existing) {
      res.status(404).json({ error: 'Availability not found' });
      return;
    }
    
    // Teachers can only delete their own
    if (req.user?.role === 'teacher' && existing.kind === 'teacher') {
      const teacher = await queryOne<{ id: number }>(
        'SELECT id FROM teachers WHERE user_id = $1 AND institution_id = $2',
        [req.user.userId, req.user.institutionId]
      );
      
      if (!teacher || teacher.id !== existing.entity_id) {
        res.status(403).json({ error: 'Teachers can only delete their own availability' });
        return;
      }
    }
    
    let queryText = 'DELETE FROM availability WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const result = await query(queryText, params);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Availability not found' });
      return;
    }
    
    await logAction(req, 'AVAILABILITY_DELETE', 'availability', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete availability error:', error);
    res.status(500).json({ error: 'Failed to delete availability' });
  }
}

