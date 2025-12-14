import { Response } from 'express';
import multer from 'multer';
import { parseCSV } from '../utils/csvParser';
import { query, transaction, queryOne } from '../db/query';
import { RequestWithUser } from '../types';
import { logAction } from '../services/auditLog';

// Configure multer for memory storage
const upload = multer({ storage: multer.memoryStorage() });

export const uploadMiddleware = upload.single('file');

interface ImportResult {
  success: boolean;
  imported: number;
  errors: Array<{ row: number; field: string; message: string }>;
}

/**
 * Import teachers from CSV
 */
export async function importTeachers(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user || !req.file) {
      res.status(400).json({ error: 'File is required' });
      return;
    }
    
    const csvContent = req.file.buffer.toString('utf-8');
    const expectedHeaders = ['name', 'email', 'max_daily_load', 'max_weekly_load'];
    
    const parseResult = parseCSV(csvContent, expectedHeaders, (row) => {
      if (isNaN(parseInt(row.max_daily_load))) {
        return 'max_daily_load must be a number';
      }
      if (isNaN(parseInt(row.max_weekly_load))) {
        return 'max_weekly_load must be a number';
      }
      return null;
    });
    
    if (parseResult.errors.length > 0 && parseResult.rows.length === 0) {
      res.status(400).json({
        success: false,
        imported: 0,
        errors: parseResult.errors,
      });
      return;
    }
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    let imported = 0;
    const errors: Array<{ row: number; field: string; message: string }> = [...parseResult.errors];
    
    await transaction(async (client) => {
      for (let i = 0; i < parseResult.rows.length; i++) {
        const row = parseResult.rows[i];
        const rowNum = i + 2;
        
        try {
          // Check if user exists or create
          let user = await queryOne(
            'SELECT id FROM users WHERE email = $1',
            [row.email],
            { client }
          );
          
          if (!user) {
            // Create user first
            const userResult = await query(
              `INSERT INTO users (institution_id, email, password_hash, role, full_name)
               VALUES ($1, $2, $3, $4, $5)
               RETURNING id`,
              [
                institutionId,
                row.email,
                '$2b$10$default', // Default hash, should be changed on first login
                'teacher',
                row.name,
              ],
              { client }
            );
            user = { id: userResult.rows[0].id };
          }
          
          // Generate employee_id from email (use part before @) or create one
          const employeeId = row.email.split('@')[0] || `T${user.id}`;
          
          // Check if teacher already exists for this user or employee_id
          const existingTeacher = await queryOne(
            'SELECT id FROM teachers WHERE institution_id = $1 AND (user_id = $2 OR employee_id = $3)',
            [institutionId, user.id, employeeId],
            { client }
          );
          
          if (existingTeacher) {
            // Update existing teacher
            await query(
              `UPDATE teachers 
               SET user_id = $1, max_daily_load_minutes = $2, max_weekly_load_minutes = $3
               WHERE id = $4`,
              [
                user.id,
                parseInt(row.max_daily_load) || 480,
                parseInt(row.max_weekly_load) || 2400,
                existingTeacher.id,
              ],
              { client }
            );
          } else {
            // Create new teacher with employee_id generated from email
            await query(
              `INSERT INTO teachers (institution_id, user_id, employee_id, max_daily_load_minutes, max_weekly_load_minutes)
               VALUES ($1, $2, $3, $4, $5)`,
              [
                institutionId,
                user.id,
                employeeId,
                parseInt(row.max_daily_load) || 480,
                parseInt(row.max_weekly_load) || 2400,
              ],
              { client }
            );
          }
          
          imported++;
        } catch (error: any) {
          errors.push({
            row: rowNum,
            field: 'row',
            message: error.message || 'Failed to import row',
          });
        }
      }
    });
    
    await logAction(req, 'CSV_IMPORT', 'teacher', null, { type: 'teachers', imported });
    
    res.json({
      success: errors.length === 0,
      imported,
      errors,
    });
  } catch (error) {
    console.error('Import teachers error:', error);
    res.status(500).json({ error: 'Failed to import teachers' });
  }
}

