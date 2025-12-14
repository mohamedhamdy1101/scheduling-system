import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { queryOne, query } from '../db/query';
import { generateToken } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';
import { User, JWTPayload } from '../types';
import { logAction } from '../services/auditLog';
import { RequestWithUser } from '../types';

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password required' });
      return;
    }
    
    const user = await queryOne<User>(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );
    
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    
    const payload: JWTPayload = {
      userId: user.id,
      role: user.role,
      institutionId: user.institution_id,
      email: user.email,
    };
    
    const token = generateToken(payload);
    
    await logAction(req as RequestWithUser, 'LOGIN', 'user', user.id);
    
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        full_name: user.full_name,
        institution_id: user.institution_id,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
}

export async function register(req: Request, res: Response): Promise<void> {
  try {
    const { email, password, full_name, role, institution_id } = req.body;
    const reqUser = (req as RequestWithUser).user;
    
    // Only super_admin can register new users
    if (!reqUser || reqUser.role !== 'super_admin') {
      res.status(403).json({ error: 'Only super admin can register users' });
      return;
    }
    
    if (!email || !password || !full_name || !role) {
      res.status(400).json({ error: 'Email, password, full_name, and role required' });
      return;
    }
    
    // Check if user exists
    const existing = await queryOne<User>('SELECT id FROM users WHERE email = $1', [email]);
    if (existing) {
      res.status(400).json({ error: 'User already exists' });
      return;
    }
    
    const passwordHash = await bcrypt.hash(password, 10);
    
    const user = await queryOne<User>(
      `INSERT INTO users (email, password_hash, full_name, role, institution_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [email, passwordHash, full_name, role, institution_id || null]
    );
    
    if (!user) {
      res.status(500).json({ error: 'Failed to create user' });
      return;
    }
    
    await logAction(reqUser, 'USER_CREATE', 'user', user.id, { email, role });
    
    res.status(201).json({
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
      institution_id: user.institution_id,
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
}

export async function getCurrentUser(req: Request, res: Response): Promise<void> {
  try {
    const reqUser = (req as RequestWithUser).user;
    if (!reqUser) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const user = await queryOne<User>(
      'SELECT id, email, role, full_name, institution_id, department_id, created_at FROM users WHERE id = $1',
      [reqUser.userId]
    );
    
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    
    res.json({
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
      institution_id: user.institution_id,
      department_id: user.department_id,
      created_at: user.created_at,
    });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
}

