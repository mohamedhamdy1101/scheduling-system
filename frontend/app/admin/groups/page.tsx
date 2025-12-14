'use client';

import { useState, useEffect } from 'react';
import RoleLayout from '@/components/layouts/RoleLayout';
import apiClient from '@/lib/api/client';
import { getUserFromToken } from '@/lib/auth';
import { Users, Plus, Edit, Trash2, X } from 'lucide-react';

interface Group {
  id: number;
  name: string;
  size: number;
  program: string | null;
  year: number | null;
  working_days: number[];
  off_days: number[];
  created_at: string;
}

interface Institution {
  id: number;
  name: string;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function GroupsPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);
  const currentUser = getUserFromToken();
  const isSuperAdmin = currentUser?.role === 'super_admin';
  
  const [formData, setFormData] = useState({
    name: '',
    size: 30,
    program: '',
    year: null as number | null,
    working_days: [1, 2, 3, 4, 5] as number[], // Mon-Fri by default
    institution_id: null as number | null,
  });

  useEffect(() => {
    fetchGroups();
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

  const fetchGroups = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/groups');
      setGroups(response.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load groups');
    } finally {
      setLoading(false);
    }
  };

  const toggleWorkingDay = (day: number) => {
    setFormData(prev => {
      const newDays = prev.working_days.includes(day)
        ? prev.working_days.filter(d => d !== day)
        : [...prev.working_days, day].sort();
      return { ...prev, working_days: newDays };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const trimmedData = {
        ...formData,
        name: formData.name.trim(),
        program: formData.program.trim() || null,
        year: formData.year || null,
        off_days: DAYS.map((_, i) => i).filter(d => !formData.working_days.includes(d)),
        institution_id: formData.institution_id || (isSuperAdmin ? null : currentUser?.institutionId || null),
      };
      
      if (editingGroup) {
        await apiClient.put(`/groups/${editingGroup.id}`, trimmedData);
      } else {
        await apiClient.post('/groups', trimmedData);
      }
      
      setShowModal(false);
      setEditingGroup(null);
      resetForm();
      fetchGroups();
    } catch (err: any) {
      setError(err.response?.data?.error || `Failed to ${editingGroup ? 'update' : 'create'} group`);
    }
  };

  const handleEdit = (group: Group) => {
    setEditingGroup(group);
    setFormData({
      name: group.name,
      size: group.size,
      program: group.program || '',
      year: group.year,
      working_days: group.working_days,
      institution_id: null,
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this group?')) return;
    try {
      await apiClient.delete(`/groups/${id}`);
      fetchGroups();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to delete group');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      size: 30,
      program: '',
      year: null,
      working_days: [1, 2, 3, 4, 5],
      institution_id: isSuperAdmin ? null : currentUser?.institutionId || null,
    });
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingGroup(null);
    resetForm();
  };

  const formatWorkingDays = (days: number[]) => {
    return days.map(d => DAYS[d].substring(0, 3)).join(', ');
  };

  return (
    <RoleLayout allowedRoles={['admin', 'super_admin']}>
      <div>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Groups</h1>
          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            <span>Add Group</span>
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center py-8 text-gray-900">Loading...</div>
        ) : (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Size</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Program</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Year</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Working Days</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {groups.map((group) => (
                  <tr key={group.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{group.name}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{group.size}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{group.program || 'N/A'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{group.year || 'N/A'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{formatWorkingDays(group.working_days)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end space-x-2">
                        <button
                          onClick={() => handleEdit(group)}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(group.id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
            <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  {editingGroup ? 'Edit Group' : 'New Group'}
                </h2>
                <button
                  onClick={handleCloseModal}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSubmit}>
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
                  <label className="block text-sm font-medium text-gray-700 mb-2">Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Size *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.size}
                    onChange={(e) => setFormData({ ...formData, size: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Program</label>
                  <input
                    type="text"
                    value={formData.program}
                    onChange={(e) => setFormData({ ...formData, program: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Year</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.year || ''}
                    onChange={(e) => setFormData({ ...formData, year: e.target.value ? parseInt(e.target.value) : null })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Working Days *</label>
                  <div className="flex flex-wrap gap-2">
                    {DAYS.map((day, index) => (
                      <label key={index} className="flex items-center">
                        <input
                          type="checkbox"
                          checked={formData.working_days.includes(index)}
                          onChange={() => toggleWorkingDay(index)}
                          className="mr-2"
                        />
                        <span className="text-sm text-gray-700">{day.substring(0, 3)}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
                  >
                    {editingGroup ? 'Update' : 'Create'}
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
