import { Response } from 'express';
import { queryOne, queryMany, query } from '../db/query';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';

interface Hall {
  id: number;
  institution_id: number;
  name: string;
  capacity: number;
  is_lab: boolean;
  building: string | null;
  accessibility_resources: string | null;
  created_at: Date;
}

export async function listHalls(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT * FROM halls';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    queryText += ' ORDER BY name';
    
    const halls = await queryMany<Hall>(queryText, params);
    res.json(halls);
  } catch (error) {
    console.error('List halls error:', error);
    res.status(500).json({ error: 'Failed to list halls' });
  }
}

export async function getHall(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'SELECT * FROM halls WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const hall = await queryOne<Hall>(queryText, params);
    
    if (!hall) {
      res.status(404).json({ error: 'Hall not found' });
      return;
    }
    
    res.json(hall);
  } catch (error) {
    console.error('Get hall error:', error);
    res.status(500).json({ error: 'Failed to get hall' });
  }
}

export async function createHall(req: RequestWithUser, res: Response): Promise<void> {
  try {
    console.log('[DEBUG] createHall - Request body:', JSON.stringify(req.body));
    
    if (!req.user) {
      console.log('[DEBUG] createHall - No user found');
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    console.log('[DEBUG] createHall - User:', { id: req.user.userId, role: req.user.role, institutionId: req.user.institutionId });
    
    const { name, capacity, is_lab, building, accessibility_resources } = req.body;
    console.log('[DEBUG] createHall - Parsed fields:', { name, capacity, is_lab, building, accessibility_resources });
    
    if (!name || !capacity) {
      console.log('[DEBUG] createHall - Missing required fields');
      res.status(400).json({ error: 'Name and capacity are required' });
      return;
    }
    
    // Normalize name (trimmed)
    const normalizedName = typeof name === 'string' ? name.trim() : name;
    console.log('[DEBUG] createHall - Normalized name:', normalizedName);
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    console.log('[DEBUG] createHall - Institution ID:', institutionId);
    
    if (!institutionId) {
      console.log('[DEBUG] createHall - No institution ID');
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    // Check if a hall with this name already exists (case-insensitive, trimmed comparison)
    // Since PostgreSQL unique constraints are case-sensitive by default, we need to check case-insensitively
    console.log('[DEBUG] createHall - Checking for existing hall with name (case-insensitive):', normalizedName);
    const existingHall = await queryOne<Hall>(
      'SELECT id FROM halls WHERE institution_id = $1 AND UPPER(TRIM(name)) = UPPER(TRIM($2))',
      [institutionId, normalizedName]
    );
    
    console.log('[DEBUG] createHall - Existing hall check (case-insensitive) result:', existingHall ? `Found ID: ${existingHall.id}` : 'Not found');
    
    if (existingHall) {
      res.status(400).json({ error: 'Hall with this name already exists in this institution' });
      return;
    }
    
    // Also check for exact match (case-sensitive) in case our case-insensitive check missed it
    // This handles the case where DB has exact same name with different case
    console.log('[DEBUG] createHall - Checking for existing hall with name (exact match):', normalizedName);
    const existingHallExact = await queryOne<Hall>(
      'SELECT id FROM halls WHERE institution_id = $1 AND name = $2',
      [institutionId, normalizedName]
    );
    
    console.log('[DEBUG] createHall - Existing hall check (exact match) result:', existingHallExact ? `Found ID: ${existingHallExact.id}` : 'Not found');
    
    if (existingHallExact) {
      res.status(400).json({ error: 'Hall with this name already exists in this institution' });
      return;
    }
    
    console.log('[DEBUG] createHall - Attempting insert with:', {
      institutionId,
      name: normalizedName,
      capacity,
      is_lab: is_lab || false,
      building: typeof building === 'string' ? building.trim() : (building || null),
      accessibility_resources: typeof accessibility_resources === 'string' ? accessibility_resources.trim() : (accessibility_resources || null)
    });
    
    const hall = await queryOne<Hall>(
      `INSERT INTO halls (institution_id, name, capacity, is_lab, building, accessibility_resources)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        institutionId,
        normalizedName,
        capacity,
        is_lab || false,
        typeof building === 'string' ? building.trim() : (building || null),
        typeof accessibility_resources === 'string' ? accessibility_resources.trim() : (accessibility_resources || null),
      ]
    );
    
    console.log('[DEBUG] createHall - Insert result:', hall ? `Success - ID: ${hall.id}` : 'Failed - no result');
    
    if (!hall) {
      res.status(500).json({ error: 'Failed to create hall' });
      return;
    }
    
    await logAction(req, 'HALL_CREATE', 'hall', hall.id, { name, capacity });
    
    res.status(201).json(hall);
  } catch (error: any) {
    console.error('[DEBUG] createHall - Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      constraint: error.constraint,
      stack: error.stack
    });
    if (error.code === '23505') {
      // Database unique constraint violation - this means our pre-check missed it
      // Possibly due to case sensitivity or whitespace differences
      res.status(400).json({ error: 'Hall with this name already exists in this institution', details: error.detail });
      return;
    }
    res.status(500).json({ error: 'Failed to create hall', details: error.message });
  }
}

export async function updateHall(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { name, capacity, is_lab, building, accessibility_resources } = req.body;
    
    // First, get the current hall to check if name is changing
    let checkQuery = 'SELECT * FROM halls WHERE id = $1';
    const checkParams: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      checkQuery += ' AND institution_id = $2';
      checkParams.push(req.user.institutionId);
    }
    
    const currentHall = await queryOne<Hall>(checkQuery, checkParams);
    
    if (!currentHall) {
      res.status(404).json({ error: 'Hall not found' });
      return;
    }
    
    // Normalize name for comparison (trimmed)
    const normalizedName = name && typeof name === 'string' && name.trim() ? name.trim() : null;
    const normalizedCurrentName = currentHall.name && typeof currentHall.name === 'string' ? currentHall.name.trim() : null;
    
    // Check if name is actually changing
    const nameIsChanging = normalizedName && normalizedName !== normalizedCurrentName;
    
    // If name is being changed, check if another hall with that name exists
    if (nameIsChanging) {
      const institutionId = req.user && req.user.role !== 'super_admin' 
        ? req.user.institutionId 
        : currentHall.institution_id;
      
      const existingHall = await queryOne<Hall>(
        'SELECT id FROM halls WHERE institution_id = $1 AND TRIM(name) = $2 AND id != $3',
        [institutionId, normalizedName, id]
      );
      
      if (existingHall) {
        res.status(400).json({ error: 'Hall with this name already exists in this institution' });
        return;
      }
    }
    
    // Build updates array - only update name if it's actually changing
    const updates: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;
    
    if (nameIsChanging) {
      updates.push(`name = $${paramIndex++}`);
      params.push(normalizedName);
    }
    
    if (capacity !== undefined && capacity !== null) {
      updates.push(`capacity = $${paramIndex++}`);
      params.push(capacity);
    }
    
    if (is_lab !== undefined && is_lab !== null) {
      updates.push(`is_lab = $${paramIndex++}`);
      params.push(is_lab);
    }
    
    if (building !== undefined) {
      updates.push(`building = $${paramIndex++}`);
      params.push(typeof building === 'string' ? building.trim() : building);
    }
    
    if (accessibility_resources !== undefined) {
      updates.push(`accessibility_resources = $${paramIndex++}`);
      params.push(typeof accessibility_resources === 'string' ? accessibility_resources.trim() : accessibility_resources);
    }
    
    if (updates.length === 0) {
      // No changes, return current hall
      res.json(currentHall);
      return;
    }
    
    let whereClause = `WHERE id = $${paramIndex++}`;
    params.push(id);
    
    if (req.user && req.user.role !== 'super_admin') {
      whereClause += ` AND institution_id = $${paramIndex++}`;
      params.push(req.user.institutionId);
    }
    
    const queryText = `
      UPDATE halls 
      SET ${updates.join(', ')}
      ${whereClause}
      RETURNING *
    `;
    
    const hall = await queryOne<Hall>(queryText, params);
    
    if (!hall) {
      res.status(404).json({ error: 'Hall not found' });
      return;
    }
    
    await logAction(req, 'HALL_UPDATE', 'hall', hall.id, { name });
    
    res.json(hall);
  } catch (error: any) {
    if (error.code === '23505') {
      res.status(400).json({ error: 'Hall with this name already exists' });
      return;
    }
    console.error('Update hall error:', error);
    res.status(500).json({ error: 'Failed to update hall' });
  }
}

export async function deleteHall(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'DELETE FROM halls WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const result = await query(queryText, params);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Hall not found' });
      return;
    }
    
    await logAction(req, 'HALL_DELETE', 'hall', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete hall error:', error);
    res.status(500).json({ error: 'Failed to delete hall' });
  }
}