/**
 * Import courses from CSV
 */
export async function importCourses(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user || !req.file) {
      res.status(400).json({ error: 'File is required' });
      return;
    }
    
    const csvContent = req.file.buffer.toString('utf-8');
    const expectedHeaders = ['code', 'name', 'default_duration_minutes', 'weekly_sessions', 'requires_lab'];
    
    const parseResult = parseCSV(csvContent, expectedHeaders);
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    let imported = 0;
    const errors: Array<{ row: number; field: string; message: string }> = [...parseResult.errors];
    
    await transaction(async (client) => {
      for (let i = 0; i < parseResult.rows.length; i++) {
        const row = parseResult.rows[i];
        const rowNum = i + 2;
        
        try {
          await query(
            `INSERT INTO courses (institution_id, code, name, default_duration_minutes, weekly_sessions, requires_lab)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (institution_id, code) DO UPDATE
             SET name = EXCLUDED.name,
                 default_duration_minutes = EXCLUDED.default_duration_minutes,
                 weekly_sessions = EXCLUDED.weekly_sessions,
                 requires_lab = EXCLUDED.requires_lab`,
            [
              institutionId,
              row.code,
              row.name,
              parseInt(row.default_duration_minutes) || 60,
              parseInt(row.weekly_sessions) || 1,
              row.requires_lab === 'true' || row.requires_lab === '1',
            ],
            { client }
          );
          
          imported++;
        } catch (error: any) {
          errors.push({
            row: rowNum,
            field: 'row',
            message: error.message || 'Failed to import row',
          });
        }
      }
    });
    
    await logAction(req, 'CSV_IMPORT', 'course', null, { type: 'courses', imported });
    
    res.json({
      success: errors.length === 0,
      imported,
      errors,
    });
  } catch (error) {
    console.error('Import courses error:', error);
    res.status(500).json({ error: 'Failed to import courses' });
  }
}

/**
 * Import groups from CSV
 */
export async function importGroups(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user || !req.file) {
      res.status(400).json({ error: 'File is required' });
      return;
    }
    
    const csvContent = req.file.buffer.toString('utf-8');
    const expectedHeaders = ['name', 'size', 'program', 'year'];
    
    const parseResult = parseCSV(csvContent, expectedHeaders);
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    let imported = 0;
    const errors: Array<{ row: number; field: string; message: string }> = [...parseResult.errors];
    
    await transaction(async (client) => {
      for (let i = 0; i < parseResult.rows.length; i++) {
        const row = parseResult.rows[i];
        const rowNum = i + 2;
        
        try {
          await query(
            `INSERT INTO groups (institution_id, name, size, program, year, working_days)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (institution_id, name) DO UPDATE
             SET size = EXCLUDED.size,
                 program = EXCLUDED.program,
                 year = EXCLUDED.year`,
            [
              institutionId,
              row.name,
              parseInt(row.size) || 30,
              row.program || null,
              row.year ? parseInt(row.year) : null,
              [1, 2, 3, 4, 5], // Default Mon-Fri
            ],
            { client }
          );
          
          imported++;
        } catch (error: any) {
          errors.push({
            row: rowNum,
            field: 'row',
            message: error.message || 'Failed to import row',
          });
        }
      }
    });
    
    await logAction(req, 'CSV_IMPORT', 'group', null, { type: 'groups', imported });
    
    res.json({
      success: errors.length === 0,
      imported,
      errors,
    });
  } catch (error) {
    console.error('Import groups error:', error);
    res.status(500).json({ error: 'Failed to import groups' });
  }
}

/**
 * Import halls from CSV
 */
