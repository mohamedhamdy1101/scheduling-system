import { Response } from 'express';
import { queryOne, queryMany, query, transaction } from '../db/query';
import { RequestWithUser, ScheduleStatus } from '../types';
import { logAction } from '../services/auditLog';
import { prepareSolverInput, runSolver } from '../services/solver';

interface ScheduleRun {
  id: number;
  institution_id: number;
  term_id: number;
  status: ScheduleStatus;
  objective_score: number | null;
  created_by: number;
  created_at: Date;
  approved_by: number | null;
  approved_at: Date | null;
  published_at: Date | null;
}

export async function listScheduleRuns(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    const { term_id } = req.query;
    
    let queryText = 'SELECT * FROM schedule_runs';
    const params: any[] = [];
    const conditions: string[] = [];
    
    if (req.user.role !== 'super_admin') {
      conditions.push('institution_id = $1');
      params.push(req.user.institutionId);
    }
    
    if (term_id) {
      conditions.push(`term_id = $${params.length + 1}`);
      params.push(term_id);
    }
    
    if (conditions.length > 0) {
      queryText += ' WHERE ' + conditions.join(' AND ');
    }
    
    queryText += ' ORDER BY created_at DESC';
    
    const runs = await queryMany<ScheduleRun>(queryText, params);
    res.json(runs);
  } catch (error) {
    console.error('List schedule runs error:', error);
    res.status(500).json({ error: 'Failed to list schedule runs' });
  }
}

export async function getScheduleRun(req: RequestWithUser, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    
    let queryText = 'SELECT * FROM schedule_runs WHERE id = $1';
    const params: any[] = [id];
    
    if (req.user && req.user.role !== 'super_admin') {
      queryText += ' AND institution_id = $2';
      params.push(req.user.institutionId);
    }
    
    const run = await queryOne<ScheduleRun>(queryText, params);
    
    if (!run) {
      res.status(404).json({ error: 'Schedule run not found' });
      return;
    }
    
    // Get assignments
    const assignments = await queryMany(
      'SELECT * FROM assignments WHERE schedule_run_id = $1',
      [id]
    );
    
    res.json({
      ...run,
      assignments,
    });
  } catch (error) {
    console.error('Get schedule run error:', error);
    res.status(500).json({ error: 'Failed to get schedule run' });
  }
}

