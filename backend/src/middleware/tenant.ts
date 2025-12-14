import { Response, NextFunction } from 'express';
import { RequestWithUser } from '../types';

/**
 * Multi-tenant guard - Ensures user can only access their institution's data
 * For super_admin, this middleware should be skipped
 */
export function requireTenant(
  req: RequestWithUser,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  
  // Super admin can access all institutions
  if (req.user.role === 'super_admin') {
    next();
    return;
  }
  
  // Other roles must have an institution
  if (!req.user.institutionId) {
    res.status(403).json({ error: 'User must belong to an institution' });
    return;
  }
  
  next();
}

/**
 * Extract institution_id from request (body, params, or query)
 * and ensure it matches user's institution (unless super_admin)
 */
export function validateInstitutionAccess(
  req: RequestWithUser,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  
  // Super admin can access any institution
  if (req.user.role === 'super_admin') {
    next();
    return;
  }
  
  // Get institution_id from various sources
  const institutionId = 
    req.body?.institution_id || 
    req.params?.institution_id || 
    req.query?.institution_id;
  
  if (institutionId && parseInt(institutionId) !== req.user.institutionId) {
    res.status(403).json({ error: 'Cannot access other institution data' });
    return;
  }
  
  // Auto-inject user's institution_id into body if not present
  if (req.body && !req.body.institution_id) {
    req.body.institution_id = req.user.institutionId;
  }
  
  next();
}