export async function importHalls(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user || !req.file) {
      res.status(400).json({ error: 'File is required' });
      return;
    }
    
    const csvContent = req.file.buffer.toString('utf-8');
    const expectedHeaders = ['name', 'capacity', 'is_lab', 'building'];
    
    const parseResult = parseCSV(csvContent, expectedHeaders);
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    let imported = 0;
    const errors: Array<{ row: number; field: string; message: string }> = [...parseResult.errors];
    
    await transaction(async (client) => {
      for (let i = 0; i < parseResult.rows.length; i++) {
        const row = parseResult.rows[i];
        const rowNum = i + 2;
        
        try {
          await query(
            `INSERT INTO halls (institution_id, name, capacity, is_lab, building)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (institution_id, name) DO UPDATE
             SET capacity = EXCLUDED.capacity,
                 is_lab = EXCLUDED.is_lab,
                 building = EXCLUDED.building`,
            [
              institutionId,
              row.name,
              parseInt(row.capacity),
              row.is_lab === 'true' || row.is_lab === '1',
              row.building || null,
            ],
            { client }
          );
          
          imported++;
        } catch (error: any) {
          errors.push({
            row: rowNum,
            field: 'row',
            message: error.message || 'Failed to import row',
          });
        }
      }
    });
    
    await logAction(req, 'CSV_IMPORT', 'hall', null, { type: 'halls', imported });
    
    res.json({
      success: errors.length === 0,
      imported,
      errors,
    });
  } catch (error) {
    console.error('Import halls error:', error);
    res.status(500).json({ error: 'Failed to import halls' });
  }
}

/**
 * Import timeslots from CSV
 */
export async function importTimeslots(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user || !req.file) {
      res.status(400).json({ error: 'File is required' });
      return;
    }
    
    const csvContent = req.file.buffer.toString('utf-8');
    const expectedHeaders = ['day_of_week', 'start_time', 'end_time'];
    
    const parseResult = parseCSV(csvContent, expectedHeaders, (row) => {
      const day = parseInt(row.day_of_week);
      if (isNaN(day) || day < 0 || day > 6) {
        return 'day_of_week must be between 0 and 6';
      }
      if (row.end_time <= row.start_time) {
        return 'end_time must be after start_time';
      }
      return null;
    });
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    let imported = 0;
    const errors: Array<{ row: number; field: string; message: string }> = [...parseResult.errors];
    
    await transaction(async (client) => {
      for (let i = 0; i < parseResult.rows.length; i++) {
        const row = parseResult.rows[i];
        const rowNum = i + 2;
        
        try {
          await query(
            `INSERT INTO timeslots (institution_id, day_of_week, start_time, end_time)
             VALUES ($1, $2, $3, $4)`,
            [
              institutionId,
              parseInt(row.day_of_week),
              row.start_time,
              row.end_time,
            ],
            { client }
          );
          
          imported++;
        } catch (error: any) {
          errors.push({
            row: rowNum,
            field: 'row',
            message: error.message || 'Failed to import row',
          });
        }
      }
    });
    
    await logAction(req, 'CSV_IMPORT', 'timeslot', null, { type: 'timeslots', imported });
    
    res.json({
      success: errors.length === 0,
      imported,
      errors,
    });
  } catch (error) {
    console.error('Import timeslots error:', error);
    res.status(500).json({ error: 'Failed to import timeslots' });
  }
}

/**
 * Import enrollments from CSV
 */