export async function createScheduleRun(req: RequestWithUser, res: Response): Promise<void> {
  try {
    console.log('[DEBUG] createScheduleRun - Request body:', JSON.stringify(req.body));
    
    if (!req.user) {
      console.log('[DEBUG] createScheduleRun - No user found');
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    console.log('[DEBUG] createScheduleRun - User:', { id: req.user.userId, role: req.user.role, institutionId: req.user.institutionId });
    
    const { term_id } = req.body;
    
    console.log('[DEBUG] createScheduleRun - Parsed term_id:', term_id);
    
    if (!term_id) {
      console.log('[DEBUG] createScheduleRun - Missing term_id');
      res.status(400).json({ error: 'term_id is required' });
      return;
    }
    
    const institutionId = req.user.role === 'super_admin' 
      ? req.body.institution_id 
      : req.user.institutionId;
    
    console.log('[DEBUG] createScheduleRun - Institution ID:', institutionId);
    
    if (!institutionId) {
      console.log('[DEBUG] createScheduleRun - No institution ID');
      res.status(400).json({ error: 'Institution is required' });
      return;
    }
    
    // Prepare solver input
    console.log('[DEBUG] createScheduleRun - Preparing solver input...');
    try {
      const solverInput = await prepareSolverInput(institutionId, term_id);
      console.log('[DEBUG] createScheduleRun - Solver input prepared:', {
        enrollmentsCount: solverInput.enrollments?.length || 0,
        teachersCount: solverInput.teachers?.length || 0,
        hallsCount: solverInput.halls?.length || 0,
        timeslotsCount: solverInput.timeslots?.length || 0
      });
      
      // Run solver
      console.log('[DEBUG] createScheduleRun - Running solver...');
      const solverResult = await runSolver(solverInput);
      
      console.log('[DEBUG] createScheduleRun - Solver result:', {
        success: solverResult.success,
        objectiveScore: solverResult.objective_score,
        assignmentsCount: solverResult.assignments?.length || 0,
        errors: solverResult.errors
      });
      
      if (!solverResult.success) {
        console.log('[DEBUG] createScheduleRun - Solver failed:', solverResult.errors);
        res.status(400).json({
          error: 'Solver failed to find a solution',
          details: solverResult.errors,
        });
        return;
      }
      
      // Create schedule run and assignments in transaction
      console.log('[DEBUG] createScheduleRun - Starting transaction to create schedule run and assignments...');
      const result = await transaction(async (client) => {
        // Create schedule run
        console.log('[DEBUG] createScheduleRun - Creating schedule run record...');
        const run = await queryOne<ScheduleRun>(
          `INSERT INTO schedule_runs 
           (institution_id, term_id, status, objective_score, created_by)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING *`,
          [
            institutionId,
            term_id,
            'DRAFT',
            solverResult.objective_score,
            req.user.userId,
          ],
          { client }
        );
        
        console.log('[DEBUG] createScheduleRun - Schedule run created:', run ? `ID: ${run.id}` : 'Failed');
        
        if (!run) {
          throw new Error('Failed to create schedule run');
        }
        
        // Create assignments
        console.log('[DEBUG] createScheduleRun - Creating assignments, count:', solverResult.assignments.length);
        for (let i = 0; i < solverResult.assignments.length; i++) {
          const assignment = solverResult.assignments[i];
          console.log(`[DEBUG] createScheduleRun - Creating assignment ${i + 1}/${solverResult.assignments.length}:`, {
            course_id: assignment.course_id,
            group_id: assignment.group_id,
            teacher_id: assignment.teacher_id,
            hall_id: assignment.hall_id,
            timeslot_id: assignment.timeslot_id,
            week_index: assignment.week_index
          });
          
          await query(
            `INSERT INTO assignments 
             (schedule_run_id, course_id, group_id, teacher_id, hall_id, timeslot_id, week_index)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              run.id,
              assignment.course_id,
              assignment.group_id,
              assignment.teacher_id,
              assignment.hall_id,
              assignment.timeslot_id,
              assignment.week_index,
            ],
            { client }
          );
        }
        
        console.log('[DEBUG] createScheduleRun - All assignments created successfully');
        return run;
      });
      
      console.log('[DEBUG] createScheduleRun - Transaction completed successfully, schedule run ID:', result.id);
      
      await logAction(req, 'SCHEDULE_RUN_CREATE', 'schedule_run', result.id, {
        term_id,
        objective_score: solverResult.objective_score,
      });
      
      res.status(201).json(result);
    } catch (solverError: any) {
      console.error('[DEBUG] createScheduleRun - Solver/prepare error:', {
        message: solverError.message,
        stack: solverError.stack,
        cause: solverError.cause
      });
      throw solverError;
    }
  } catch (error: any) {
    console.error('[DEBUG] createScheduleRun - Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      constraint: error.constraint,
      stack: error.stack
    });
    res.status(500).json({ 
      error: 'Failed to create schedule run', 
      details: error.message 
    });
  }
}

export async function approveScheduleRun(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
      res.status(403).json({ error: 'Only admins can approve schedules' });
      return;
    }
    
    const { id } = req.params;
    
    // Check if run exists and belongs to institution
    let checkQuery = 'SELECT * FROM schedule_runs WHERE id = $1';
    const checkParams: any[] = [id];
    
    if (req.user.role !== 'super_admin') {
      checkQuery += ' AND institution_id = $2';
      checkParams.push(req.user.institutionId);
    }
    
    const run = await queryOne<ScheduleRun>(checkQuery, checkParams);
    
    if (!run) {
      res.status(404).json({ error: 'Schedule run not found' });
      return;
    }
    
    if (run.status !== 'DRAFT') {
      res.status(400).json({ error: 'Only DRAFT schedules can be approved' });
      return;
    }
    
    const updated = await queryOne<ScheduleRun>(
      `UPDATE schedule_runs 
       SET status = 'APPROVED', approved_by = $1, approved_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [req.user.userId, id]
    );
    
    if (!updated) {
      res.status(500).json({ error: 'Failed to approve schedule run' });
      return;
    }
    
    await logAction(req, 'SCHEDULE_RUN_APPROVE', 'schedule_run', updated.id);
    
    res.json(updated);
  } catch (error) {
    console.error('Approve schedule run error:', error);
    res.status(500).json({ error: 'Failed to approve schedule run' });
  }
}

export async function rejectScheduleRun(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
      res.status(403).json({ error: 'Only admins can reject schedules' });
      return;
    }
    
    const { id } = req.params;
    
    // Check if run exists and belongs to institution
    let checkQuery = 'SELECT * FROM schedule_runs WHERE id = $1';
    const checkParams: any[] = [id];
    
    if (req.user.role !== 'super_admin') {
      checkQuery += ' AND institution_id = $2';
      checkParams.push(req.user.institutionId);
    }
    
    const run = await queryOne<ScheduleRun>(checkQuery, checkParams);
    
    if (!run) {
      res.status(404).json({ error: 'Schedule run not found' });
      return;
    }
    
    if (run.status !== 'DRAFT') {
      res.status(400).json({ error: 'Only DRAFT schedules can be rejected' });
      return;
    }
    
    // Delete assignments first (CASCADE should handle this, but be explicit)
    await query('DELETE FROM assignments WHERE schedule_run_id = $1', [id]);
    
    // Delete schedule run
    const result = await query('DELETE FROM schedule_runs WHERE id = $1', [id]);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Schedule run not found' });
      return;
    }
    
    await logAction(req, 'SCHEDULE_RUN_REJECT', 'schedule_run', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Reject schedule run error:', error);
    res.status(500).json({ error: 'Failed to reject schedule run' });
  }
}

export async function publishScheduleRun(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
      res.status(403).json({ error: 'Only admins can publish schedules' });
      return;
    }
    
    const { id } = req.params;
    
    // Check if run exists and belongs to institution
    let checkQuery = 'SELECT * FROM schedule_runs WHERE id = $1';
    const checkParams: any[] = [id];
    
    if (req.user.role !== 'super_admin') {
      checkQuery += ' AND institution_id = $2';
      checkParams.push(req.user.institutionId);
    }
    
    const run = await queryOne<ScheduleRun>(checkQuery, checkParams);
    
    if (!run) {
      res.status(404).json({ error: 'Schedule run not found' });
      return;
    }
    
    if (run.status !== 'APPROVED') {
      res.status(400).json({ error: 'Only APPROVED schedules can be published' });
      return;
    }
    
    // Check if there's already a published schedule for this term
    const existingPublished = await queryOne<ScheduleRun>(
      `SELECT id FROM schedule_runs 
       WHERE institution_id = $1 AND term_id = $2 AND status = 'PUBLISHED' AND id != $3`,
      [run.institution_id, run.term_id, id]
    );
    
    if (existingPublished) {
      res.status(400).json({
        error: 'A published schedule already exists for this term. Unpublish it first.',
      });
      return;
    }
    
    // Publish in transaction
    const updated = await transaction(async (client) => {
      // Unpublish any existing published schedule (shouldn't happen due to constraint, but be safe)
      await query(
        `UPDATE schedule_runs 
         SET status = 'APPROVED', published_at = NULL
         WHERE institution_id = $1 AND term_id = $2 AND status = 'PUBLISHED' AND id != $3`,
        [run.institution_id, run.term_id, id],
        { client }
      );
      
      // Publish this schedule
      const result = await queryOne<ScheduleRun>(
        `UPDATE schedule_runs 
         SET status = 'PUBLISHED', published_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [id],
        { client }
      );
      
      return result;
    });
    
    if (!updated) {
      res.status(500).json({ error: 'Failed to publish schedule run' });
      return;
    }
    
    await logAction(req, 'SCHEDULE_RUN_PUBLISH', 'schedule_run', updated.id);
    
    res.json(updated);
  } catch (error) {
    console.error('Publish schedule run error:', error);
    res.status(500).json({ error: 'Failed to publish schedule run' });
  }
}

export async function deleteScheduleRun(req: RequestWithUser, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    
    // Only schedulers can delete their own draft schedules
    if (req.user.role !== 'scheduler' && req.user.role !== 'super_admin') {
      res.status(403).json({ error: 'Only schedulers can delete schedule runs' });
      return;
    }
    
    const { id } = req.params;
    
    // Check if run exists and is DRAFT
    let checkQuery = 'SELECT * FROM schedule_runs WHERE id = $1';
    const checkParams: any[] = [id];
    
    if (req.user.role !== 'super_admin') {
      checkQuery += ' AND institution_id = $2';
      checkParams.push(req.user.institutionId);
    }
    
    const run = await queryOne<ScheduleRun>(checkQuery, checkParams);
    
    if (!run) {
      res.status(404).json({ error: 'Schedule run not found' });
      return;
    }
    
    if (run.status !== 'DRAFT') {
      res.status(400).json({ error: 'Only DRAFT schedules can be deleted' });
      return;
    }
    
    // Delete assignments first (CASCADE should handle this, but be explicit)
    await query('DELETE FROM assignments WHERE schedule_run_id = $1', [id]);
    
    // Delete schedule run
    const result = await query('DELETE FROM schedule_runs WHERE id = $1', [id]);
    
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Schedule run not found' });
      return;
    }
    
    await logAction(req, 'SCHEDULE_RUN_DELETE', 'schedule_run', parseInt(id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Delete schedule run error:', error);
    res.status(500).json({ error: 'Failed to delete schedule run' });
  }
}

