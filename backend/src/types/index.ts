export type UserRole = 'super_admin' | 'admin' | 'scheduler' | 'teacher' | 'student';
export type ScheduleStatus = 'DRAFT' | 'APPROVED' | 'PUBLISHED';
export type AvailabilityKind = 'teacher' | 'group' | 'hall';

export interface JWTPayload {
  userId: number;
  role: UserRole;
  institutionId: number | null;
  email: string;
}

export interface Institution {
  id: number;
  name: string;
  domain: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface User {
  id: number;
  institution_id: number | null;
  department_id: number | null;
  email: string;
  password_hash: string;
  role: UserRole;
  full_name: string;
  created_at: Date;
  updated_at: Date;
}

export interface RequestWithUser extends Express.Request {
  user?: JWTPayload;
}

