'use client';

import RoleLayout from '@/components/layouts/RoleLayout';

export default function SettingsPage() {
  return (
    <RoleLayout allowedRoles={['admin', 'super_admin']}>
      <div>
        <h1 className="text-2xl font-bold mb-6">Settings</h1>
        <div className="bg-white rounded-lg shadow p-6">
          <p className="text-gray-600">Settings page - Coming soon</p>
        </div>
      </div>
    </RoleLayout>
  );
}

