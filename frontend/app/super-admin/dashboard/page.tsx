'use client';

import RoleLayout from '@/components/layouts/RoleLayout';

export default function SuperAdminDashboard() {
  return (
    <RoleLayout allowedRoles={['super_admin']}>
      <div>
        <h1 className="text-2xl font-bold mb-6">Super Admin Dashboard</h1>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-2">Institutions</h3>
            <p className="text-gray-600">Manage platform institutions</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-2">Users</h3>
            <p className="text-gray-600">Manage platform users</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow">
            <h3 className="text-lg font-semibold mb-2">Audit Logs</h3>
            <p className="text-gray-600">View system audit logs</p>
          </div>
        </div>
      </div>
    </RoleLayout>
  );
}

