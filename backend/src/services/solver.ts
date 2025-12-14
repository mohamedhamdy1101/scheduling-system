import { spawn } from 'child_process';
import { join } from 'path';
import { queryMany } from '../db/query';

export interface SolverInput {
  institution_id: number;
  term_id: number;
  courses: any[];
  groups: any[];
  teachers: any[];
  halls: any[];
  timeslots: any[];
  enrollments: any[];
  availability: any[];
  constraints?: {
    max_daily_load?: Record<number, number>;
    max_weekly_load?: Record<number, number>;
  };
}

export interface SolverOutput {
  success: boolean;
  objective_score: number;
  assignments: Array<{
    course_id: number;
    group_id: number;
    teacher_id: number | null;
    hall_id: number;
    timeslot_id: number;
    week_index: number;
  }>;
  errors: string[];
}

/**
 * Prepare solver input from database data
 */
export async function prepareSolverInput(
  institutionId: number,
  termId: number
): Promise<SolverInput> {
  console.log('[DEBUG] prepareSolverInput - Fetching data for institution:', institutionId, 'term:', termId);
  
  try {
    // Fetch all required data
    const [courses, groups, teachers, halls, timeslots, enrollments, availability] = await Promise.all([
      queryMany('SELECT * FROM courses WHERE institution_id = $1', [institutionId]),
      queryMany('SELECT * FROM groups WHERE institution_id = $1', [institutionId]),
      queryMany('SELECT * FROM teachers WHERE institution_id = $1', [institutionId]),
      queryMany('SELECT * FROM halls WHERE institution_id = $1', [institutionId]),
      queryMany('SELECT * FROM timeslots WHERE institution_id = $1', [institutionId]),
      queryMany(
        `SELECT e.* FROM enrollments e
         JOIN groups g ON e.group_id = g.id
         WHERE e.institution_id = $1`,
        [institutionId]
      ),
      queryMany('SELECT * FROM availability WHERE institution_id = $1', [institutionId]),
    ]);
    
    console.log('[DEBUG] prepareSolverInput - Data fetched:', {
      courses: courses.length,
      groups: groups.length,
      teachers: teachers.length,
      halls: halls.length,
      timeslots: timeslots.length,
      enrollments: enrollments.length,
      availability: availability.length
    });
    
    if (enrollments.length === 0) {
      console.warn('[DEBUG] prepareSolverInput - WARNING: No enrollments found!');
    }
    
    if (timeslots.length === 0) {
      console.warn('[DEBUG] prepareSolverInput - WARNING: No timeslots found!');
    }
    
    if (halls.length === 0) {
      console.warn('[DEBUG] prepareSolverInput - WARNING: No halls found!');
    }
    
    return {
      institution_id: institutionId,
      term_id: termId,
      courses,
      groups,
      teachers,
      halls,
      timeslots,
      enrollments,
      availability,
    };
  } catch (error: any) {
    console.error('[DEBUG] prepareSolverInput - Error fetching data:', {
      message: error.message,
      stack: error.stack
    });
    throw error;
  }
}

/**
 * Run the Python solver
 */
export async function runSolver(input: SolverInput): Promise<SolverOutput> {
  const pythonPath = process.env.PYTHON_PATH || 'python';
  const solverPath = process.env.SOLVER_SCRIPT_PATH || join(__dirname, '../../solver/solve.py');
  
  const inputJson = JSON.stringify(input);
  
  console.log('[DEBUG] runSolver - Python path:', pythonPath);
  console.log('[DEBUG] runSolver - Solver path:', solverPath);
  console.log('[DEBUG] runSolver - Input size:', inputJson.length, 'bytes');
  
  return new Promise((resolve) => {
    const pythonProcess = spawn(pythonPath, [solverPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    
    let stdout = '';
    let stderr = '';
    
    pythonProcess.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    pythonProcess.stderr.on('data', (data) => {
      stderr += data.toString();
      console.error('[DEBUG] runSolver - Python stderr:', data.toString());
    });
    
    pythonProcess.on('error', (error) => {
      console.error('[DEBUG] runSolver - Process error:', error);
      resolve({
        success: false,
        objective_score: 0,
        assignments: [],
        errors: [`Failed to start Python process: ${error.message}`],
      });
    });
    
    pythonProcess.on('close', (code) => {
      console.log('[DEBUG] runSolver - Process exited with code:', code);
      console.log('[DEBUG] runSolver - Stdout length:', stdout.length);
      console.log('[DEBUG] runSolver - Stderr length:', stderr.length);
      
      if (code !== 0) {
        console.error('[DEBUG] runSolver - Process failed with code:', code);
        console.error('[DEBUG] runSolver - Stderr:', stderr);
        resolve({
          success: false,
          objective_score: 0,
          assignments: [],
          errors: [`Solver process exited with code ${code}. ${stderr || 'No error message'}`],
        });
        return;
      }
      
      if (!stdout) {
        console.error('[DEBUG] runSolver - No output from solver');
        resolve({
          success: false,
          objective_score: 0,
          assignments: [],
          errors: ['Solver produced no output'],
        });
        return;
      }
      
      try {
        console.log('[DEBUG] runSolver - Parsing output...');
        const result = JSON.parse(stdout) as SolverOutput;
        console.log('[DEBUG] runSolver - Result:', {
          success: result.success,
          objectiveScore: result.objective_score,
          assignmentsCount: result.assignments?.length || 0,
          errorsCount: result.errors?.length || 0
        });
        resolve(result);
      } catch (parseError: any) {
        console.error('[DEBUG] runSolver - JSON parse error:', parseError);
        console.error('[DEBUG] runSolver - Output was:', stdout.substring(0, 500));
        resolve({
          success: false,
          objective_score: 0,
          assignments: [],
          errors: [`Failed to parse solver output: ${parseError.message}. Output: ${stdout.substring(0, 200)}`],
        });
      }
    });
    
    // Write input to stdin
    pythonProcess.stdin.write(inputJson);
    pythonProcess.stdin.end();
  });
}

