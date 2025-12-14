import Cookies from 'js-cookie';
import { jwtDecode } from 'jwt-decode';

export interface User {
  id: number;
  email: string;
  role: 'super_admin' | 'admin' | 'scheduler' | 'teacher' | 'student';
  full_name: string;
  institution_id: number | null;
  department_id: number | null;
}

export interface JWTPayload {
  userId: number;
  role: string;
  institutionId: number | null;
  email: string;
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return Cookies.get('token') || null;
}

export function setToken(token: string): void {
  Cookies.set('token', token, { expires: 7 }); // 7 days
}

export function removeToken(): void {
  Cookies.remove('token');
}

export function getUserFromToken(): JWTPayload | null {
  const token = getToken();
  if (!token) return null;
  
  try {
    return jwtDecode<JWTPayload>(token);
  } catch {
    return null;
  }
}

export function isAuthenticated(): boolean {
  return !!getToken();
}

export function hasRole(role: string | string[]): boolean {
  const user = getUserFromToken();
  if (!user) return false;
  
  if (Array.isArray(role)) {
    return role.includes(user.role);
  }
  
  return user.role === role;
}

