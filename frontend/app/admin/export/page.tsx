'use client';

import { useState } from 'react';
import RoleLayout from '@/components/layouts/RoleLayout';
import apiClient from '@/lib/api/client';
import { Download } from 'lucide-react';

const EXPORT_TYPES = [
  { value: 'teachers', label: 'Teachers', description: 'Export all teachers' },
  { value: 'courses', label: 'Courses', description: 'Export all courses' },
  { value: 'groups', label: 'Groups', description: 'Export all groups' },
  { value: 'halls', label: 'Halls', description: 'Export all halls' },
  { value: 'timeslots', label: 'Timeslots', description: 'Export all timeslots' },
  { value: 'enrollments', label: 'Enrollments', description: 'Export all enrollments' },
  { value: 'availability', label: 'Availability', description: 'Export all availability schedules' },
];

export default function ExportPage() {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleExport = async (type: string) => {
    try {
      setDownloading(type);
      setError('');

      const response = await apiClient.get(`/export/${type}`, {
        responseType: 'blob',
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${type}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.response?.data?.error || `Failed to export ${type}`);
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadTemplate = async (type: string) => {
    try {
      setDownloading(`template-${type}`);
      setError('');

      const response = await apiClient.get(`/export/template/${type}`, {
        responseType: 'blob',
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${type}_template.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.response?.data?.error || `Failed to download ${type} template`);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <RoleLayout allowedRoles={['admin', 'super_admin', 'scheduler']}>
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Export Data</h1>
          <p className="text-gray-600 mt-2">Download data as CSV files</p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {EXPORT_TYPES.map((type) => (
            <div key={type.value} className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{type.label}</h3>
              <p className="text-sm text-gray-600 mb-4">{type.description}</p>
              <div className="flex space-x-2">
                <button
                  onClick={() => handleExport(type.value)}
                  disabled={downloading === type.value}
                  className="flex-1 flex items-center justify-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download className="w-4 h-4" />
                  <span>{downloading === type.value ? 'Downloading...' : 'Export'}</span>
                </button>
                <button
                  onClick={() => handleDownloadTemplate(type.value)}
                  disabled={downloading === `template-${type.value}`}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Download Template"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </RoleLayout>
  );
}
