import { Response } from 'express';
import { queryOne, queryMany, query } from '../db/query';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';

interface WeekPattern {
  id: number;
  institution_id: number;
  term_id: number;
  mon_fri: boolean;
  sun_thu: boolean;
  public_holidays: Date[];
  created_at: Date;
}

export async function listWeekPatterns(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT * FROM week_patterns';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    queryText += ' ORDER BY term_id';
    
    const patterns = await queryMany<WeekPattern>(queryText, params);
    res.json(patterns);
  } catch (error) {
    console.error('List week patterns error:', error);
    res.status(500).json({ error: 'Failed to list week patterns' });
  }
}

export async function getWeekPattern(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'SELECT * FROM week_patterns WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const pattern = await queryOne<WeekPattern>(queryText, params);
    
    if (!pattern) {
      res.status(404).json({ error: 'Week pattern not found' });
      return;
    }
    
    res.json(pattern);
  } catch (error) {
    console.error('Get week pattern error:', error);
    res.status(500).json({ error: 'Failed to get week pattern' });
  }
}

export async function createWeekPattern(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const { term_id, mon_fri, sun_thu, public_holidays } = req.body;
    
    if (!term_id) {
      res.status(400).json({ error: 'term_id is required' });
      return;
    }
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    const pattern = await queryOne<WeekPattern>(
      `INSERT INTO week_patterns (institution_id, term_id, mon_fri, sun_thu, public_holidays)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        institutionId,
        term_id,
        mon_fri !== undefined ? mon_fri : true,
        sun_thu !== undefined ? sun_thu : false,
        public_holidays || [],
      ]
    );
    
    if (!pattern) {
      res.status(500).json({ error: 'Failed to create week pattern' });
      return;
    }
    
    await logAction(req, 'WEEK_PATTERN_CREATE', 'week_pattern', pattern.id, { term_id });
    
    res.status(201).json(pattern);
  } catch (error: any) {
    if (error.code === '23505') {
      res.status(400).json({ error: 'Week pattern already exists for this term' });
      return;
    }
    console.error('Create week pattern error:', error);
    res.status(500).json({ error: 'Failed to create week pattern' });
  }
}

export async function updateWeekPattern(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { mon_fri, sun_thu, public_holidays } = req.body;
    
    let queryText = `
      UPDATE week_patterns 
      SET mon_fri = COALESCE($1, mon_fri),
          sun_thu = COALESCE($2, sun_thu),
          public_holidays = COALESCE($3, public_holidays)
      WHERE id = $4
    `;
    const params: any[] = [mon_fri, sun_thu, public_holidays, id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $5';
      params.push(req.user.institutionId);
    }
    
    queryText += ' RETURNING *';
    
    const pattern = await queryOne<WeekPattern>(queryText, params);
    
    if (!pattern) {
      res.status(404).json({ error: 'Week pattern not found' });
      return;
    }
    
    await logAction(req, 'WEEK_PATTERN_UPDATE', 'week_pattern', pattern.id);
    
    res.json(pattern);
  } catch (error) {
    console.error('Update week pattern error:', error);
    res.status(500).json({ error: 'Failed to update week pattern' });
  }
}

export async function deleteWeekPattern(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'DELETE FROM week_patterns WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const result = await query(queryText, params);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Week pattern not found' });
      return;
    }
    
    await logAction(req, 'WEEK_PATTERN_DELETE', 'week_pattern', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete week pattern error:', error);
    res.status(500).json({ error: 'Failed to delete week pattern' });
  }
}

