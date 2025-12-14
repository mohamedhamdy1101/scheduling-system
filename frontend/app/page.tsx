import { redirect } from 'next/navigation';
import { isAuthenticated, getUserFromToken } from '@/lib/auth';

export default function Home() {
  if (typeof window !== 'undefined') {
    if (!isAuthenticated()) {
      redirect('/login');
    } else {
      const user = getUserFromToken();
      if (user) {
        if (user.role === 'super_admin') {
          redirect('/super-admin/dashboard');
        } else if (user.role === 'admin') {
          redirect('/admin/dashboard');
        } else if (user.role === 'scheduler') {
          redirect('/scheduler/dashboard');
        } else if (user.role === 'teacher') {
          redirect('/teacher/dashboard');
        } else if (user.role === 'student') {
          redirect('/student/dashboard');
        }
      }
      redirect('/login');
    }
  }
  
  return null;
}

