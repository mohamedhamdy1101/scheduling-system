-- Seed Data for Multi-Tenant Timetabling System
-- This creates demo data for testing and development

-- Clear existing data (in reverse dependency order)
TRUNCATE TABLE assignments CASCADE;
TRUNCATE TABLE schedule_runs CASCADE;
TRUNCATE TABLE availability CASCADE;
TRUNCATE TABLE enrollments CASCADE;
TRUNCATE TABLE timeslots CASCADE;
TRUNCATE TABLE week_patterns CASCADE;
TRUNCATE TABLE print_templates CASCADE;
TRUNCATE TABLE audit_logs CASCADE;
TRUNCATE TABLE students CASCADE;
TRUNCATE TABLE teachers CASCADE;
TRUNCATE TABLE halls CASCADE;
TRUNCATE TABLE groups CASCADE;
TRUNCATE TABLE courses CASCADE;
TRUNCATE TABLE terms CASCADE;
TRUNCATE TABLE users CASCADE;
TRUNCATE TABLE departments CASCADE;
TRUNCATE TABLE institutions CASCADE;

-- Reset sequences
ALTER SEQUENCE institutions_id_seq RESTART WITH 1;
ALTER SEQUENCE departments_id_seq RESTART WITH 1;
ALTER SEQUENCE users_id_seq RESTART WITH 1;
ALTER SEQUENCE teachers_id_seq RESTART WITH 1;
ALTER SEQUENCE students_id_seq RESTART WITH 1;
ALTER SEQUENCE courses_id_seq RESTART WITH 1;
ALTER SEQUENCE groups_id_seq RESTART WITH 1;
ALTER SEQUENCE halls_id_seq RESTART WITH 1;
ALTER SEQUENCE terms_id_seq RESTART WITH 1;
ALTER SEQUENCE timeslots_id_seq RESTART WITH 1;
ALTER SEQUENCE enrollments_id_seq RESTART WITH 1;
ALTER SEQUENCE availability_id_seq RESTART WITH 1;
ALTER SEQUENCE schedule_runs_id_seq RESTART WITH 1;
ALTER SEQUENCE assignments_id_seq RESTART WITH 1;
ALTER SEQUENCE print_templates_id_seq RESTART WITH 1;
ALTER SEQUENCE audit_logs_id_seq RESTART WITH 1;

-- Password hash for 'admin123' (bcrypt, cost 10)
-- You should generate this properly in the application
-- For demo: $2b$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZq
-- Using a known test hash
INSERT INTO institutions (id, name, domain) VALUES
(1, 'University of Technology', 'unitech.edu'),
(2, 'City College', 'citycollege.edu');

-- Departments
INSERT INTO departments (id, institution_id, name) VALUES
(1, 1, 'Computer Science'),
(2, 1, 'Mathematics'),
(3, 1, 'Physics'),
(4, 2, 'Business Administration'),
(5, 2, 'Engineering');

-- Users (password: admin123 - hash: $2b$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZq)
-- In production, generate proper bcrypt hashes
INSERT INTO users (id, institution_id, department_id, email, password_hash, role, full_name) VALUES
-- Super Admin (no institution)
(1, NULL, NULL, 'superadmin@platform.com', '$2b$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZq', 'super_admin', 'Super Administrator'),
-- Institution 1 Users
(2, 1, 1, 'admin@institution1.com', '$2b$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZq', 'admin', 'Admin User 1'),
(3, 1, 1, 'scheduler@institution1.com', '$2b$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZq', 'scheduler', 'Scheduler User 1'),
(4, 1, 1, 'teacher1@institution1.com', '$2b$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZq', 'teacher', 'Dr. John Smith'),
(5, 1, 2, 'teacher2@institution1.com', '$2b$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZq', 'teacher', 'Prof. Jane Doe'),
(6, 1, 1, 'student1@institution1.com', '$2b$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZq', 'student', 'Alice Johnson'),
(7, 1, 1, 'student2@institution1.com', '$2b$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZq', 'student', 'Bob Williams'),
-- Institution 2 Users
(8, 2, 4, 'admin@institution2.com', '$2b$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZq', 'admin', 'Admin User 2'),
(9, 2, 4, 'scheduler@institution2.com', '$2b$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZq', 'scheduler', 'Scheduler User 2'),
(10, 2, 5, 'teacher3@institution2.com', '$2b$10$rOzJqZqZqZqZqZqZqZqZqOqZqZqZqZqZqZqZqZqZqZqZqZqZqZq', 'teacher', 'Dr. Robert Brown');

