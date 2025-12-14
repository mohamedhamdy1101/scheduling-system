-- Multi-Tenant Timetabling System Database Schema
-- PostgreSQL 14+

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- CORE MULTI-TENANT TABLES
-- ============================================

CREATE TABLE institutions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    domain VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_institutions_domain ON institutions(domain);

CREATE TABLE departments (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(institution_id, name)
);

CREATE INDEX idx_departments_institution ON departments(institution_id);

-- User roles enum
CREATE TYPE user_role AS ENUM ('super_admin', 'admin', 'scheduler', 'teacher', 'student');

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER REFERENCES institutions(id) ON DELETE CASCADE,
    department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT super_admin_no_institution CHECK (
        (role = 'super_admin' AND institution_id IS NULL) OR
        (role != 'super_admin' AND institution_id IS NOT NULL)
    )
);

CREATE INDEX idx_users_institution ON users(institution_id);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);

-- ============================================
-- ACADEMIC ENTITIES
-- ============================================

CREATE TABLE teachers (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    employee_id VARCHAR(100),
    max_daily_load_minutes INTEGER DEFAULT 480,
    max_weekly_load_minutes INTEGER DEFAULT 2400,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(institution_id, employee_id)
);

CREATE INDEX idx_teachers_institution ON teachers(institution_id);
CREATE INDEX idx_teachers_user ON teachers(user_id);

CREATE TABLE students (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    student_id VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(institution_id, student_id)
);

CREATE INDEX idx_students_institution ON students(institution_id);
CREATE INDEX idx_students_user ON students(user_id);

CREATE TABLE courses (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    default_duration_minutes INTEGER NOT NULL DEFAULT 60,
    weekly_sessions INTEGER NOT NULL DEFAULT 1,
    requires_lab BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(institution_id, code)
);

CREATE INDEX idx_courses_institution ON courses(institution_id);
CREATE INDEX idx_courses_code ON courses(code);

CREATE TABLE groups (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    size INTEGER NOT NULL DEFAULT 30,
    program VARCHAR(255),
    year INTEGER,
    working_days INTEGER[] DEFAULT ARRAY[1,2,3,4,5], -- 1=Mon, 2=Tue, etc.
    off_days INTEGER[], -- Array of day numbers
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(institution_id, name)
);

CREATE INDEX idx_groups_institution ON groups(institution_id);

CREATE TABLE halls (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    capacity INTEGER NOT NULL,
    is_lab BOOLEAN DEFAULT FALSE,
    building VARCHAR(255),
    accessibility_resources TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(institution_id, name)
);

CREATE INDEX idx_halls_institution ON halls(institution_id);
CREATE INDEX idx_halls_is_lab ON halls(is_lab);

CREATE TABLE terms (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT valid_date_range CHECK (end_date > start_date)
);

CREATE INDEX idx_terms_institution ON terms(institution_id);
CREATE INDEX idx_terms_dates ON terms(start_date, end_date);

-- ============================================
-- SCHEDULING CONFIGURATION
-- ============================================

CREATE TABLE week_patterns (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    term_id INTEGER NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
    mon_fri BOOLEAN DEFAULT TRUE,
    sun_thu BOOLEAN DEFAULT FALSE,
    public_holidays DATE[],
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(institution_id, term_id)
);

CREATE INDEX idx_week_patterns_institution ON week_patterns(institution_id);
CREATE INDEX idx_week_patterns_term ON week_patterns(term_id);

CREATE TABLE timeslots (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sun, 1=Mon, etc.
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT valid_time_range CHECK (end_time > start_time)
);

CREATE INDEX idx_timeslots_institution ON timeslots(institution_id);
CREATE INDEX idx_timeslots_day ON timeslots(day_of_week);

CREATE TABLE enrollments (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    teacher_id INTEGER REFERENCES teachers(id) ON DELETE SET NULL,
    preferred_teacher_id INTEGER REFERENCES teachers(id) ON DELETE SET NULL,
    sessions_required INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(institution_id, group_id, course_id)
);

CREATE INDEX idx_enrollments_institution ON enrollments(institution_id);
CREATE INDEX idx_enrollments_group ON enrollments(group_id);
CREATE INDEX idx_enrollments_course ON enrollments(course_id);
CREATE INDEX idx_enrollments_teacher ON enrollments(teacher_id);

-- Availability kind enum
CREATE TYPE availability_kind AS ENUM ('teacher', 'group', 'hall');

CREATE TABLE availability (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    kind availability_kind NOT NULL,
    entity_id INTEGER NOT NULL, -- References teachers.id, groups.id, or halls.id
    day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT valid_time_range CHECK (end_time > start_time)
);

CREATE INDEX idx_availability_institution ON availability(institution_id);
CREATE INDEX idx_availability_kind_entity ON availability(kind, entity_id);
CREATE INDEX idx_availability_day ON availability(day_of_week);

-- ============================================
-- SCHEDULE EXECUTION
-- ============================================

-- Schedule run status enum
CREATE TYPE schedule_status AS ENUM ('DRAFT', 'APPROVED', 'PUBLISHED');

CREATE TABLE schedule_runs (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    term_id INTEGER NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
    status schedule_status DEFAULT 'DRAFT',
    objective_score INTEGER,
    created_by INTEGER NOT NULL REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_by INTEGER REFERENCES users(id),
    approved_at TIMESTAMP,
    published_at TIMESTAMP
);

CREATE INDEX idx_schedule_runs_institution ON schedule_runs(institution_id);
CREATE INDEX idx_schedule_runs_term ON schedule_runs(term_id);
CREATE INDEX idx_schedule_runs_status ON schedule_runs(status);
CREATE INDEX idx_schedule_runs_institution_term ON schedule_runs(institution_id, term_id);

-- Constraint: Only one PUBLISHED schedule per institution+term
CREATE UNIQUE INDEX idx_schedule_runs_one_published 
ON schedule_runs(institution_id, term_id) 
WHERE status = 'PUBLISHED';

CREATE TABLE assignments (
    id SERIAL PRIMARY KEY,
    schedule_run_id INTEGER NOT NULL REFERENCES schedule_runs(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    teacher_id INTEGER NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    hall_id INTEGER NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
    timeslot_id INTEGER NOT NULL REFERENCES timeslots(id) ON DELETE CASCADE,
    week_index INTEGER NOT NULL DEFAULT 0, -- 0-based week index within term
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_assignments_schedule_run ON assignments(schedule_run_id);
CREATE INDEX idx_assignments_course ON assignments(course_id);
CREATE INDEX idx_assignments_group ON assignments(group_id);
CREATE INDEX idx_assignments_teacher ON assignments(teacher_id);
CREATE INDEX idx_assignments_hall ON assignments(hall_id);
CREATE INDEX idx_assignments_timeslot ON assignments(timeslot_id);

-- ============================================
-- SYSTEM TABLES
-- ============================================

CREATE TABLE print_templates (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
    logo_url VARCHAR(500),
    header_text TEXT,
    footer_text TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(institution_id)
);

CREATE INDEX idx_print_templates_institution ON print_templates(institution_id);

CREATE TABLE audit_logs (
    id SERIAL PRIMARY KEY,
    institution_id INTEGER REFERENCES institutions(id) ON DELETE SET NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50),
    entity_id INTEGER,
    details JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_logs_institution ON audit_logs(institution_id);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

-- ============================================
-- FUNCTIONS & TRIGGERS
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_institutions_updated_at BEFORE UPDATE ON institutions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_departments_updated_at BEFORE UPDATE ON departments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

