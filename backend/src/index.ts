import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { pool } from './db/pool';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(500).json({ status: 'error', database: 'disconnected' });
  }
});

// Routes
import authRoutes from './routes/authRoutes';
import institutionRoutes from './routes/institutionRoutes';
import userRoutes from './routes/userRoutes';
import departmentRoutes from './routes/departmentRoutes';
import courseRoutes from './routes/courseRoutes';
import groupRoutes from './routes/groupRoutes';
import hallRoutes from './routes/hallRoutes';
import teacherRoutes from './routes/teacherRoutes';
import termRoutes from './routes/termRoutes';
import timeslotRoutes from './routes/timeslotRoutes';
import enrollmentRoutes from './routes/enrollmentRoutes';
import availabilityRoutes from './routes/availabilityRoutes';
import weekPatternRoutes from './routes/weekPatternRoutes';
import scheduleRunRoutes from './routes/scheduleRunRoutes';
import assignmentRoutes from './routes/assignmentRoutes';
import importRoutes from './routes/importRoutes';
import exportRoutes from './routes/exportRoutes';
import pdfRoutes from './routes/pdfRoutes';
import auditLogRoutes from './routes/auditLogRoutes';

app.use('/api/auth', authRoutes);
app.use('/api/institutions', institutionRoutes);
app.use('/api/users', userRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/halls', hallRoutes);
app.use('/api/teachers', teacherRoutes);
app.use('/api/terms', termRoutes);
app.use('/api/timeslots', timeslotRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/week-patterns', weekPatternRoutes);
app.use('/api/schedule-runs', scheduleRunRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/import', importRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/pdf', pdfRoutes);
app.use('/api/audit-logs', auditLogRoutes);

// Error handling
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