-- Teachers
INSERT INTO teachers (id, institution_id, user_id, employee_id, max_daily_load_minutes, max_weekly_load_minutes) VALUES
(1, 1, 4, 'T001', 480, 2400),
(2, 1, 5, 'T002', 480, 2400),
(3, 2, 10, 'T003', 480, 2400);

-- Students
INSERT INTO students (id, institution_id, user_id, student_id) VALUES
(1, 1, 6, 'S001'),
(2, 1, 7, 'S002');

-- Courses
INSERT INTO courses (id, institution_id, code, name, default_duration_minutes, weekly_sessions, requires_lab) VALUES
(1, 1, 'CS101', 'Introduction to Programming', 90, 2, FALSE),
(2, 1, 'CS201', 'Data Structures', 90, 2, FALSE),
(3, 1, 'CS301', 'Database Systems', 90, 2, TRUE),
(4, 1, 'MATH101', 'Calculus I', 90, 3, FALSE),
(5, 1, 'PHYS101', 'Physics Lab', 120, 1, TRUE),
(6, 2, 'BUS101', 'Business Fundamentals', 90, 2, FALSE),
(7, 2, 'ENG201', 'Engineering Design', 120, 2, TRUE);

-- Groups
INSERT INTO groups (id, institution_id, name, size, program, year, working_days, off_days) VALUES
(1, 1, 'CS-2024-A', 30, 'Computer Science', 2024, ARRAY[1,2,3,4,5], ARRAY[]::INTEGER[]),
(2, 1, 'CS-2024-B', 25, 'Computer Science', 2024, ARRAY[1,2,3,4,5], ARRAY[]::INTEGER[]),
(3, 1, 'MATH-2024-A', 40, 'Mathematics', 2024, ARRAY[1,2,3,4,5], ARRAY[]::INTEGER[]),
(4, 2, 'BUS-2024-A', 35, 'Business', 2024, ARRAY[0,1,2,3,4], ARRAY[]::INTEGER[]); -- Sun-Thu

-- Halls
INSERT INTO halls (id, institution_id, name, capacity, is_lab, building, accessibility_resources) VALUES
(1, 1, 'Hall A-101', 50, FALSE, 'Building A', 'Projector, Whiteboard'),
(2, 1, 'Hall A-102', 40, FALSE, 'Building A', 'Projector, Whiteboard'),
(3, 1, 'Lab B-201', 30, TRUE, 'Building B', 'Computers, Projector'),
(4, 1, 'Lab B-202', 25, TRUE, 'Building B', 'Computers, Projector'),
(5, 2, 'Hall C-101', 45, FALSE, 'Building C', 'Projector'),
(6, 2, 'Lab C-201', 20, TRUE, 'Building C', 'Equipment');

-- Terms
INSERT INTO terms (id, institution_id, name, start_date, end_date, is_active) VALUES
(1, 1, 'Fall 2024', '2024-09-01', '2024-12-20', TRUE),
(2, 1, 'Spring 2025', '2025-01-15', '2025-05-15', FALSE),
(3, 2, 'Fall 2024', '2024-09-01', '2024-12-20', TRUE);

-- Week Patterns
INSERT INTO week_patterns (id, institution_id, term_id, mon_fri, sun_thu, public_holidays) VALUES
(1, 1, 1, TRUE, FALSE, ARRAY['2024-10-15'::DATE, '2024-11-11'::DATE]),
(2, 1, 2, TRUE, FALSE, ARRAY[]::DATE[]),
(3, 2, 3, FALSE, TRUE, ARRAY['2024-10-15'::DATE]);

