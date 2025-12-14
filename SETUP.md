# Setup and Testing Guide

This guide will walk you through setting up and testing the Multi-Tenant Timetabling System.

## Prerequisites

Before starting, ensure you have installed:
- **Node.js** 18+ and npm
- **PostgreSQL** 14+ (running locally or accessible)
- **Python** 3.8+ (for the solver)

## Step 1: Database Setup

### 1.1 Create PostgreSQL Database

```bash
# Using psql command line
psql -U postgres

# In psql, run:
CREATE DATABASE timetabling_db;

# Exit psql
\q
```

Or using createdb:
```bash
createdb -U postgres timetabling_db
```

### 1.2 Configure Database Connection

Create `backend/.env` file:
```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and update the database connection:
```env
DATABASE_URL=postgresql://postgres:your_password@localhost:5432/timetabling_db
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
PYTHON_PATH=python
SOLVER_SCRIPT_PATH=../solver/solve.py
```

**Important**: Replace `your_password` with your actual PostgreSQL password.

## Step 2: Backend Setup

### 2.1 Install Dependencies

```bash
cd backend
npm install
```

### 2.2 Run Database Migrations

```bash
npm run migrate
```

This will create all tables, constraints, and indexes.

### 2.3 Seed Demo Data

```bash
npm run seed
```

This creates:
- 2 demo institutions
- Users for each role
- Sample courses, groups, halls, teachers
- Terms, timeslots, enrollments
- Availability data

### 2.4 Fix Password Hashes

The seed data uses placeholder password hashes. Generate proper bcrypt hashes:

```bash
npm run fix-passwords
```

This sets all user passwords to `admin123` with proper bcrypt hashing.

### 2.5 Start Backend Server

```bash
npm run dev
```

The backend should start on `http://localhost:3001`.

**Verify**: Open `http://localhost:3001/health` in your browser. You should see:
```json
{"status":"ok","database":"connected"}
```

## Step 3: Solver Setup

### 3.1 Install Python Dependencies

```bash
cd solver
pip install -r requirements.txt
```

This installs Google OR-Tools.

### 3.2 Test Solver (Optional)

```bash
# Test that Python can import ortools
python -c "from ortools.sat.python import cp_model; print('OK')"
```

## Step 4: Frontend Setup

### 4.1 Install Dependencies

```bash
cd frontend
npm install
```

### 4.2 Configure Environment

Create `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

### 4.3 Start Frontend Server

```bash
npm run dev
```

The frontend should start on `http://localhost:3000`.

## Step 5: Testing the System

### 5.1 Login Test

1. Open `http://localhost:3000` in your browser
2. You should be redirected to `/login`
3. Try logging in with demo credentials:

**Super Admin:**
- Email: `superadmin@platform.com`
- Password: `admin123`

**Admin:**
- Email: `admin@institution1.com`
- Password: `admin123`

**Scheduler:**
- Email: `scheduler@institution1.com`
- Password: `admin123`

**Teacher:**
- Email: `teacher1@institution1.com`
- Password: `admin123`

**Student:**
- Email: `student1@institution1.com`
- Password: `admin123`

### 5.2 Test Role-Based Access

1. **Super Admin**: Should see institutions management
2. **Admin**: Should see full institution management dashboard
3. **Scheduler**: Should see scheduling workspace
4. **Teacher**: Should see personal schedule view
5. **Student**: Should see group schedule view

### 5.3 Test API Endpoints

You can test API endpoints using curl or Postman:

```bash
# Login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@institution1.com","password":"admin123"}'

# This returns a token. Use it for subsequent requests:
TOKEN="your_token_here"

# List courses
curl http://localhost:3001/api/courses \
  -H "Authorization: Bearer $TOKEN"

# List groups
curl http://localhost:3001/api/groups \
  -H "Authorization: Bearer $TOKEN"
```

### 5.4 Test Schedule Creation Flow

1. **As Admin/Scheduler**:
   - Navigate to Schedule Runs
   - Create a new schedule run (select a term)
   - The solver will run and generate assignments
   - View the results

2. **As Admin**:
   - Approve a schedule run
   - Publish a schedule run
   - Only one published schedule per term is allowed

