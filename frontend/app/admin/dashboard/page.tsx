'use client';

import RoleLayout from '@/components/layouts/RoleLayout';

export default function AdminDashboard() {
  return (
    <RoleLayout allowedRoles={['admin', 'super_admin']}>
      <div>
        <h1 className="text-2xl font-bold mb-6">Admin Dashboard</h1>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-2">Users</h3>
            <p className="text-gray-600">Manage institution users</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-2">Academic Setup</h3>
            <p className="text-gray-600">Manage courses, groups, halls, teachers</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-2">Schedule Management</h3>
            <p className="text-gray-600">Approve and publish schedules</p>
          </div>
        </div>
      </div>
    </RoleLayout>
  );
}