-- Timeslots (Mon-Fri, 8 AM to 6 PM)
INSERT INTO timeslots (id, institution_id, day_of_week, start_time, end_time) VALUES
-- Monday (1)
(1, 1, 1, '08:00', '09:30'),
(2, 1, 1, '09:30', '11:00'),
(3, 1, 1, '11:00', '12:30'),
(4, 1, 1, '12:30', '14:00'),
(5, 1, 1, '14:00', '15:30'),
(6, 1, 1, '15:30', '17:00'),
(7, 1, 1, '17:00', '18:30'),
-- Tuesday (2)
(8, 1, 2, '08:00', '09:30'),
(9, 1, 2, '09:30', '11:00'),
(10, 1, 2, '11:00', '12:30'),
(11, 1, 2, '12:30', '14:00'),
(12, 1, 2, '14:00', '15:30'),
(13, 1, 2, '15:30', '17:00'),
(14, 1, 2, '17:00', '18:30'),
-- Wednesday (3)
(15, 1, 3, '08:00', '09:30'),
(16, 1, 3, '09:30', '11:00'),
(17, 1, 3, '11:00', '12:30'),
(18, 1, 3, '12:30', '14:00'),
(19, 1, 3, '14:00', '15:30'),
(20, 1, 3, '15:30', '17:00'),
(21, 1, 3, '17:00', '18:30'),
-- Thursday (4)
(22, 1, 4, '08:00', '09:30'),
(23, 1, 4, '09:30', '11:00'),
(24, 1, 4, '11:00', '12:30'),
(25, 1, 4, '12:30', '14:00'),
(26, 1, 4, '14:00', '15:30'),
(27, 1, 4, '15:30', '17:00'),
(28, 1, 4, '17:00', '18:30'),
-- Friday (5)
(29, 1, 5, '08:00', '09:30'),
(30, 1, 5, '09:30', '11:00'),
(31, 1, 5, '11:00', '12:30'),
(32, 1, 5, '12:30', '14:00'),
(33, 1, 5, '14:00', '15:30'),
(34, 1, 5, '15:30', '17:00'),
(35, 1, 5, '17:00', '18:30');

-- Enrollments
INSERT INTO enrollments (id, institution_id, group_id, course_id, teacher_id, preferred_teacher_id, sessions_required) VALUES
(1, 1, 1, 1, 1, NULL, 2), -- CS-2024-A -> CS101 -> Teacher 1
(2, 1, 1, 2, 1, NULL, 2), -- CS-2024-A -> CS201 -> Teacher 1
(3, 1, 1, 3, 1, NULL, 2), -- CS-2024-A -> CS301 -> Teacher 1
(4, 1, 2, 1, 1, NULL, 2), -- CS-2024-B -> CS101 -> Teacher 1
(5, 1, 3, 4, 2, NULL, 3), -- MATH-2024-A -> MATH101 -> Teacher 2
(6, 2, 4, 6, 3, NULL, 2); -- BUS-2024-A -> BUS101 -> Teacher 3

-- Availability (Teachers available Mon-Fri, 8 AM - 6 PM by default)
-- We'll create availability blocks for demonstration
INSERT INTO availability (id, institution_id, kind, entity_id, day_of_week, start_time, end_time, is_available) VALUES
-- Teacher 1: Available Mon-Fri, 8 AM - 6 PM
(1, 1, 'teacher', 1, 1, '08:00', '18:30', TRUE),
(2, 1, 'teacher', 1, 2, '08:00', '18:30', TRUE),
(3, 1, 'teacher', 1, 3, '08:00', '18:30', TRUE),
(4, 1, 'teacher', 1, 4, '08:00', '18:30', TRUE),
(5, 1, 'teacher', 1, 5, '08:00', '18:30', TRUE),
-- Teacher 2: Available Mon-Fri, 8 AM - 6 PM
(6, 1, 'teacher', 2, 1, '08:00', '18:30', TRUE),
(7, 1, 'teacher', 2, 2, '08:00', '18:30', TRUE),
(8, 1, 'teacher', 2, 3, '08:00', '18:30', TRUE),
(9, 1, 'teacher', 2, 4, '08:00', '18:30', TRUE),
(10, 1, 'teacher', 2, 5, '08:00', '18:30', TRUE),
-- Groups available Mon-Fri
(11, 1, 'group', 1, 1, '08:00', '18:30', TRUE),
(12, 1, 'group', 1, 2, '08:00', '18:30', TRUE),
(13, 1, 'group', 1, 3, '08:00', '18:30', TRUE),
(14, 1, 'group', 1, 4, '08:00', '18:30', TRUE),
(15, 1, 'group', 1, 5, '08:00', '18:30', TRUE),
-- Halls available all week
(16, 1, 'hall', 1, 1, '08:00', '18:30', TRUE),
(17, 1, 'hall', 1, 2, '08:00', '18:30', TRUE),
(18, 1, 'hall', 1, 3, '08:00', '18:30', TRUE),
(19, 1, 'hall', 1, 4, '08:00', '18:30', TRUE),
(20, 1, 'hall', 1, 5, '08:00', '18:30', TRUE);

-- Print Templates
INSERT INTO print_templates (id, institution_id, logo_url, header_text, footer_text) VALUES
(1, 1, NULL, 'University of Technology - Academic Schedule', 'Generated by Timetabling System'),
(2, 2, NULL, 'City College - Academic Schedule', 'Generated by Timetabling System');

