import { Response } from 'express';
import { queryOne, queryMany, query } from '../db/query';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';

interface Term {
  id: number;
  institution_id: number;
  name: string;
  start_date: Date;
  end_date: Date;
  is_active: boolean;
  created_at: Date;
}

export async function listTerms(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT * FROM terms';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    queryText += ' ORDER BY start_date DESC';
    
    const terms = await queryMany<Term>(queryText, params);
    res.json(terms);
  } catch (error) {
    console.error('List terms error:', error);
    res.status(500).json({ error: 'Failed to list terms' });
  }
}

export async function getTerm(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'SELECT * FROM terms WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const term = await queryOne<Term>(queryText, params);
    
    if (!term) {
      res.status(404).json({ error: 'Term not found' });
      return;
    }
    
    res.json(term);
  } catch (error) {
    console.error('Get term error:', error);
    res.status(500).json({ error: 'Failed to get term' });
  }
}

export async function createTerm(req: RequestWithUser, res: Response): Promise<void> {
  try {
    console.log('[DEBUG] createTerm - Request body:', JSON.stringify(req.body));
    
    if (!req.user) {
      console.log('[DEBUG] createTerm - No user found');
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    console.log('[DEBUG] createTerm - User:', { id: req.user.userId, role: req.user.role, institutionId: req.user.institutionId });
    
    const { name, start_date, end_date, is_active } = req.body;
    console.log('[DEBUG] createTerm - Parsed fields:', { name, start_date, end_date, is_active });
    
    if (!name || !start_date || !end_date) {
      console.log('[DEBUG] createTerm - Missing required fields');
      res.status(400).json({ error: 'Name, start_date, and end_date are required' });
      return;
    }
    
    if (new Date(end_date) <= new Date(start_date)) {
      console.log('[DEBUG] createTerm - Invalid date range');
      res.status(400).json({ error: 'end_date must be after start_date' });
      return;
    }
    
    // Normalize name (trimmed)
    const normalizedName = typeof name === 'string' ? name.trim() : name;
    console.log('[DEBUG] createTerm - Normalized name:', normalizedName);
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    console.log('[DEBUG] createTerm - Institution ID:', institutionId);
    
    if (!institutionId) {
      console.log('[DEBUG] createTerm - No institution ID');
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    // Note: Terms table doesn't have a unique constraint on name,
    // so multiple terms with the same name are allowed (e.g., "Fall 2024", "Fall 2025")
    
    console.log('[DEBUG] createTerm - Attempting insert with:', {
      institutionId,
      name: normalizedName,
      start_date,
      end_date,
      is_active: is_active || false
    });
    
    const term = await queryOne<Term>(
      `INSERT INTO terms (institution_id, name, start_date, end_date, is_active)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        institutionId,
        normalizedName,
        start_date,
        end_date,
        is_active || false,
      ]
    );
    
    console.log('[DEBUG] createTerm - Insert result:', term ? `Success - ID: ${term.id}` : 'Failed - no result');
    
    if (!term) {
      res.status(500).json({ error: 'Failed to create term' });
      return;
    }
    
    await logAction(req, 'TERM_CREATE', 'term', term.id, { name });
    
    res.status(201).json(term);
  } catch (error: any) {
    console.error('[DEBUG] createTerm - Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      constraint: error.constraint,
      stack: error.stack
    });
    res.status(500).json({ error: 'Failed to create term', details: error.message });
  }
}

export async function updateTerm(req: RequestWithUser, res: Response): Promise<void> {
  try {
    console.log('[DEBUG] updateTerm - Request params:', req.params);
    console.log('[DEBUG] updateTerm - Request body:', JSON.stringify(req.body));
    
    const { id } = req.params;
    const { name, start_date, end_date, is_active } = req.body;
    
    console.log('[DEBUG] updateTerm - Parsed fields:', { id, name, start_date, end_date, is_active });
    
    // First, fetch the current term to compare values
    let currentTermQuery = 'SELECT * FROM terms WHERE id = $1';
    const currentTermParams: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      currentTermQuery += ' AND institution_id = $2';
      currentTermParams.push(req.user.institutionId);
    }
    
    console.log('[DEBUG] updateTerm - Fetching current term with query:', currentTermQuery);
    const currentTerm = await queryOne<Term>(currentTermQuery, currentTermParams);
    
    if (!currentTerm) {
      console.log('[DEBUG] updateTerm - Term not found');
      res.status(404).json({ error: 'Term not found' });
      return;
    }
    
    console.log('[DEBUG] updateTerm - Current term:', currentTerm);
    
    // Validate date range if both dates are provided
    if (start_date && end_date && new Date(end_date) <= new Date(start_date)) {
      console.log('[DEBUG] updateTerm - Invalid date range');
      res.status(400).json({ error: 'end_date must be after start_date' });
      return;
    }
    
    // Normalize name if provided
    const normalizedName = name && typeof name === 'string' ? name.trim() : name;
    const normalizedCurrentName = currentTerm.name && typeof currentTerm.name === 'string' ? currentTerm.name.trim() : currentTerm.name;
    
    console.log('[DEBUG] updateTerm - Name comparison:', { 
      incoming: normalizedName, 
      current: normalizedCurrentName,
      isChanging: normalizedName && normalizedName !== normalizedCurrentName
    });
    
    // Check for duplicate name if name is changing
    if (normalizedName && normalizedName !== normalizedCurrentName) {
      const institutionId = req.user && req.user.role !== 'super_admin' 
        ? req.user.institutionId 
        : currentTerm.institution_id;
      
      console.log('[DEBUG] updateTerm - Checking for duplicate name:', normalizedName);
      const existingTerm = await queryOne<Term>(
        'SELECT id FROM terms WHERE institution_id = $1 AND id != $2 AND UPPER(TRIM(name)) = UPPER(TRIM($3))',
        [institutionId, id, normalizedName]
      );
      
      console.log('[DEBUG] updateTerm - Duplicate check result:', existingTerm ? `Found ID: ${existingTerm.id}` : 'Not found');
      
      if (existingTerm) {
        res.status(400).json({ error: 'Term with this name already exists in this institution' });
        return;
      }
    }
    
    // Build dynamic update query
    const updates: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;
    
    if (normalizedName && normalizedName !== normalizedCurrentName) {
      updates.push(`name = $${paramIndex++}`);
      params.push(normalizedName);
    }
    
    if (start_date !== undefined && start_date !== null) {
      updates.push(`start_date = $${paramIndex++}`);
      params.push(start_date);
    }
    
    if (end_date !== undefined && end_date !== null) {
      updates.push(`end_date = $${paramIndex++}`);
      params.push(end_date);
    }
    
    if (is_active !== undefined && is_active !== null) {
      updates.push(`is_active = $${paramIndex++}`);
      params.push(is_active);
    }
    
    if (updates.length === 0) {
      console.log('[DEBUG] updateTerm - No changes detected, returning current term');
      res.json(currentTerm);
      return;
    }
    
    let queryText = `UPDATE terms SET ${updates.join(', ')} WHERE id = $${paramIndex++}`;
    params.push(id);
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ` AND institution_id = $${paramIndex++}`;
      params.push(req.user.institutionId);
    }
    
    queryText += ' RETURNING *';
    
    console.log('[DEBUG] updateTerm - Update query:', queryText);
    console.log('[DEBUG] updateTerm - Update params:', params);
    
    const term = await queryOne<Term>(queryText, params);
    
    console.log('[DEBUG] updateTerm - Update result:', term ? `Success - ID: ${term.id}` : 'Failed - no result');
    
    if (!term) {
      res.status(404).json({ error: 'Term not found' });
      return;
    }
    
    await logAction(req, 'TERM_UPDATE', 'term', term.id, { name });
    
    res.json(term);
  } catch (error: any) {
    console.error('[DEBUG] updateTerm - Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      constraint: error.constraint,
      stack: error.stack
    });
    if (error.code === '23505') {
      res.status(400).json({ error: 'Term with this name already exists in this institution', details: error.detail });
      return;
    }
    res.status(500).json({ error: 'Failed to update term', details: error.message });
  }
}

export async function deleteTerm(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'DELETE FROM terms WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const result = await query(queryText, params);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Term not found' });
      return;
    }
    
    await logAction(req, 'TERM_DELETE', 'term', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete term error:', error);
    res.status(500).json({ error: 'Failed to delete term' });
  }
}

