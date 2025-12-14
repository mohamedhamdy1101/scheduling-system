import { Response } from 'express';
import { queryOne, queryMany, query } from '../db/query';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';

interface Department {
  id: number;
  institution_id: number;
  name: string;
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
    res.json(departments);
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
    
    res.json(department);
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
    
    const { name } = req.body;
    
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
      `INSERT INTO departments (institution_id, name)
       VALUES ($1, $2)
       RETURNING *`,
      [institutionId, name]
    );
    
    if (!department) {
      res.status(500).json({ error: 'Failed to create department' });
      return;
    }
    
    await logAction(req, 'DEPARTMENT_CREATE', 'department', department.id, { name });
    
    res.status(201).json(department);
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
    const { name } = req.body;
    
    const params: any[] = [typeof name === 'string' ? name.trim() : name, id];
    let whereClause = 'WHERE id = $2';
    
    if (req.user && req.user.role !== 'super_admin') {
      whereClause += ' AND institution_id = $3';
      params.push(req.user.institutionId);
    }
    
    const queryText = `
      UPDATE departments 
      SET name = COALESCE($1, name), updated_at = CURRENT_TIMESTAMP
      ${whereClause}
    `;
    
    queryText += ' RETURNING *';
    
    const department = await queryOne<Department>(queryText, params);
    
    if (!department) {
      res.status(404).json({ error: 'Department not found' });
      return;
    }
    
    await logAction(req, 'DEPARTMENT_UPDATE', 'department', department.id, { name });
    
    res.json(department);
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

