import { Response } from 'express';
import { queryMany } from '../db/query';
import { RequestWithUser } from '../types';

export interface AuditLog {
  id: number;
  institution_id: number | null;
  user_id: number;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  details: any;
  ip_address: string | null;
  created_at: Date;
  user_email?: string;
  user_full_name?: string;
  institution_name?: string;
}

export async function listAuditLogs(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { limit = 100, offset = 0, institution_id, action } = req.query;
    
    let query = `
      SELECT 
        al.*,
        u.email as user_email,
        u.full_name as user_full_name,
        i.name as institution_name
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      LEFT JOIN institutions i ON al.institution_id = i.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramCount = 1;
    
    if (institution_id) {
      query += ` AND al.institution_id = $${paramCount++}`;
      params.push(institution_id);
    }
    
    if (action) {
      query += ` AND al.action = $${paramCount++}`;
      params.push(action);
    }
    
    query += ` ORDER BY al.created_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    params.push(parseInt(limit as string), parseInt(offset as string));
    
    const logs = await queryMany<AuditLog>(query, params);
    res.json(logs);
  } catch (error) {
    console.error('List audit logs error:', error);
    res.status(500).json({ error: 'Failed to list audit logs' });
  }
}