3. **As Teacher/Student**:
   - View published schedules only
   - Download PDF schedules

### 5.5 Test CSV Import/Export

1. **Export Template**:
   ```bash
   curl http://localhost:3001/api/export/template/courses \
     -H "Authorization: Bearer $TOKEN" \
     -o courses_template.csv
   ```

2. **Import Data**:
   - Use the exported template
   - Fill in data
   - Upload via the import endpoint or UI

### 5.6 Test PDF Generation

```bash
# Generate master schedule PDF (replace schedule_run_id)
curl http://localhost:3001/api/pdf/master/1 \
  -H "Authorization: Bearer $TOKEN" \
  -o master_schedule.pdf
```

## Step 6: Common Issues and Solutions

### Issue: Database Connection Error

**Error**: `Connection refused` or `password authentication failed`

**Solution**:
1. Verify PostgreSQL is running: `pg_isready`
2. Check `DATABASE_URL` in `backend/.env`
3. Verify database exists: `psql -U postgres -l | grep timetabling_db`

### Issue: Migration Fails

**Error**: `relation already exists`

**Solution**:
```bash
# Drop and recreate database
psql -U postgres -c "DROP DATABASE timetabling_db;"
psql -U postgres -c "CREATE DATABASE timetabling_db;"
npm run migrate
```

### Issue: Login Fails

**Error**: `Invalid credentials`

**Solution**:
1. Ensure you ran `npm run fix-passwords` after seeding
2. Verify password in database:
   ```sql
   SELECT email, password_hash FROM users WHERE email = 'admin@institution1.com';
   ```
3. The hash should start with `$2b$10$`

### Issue: Solver Not Working

**Error**: `Solver execution failed`

**Solution**:
1. Verify Python is installed: `python --version`
2. Verify OR-Tools is installed: `pip list | grep ortools`
3. Check `PYTHON_PATH` in `backend/.env` matches your Python command
4. Test solver directly:
   ```bash
   echo '{"institution_id":1,"term_id":1,"courses":[],"groups":[],"teachers":[],"halls":[],"timeslots":[],"enrollments":[],"availability":[]}' | python solver/solve.py
   ```

### Issue: Frontend Can't Connect to Backend

**Error**: `Network Error` or `CORS error`

**Solution**:
1. Verify backend is running on port 3001
2. Check `NEXT_PUBLIC_API_URL` in `frontend/.env.local`
3. Verify `FRONTEND_URL` in `backend/.env` matches frontend URL
4. Check CORS settings in `backend/src/index.ts`

### Issue: TypeScript Errors

**Error**: Type errors in frontend

**Solution**:
```bash
cd frontend
npm install
# If errors persist, try:
rm -rf node_modules package-lock.json
npm install
```

## Step 7: Development Workflow

### Running Everything

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

**Terminal 3 - Database (if needed):**
```bash
# Monitor PostgreSQL logs
tail -f /var/log/postgresql/postgresql-*.log
```

### Making Changes

1. **Backend Changes**: Server auto-reloads with `npm run dev`
2. **Frontend Changes**: Next.js hot-reloads automatically
3. **Database Changes**: 
   - Create new migration file in `backend/sql/migrations/`
   - Run: `npm run migrate`

### Testing Checklist

- [ ] Database created and migrations run
- [ ] Seed data loaded
- [ ] Password hashes fixed
- [ ] Backend server running on :3001
- [ ] Frontend server running on :3000
- [ ] Can login with all role types
- [ ] Role-based navigation works
- [ ] API endpoints return data
- [ ] CSV import/export works
- [ ] PDF generation works
- [ ] Solver can create schedules

## Next Steps

Once setup is complete:

1. **Explore the UI**: Navigate through different role dashboards
2. **Create Test Data**: Add courses, groups, teachers via UI or CSV
3. **Generate Schedules**: Create schedule runs and test the solver
4. **Customize**: 
   - Add institution branding to print templates
   - Customize UI colors in `tailwind.config.js`
   - Add more validation rules

## Support

If you encounter issues:
1. Check the error logs in terminal
2. Verify all environment variables are set
3. Ensure all services are running
4. Check database connection and permissions

