import { Response } from 'express';
import { queryOne, queryMany, query } from '../db/query';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';

interface Group {
  id: number;
  institution_id: number;
  name: string;
  size: number;
  program: string | null;
  year: number | null;
  working_days: number[];
  off_days: number[];
  created_at: Date;
}

export async function listGroups(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT * FROM groups';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    queryText += ' ORDER BY name';
    
    const groups = await queryMany<Group>(queryText, params);
    res.json(groups);
  } catch (error) {
    console.error('List groups error:', error);
    res.status(500).json({ error: 'Failed to list groups' });
  }
}

export async function getGroup(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'SELECT * FROM groups WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const group = await queryOne<Group>(queryText, params);
    
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }
    
    res.json(group);
  } catch (error) {
    console.error('Get group error:', error);
    res.status(500).json({ error: 'Failed to get group' });
  }
}

export async function createGroup(req: RequestWithUser, res: Response): Promise<void> {
  try {
    console.log('[DEBUG] createGroup - Request body:', JSON.stringify(req.body));
    
    if (!req.user) {
      console.log('[DEBUG] createGroup - No user found');
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    console.log('[DEBUG] createGroup - User:', { id: req.user.userId, role: req.user.role, institutionId: req.user.institutionId });
    
    const { name, size, program, year, working_days, off_days } = req.body;
    console.log('[DEBUG] createGroup - Parsed fields:', { name, size, program, year, working_days, off_days });
    
    if (!name) {
      console.log('[DEBUG] createGroup - Missing required field: name');
      res.status(400).json({ error: 'Name is required' });
      return;
    }
    
    // Normalize name (trimmed)
    const normalizedName = typeof name === 'string' ? name.trim() : name;
    console.log('[DEBUG] createGroup - Normalized name:', normalizedName);
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    console.log('[DEBUG] createGroup - Institution ID:', institutionId);
    
    if (!institutionId) {
      console.log('[DEBUG] createGroup - No institution ID');
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    // Check if a group with this name already exists (case-insensitive check)
    console.log('[DEBUG] createGroup - Checking for existing group with name:', normalizedName);
    const existingGroup = await queryOne<Group>(
      'SELECT id FROM groups WHERE institution_id = $1 AND TRIM(name) = $2',
      [institutionId, normalizedName]
    );
    
    console.log('[DEBUG] createGroup - Existing group check result:', existingGroup ? `Found ID: ${existingGroup.id}` : 'Not found');
    
    if (existingGroup) {
      res.status(400).json({ error: 'Group with this name already exists in this institution' });
      return;
    }
    
    console.log('[DEBUG] createGroup - Attempting insert with:', {
      institutionId,
      name: normalizedName,
      size: size || 30,
      program: program || null,
      year: year || null,
      working_days: working_days || [1, 2, 3, 4, 5],
      off_days: off_days || []
    });
    
    const group = await queryOne<Group>(
      `INSERT INTO groups (institution_id, name, size, program, year, working_days, off_days)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        institutionId,
        normalizedName,
        size || 30,
        program || null,
        year || null,
        working_days || [1, 2, 3, 4, 5],
        off_days || [],
      ]
    );
    
    console.log('[DEBUG] createGroup - Insert result:', group ? `Success - ID: ${group.id}` : 'Failed - no result');
    
    if (!group) {
      res.status(500).json({ error: 'Failed to create group' });
      return;
    }
    
    await logAction(req, 'GROUP_CREATE', 'group', group.id, { name });
    
    res.status(201).json(group);
  } catch (error: any) {
    console.error('[DEBUG] createGroup - Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      constraint: error.constraint,
      stack: error.stack
    });
    if (error.code === '23505') {
      res.status(400).json({ error: 'Group with this name already exists in this institution', details: error.detail });
      return;
    }
    res.status(500).json({ error: 'Failed to create group', details: error.message });
  }
}

export async function updateGroup(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { name, size, program, year, working_days, off_days } = req.body;
    
    // First, get the current group to check if name is changing
    let checkQuery = 'SELECT * FROM groups WHERE id = $1';
    const checkParams: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      checkQuery += ' AND institution_id = $2';
      checkParams.push(req.user.institutionId);
    }
    
    const currentGroup = await queryOne<Group>(checkQuery, checkParams);
    
    if (!currentGroup) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }
    
    // Normalize name for comparison (trimmed)
    const normalizedName = name && typeof name === 'string' && name.trim() ? name.trim() : null;
    const normalizedCurrentName = currentGroup.name && typeof currentGroup.name === 'string' ? currentGroup.name.trim() : null;
    
    // Check if name is actually changing
    const nameIsChanging = normalizedName && normalizedName !== normalizedCurrentName;
    
    // If name is being changed, check if another group with that name exists
    if (nameIsChanging) {
      const institutionId = req.user && req.user.role !== 'super_admin' 
        ? req.user.institutionId 
        : currentGroup.institution_id;
      
      const existingGroup = await queryOne<Group>(
        'SELECT id FROM groups WHERE institution_id = $1 AND TRIM(name) = $2 AND id != $3',
        [institutionId, normalizedName, id]
      );
      
      if (existingGroup) {
        res.status(400).json({ error: 'Group with this name already exists in this institution' });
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
    
    if (size !== undefined && size !== null) {
      updates.push(`size = $${paramIndex++}`);
      params.push(size);
    }
    
    if (program !== undefined) {
      updates.push(`program = $${paramIndex++}`);
      params.push(typeof program === 'string' ? program.trim() : program);
    }
    
    if (year !== undefined && year !== null) {
      updates.push(`year = $${paramIndex++}`);
      params.push(year);
    }
    
    if (working_days !== undefined) {
      updates.push(`working_days = $${paramIndex++}`);
      params.push(working_days);
    }
    
    if (off_days !== undefined) {
      updates.push(`off_days = $${paramIndex++}`);
      params.push(off_days);
    }
    
    if (updates.length === 0) {
      // No changes, return current group
      res.json(currentGroup);
      return;
    }
    
    let whereClause = `WHERE id = $${paramIndex++}`;
    params.push(id);
    
    if (req.user && req.user.role !== 'super_admin') {
      whereClause += ` AND institution_id = $${paramIndex++}`;
      params.push(req.user.institutionId);
    }
    
    const queryText = `
      UPDATE groups 
      SET ${updates.join(', ')}
      ${whereClause}
      RETURNING *
    `;
    
    const group = await queryOne<Group>(queryText, params);
    
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }
    
    await logAction(req, 'GROUP_UPDATE', 'group', group.id, { name });
    
    res.json(group);
  } catch (error: any) {
    console.error('[DEBUG] updateGroup - Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      constraint: error.constraint,
      stack: error.stack
    });
    if (error.code === '23505') {
      res.status(400).json({ error: 'Group with this name already exists', details: error.detail });
      return;
    }
    res.status(500).json({ error: 'Failed to update group', details: error.message });
  }
}

export async function deleteGroup(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'DELETE FROM groups WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const result = await query(queryText, params);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }
    
    await logAction(req, 'GROUP_DELETE', 'group', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete group error:', error);
    res.status(500).json({ error: 'Failed to delete group' });
  }
}