export async function importEnrollments(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user || !req.file) {
      res.status(400).json({ error: 'File is required' });
      return;
    }
    
    const csvContent = req.file.buffer.toString('utf-8');
    const expectedHeaders = ['group', 'course', 'preferred_teacher', 'sessions_required'];
    const optionalHeaders = ['preferred_teacher', 'sessions_required'];
    
    const parseResult = parseCSV(csvContent, expectedHeaders, undefined, optionalHeaders);
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    let imported = 0;
    const errors: Array<{ row: number; field: string; message: string }> = [...parseResult.errors];
    
    await transaction(async (client) => {
      for (let i = 0; i < parseResult.rows.length; i++) {
        const row = parseResult.rows[i];
        const rowNum = i + 2;
        
        try {
          // Resolve group and course by name/code
          const group = await queryOne(
            'SELECT id FROM groups WHERE institution_id = $1 AND name = $2',
            [institutionId, row.group],
            { client }
          );
          
          const course = await queryOne(
            'SELECT id FROM courses WHERE institution_id = $1 AND code = $2',
            [institutionId, row.course],
            { client }
          );
          
          if (!group) {
            errors.push({
              row: rowNum,
              field: 'group',
              message: `Group not found: ${row.group}`,
            });
            continue;
          }
          
          if (!course) {
            errors.push({
              row: rowNum,
              field: 'course',
              message: `Course not found: ${row.course}`,
            });
            continue;
          }
          
          let preferredTeacherId = null;
          if (row.preferred_teacher && row.preferred_teacher.trim()) {
            // Try to find teacher by email first, then by name
            const teacher = await queryOne(
              `SELECT t.id FROM teachers t
               JOIN users u ON t.user_id = u.id
               WHERE t.institution_id = $1 AND (u.email = $2 OR u.full_name = $2)`,
              [institutionId, row.preferred_teacher.trim()],
              { client }
            );
            preferredTeacherId = teacher?.id || null;
            if (!preferredTeacherId && row.preferred_teacher.trim()) {
              errors.push({
                row: rowNum,
                field: 'preferred_teacher',
                message: `Teacher not found: ${row.preferred_teacher}`,
              });
            }
          }
          
          await query(
            `INSERT INTO enrollments (institution_id, group_id, course_id, preferred_teacher_id, sessions_required)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (institution_id, group_id, course_id) DO UPDATE
             SET preferred_teacher_id = EXCLUDED.preferred_teacher_id,
                 sessions_required = EXCLUDED.sessions_required`,
            [
              institutionId,
              group.id,
              course.id,
              preferredTeacherId,
              row.sessions_required ? parseInt(row.sessions_required) : null,
            ],
            { client }
          );
          
          imported++;
        } catch (error: any) {
          errors.push({
            row: rowNum,
            field: 'row',
            message: error.message || 'Failed to import row',
          });
        }
      }
    });
    
    await logAction(req, 'CSV_IMPORT', 'enrollment', null, { type: 'enrollments', imported });
    
    res.json({
      success: errors.length === 0,
      imported,
      errors,
    });
  } catch (error) {
    console.error('Import enrollments error:', error);
    res.status(500).json({ error: 'Failed to import enrollments' });
  }
}

/**
 * Import availability from CSV
 */
