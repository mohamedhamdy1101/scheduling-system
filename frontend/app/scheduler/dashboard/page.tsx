'use client';

import { useState, useEffect } from 'react';
import RoleLayout from '@/components/layouts/RoleLayout';
import apiClient from '@/lib/api/client';
import { Upload, Download, CheckCircle, XCircle, Play, Loader2 } from 'lucide-react';

interface ImportStatus {
  teachers: { imported: boolean; count: number };
  courses: { imported: boolean; count: number };
  groups: { imported: boolean; count: number };
  halls: { imported: boolean; count: number };
  timeslots: { imported: boolean; count: number };
  enrollments: { imported: boolean; count: number };
  availability: { imported: boolean; count: number };
  allImported: boolean;
}

interface ImportResult {
  success: boolean;
  imported: number;
  errors: Array<{ row: number; field: string; message: string }>;
}

const IMPORT_TYPES = [
  { 
    value: 'teachers', 
    label: 'Teachers', 
    description: 'name,email,max_daily_load,max_weekly_load',
    required: true
  },
  { 
    value: 'courses', 
    label: 'Courses', 
    description: 'code,name,default_duration_minutes,weekly_sessions,requires_lab',
    required: true
  },
  { 
    value: 'groups', 
    label: 'Groups', 
    description: 'name,size,program,year',
    required: true
  },
  { 
    value: 'halls', 
    label: 'Halls', 
    description: 'name,capacity,is_lab,building',
    required: true
  },
  { 
    value: 'timeslots', 
    label: 'Timeslots', 
    description: 'day_of_week,start_time,end_time',
    required: true
  },
  { 
    value: 'enrollments', 
    label: 'Enrollments', 
    description: 'group,course,preferred_teacher(optional),sessions_required(optional)',
    required: true
  },
  { 
    value: 'availability', 
    label: 'Availability', 
    description: 'kind,entity_name,day_of_week,start_time,end_time,is_available',
    required: true
  },
];

