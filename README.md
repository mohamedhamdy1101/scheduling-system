# Multi-Tenant Automated Timetabling System

A comprehensive web application for generating conflict-free teaching schedules with multi-tenant support and role-based access control.

## Features

- **Multi-Tenant Architecture**: Each institution operates in complete isolation
- **Role-Based Access Control**: Super Admin, Admin, Scheduler, Teacher, Student roles
- **Automated Scheduling**: OR-Tools CP-SAT solver for constraint-based scheduling
- **CSV Import/Export**: Bulk data management with validation
- **PDF Generation**: Printable schedules (Master, Group, Teacher, Hall)
- **Real-time Availability**: Teacher, group, and hall availability management

## Tech Stack

- **Backend**: Express.js + TypeScript, PostgreSQL (raw SQL, no ORM)
- **Frontend**: Next.js 14+ (App Router) + React + Tailwind CSS
- **Solver**: Python OR-Tools CP-SAT
- **Auth**: JWT with bcrypt password hashing

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+
- Python 3.8+ (for solver)

## Setup

### 1. Database Setup

```bash
# Create database
createdb timetabling_db

# Or using psql
psql -U postgres
CREATE DATABASE timetabling_db;
```

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your database credentials

# Run migrations
npm run migrate

# Seed demo data
npm run seed

# Fix password hashes (generates proper bcrypt hashes)
npm run fix-passwords

# Start dev server
npm run dev
```

### 3. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env.local
# Edit .env.local if needed

# Start dev server
npm run dev
```

### 4. Solver Setup

```bash
cd solver
pip install -r requirements.txt
```

## Environment Variables

### Backend (.env)

```
DATABASE_URL=postgresql://user:password@localhost:5432/timetabling_db
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d
PORT=3001
FRONTEND_URL=http://localhost:3000
PYTHON_PATH=python
SOLVER_SCRIPT_PATH=../solver/solve.py
```

### Frontend (.env.local)

```
NEXT_PUBLIC_API_URL=http://localhost:3001
```

## Default Credentials

After seeding, you can login with:

- **Super Admin**: `superadmin@platform.com` / `admin123`
- **Admin**: `admin@institution1.com` / `admin123`
- **Scheduler**: `scheduler@institution1.com` / `admin123`
- **Teacher**: `teacher1@institution1.com` / `admin123`
- **Student**: `student1@institution1.com` / `admin123`

**Note**: The password hash in seeds.sql is a placeholder. In production, you should:
1. Use proper bcrypt hashing
2. Force password change on first login
3. The seed script should generate proper hashes using bcrypt

## Project Structure

```
backend/
  src/
    controllers/    # Route handlers
    middleware/     # Auth, RBAC, tenant guards
    routes/         # API routes
    services/       # Business logic
    db/             # Database utilities
    types/          # TypeScript types
  sql/
    schema.sql      # Database schema
    migrations/     # Migration scripts
    seeds.sql       # Demo data

frontend/
  app/              # Next.js App Router
    (auth)/        # Auth pages
    (super-admin)/ # Super admin routes
    (admin)/       # Admin routes
    (scheduler)/   # Scheduler routes
    (teacher)/     # Teacher routes
    (student)/     # Student routes
  components/      # React components
  lib/             # Utilities, API client

solver/
  solve.py         # OR-Tools solver script
  requirements.txt
```

## API Documentation

API endpoints are documented in the backend code. Key endpoints:

- `POST /api/auth/login` - Authentication
- `GET /api/courses` - List courses (scoped to institution)
- `POST /api/schedule-runs` - Create schedule run
- `POST /api/schedule-runs/:id/approve` - Approve schedule (Admin only)
- `POST /api/schedule-runs/:id/publish` - Publish schedule (Admin only)
- `GET /api/pdf/master/:schedule_run_id` - Download master schedule PDF

## Development

```bash
# Backend (runs on :3001)
cd backend && npm run dev

# Frontend (runs on :3000)
cd frontend && npm run dev
```

## License

MIT

