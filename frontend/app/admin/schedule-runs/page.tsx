'use client';

import { useState, useEffect } from 'react';
import RoleLayout from '@/components/layouts/RoleLayout';
import apiClient from '@/lib/api/client';
import { getUserFromToken } from '@/lib/auth';
import { Calendar, Plus, CheckCircle, Globe, Trash2, Eye, XCircle } from 'lucide-react';

interface ScheduleRun {
  id: number;
  term_id: number;
  status: 'DRAFT' | 'APPROVED' | 'PUBLISHED';
  objective_score: number | null;
  created_by: number;
  created_at: string;
  approved_by: number | null;
  approved_at: string | null;
  published_at: string | null;
}

interface Term {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

interface Institution {
  id: number;
  name: string;
}

export default function ScheduleRunsPage() {
  const [scheduleRuns, setScheduleRuns] = useState<ScheduleRun[]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [selectedRun, setSelectedRun] = useState<ScheduleRun | null>(null);
  const currentUser = getUserFromToken();
  const isSuperAdmin = currentUser?.role === 'super_admin';
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';
  const isScheduler = currentUser?.role === 'scheduler';
  
  const [formData, setFormData] = useState({
    term_id: null as number | null,
    institution_id: null as number | null,
  });

  useEffect(() => {
    fetchScheduleRuns();
    fetchTerms();
    if (isSuperAdmin) {
      fetchInstitutions();
    } else if (currentUser?.institutionId) {
      setFormData(prev => ({ ...prev, institution_id: currentUser.institutionId }));
    }
  }, []);

  const fetchInstitutions = async () => {
    try {
      const response = await apiClient.get('/institutions');
      setInstitutions(response.data);
    } catch (err: any) {
      console.error('Failed to fetch institutions:', err);
    }
  };

  const fetchTerms = async () => {
    try {
      const response = await apiClient.get('/terms');
      setTerms(response.data);
    } catch (err: any) {
      console.error('Failed to fetch terms:', err);
    }
  };

  const fetchScheduleRuns = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/schedule-runs');
      setScheduleRuns(response.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load schedule runs');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError('');
      setSuccess('');
      const data = {
        term_id: formData.term_id,
        institution_id: formData.institution_id || (isSuperAdmin ? null : currentUser?.institutionId || null),
      };
      
      await apiClient.post('/schedule-runs', data);
      setSuccess('Schedule run created successfully!');
      setShowModal(false);
      resetForm();
      fetchScheduleRuns();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create schedule run');
    }
  };

  const handleApprove = async (id: number) => {
    if (!confirm('Are you sure you want to approve this schedule?')) return;
    try {
      setError('');
      await apiClient.post(`/schedule-runs/${id}/approve`);
      setSuccess('Schedule approved successfully!');
      fetchScheduleRuns();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to approve schedule');
    }
  };

  const handlePublish = async (id: number) => {
    if (!confirm('Are you sure you want to publish this schedule? This will make it the active schedule for the term.')) return;
    try {
      setError('');
      await apiClient.post(`/schedule-runs/${id}/publish`);
      setSuccess('Schedule published successfully!');
      fetchScheduleRuns();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to publish schedule');
    }
  };

  const handleReject = async (id: number) => {
    if (!confirm('Are you sure you want to reject this schedule? This will delete the schedule run.')) return;
    try {
      setError('');
      await apiClient.post(`/schedule-runs/${id}/reject`);
      setSuccess('Schedule rejected successfully!');
      fetchScheduleRuns();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to reject schedule');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this schedule run? This can only be done for DRAFT schedules.')) return;
    try {
      setError('');
      await apiClient.delete(`/schedule-runs/${id}`);
      setSuccess('Schedule run deleted successfully!');
      fetchScheduleRuns();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to delete schedule run');
    }
  };

  const getTermName = (termId: number) => {
    const term = terms.find(t => t.id === termId);
    return term ? term.name : `Term ${termId}`;
  };

  const resetForm = () => {
    setFormData({
      term_id: null,
      institution_id: isSuperAdmin ? null : currentUser?.institutionId || null,
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DRAFT':
        return <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-800">Draft</span>;
      case 'APPROVED':
        return <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800">Approved</span>;
      case 'PUBLISHED':
        return <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-800">Published</span>;
      default:
        return <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-800">{status}</span>;
    }
  };

  return (
    <RoleLayout allowedRoles={['admin', 'super_admin', 'scheduler']}>
      <div>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Schedule Runs</h1>
          {isScheduler && (
            <button
              onClick={() => {
                resetForm();
                setShowModal(true);
              }}
              className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
            >
              <Plus className="w-5 h-5" />
              <span>Create Schedule</span>
            </button>
          )}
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
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Term</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Objective Score</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Created At</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {scheduleRuns.map((run) => (
                  <tr key={run.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {getTermName(run.term_id)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(run.status)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {run.objective_score !== null ? run.objective_score.toFixed(2) : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(run.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end space-x-2">
                        {isAdmin && run.status === 'DRAFT' && (
                          <>
                            <button
                              onClick={() => handleApprove(run.id)}
                              className="text-blue-600 hover:text-blue-900"
                              title="Approve"
                            >
                              <CheckCircle className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleReject(run.id)}
                              className="text-red-600 hover:text-red-900"
                              title="Reject"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {isAdmin && run.status === 'APPROVED' && (
                          <button
                            onClick={() => handlePublish(run.id)}
                            className="text-green-600 hover:text-green-900"
                            title="Publish"
                          >
                            <Globe className="w-4 h-4" />
                          </button>
                        )}
                        {isScheduler && run.status === 'DRAFT' && (
                          <button
                            onClick={() => handleDelete(run.id)}
                            className="text-red-600 hover:text-red-900"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md">
              <h2 className="text-xl font-bold mb-4 text-gray-900">Create Schedule Run</h2>
              <form onSubmit={handleCreate}>
                {isSuperAdmin && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Institution</label>
                    <select
                      value={formData.institution_id || ''}
                      onChange={(e) => setFormData({ ...formData, institution_id: e.target.value ? parseInt(e.target.value) : null })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                      required
                    >
                      <option value="">Select Institution</option>
                      {institutions.map((inst) => (
                        <option key={inst.id} value={inst.id}>
                          {inst.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Term *</label>
                  <select
                    value={formData.term_id || ''}
                    onChange={(e) => setFormData({ ...formData, term_id: e.target.value ? parseInt(e.target.value) : null })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                    required
                  >
                    <option value="">Select Term</option>
                    {terms.map((term) => (
                      <option key={term.id} value={term.id}>
                        {term.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      resetForm();
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
                  >
                    Create
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </RoleLayout>
  );
}
