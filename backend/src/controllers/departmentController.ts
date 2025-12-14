import { Response } from 'express';
import { queryOne, queryMany, query } from '../db/query';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';
import { toCamelCase } from '../utils/transform';

interface Department {
  id: number;
  institution_id: number;
  name: string;
  code?: string;
  created_at: Date;
  updated_at: Date;
}

export async function listDepartments(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT * FROM departments';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    queryText += ' ORDER BY name';
    
    const departments = await queryMany<Department>(queryText, params);
    res.json(toCamelCase(departments));
  } catch (error) {
    console.error('List departments error:', error);
    res.status(500).json({ error: 'Failed to list departments' });
  }
}

export async function getDepartment(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'SELECT * FROM departments WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const department = await queryOne<Department>(queryText, params);
    
    if (!department) {
      res.status(404).json({ error: 'Department not found' });
      return;
    }
    
    res.json(toCamelCase(department));
  } catch (error) {
    console.error('Get department error:', error);
    res.status(500).json({ error: 'Failed to get department' });
  }
}

export async function createDepartment(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const { name, code } = req.body;
    
    if (!name) {
      res.status(400).json({ error: 'Name is required' });
      return;
    }
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    const department = await queryOne<Department>(
      `INSERT INTO departments (institution_id, name, code)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [institutionId, name, code || null]
    );
    
    if (!department) {
      res.status(500).json({ error: 'Failed to create department' });
      return;
    }
    
    await logAction(req, 'DEPARTMENT_CREATE', 'department', department.id, { name, code });
    
    res.status(201).json(toCamelCase(department));
  } catch (error: any) {
    if (error.code === '23505') {
      res.status(400).json({ error: 'Department with this name already exists in this institution' });
      return;
    }
    console.error('Create department error:', error);
    res.status(500).json({ error: 'Failed to create department' });
  }
}

export async function updateDepartment(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { name, code } = req.body;
    
    const params: any[] = [];
    const updates: string[] = [];
    
    if (name !== undefined) {
      params.push(typeof name === 'string' ? name.trim() : name);
      updates.push(`name = $${params.length}`);
    }
    
    if (code !== undefined) {
      params.push(code || null);
      updates.push(`code = $${params.length}`);
    }
    
    if (updates.length === 0) {
      res.status(400).json({ error: 'No fields to update' });
      return;
    }
    
    updates.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);
    
    let whereClause = `WHERE id = $${params.length}`;
    
    if (req.user && req.user.role !== 'super_admin') {
      params.push(req.user.institutionId);
      whereClause += ` AND institution_id = $${params.length}`;
    }
    
    const queryText = `
      UPDATE departments 
      SET ${updates.join(', ')}
      ${whereClause}
      RETURNING *
    `;
    
    const department = await queryOne<Department>(queryText, params);
    
    if (!department) {
      res.status(404).json({ error: 'Department not found' });
      return;
    }
    
    await logAction(req, 'DEPARTMENT_UPDATE', 'department', department.id, { name, code });
    
    res.json(toCamelCase(department));
  } catch (error: any) {
    if (error.code === '23505') {
      res.status(400).json({ error: 'Department with this name already exists' });
      return;
    }
    console.error('Update department error:', error);
    res.status(500).json({ error: 'Failed to update department' });
  }
}

export async function deleteDepartment(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'DELETE FROM departments WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const result = await query(queryText, params);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Department not found' });
      return;
    }
    
    await logAction(req, 'DEPARTMENT_DELETE', 'department', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete department error:', error);
    res.status(500).json({ error: 'Failed to delete department' });
  }
}

