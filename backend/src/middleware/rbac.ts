import { Response, NextFunction } from 'express';
import { RequestWithUser, UserRole } from '../types';

type RolePermission = {
  [key in UserRole]?: boolean;
};

type RoutePermission = {
  [method: string]: RolePermission;
};

/**
 * RBAC Middleware - Check if user role has permission
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: RequestWithUser, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }
    
    next();
  };
}

/**
 * Super Admin only
 */
export const requireSuperAdmin = requireRole('super_admin');

/**
 * Admin or Super Admin
 */
export const requireAdmin = requireRole('admin', 'super_admin');

/**
 * Admin or Scheduler
 */
export const requireAdminOrScheduler = requireRole('admin', 'scheduler');

/**
 * Scheduler only
 */
export const requireScheduler = requireRole('scheduler');

/**
 * Any authenticated user
 */
export const requireAuth = (req: RequestWithUser, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  next();
};

