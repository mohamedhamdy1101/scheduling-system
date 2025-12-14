#!/usr/bin/env python3
"""
Timetabling Solver using Google OR-Tools CP-SAT
Takes JSON input from stdin and outputs JSON solution
"""

import json
import sys
from ortools.sat.python import cp_model
from typing import Dict, List, Any

def solve_timetabling(input_data: Dict[str, Any]) -> Dict[str, Any]:
    """
    Solve timetabling problem using CP-SAT
    
    Input format:
    {
        "institution_id": int,
        "term_id": int,
        "courses": [...],
        "groups": [...],
        "teachers": [...],
        "halls": [...],
        "timeslots": [...],
        "enrollments": [...],
        "availability": [...],
        "constraints": {...}
    }
    """
    try:
        model = cp_model.CpModel()
        
        # Extract data
        courses = {c['id']: c for c in input_data.get('courses', [])}
        groups = {g['id']: g for g in input_data.get('groups', [])}
        teachers = {t['id']: t for t in input_data.get('teachers', [])}
        halls = {h['id']: h for h in input_data.get('halls', [])}
        timeslots = {t['id']: t for t in input_data.get('timeslots', [])}
        enrollments = input_data.get('enrollments', [])
        availability = input_data.get('availability', [])
        
        # Build availability maps
        teacher_available = {}  # (teacher_id, timeslot_id) -> bool
        group_available = {}    # (group_id, timeslot_id) -> bool
        hall_available = {}     # (hall_id, timeslot_id) -> bool
        
        for av in availability:
            kind = av['kind']
            entity_id = av['entity_id']
            day = av['day_of_week']
            start = av['start_time']
            end = av['end_time']
            is_av = av.get('is_available', True)
            
            # Find matching timeslots
            for ts_id, ts in timeslots.items():
                if ts['day_of_week'] == day:
                    ts_start = ts['start_time']
                    ts_end = ts['end_time']
                    # Check if timeslot overlaps with availability window
                    if start <= ts_start < end or start < ts_end <= end:
                        key = (entity_id, ts_id)
                        if kind == 'teacher':
                            teacher_available[key] = is_av
                        elif kind == 'group':
                            group_available[key] = is_av
                        elif kind == 'hall':
                            hall_available[key] = is_av
        
        # Decision variables: assignment[enrollment_id, timeslot_id, hall_id, week_index] = 1 if assigned
        assignments = {}
        week_count = 16  # Assume 16 weeks per term
        
        for enr in enrollments:
            enr_id = enr['id']
            course = courses[enr['course_id']]
            group = groups[enr['group_id']]
            sessions = enr.get('sessions_required', course.get('weekly_sessions', 1))
            
            for week in range(week_count):
                for ts_id in timeslots.keys():
                    for hall_id in halls.keys():
                        var_name = f"assign_e{enr_id}_w{week}_ts{ts_id}_h{hall_id}"
                        assignments[(enr_id, week, ts_id, hall_id)] = model.NewBoolVar(var_name)
        
        # Constraints
        
        # 1. Each enrollment must have required sessions per week
        for enr in enrollments:
            enr_id = enr['id']
            course = courses[enr['course_id']]
            sessions = enr.get('sessions_required', course.get('weekly_sessions', 1))
            
            for week in range(week_count):
                model.Add(
                    sum(assignments.get((enr_id, week, ts_id, hall_id), 0)
                        for ts_id in timeslots.keys()
                        for hall_id in halls.keys()) == sessions
                )
        
        # 2. No teacher conflicts (same teacher, same timeslot, same week)
        teacher_assignments = {}  # (teacher_id, week, ts_id) -> list of assignments
        for enr in enrollments:
            if enr.get('teacher_id'):
                teacher_id = enr['teacher_id']
                enr_id = enr['id']
                for week in range(week_count):
                    for ts_id in timeslots.keys():
                        key = (teacher_id, week, ts_id)
                        if key not in teacher_assignments:
                            teacher_assignments[key] = []
                        for hall_id in halls.keys():
                            if (enr_id, week, ts_id, hall_id) in assignments:
                                teacher_assignments[key].append(assignments[(enr_id, week, ts_id, hall_id)])
        
        for key, vars_list in teacher_assignments.items():
            if len(vars_list) > 1:
                model.Add(sum(vars_list) <= 1)
        
        # 3. No group conflicts (same group, same timeslot, same week)
        group_assignments = {}
        for enr in enrollments:
            group_id = enr['group_id']
            enr_id = enr['id']
            for week in range(week_count):
                for ts_id in timeslots.keys():
                    key = (group_id, week, ts_id)
                    if key not in group_assignments:
                        group_assignments[key] = []
                    for hall_id in halls.keys():
                        if (enr_id, week, ts_id, hall_id) in assignments:
                            group_assignments[key].append(assignments[(enr_id, week, ts_id, hall_id)])
        
        for key, vars_list in group_assignments.items():
            if len(vars_list) > 1:
                model.Add(sum(vars_list) <= 1)
        
        # 4. Hall capacity constraint
        for enr in enrollments:
            enr_id = enr['id']
            group = groups[enr['group_id']]
            group_size = group.get('size', 30)
            
            for week in range(week_count):
                for ts_id in timeslots.keys():
                    for hall_id, hall in halls.items():
                        if hall['capacity'] < group_size:
                            # If hall too small, assignment not allowed
                            if (enr_id, week, ts_id, hall_id) in assignments:
                                model.Add(assignments[(enr_id, week, ts_id, hall_id)] == 0)
        
        # 5. Lab requirement constraint
        for enr in enrollments:
            enr_id = enr['id']
            course = courses[enr['course_id']]
            requires_lab = course.get('requires_lab', False)
            
            for week in range(week_count):
                for ts_id in timeslots.keys():
                    for hall_id, hall in halls.items():
                        if requires_lab and not hall.get('is_lab', False):
                            if (enr_id, week, ts_id, hall_id) in assignments:
                                model.Add(assignments[(enr_id, week, ts_id, hall_id)] == 0)
        
        # 6. Availability constraints
        for enr in enrollments:
            enr_id = enr['id']
            group_id = enr['group_id']
            teacher_id = enr.get('teacher_id')
            
            for week in range(week_count):
                for ts_id in timeslots.keys():
                    for hall_id in halls.keys():
                        if (enr_id, week, ts_id, hall_id) in assignments:
                            var = assignments[(enr_id, week, ts_id, hall_id)]
                            
                            # Group availability
                            if (group_id, ts_id) in group_available:
                                if not group_available[(group_id, ts_id)]:
                                    model.Add(var == 0)
                            
                            # Teacher availability
                            if teacher_id and (teacher_id, ts_id) in teacher_available:
                                if not teacher_available[(teacher_id, ts_id)]:
                                    model.Add(var == 0)
                            
                            # Hall availability
                            if (hall_id, ts_id) in hall_available:
                                if not hall_available[(hall_id, ts_id)]:
                                    model.Add(var == 0)
        
        # Objective: maximize assignments (minimize conflicts)
        objective = model.NewIntVar(0, len(assignments), 'objective')
        model.Add(objective == sum(assignments.values()))
        model.Maximize(objective)
        
        # Solve
        solver = cp_model.CpSolver()
        solver.parameters.max_time_in_seconds = 300.0  # 5 minutes max
        status = solver.Solve(model)
        
        if status == cp_model.OPTIMAL or status == cp_model.FEASIBLE:
            # Extract solution
            solution_assignments = []
            objective_score = int(solver.ObjectiveValue())
            
            for (enr_id, week, ts_id, hall_id), var in assignments.items():
                if solver.Value(var) == 1:
                    enr = next(e for e in enrollments if e['id'] == enr_id)
                    solution_assignments.append({
                        'course_id': enr['course_id'],
                        'group_id': enr['group_id'],
                        'teacher_id': enr.get('teacher_id'),
                        'hall_id': hall_id,
                        'timeslot_id': ts_id,
                        'week_index': week,
                    })
            
            return {
                'success': True,
                'objective_score': objective_score,
                'assignments': solution_assignments,
                'errors': []
            }
        else:
            return {
                'success': False,
                'objective_score': 0,
                'assignments': [],
                'errors': ['No feasible solution found']
            }
    
    except Exception as e:
        return {
            'success': False,
            'objective_score': 0,
            'assignments': [],
            'errors': [str(e)]
        }

def main():
    """Read JSON from stdin, solve, output JSON to stdout"""
    try:
        input_json = sys.stdin.read()
        input_data = json.loads(input_json)
        result = solve_timetabling(input_data)
        print(json.dumps(result))
    except Exception as e:
        error_result = {
            'success': False,
            'objective_score': 0,
            'assignments': [],
            'errors': [f'Error: {str(e)}']
        }
        print(json.dumps(error_result))
        sys.exit(1)

if __name__ == '__main__':
    main()

