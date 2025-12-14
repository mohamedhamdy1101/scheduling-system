'use client';

import { useState, useEffect } from 'react';
import RoleLayout from '@/components/layouts/RoleLayout';
import apiClient from '@/lib/api/client';
import { getUserFromToken } from '@/lib/auth';
import { Users, Plus, Edit, Trash2, X } from 'lucide-react';

interface Teacher {
  id: number;
  user_id: number | null;
  employee_id: string | null;
  max_daily_load_minutes: number;
  max_weekly_load_minutes: number;
  created_at: string;
}

interface User {
  id: number;
  email: string;
  full_name: string;
  role: string;
}

interface Institution {
  id: number;
  name: string;
}

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const currentUser = getUserFromToken();
  const isSuperAdmin = currentUser?.role === 'super_admin';
  
  const [formData, setFormData] = useState({
    user_id: null as number | null,
    employee_id: '',
    max_daily_load_minutes: 480,
    max_weekly_load_minutes: 2400,
    institution_id: null as number | null,
  });

  useEffect(() => {
    fetchTeachers();
    fetchUsers();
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

  const fetchUsers = async () => {
    try {
      const response = await apiClient.get('/users');
      // Filter for teachers only, or get all users if super admin
      const teacherUsers = response.data.filter((u: User) => u.role === 'teacher' || u.role === 'admin');
      setUsers(teacherUsers);
    } catch (err: any) {
      console.error('Failed to fetch users:', err);
    }
  };

  const fetchTeachers = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/teachers');
      setTeachers(response.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load teachers');
    } finally {
      setLoading(false);
    }
  };

  const getUserName = (userId: number | null) => {
    if (!userId) return 'N/A';
    const user = users.find(u => u.id === userId);
    return user ? `${user.full_name} (${user.email})` : 'Unknown';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const trimmedData = {
        ...formData,
        employee_id: formData.employee_id.trim() || null,
        institution_id: formData.institution_id || (isSuperAdmin ? null : currentUser?.institutionId || null),
      };
      
      if (editingTeacher) {
        await apiClient.put(`/teachers/${editingTeacher.id}`, trimmedData);
      } else {
        await apiClient.post('/teachers', trimmedData);
      }
      
      setShowModal(false);
      setEditingTeacher(null);
      resetForm();
      fetchTeachers();
    } catch (err: any) {
      setError(err.response?.data?.error || `Failed to ${editingTeacher ? 'update' : 'create'} teacher`);
    }
  };

  const handleEdit = (teacher: Teacher) => {
    setEditingTeacher(teacher);
    setFormData({
      user_id: teacher.user_id,
      employee_id: teacher.employee_id || '',
      max_daily_load_minutes: teacher.max_daily_load_minutes,
      max_weekly_load_minutes: teacher.max_weekly_load_minutes,
      institution_id: null,
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this teacher?')) return;
    try {
      await apiClient.delete(`/teachers/${id}`);
      fetchTeachers();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to delete teacher');
    }
  };

  const resetForm = () => {
    setFormData({
      user_id: null,
      employee_id: '',
      max_daily_load_minutes: 480,
      max_weekly_load_minutes: 2400,
      institution_id: isSuperAdmin ? null : currentUser?.institutionId || null,
    });
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingTeacher(null);
    resetForm();
  };

  return (
    <RoleLayout allowedRoles={['admin', 'super_admin']}>
      <div>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Teachers</h1>
          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            <span>Add Teacher</span>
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
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Employee ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">User</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Max Daily Load (min)</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Max Weekly Load (min)</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {teachers.map((teacher) => (
                  <tr key={teacher.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{teacher.employee_id || 'N/A'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{getUserName(teacher.user_id)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{teacher.max_daily_load_minutes}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{teacher.max_weekly_load_minutes}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end space-x-2">
                        <button
                          onClick={() => handleEdit(teacher)}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(teacher.id)}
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
            <div className="bg-white rounded-lg p-6 w-full max-w-md">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  {editingTeacher ? 'Edit Teacher' : 'New Teacher'}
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
                  <label className="block text-sm font-medium text-gray-700 mb-2">User (Optional)</label>
                  <select
                    value={formData.user_id || ''}
                    onChange={(e) => setFormData({ ...formData, user_id: e.target.value ? parseInt(e.target.value) : null })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                  >
                    <option value="">Select User (Optional)</option>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.full_name} ({user.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Employee ID (Optional)</label>
                  <input
                    type="text"
                    value={formData.employee_id}
                    onChange={(e) => setFormData({ ...formData, employee_id: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                    placeholder="e.g., EMP001"
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Max Daily Load (minutes) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.max_daily_load_minutes}
                    onChange={(e) => setFormData({ ...formData, max_daily_load_minutes: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Max Weekly Load (minutes) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.max_weekly_load_minutes}
                    onChange={(e) => setFormData({ ...formData, max_weekly_load_minutes: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                  />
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
                    {editingTeacher ? 'Update' : 'Create'}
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
