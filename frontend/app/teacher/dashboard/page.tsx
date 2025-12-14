'use client';

import RoleLayout from '@/components/layouts/RoleLayout';

export default function TeacherDashboard() {
  return (
    <RoleLayout allowedRoles={['teacher']}>
      <div>
        <h1 className="text-2xl font-bold mb-6">Teacher Dashboard</h1>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-lg font-semibold mb-2">My Schedule</h3>
          <p className="text-gray-600">View your published schedule</p>
        </div>
      </div>
    </RoleLayout>
  );
}

