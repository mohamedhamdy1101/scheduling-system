'use client';

import { useState } from 'react';
import RoleLayout from '@/components/layouts/RoleLayout';
import apiClient from '@/lib/api/client';
import { Upload, Download, CheckCircle, XCircle } from 'lucide-react';

interface ImportResult {
  success: boolean;
  imported: number;
  errors: Array<{ row: number; field: string; message: string }>;
}

const IMPORT_TYPES = [
  { value: 'teachers', label: 'Teachers', description: 'Import teachers with user accounts' },
  { value: 'courses', label: 'Courses', description: 'Import courses' },
  { value: 'groups', label: 'Groups', description: 'Import student groups' },
  { value: 'halls', label: 'Halls', description: 'Import lecture halls and labs' },
  { value: 'timeslots', label: 'Timeslots', description: 'Import time slots' },
  { value: 'enrollments', label: 'Enrollments', description: 'Import course enrollments' },
  { value: 'availability', label: 'Availability', description: 'Import availability schedules' },
];

export default function ImportPage() {
  const [selectedType, setSelectedType] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setResult(null);
      setError('');
    }
  };

  const downloadTemplate = async (type: string) => {
    try {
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
      setError(err.response?.data?.error || 'Failed to download template');
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedType || !selectedFile) {
      setError('Please select a type and file');
      return;
    }

    try {
      setUploading(true);
      setError('');
      setResult(null);

      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await apiClient.post(`/import/${selectedType}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setResult(response.data);
      setSelectedFile(null);
      // Reset file input
      const fileInput = document.getElementById('file-input') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to import file');
    } finally {
      setUploading(false);
    }
  };

  return (
    <RoleLayout allowedRoles={['admin', 'super_admin', 'scheduler']}>
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Import Data</h1>
          <p className="text-gray-600 mt-2">Upload CSV files to import data into the system</p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        <div className="bg-white rounded-lg shadow p-6">
          <form onSubmit={handleUpload}>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Import Type *
              </label>
              <select
                value={selectedType}
                onChange={(e) => {
                  setSelectedType(e.target.value);
                  setResult(null);
                  setError('');
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                required
              >
                <option value="">Select import type</option>
                {IMPORT_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              {selectedType && (
                <p className="mt-1 text-sm text-gray-500">
                  {IMPORT_TYPES.find(t => t.value === selectedType)?.description}
                </p>
              )}
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                CSV File *
              </label>
              <input
                id="file-input"
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                required
              />
              {selectedFile && (
                <p className="mt-1 text-sm text-gray-600">
                  Selected: {selectedFile.name}
                </p>
              )}
            </div>

            <div className="flex items-center space-x-4 mb-4">
              <button
                type="button"
                onClick={() => selectedType && downloadTemplate(selectedType)}
                disabled={!selectedType}
                className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="w-4 h-4" />
                <span>Download Template</span>
              </button>
              <button
                type="submit"
                disabled={uploading || !selectedFile || !selectedType}
                className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Upload className="w-4 h-4" />
                <span>{uploading ? 'Uploading...' : 'Upload & Import'}</span>
              </button>
            </div>
          </form>

          {result && (
            <div className="mt-6 p-4 rounded-lg border">
              {result.success ? (
                <div className="flex items-center space-x-2 text-green-700 mb-2">
                  <CheckCircle className="w-5 h-5" />
                  <span className="font-semibold">Import Successful</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2 text-orange-700 mb-2">
                  <XCircle className="w-5 h-5" />
                  <span className="font-semibold">Import Completed with Errors</span>
                </div>
              )}
              
              <p className="text-gray-700 mb-4">
                Successfully imported: <strong>{result.imported}</strong> row(s)
              </p>

              {result.errors.length > 0 && (
                <div>
                  <p className="font-semibold text-red-700 mb-2">
                    Errors ({result.errors.length}):
                  </p>
                  <div className="max-h-60 overflow-y-auto">
                    <table className="min-w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Row</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Field</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">Message</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {result.errors.map((err, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 text-gray-900">{err.row}</td>
                            <td className="px-3 py-2 text-gray-900">{err.field}</td>
                            <td className="px-3 py-2 text-red-600">{err.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </RoleLayout>
  );
}
