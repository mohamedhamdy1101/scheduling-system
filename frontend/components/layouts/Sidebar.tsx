'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getUserFromToken } from '@/lib/auth';
import { 
  LayoutDashboard, 
  Users, 
  Building2, 
  BookOpen, 
  UsersRound, 
  GraduationCap,
  Calendar,
  Clock,
  FileText,
  Upload,
  Download,
  Settings,
  ClipboardList,
} from 'lucide-react';

interface SidebarItem {
  label: string;
  href: string;
  Icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
}

const sidebarItems: Record<string, SidebarItem[]> = {
  super_admin: [
    { label: 'Dashboard', href: '/super-admin/dashboard', Icon: LayoutDashboard },
    { label: 'Institutions', href: '/super-admin/institutions', Icon: Building2 },
    { label: 'Audit Logs', href: '/super-admin/audit-logs', Icon: FileText },
  ],
  admin: [
    { label: 'Dashboard', href: '/admin/dashboard', Icon: LayoutDashboard },
    { label: 'Users', href: '/admin/users', Icon: Users },
    { label: 'Courses', href: '/admin/courses', Icon: BookOpen },
    { label: 'Groups', href: '/admin/groups', Icon: UsersRound },
    { label: 'Halls', href: '/admin/halls', Icon: Building2 },
    { label: 'Teachers', href: '/admin/teachers', Icon: GraduationCap },
    { label: 'Terms', href: '/admin/terms', Icon: Calendar },
    { label: 'Timeslots', href: '/admin/timeslots', Icon: Clock },
    { label: 'Enrollments', href: '/admin/enrollments', Icon: ClipboardList },
    { label: 'Schedule Runs', href: '/admin/schedule-runs', Icon: FileText },
  ],
  scheduler: [
    { label: 'Dashboard', href: '/scheduler/dashboard', Icon: LayoutDashboard },
    { label: 'Import Data', href: '/scheduler/import', Icon: Upload },
    { label: 'Availability', href: '/scheduler/availability', Icon: Calendar },
    { label: 'Constraints', href: '/scheduler/constraints', Icon: Settings },
    { label: 'Schedule Runs', href: '/scheduler/runs', Icon: FileText },
    { label: 'Export', href: '/scheduler/export', Icon: Download },
  ],
  teacher: [
    { label: 'My Schedule', href: '/teacher/schedule', Icon: Calendar },
    { label: 'My Availability', href: '/teacher/availability', Icon: Clock },
    { label: 'My Profile', href: '/teacher/profile', Icon: Users },
  ],
  student: [
    { label: 'My Group Schedule', href: '/student/schedule', Icon: Calendar },
    { label: 'My Profile', href: '/student/profile', Icon: Users },
  ],
};

export default function Sidebar() {
  const pathname = usePathname();
  const [user, setUser] = useState<ReturnType<typeof getUserFromToken>>(null);
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
    setUser(getUserFromToken());
  }, []);
  
  if (!mounted || !user) {
    return (
      <div className="w-64 bg-gray-800 text-white min-h-screen p-4">
        <div className="mb-8">
          <h1 className="text-xl font-bold">Timetabling</h1>
        </div>
      </div>
    );
  }
  
  const items = sidebarItems[user.role] || [];
  
  return (
    <div className="w-64 bg-gray-800 text-white min-h-screen p-4">
      <div className="mb-8">
        <h1 className="text-xl font-bold">Timetabling</h1>
      </div>
      
      <nav className="space-y-2">
        {items.map((item) => {
          const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');
          const Icon = item.Icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center space-x-3 px-4 py-2 rounded-lg transition-colors ${
                isActive
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-300 hover:bg-gray-700'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

