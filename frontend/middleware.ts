import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const token = request.cookies.get('token')?.value;
  const pathname = request.nextUrl.pathname;
  
  // Public routes
  if (pathname === '/login' || pathname.startsWith('/api/')) {
    return NextResponse.next();
  }
  
  // Protected routes - require authentication
  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  
  // Role-based route protection
  if (pathname.startsWith('/super-admin') && !isRole(token, 'super_admin')) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  
  if (pathname.startsWith('/admin') && !isRole(token, ['super_admin', 'admin'])) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  
  if (pathname.startsWith('/scheduler') && !isRole(token, ['admin', 'scheduler'])) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  
  if (pathname.startsWith('/teacher') && !isRole(token, 'teacher')) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  
  if (pathname.startsWith('/student') && !isRole(token, 'student')) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  
  return NextResponse.next();
}

function isRole(token: string, role: string | string[]): boolean {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    const userRole = payload.role;
    
    if (Array.isArray(role)) {
      return role.includes(userRole);
    }
    
    return userRole === role;
  } catch {
    return false;
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