interface Term {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export default function SchedulerDashboard() {
  const [importStatus, setImportStatus] = useState<ImportStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<Record<string, ImportResult>>({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [runningScheduler, setRunningScheduler] = useState(false);
  const [terms, setTerms] = useState<Term[]>([]);
  const [selectedTerm, setSelectedTerm] = useState<number | null>(null);

  useEffect(() => {
    fetchImportStatus();
    fetchTerms();
  }, []);

  const fetchImportStatus = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/import/status');
      setImportStatus(response.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load import status');
    } finally {
      setLoading(false);
    }
  };

  const fetchTerms = async () => {
    try {
      const response = await apiClient.get('/terms');
      setTerms(response.data);
      if (response.data.length > 0) {
        const activeTerm = response.data.find((t: Term) => t.is_active);
        if (activeTerm) {
          setSelectedTerm(activeTerm.id);
        } else {
          setSelectedTerm(response.data[0].id);
        }
      }
    } catch (err: any) {
      console.error('Failed to fetch terms:', err);
    }
  };

  const handleFileSelect = async (type: string, file: File) => {
    if (!file) return;

    try {
      setUploading(type);
      setError('');
      setSuccess('');
      setUploadResult(prev => ({ ...prev, [type]: undefined as any }));

      const formData = new FormData();
      formData.append('file', file);

      const response = await apiClient.post(`/import/${type}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setUploadResult(prev => ({ ...prev, [type]: response.data }));
      setSuccess(`${IMPORT_TYPES.find(t => t.value === type)?.label} imported successfully!`);
      fetchImportStatus();
    } catch (err: any) {
      setError(err.response?.data?.error || `Failed to import ${type}`);
      setUploadResult(prev => ({ 
        ...prev, 
        [type]: { 
          success: false, 
          imported: 0, 
          errors: [{ row: 0, field: 'file', message: err.response?.data?.error || 'Import failed' }] 
        } 
      }));
    } finally {
      setUploading(null);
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

  const handleRunScheduler = async () => {
    if (!selectedTerm) {
      setError('Please select a term');
      return;
    }

    if (!confirm('Are you sure you want to run the scheduler? This will create a new schedule run.')) {
      return;
    }

    try {
      setRunningScheduler(true);
      setError('');
      setSuccess('');

      const response = await apiClient.post('/schedule-runs', {
        term_id: selectedTerm,
      });

      setSuccess('Schedule run created successfully!');
      // Redirect to schedule runs page or show success
      setTimeout(() => {
        window.location.href = '/admin/schedule-runs';
      }, 2000);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to run scheduler');
    } finally {
      setRunningScheduler(false);
    }
  };

  const getStatusIcon = (imported: boolean) => {
    return imported ? (
      <CheckCircle className="w-5 h-5 text-green-600" />
    ) : (
      <XCircle className="w-5 h-5 text-gray-400" />
    );
  };

  return (
    <RoleLayout allowedRoles={['scheduler', 'admin']}>
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Scheduler Dashboard</h1>
          <p className="text-gray-600 mt-2">Import CSV files and run the scheduler</p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded mb-4">
            {success}
          </div>
        )}

        {loading ? (
          <div className="text-center py-8 text-gray-900">Loading...</div>
        ) : (
          <>
            {/* Import Status Overview */}
            <div className="bg-white rounded-lg shadow p-6 mb-6">
              <h2 className="text-lg font-semibold mb-4 text-gray-900">Data Import Status</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {IMPORT_TYPES.map((type) => {
                  const status = importStatus?.[type.value as keyof ImportStatus] as { imported: boolean; count: number } | undefined;
                  const isImported = status?.imported || false;
                  const count = status?.count || 0;
                  
                  return (
                    <div
                      key={type.value}
                      className={`p-4 border rounded-lg ${
                        isImported ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-gray-900">{type.label}</span>
                        {getStatusIcon(isImported)}
                      </div>
                      <p className="text-xs text-gray-600 mb-1">{type.description}</p>
                      <p className="text-sm text-gray-700">
                        {isImported ? `${count} record(s) imported` : 'Not imported'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Import Section */}
            <div className="bg-white rounded-lg shadow p-6 mb-6">
              <h2 className="text-lg font-semibold mb-4 text-gray-900">Import CSV Files</h2>
              <div className="space-y-4">
                {IMPORT_TYPES.map((type) => {
                  const isUploading = uploading === type.value;
                  const result = uploadResult[type.value];
                  const status = importStatus?.[type.value as keyof ImportStatus] as { imported: boolean; count: number } | undefined;
                  
                  return (
                    <div key={type.value} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium text-gray-900">{type.label}</span>
                          {status?.imported && (
                            <CheckCircle className="w-4 h-4 text-green-600" />
                          )}
                        </div>
                        <div className="flex items-center space-x-2">
                          <button
                            type="button"
                            onClick={() => downloadTemplate(type.value)}
                            className="flex items-center space-x-1 px-3 py-1 text-sm border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
                          >
                            <Download className="w-4 h-4" />
                            <span>Template</span>
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-gray-600 mb-3">{type.description}</p>
                      <div className="flex items-center space-x-2">
                        <input
                          type="file"
                          accept=".csv"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              handleFileSelect(type.value, file);
                            }
                          }}
                          className="flex-1 text-sm text-gray-900 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
                          disabled={isUploading}
                        />
                        {isUploading && (
                          <Loader2 className="w-5 h-5 animate-spin text-primary-600" />
                        )}
                      </div>
                      {result && (
                        <div className={`mt-3 p-3 rounded text-sm ${
                          result.success ? 'bg-green-50 text-green-700' : 'bg-orange-50 text-orange-700'
                        }`}>
                          <p>
                            {result.success ? '✓' : '⚠'} Imported {result.imported} row(s)
                            {result.errors.length > 0 && ` with ${result.errors.length} error(s)`}
                          </p>
                          {result.errors.length > 0 && result.errors.length <= 5 && (
                            <ul className="mt-2 list-disc list-inside">
                              {result.errors.slice(0, 5).map((err, idx) => (
                                <li key={idx}>Row {err.row}: {err.message}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Run Scheduler Section */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold mb-4 text-gray-900">Run Scheduler</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Term *
                  </label>
                  <select
                    value={selectedTerm || ''}
                    onChange={(e) => setSelectedTerm(e.target.value ? parseInt(e.target.value) : null)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                  >
                    <option value="">Select Term</option>
                    {terms.map((term) => (
                      <option key={term.id} value={term.id}>
                        {term.name} {term.is_active && '(Active)'}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={handleRunScheduler}
                  disabled={!importStatus?.allImported || !selectedTerm || runningScheduler}
                  className={`flex items-center space-x-2 px-6 py-3 rounded-lg font-medium transition-colors ${
                    importStatus?.allImported && selectedTerm
                      ? 'bg-primary-600 text-white hover:bg-primary-700'
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  }`}
                >
                  {runningScheduler ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Running Scheduler...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-5 h-5" />
                      <span>Run Scheduler</span>
                    </>
                  )}
                </button>
                {!importStatus?.allImported && (
                  <p className="text-sm text-gray-600">
                    Please import all required CSV files before running the scheduler.
                  </p>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </RoleLayout>
  );
}
