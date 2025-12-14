import { Response } from 'express';
import { queryMany } from '../db/query';
import { RequestWithUser } from '../types';
import { toCSV, generateCSVTemplate } from '../utils/csvParser';

/**
 * Export teachers to CSV
 */
export async function exportTeachers(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = `
      SELECT 
        u.full_name as name,
        u.email,
        t.max_daily_load_minutes as max_daily_load,
        t.max_weekly_load_minutes as max_weekly_load
      FROM teachers t
      LEFT JOIN users u ON t.user_id = u.id
    `;
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE t.institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    const teachers = await queryMany(queryText, params);
    
    const csv = toCSV(teachers, ['name', 'email', 'max_daily_load', 'max_weekly_load']);
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=teachers.csv');
    res.send(csv);
  } catch (error) {
    console.error('Export teachers error:', error);
    res.status(500).json({ error: 'Failed to export teachers' });
  }
}

/**
 * Export courses to CSV
 */
export async function exportCourses(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT code, name, default_duration_minutes, weekly_sessions, requires_lab FROM courses';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    const courses = await queryMany(queryText, params);
    
    const csv = toCSV(courses, ['code', 'name', 'default_duration_minutes', 'weekly_sessions', 'requires_lab']);
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=courses.csv');
    res.send(csv);
  } catch (error) {
    console.error('Export courses error:', error);
    res.status(500).json({ error: 'Failed to export courses' });
  }
}

/**
 * Export groups to CSV
 */
export async function exportGroups(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT name, size, program, year FROM groups';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    const groups = await queryMany(queryText, params);
    
    const csv = toCSV(groups, ['name', 'size', 'program', 'year']);
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=groups.csv');
    res.send(csv);
  } catch (error) {
    console.error('Export groups error:', error);
    res.status(500).json({ error: 'Failed to export groups' });
  }
}

/**
 * Export halls to CSV
 */
export async function exportHalls(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT name, capacity, is_lab, building FROM halls';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    const halls = await queryMany(queryText, params);
    
    const csv = toCSV(halls, ['name', 'capacity', 'is_lab', 'building']);
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=halls.csv');
    res.send(csv);
  } catch (error) {
    console.error('Export halls error:', error);
    res.status(500).json({ error: 'Failed to export halls' });
  }
}

/**
 * Export timeslots to CSV
 */
export async function exportTimeslots(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = 'SELECT day_of_week, start_time, end_time FROM timeslots';
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    queryText += ' ORDER BY day_of_week, start_time';
    
    const timeslots = await queryMany(queryText, params);
    
    const csv = toCSV(timeslots, ['day_of_week', 'start_time', 'end_time']);
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=timeslots.csv');
    res.send(csv);
  } catch (error) {
    console.error('Export timeslots error:', error);
    res.status(500).json({ error: 'Failed to export timeslots' });
  }
}

/**
 * Export enrollments to CSV
 */
export async function exportEnrollments(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = `
      SELECT 
        g.name as group,
        c.code as course,
        t.employee_id as preferred_teacher,
        e.sessions_required
      FROM enrollments e
      JOIN groups g ON e.group_id = g.id
      JOIN courses c ON e.course_id = c.id
      LEFT JOIN teachers t ON e.preferred_teacher_id = t.id
    `;
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE e.institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    const enrollments = await queryMany(queryText, params);
    
    const csv = toCSV(enrollments, ['group', 'course', 'preferred_teacher', 'sessions_required']);
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=enrollments.csv');
    res.send(csv);
  } catch (error) {
    console.error('Export enrollments error:', error);
    res.status(500).json({ error: 'Failed to export enrollments' });
  }
}

/**
 * Export availability to CSV
 */
export async function exportAvailability(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    let queryText = `
      SELECT 
        a.kind,
        CASE 
          WHEN a.kind = 'teacher' THEN t.employee_id
          WHEN a.kind = 'group' THEN g.name
          WHEN a.kind = 'hall' THEN h.name
        END as entity_name,
        a.day_of_week,
        a.start_time,
        a.end_time,
        a.is_available
      FROM availability a
      LEFT JOIN teachers t ON a.kind = 'teacher' AND a.entity_id = t.id
      LEFT JOIN groups g ON a.kind = 'group' AND a.entity_id = g.id
      LEFT JOIN halls h ON a.kind = 'hall' AND a.entity_id = h.id
    `;
    const params: any[] = [];
    
    if (req.user.role !== 'super_admin') {
      queryText += ' WHERE a.institution_id = $1';
      params.push(req.user.institutionId);
    }
    
    queryText += ' ORDER BY a.kind, entity_name, a.day_of_week, a.start_time';
    
    const availability = await queryMany(queryText, params);
    
    const csv = toCSV(availability, ['kind', 'entity_name', 'day_of_week', 'start_time', 'end_time', 'is_available']);
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=availability.csv');
    res.send(csv);
  } catch (error) {
    console.error('Export availability error:', error);
    res.status(500).json({ error: 'Failed to export availability' });
  }
}

/**
 * Get CSV template for a given type
 */
export async function getCSVTemplate(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { type } = req.params;
    
    const templates: Record<string, string[]> = {
      teachers: ['name', 'email', 'max_daily_load', 'max_weekly_load'],
      courses: ['code', 'name', 'default_duration_minutes', 'weekly_sessions', 'requires_lab'],
      groups: ['name', 'size', 'program', 'year'],
      halls: ['name', 'capacity', 'is_lab', 'building'],
      timeslots: ['day_of_week', 'start_time', 'end_time'],
      enrollments: ['group', 'course', 'preferred_teacher', 'sessions_required'],
      availability: ['kind', 'entity_name', 'day_of_week', 'start_time', 'end_time', 'is_available'],
    };
    
    if (!templates[type]) {
      res.status(400).json({ error: `Unknown template type: ${type}` });
      return;
    }
    
    const csv = generateCSVTemplate(templates[type]);
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=${type}_template.csv`);
    res.send(csv);
  } catch (error) {
    console.error('Get CSV template error:', error);
    res.status(500).json({ error: 'Failed to get CSV template' });
  }
}

