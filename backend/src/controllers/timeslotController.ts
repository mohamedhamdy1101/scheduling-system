import { Response } from 'express';
import { queryOne, queryMany, query } from '../db/query';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';

interface Timeslot {
  id: number;
  institution_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  created_at: Date;
}

export async function listTimeslots(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT * FROM timeslots';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    queryText += ' ORDER BY day_of_week, start_time';
    
    const timeslots = await queryMany<Timeslot>(queryText, params);
    res.json(timeslots);
  } catch (error) {
    console.error('List timeslots error:', error);
    res.status(500).json({ error: 'Failed to list timeslots' });
  }
}

export async function getTimeslot(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'SELECT * FROM timeslots WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const timeslot = await queryOne<Timeslot>(queryText, params);
    
    if (!timeslot) {
      res.status(404).json({ error: 'Timeslot not found' });
      return;
    }
    
    res.json(timeslot);
  } catch (error) {
    console.error('Get timeslot error:', error);
    res.status(500).json({ error: 'Failed to get timeslot' });
  }
}

export async function createTimeslot(req: RequestWithUser, res: Response): Promise<void> {
  try {
    console.log('[DEBUG] createTimeslot - Request body:', JSON.stringify(req.body));
    
    if (!req.user) {
      console.log('[DEBUG] createTimeslot - No user found');
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    console.log('[DEBUG] createTimeslot - User:', { id: req.user.userId, role: req.user.role, institutionId: req.user.institutionId });
    
    // Explicitly extract only the fields we need, ignore id if present
    const { day_of_week, start_time, end_time, id: ignoredId } = req.body;
    
    if (ignoredId !== undefined) {
      console.log('[DEBUG] createTimeslot - WARNING: ID field provided in request body, ignoring:', ignoredId);
    }
    
    console.log('[DEBUG] createTimeslot - Parsed fields:', { day_of_week, start_time, end_time });
    
    if (day_of_week === undefined || !start_time || !end_time) {
      console.log('[DEBUG] createTimeslot - Missing required fields');
      res.status(400).json({ error: 'day_of_week, start_time, and end_time are required' });
      return;
    }
    
    if (day_of_week < 0 || day_of_week > 6) {
      console.log('[DEBUG] createTimeslot - Invalid day_of_week:', day_of_week);
      res.status(400).json({ error: 'day_of_week must be between 0 and 6' });
      return;
    }
    
    if (end_time <= start_time) {
      console.log('[DEBUG] createTimeslot - Invalid time range:', { start_time, end_time });
      res.status(400).json({ error: 'end_time must be after start_time' });
      return;
    }
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    console.log('[DEBUG] createTimeslot - Institution ID:', institutionId);
    
    if (!institutionId) {
      console.log('[DEBUG] createTimeslot - No institution ID');
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    // Check for duplicate timeslot (same institution, day, start_time, end_time)
    console.log('[DEBUG] createTimeslot - Checking for duplicate timeslot');
    const existingTimeslot = await queryOne<Timeslot>(
      'SELECT id FROM timeslots WHERE institution_id = $1 AND day_of_week = $2 AND start_time = $3 AND end_time = $4',
      [institutionId, day_of_week, start_time, end_time]
    );
    
    console.log('[DEBUG] createTimeslot - Duplicate check result:', existingTimeslot ? `Found ID: ${existingTimeslot.id}` : 'Not found');
    
    if (existingTimeslot) {
      res.status(400).json({ error: 'Timeslot with these parameters already exists in this institution' });
      return;
    }
    
    console.log('[DEBUG] createTimeslot - Attempting insert with:', {
      institutionId,
      day_of_week,
      start_time,
      end_time
    });
    
    // Explicitly list columns to ensure we don't include id
    const timeslot = await queryOne<Timeslot>(
      `INSERT INTO timeslots (institution_id, day_of_week, start_time, end_time)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [institutionId, day_of_week, start_time, end_time]
    );
    
    console.log('[DEBUG] createTimeslot - Insert result:', timeslot ? `Success - ID: ${timeslot.id}` : 'Failed - no result');
    
    if (!timeslot) {
      res.status(500).json({ error: 'Failed to create timeslot' });
      return;
    }
    
    await logAction(req, 'TIMESLOT_CREATE', 'timeslot', timeslot.id, { day_of_week, start_time });
    
    res.status(201).json(timeslot);
  } catch (error: any) {
    console.error('[DEBUG] createTimeslot - Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      constraint: error.constraint,
      table: error.table,
      stack: error.stack
    });
    if (error.code === '23505') {
      if (error.constraint === 'timeslots_pkey') {
        res.status(400).json({ error: 'Timeslot ID conflict. Please ensure ID is not provided in the request.', details: error.detail });
      } else {
        res.status(400).json({ error: 'Timeslot with these parameters already exists', details: error.detail });
      }
      return;
    }
    res.status(500).json({ error: 'Failed to create timeslot', details: error.message });
  }
}

export async function updateTimeslot(req: RequestWithUser, res: Response): Promise<void> {
  try {
    console.log('[DEBUG] updateTimeslot - Request params:', req.params);
    console.log('[DEBUG] updateTimeslot - Request body:', JSON.stringify(req.body));
    
    const { id } = req.params;
    const { day_of_week, start_time, end_time } = req.body;
    
    console.log('[DEBUG] updateTimeslot - Parsed fields:', { id, day_of_week, start_time, end_time });
    
    // First, fetch the current timeslot
    let currentTimeslotQuery = 'SELECT * FROM timeslots WHERE id = $1';
    const currentTimeslotParams: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      currentTimeslotQuery += ' AND institution_id = $2';
      currentTimeslotParams.push(req.user.institutionId);
    }
    
    console.log('[DEBUG] updateTimeslot - Fetching current timeslot');
    const currentTimeslot = await queryOne<Timeslot>(currentTimeslotQuery, currentTimeslotParams);
    
    if (!currentTimeslot) {
      console.log('[DEBUG] updateTimeslot - Timeslot not found');
      res.status(404).json({ error: 'Timeslot not found' });
      return;
    }
    
    console.log('[DEBUG] updateTimeslot - Current timeslot:', currentTimeslot);
    
    if (day_of_week !== undefined && (day_of_week < 0 || day_of_week > 6)) {
      console.log('[DEBUG] updateTimeslot - Invalid day_of_week:', day_of_week);
      res.status(400).json({ error: 'day_of_week must be between 0 and 6' });
      return;
    }
    
    if (start_time && end_time && end_time <= start_time) {
      console.log('[DEBUG] updateTimeslot - Invalid time range:', { start_time, end_time });
      res.status(400).json({ error: 'end_time must be after start_time' });
      return;
    }
    
    // Check for duplicate if any key fields are changing
    const finalDayOfWeek = day_of_week !== undefined ? day_of_week : currentTimeslot.day_of_week;
    const finalStartTime = start_time !== undefined ? start_time : currentTimeslot.start_time;
    const finalEndTime = end_time !== undefined ? end_time : currentTimeslot.end_time;
    
    const isChanging = day_of_week !== undefined || start_time !== undefined || end_time !== undefined;
    
    if (isChanging) {
      const institutionId = req.user && req.user.role !== 'super_admin' 
        ? req.user.institutionId 
        : currentTimeslot.institution_id;
      
      console.log('[DEBUG] updateTimeslot - Checking for duplicate with new values');
      const existingTimeslot = await queryOne<Timeslot>(
        'SELECT id FROM timeslots WHERE institution_id = $1 AND id != $2 AND day_of_week = $3 AND start_time = $4 AND end_time = $5',
        [institutionId, id, finalDayOfWeek, finalStartTime, finalEndTime]
      );
      
      console.log('[DEBUG] updateTimeslot - Duplicate check result:', existingTimeslot ? `Found ID: ${existingTimeslot.id}` : 'Not found');
      
      if (existingTimeslot) {
        res.status(400).json({ error: 'Timeslot with these parameters already exists in this institution' });
        return;
      }
    }
    
    // Build dynamic update query
    const updates: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;
    
    if (day_of_week !== undefined && day_of_week !== null) {
      updates.push(`day_of_week = $${paramIndex++}`);
      params.push(day_of_week);
    }
    
    if (start_time !== undefined && start_time !== null) {
      updates.push(`start_time = $${paramIndex++}`);
      params.push(start_time);
    }
    
    if (end_time !== undefined && end_time !== null) {
      updates.push(`end_time = $${paramIndex++}`);
      params.push(end_time);
    }
    
    if (updates.length === 0) {
      console.log('[DEBUG] updateTimeslot - No changes detected, returning current timeslot');
      res.json(currentTimeslot);
      return;
    }
    
    let queryText = `UPDATE timeslots SET ${updates.join(', ')} WHERE id = $${paramIndex++}`;
    params.push(id);
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ` AND institution_id = $${paramIndex++}`;
      params.push(req.user.institutionId);
    }
    
    queryText += ' RETURNING *';
    
    console.log('[DEBUG] updateTimeslot - Update query:', queryText);
    console.log('[DEBUG] updateTimeslot - Update params:', params);
    
    const timeslot = await queryOne<Timeslot>(queryText, params);
    
    console.log('[DEBUG] updateTimeslot - Update result:', timeslot ? `Success - ID: ${timeslot.id}` : 'Failed - no result');
    
    if (!timeslot) {
      res.status(404).json({ error: 'Timeslot not found' });
      return;
    }
    
    await logAction(req, 'TIMESLOT_UPDATE', 'timeslot', timeslot.id);
    
    res.json(timeslot);
  } catch (error: any) {
    console.error('[DEBUG] updateTimeslot - Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      constraint: error.constraint,
      stack: error.stack
    });
    if (error.code === '23505') {
      res.status(400).json({ error: 'Timeslot with these parameters already exists', details: error.detail });
      return;
    }
    res.status(500).json({ error: 'Failed to update timeslot', details: error.message });
  }
}

export async function deleteTimeslot(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'DELETE FROM timeslots WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const result = await query(queryText, params);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Timeslot not found' });
      return;
    }
    
    await logAction(req, 'TIMESLOT_DELETE', 'timeslot', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete timeslot error:', error);
    res.status(500).json({ error: 'Failed to delete timeslot' });
  }
}