export async function importAvailability(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user || !req.file) {
      res.status(400).json({ error: 'File is required' });
      return;
    }
    
    const csvContent = req.file.buffer.toString('utf-8');
    const expectedHeaders = ['kind', 'entity_name', 'day_of_week', 'start_time', 'end_time', 'is_available'];
    
    const parseResult = parseCSV(csvContent, expectedHeaders);
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    let imported = 0;
    const errors: Array<{ row: number; field: string; message: string }> = [...parseResult.errors];
    
    await transaction(async (client) => {
      for (let i = 0; i < parseResult.rows.length; i++) {
        const row = parseResult.rows[i];
        const rowNum = i + 2;
        
        try {
          const kind = row.kind.toLowerCase();
          if (!['teacher', 'group', 'hall'].includes(kind)) {
            errors.push({
              row: rowNum,
              field: 'kind',
              message: 'kind must be teacher, group, or hall',
            });
            continue;
          }
          
          // Resolve entity by name
          let entityId = null;
          if (kind === 'teacher') {
            // Try to find teacher by email first, then by name
            const teacher = await queryOne(
              `SELECT t.id FROM teachers t
               JOIN users u ON t.user_id = u.id
               WHERE t.institution_id = $1 AND (u.email = $2 OR u.full_name = $2)`,
              [institutionId, row.entity_name],
              { client }
            );
            entityId = teacher?.id || null;
          } else if (kind === 'group') {
            const group = await queryOne(
              'SELECT id FROM groups WHERE institution_id = $1 AND name = $2',
              [institutionId, row.entity_name],
              { client }
            );
            entityId = group?.id || null;
          } else if (kind === 'hall') {
            const hall = await queryOne(
              'SELECT id FROM halls WHERE institution_id = $1 AND name = $2',
              [institutionId, row.entity_name],
              { client }
            );
            entityId = hall?.id || null;
          }
          
          if (!entityId) {
            errors.push({
              row: rowNum,
              field: 'entity_name',
              message: `${kind} not found: ${row.entity_name}`,
            });
            continue;
          }
          
          await query(
            `INSERT INTO availability (institution_id, kind, entity_id, day_of_week, start_time, end_time, is_available)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              institutionId,
              kind,
              entityId,
              parseInt(row.day_of_week),
              row.start_time,
              row.end_time,
              row.is_available === 'true' || row.is_available === '1' || row.is_available === '',
            ],
            { client }
          );
          
          imported++;
        } catch (error: any) {
          errors.push({
            row: rowNum,
            field: 'row',
            message: error.message || 'Failed to import row',
          });
        }
      }
    });
    
    await logAction(req, 'CSV_IMPORT', 'availability', null, { type: 'availability', imported });
    
    res.json({
      success: errors.length === 0,
      imported,
      errors,
    });
  } catch (error) {
    console.error('Import availability error:', error);
    res.status(500).json({ error: 'Failed to import availability' });
  }
}

/**
 * Check data import status for all required CSV files
 */
export async function checkImportStatus(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id || req.query.institution_id
      : req.user.institutionId;
    
    if (!institutionId) {
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    // Check count for each required data type
    const [teachersResult, coursesResult, groupsResult, hallsResult, timeslotsResult, enrollmentsResult, availabilityResult] = await Promise.all([
      queryOne<{ count: string }>('SELECT COUNT(*)::text as count FROM teachers WHERE institution_id = $1', [institutionId]),
      queryOne<{ count: string }>('SELECT COUNT(*)::text as count FROM courses WHERE institution_id = $1', [institutionId]),
      queryOne<{ count: string }>('SELECT COUNT(*)::text as count FROM groups WHERE institution_id = $1', [institutionId]),
      queryOne<{ count: string }>('SELECT COUNT(*)::text as count FROM halls WHERE institution_id = $1', [institutionId]),
      queryOne<{ count: string }>('SELECT COUNT(*)::text as count FROM timeslots WHERE institution_id = $1', [institutionId]),
      queryOne<{ count: string }>('SELECT COUNT(*)::text as count FROM enrollments WHERE institution_id = $1', [institutionId]),
      queryOne<{ count: string }>('SELECT COUNT(*)::text as count FROM availability WHERE institution_id = $1', [institutionId]),
    ]);
    
    const status = {
      teachers: {
        imported: parseInt(teachersResult?.count || '0') > 0,
        count: parseInt(teachersResult?.count || '0'),
      },
      courses: {
        imported: parseInt(coursesResult?.count || '0') > 0,
        count: parseInt(coursesResult?.count || '0'),
      },
      groups: {
        imported: parseInt(groupsResult?.count || '0') > 0,
        count: parseInt(groupsResult?.count || '0'),
      },
      halls: {
        imported: parseInt(hallsResult?.count || '0') > 0,
        count: parseInt(hallsResult?.count || '0'),
      },
      timeslots: {
        imported: parseInt(timeslotsResult?.count || '0') > 0,
        count: parseInt(timeslotsResult?.count || '0'),
      },
      enrollments: {
        imported: parseInt(enrollmentsResult?.count || '0') > 0,
        count: parseInt(enrollmentsResult?.count || '0'),
      },
      availability: {
        imported: parseInt(availabilityResult?.count || '0') > 0,
        count: parseInt(availabilityResult?.count || '0'),
      },
    };
    
    const allImported = Object.values(status).every(s => s.imported);
    
    res.json({
      ...status,
      allImported,
    });
  } catch (error) {
    console.error('Check import status error:', error);
    res.status(500).json({ error: 'Failed to check import status' });
  }
}

