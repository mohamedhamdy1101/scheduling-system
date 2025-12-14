import { Response } from 'express';
import { queryOne, queryMany, query } from '../db/query';
import { Institution } from '../types';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';
import { createError } from '../middleware/errorHandler';

export async function listInstitutions(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const institutions = await queryMany<Institution>(
      'SELECT * FROM institutions ORDER BY name'
    );
    res.json(institutions);
  } catch (error) {
    console.error('List institutions error:', error);
    res.status(500).json({ error: 'Failed to list institutions' });
  }
}

export async function getInstitution(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const institution = await queryOne<Institution>(
      'SELECT * FROM institutions WHERE id = $1',
      [id]
    );
    
    if (!institution) {
      res.status(404).json({ error: 'Institution not found' });
      return;
    }
    
    res.json(institution);
  } catch (error) {
    console.error('Get institution error:', error);
    res.status(500).json({ error: 'Failed to get institution' });
  }
}

export async function createInstitution(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { name, domain } = req.body;
    
    if (!name) {
      res.status(400).json({ error: 'Name is required' });
      return;
    }
    
    // Trim whitespace from name and domain
    const trimmedName = name.trim();
    const trimmedDomain = domain ? domain.trim() : null;
    
    // Check if institution with same name already exists (case-insensitive)
    const existing = await queryOne<Institution>(
      'SELECT * FROM institutions WHERE LOWER(name) = LOWER($1)',
      [trimmedName]
    );
    
    if (existing) {
      res.status(400).json({ error: 'An institution with this name already exists' });
      return;
    }
    
    // Check if domain is provided and if another institution already uses it
    if (trimmedDomain) {
      const existingDomain = await queryOne<Institution>(
        'SELECT * FROM institutions WHERE domain = $1',
        [trimmedDomain]
      );
      
      if (existingDomain) {
        res.status(400).json({ error: 'An institution with this domain already exists' });
        return;
      }
    }
    
    const institution = await queryOne<Institution>(
      `INSERT INTO institutions (name, domain)
       VALUES ($1, $2)
       RETURNING *`,
      [trimmedName, trimmedDomain]
    );
    
    if (!institution) {
      res.status(500).json({ error: 'Failed to create institution' });
      return;
    }
    
    await logAction(req, 'INSTITUTION_CREATE', 'institution', institution.id, { name: trimmedName });
    
    res.status(201).json(institution);
  } catch (error: any) {
    console.error('Create institution error:', error);
    // Fallback for any database constraint violations
    if (error.code === '23505') {
      const constraint = error.constraint || '';
      if (constraint.includes('domain')) {
        res.status(400).json({ error: 'An institution with this domain already exists' });
      } else {
        res.status(400).json({ error: 'An institution with this name already exists' });
      }
      return;
    }
    res.status(500).json({ error: 'Failed to create institution' });
  }
}

export async function updateInstitution(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { name, domain } = req.body;
    
    const institution = await queryOne<Institution>(
      `UPDATE institutions 
       SET name = COALESCE($1, name), domain = COALESCE($2, domain), updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [name, domain, id]
    );
    
    if (!institution) {
      res.status(404).json({ error: 'Institution not found' });
      return;
    }
    
    await logAction(req, 'INSTITUTION_UPDATE', 'institution', institution.id, { name, domain });
    
    res.json(institution);
  } catch (error) {
    console.error('Update institution error:', error);
    res.status(500).json({ error: 'Failed to update institution' });
  }
}

export async function deleteInstitution(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    const result = await query('DELETE FROM institutions WHERE id = $1', [id]);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Institution not found' });
      return;
    }
    
    await logAction(req, 'INSTITUTION_DELETE', 'institution', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete institution error:', error);
    res.status(500).json({ error: 'Failed to delete institution' });
  }
}

