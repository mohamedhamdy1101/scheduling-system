import { Response } from 'express';
import bcrypt from 'bcrypt';
import { queryOne, queryMany, query } from '../db/query';
import { User } from '../types';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';
import { toCamelCase } from '../utils/transform';

export async function listUsers(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    // Super admin can see all, admin sees only their institution
    let queryText = `
      SELECT id, email, role, full_name, institution_id, department_id, created_at, updated_at
      FROM users
    `;
    const params: any[] = [];
    let paramIndex = 1;
    const conditions: string[] = [];
    
    // Filter by role if provided in query
    if (req.query.role) {
      conditions.push(`role = $${paramIndex++}`);
      params.push(req.query.role);
    }
    
    // Filter by institution if not super admin
    if (req.user.role !== 'super_admin') {
      conditions.push(`institution_id = $${paramIndex++}`);
      params.push(req.user.institutionId);
    }
    
    if (conditions.length > 0) {
      queryText += ' WHERE ' + conditions.join(' AND ');
    }
    
    queryText += ' ORDER BY created_at DESC';
    
    const users = await queryMany<User>(queryText, params);
    res.json(toCamelCase(users));
  } catch (error) {
    console.error('List users error:', error);
    res.status(500).json({ error: 'Failed to list users' });
  }
}

export async function getUser(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = `
      SELECT id, email, role, full_name, institution_id, department_id, created_at, updated_at
      FROM users WHERE id = $1
    `;
    const params: any[] = [id];
    
    if (req.user?.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user?.institutionId);
    }
    
    const user = await queryOne<User>(queryText, params);
    
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    
    res.json(toCamelCase(user));
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
}

export async function createUser(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let { email, password, full_name, role, department_id } = req.body;
    
    if (!email || !password || !full_name || !role) {
      res.status(400).json({ error: 'Email, password, full_name, and role are required' });
      return;
    }
    
    // Trim and lowercase email for consistency
    email = email.trim().toLowerCase();
    full_name = full_name.trim();
    
    console.log('[CREATE USER] Input:', { email, full_name, role, originalEmail: req.body.email });
    
    // Admin can only create users for their institution
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    if (!institutionId && role !== 'super_admin') {
      res.status(400).json({ error: 'Institution is required for non-super-admin users' });
      return;
    }
    
    // Check if user exists (case-insensitive email comparison)
    const existing = await queryOne<User>('SELECT id, email FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    console.log('[CREATE USER] Existing user check:', { email, found: !!existing, existingEmail: existing?.email });
    
    if (existing) {
      console.log('[CREATE USER] Duplicate email found:', { requested: email, existing: existing.email });
      res.status(400).json({ error: `A user with this email already exists (found: ${existing.email})` });
      return;
    }
    
    // Also check all users for debugging
    const allUsers = await queryMany<User>('SELECT id, email FROM users LIMIT 10');
    console.log('[CREATE USER] All users in database:', allUsers.map(u => ({ id: u.id, email: u.email })));
    
    const passwordHash = await bcrypt.hash(password, 10);
    
    console.log('[CREATE USER] Attempting insert:', { email, institutionId, role });
    
    const user = await queryOne<User>(
      `INSERT INTO users (email, password_hash, full_name, role, institution_id, department_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, email, role, full_name, institution_id, department_id, created_at`,
      [email, passwordHash, full_name, role, institutionId || null, department_id || null]
    );
    
    if (!user) {
      console.log('[CREATE USER] Insert returned null');
      res.status(500).json({ error: 'Failed to create user' });
      return;
    }
    
    console.log('[CREATE USER] User created successfully:', { id: user.id, email: user.email });
    
    await logAction(req, 'USER_CREATE', 'user', user.id, { email, role });
    
    res.status(201).json(toCamelCase(user));
  } catch (error: any) {
    console.error('[CREATE USER] Error caught:', {
      code: error.code,
      constraint: error.constraint,
      detail: error.detail,
      message: error.message,
      stack: error.stack
    });
    
    if (error.code === '23505') {
      const constraint = error.constraint || '';
      if (constraint.includes('email')) {
        res.status(400).json({ error: `User with this email already exists (constraint: ${constraint})` });
      } else {
        res.status(400).json({ error: `Unique constraint violation: ${constraint}` });
      }
      return;
    }
    res.status(500).json({ error: 'Failed to create user', details: error.message });
  }
}

export async function updateUser(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const { id } = req.params;
    const { email, full_name, role, department_id, password } = req.body;
    
    // Check if user exists and belongs to same institution (unless super admin)
    let checkQuery = 'SELECT * FROM users WHERE id = $1';
    const checkParams: any[] = [id];
    
    if (req.user.role !== 'super_admin') {
      checkQuery += ' AND institution_id = $2';
      checkParams.push(req.user.institutionId);
    }
    
    const existing = await queryOne<User>(checkQuery, checkParams);
    if (!existing) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    
    // Build update query
    const updates: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;
    
    if (email !== undefined) {
      updates.push(`email = $${paramIndex++}`);
      params.push(email);
    }
    if (full_name !== undefined) {
      updates.push(`full_name = $${paramIndex++}`);
      params.push(full_name);
    }
    if (role !== undefined) {
      updates.push(`role = $${paramIndex++}`);
      params.push(role);
    }
    if (department_id !== undefined) {
      updates.push(`department_id = $${paramIndex++}`);
      params.push(department_id);
    }
    if (password) {
      const passwordHash = await bcrypt.hash(password, 10);
      updates.push(`password_hash = $${paramIndex++}`);
      params.push(passwordHash);
    }
    
    if (updates.length === 0) {
      res.status(400).json({ error: 'No fields to update' });
      return;
    }
    
    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    params.push(id);
    
    const user = await queryOne<User>(
      `UPDATE users 
       SET ${updates.join(', ')}
       WHERE id = $${paramIndex}
       RETURNING id, email, role, full_name, institution_id, department_id, created_at, updated_at`,
      params
    );
    
    if (!user) {
      res.status(500).json({ error: 'Failed to update user' });
      return;
    }
    
    await logAction(req, 'USER_UPDATE', 'user', user.id, { email, role });
    
    res.json(toCamelCase(user));
  } catch (error: any) {
    if (error.code === '23505') {
      res.status(400).json({ error: 'User with this email already exists' });
      return;
    }
    console.error('Update user error:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
}

export async function deleteUser(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const { id } = req.params;
    
    // Check if user exists and belongs to same institution (unless super admin)
    let checkQuery = 'SELECT id FROM users WHERE id = $1';
    const checkParams: any[] = [id];
    
    if (req.user.role !== 'super_admin') {
      checkQuery += ' AND institution_id = $2';
      checkParams.push(req.user.institutionId);
    }
    
    const existing = await queryOne<User>(checkQuery, checkParams);
    if (!existing) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    
    const result = await query('DELETE FROM users WHERE id = $1', [id]);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    
    await logAction(req, 'USER_DELETE', 'user', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
}

