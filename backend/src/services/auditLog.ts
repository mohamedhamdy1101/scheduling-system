import { query } from '../db/query';
import { RequestWithUser } from '../types';

export interface AuditLogEntry {
  institution_id?: number | null;
  user_id: number;
  action: string;
  entity_type?: string;
  entity_id?: number;
  details?: Record<string, any>;
  ip_address?: string;
}

/**
 * Create an audit log entry
 */
export async function createAuditLog(entry: AuditLogEntry): Promise<void> {
  try {
    await query(
      `INSERT INTO audit_logs 
       (institution_id, user_id, action, entity_type, entity_id, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        entry.institution_id || null,
        entry.user_id,
        entry.action,
        entry.entity_type || null,
        entry.entity_id || null,
        entry.details ? JSON.stringify(entry.details) : null,
        entry.ip_address || null,
      ]
    );
  } catch (error) {
    // Don't throw - audit logging should not break the main flow
    console.error('Failed to create audit log:', error);
  }
}

/**
 * Get client IP from request
 */
export function getClientIp(req: any): string | undefined {
  return (
    req.headers['x-forwarded-for']?.split(',')[0] ||
    req.headers['x-real-ip'] ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress
  );
}

/**
 * Helper to log action from request
 */
export async function logAction(
  req: RequestWithUser,
  action: string,
  entityType?: string,
  entityId?: number,
  details?: Record<string, any>
): Promise<void> {
  if (!req.user) return;
  
  await createAuditLog({
    institution_id: req.user.institutionId || null,
    user_id: req.user.userId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    details,
    ip_address: getClientIp(req),
  });
}

