# Timetabling Solver

Python service using Google OR-Tools CP-SAT to solve timetabling constraints.

## Setup

```bash
pip install -r requirements.txt
```

## Usage

The solver is invoked as a subprocess from the Node.js backend:

```bash
python solve.py <input_json>
```

Input JSON format:
```json
{
  "institution_id": 1,
  "term_id": 1,
  "courses": [...],
  "groups": [...],
  "teachers": [...],
  "halls": [...],
  "timeslots": [...],
  "enrollments": [...],
  "availability": [...],
  "constraints": {
    "max_daily_load": {...},
    "max_weekly_load": {...}
  }
}
```

Output JSON format:
```json
{
  "success": true,
  "objective_score": 100,
  "assignments": [
    {
      "course_id": 1,
      "group_id": 1,
      "teacher_id": 1,
      "hall_id": 1,
      "timeslot_id": 1,
      "week_index": 0
    }
  ],
  "errors": []
}
```

