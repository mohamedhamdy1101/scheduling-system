'use client';

import { useState, useEffect } from 'react';
import RoleLayout from '@/components/layouts/RoleLayout';
import apiClient from '@/lib/api/client';
import { getUserFromToken } from '@/lib/auth';
import { Building, Plus, Edit, Trash2, X } from 'lucide-react';

interface Hall {
  id: number;
  name: string;
  capacity: number;
  is_lab: boolean;
  building: string | null;
  accessibility_resources: string | null;
  created_at: string;
}

interface Institution {
  id: number;
  name: string;
}

export default function HallsPage() {
  const [halls, setHalls] = useState<Hall[]>([]);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingHall, setEditingHall] = useState<Hall | null>(null);
  const currentUser = getUserFromToken();
  const isSuperAdmin = currentUser?.role === 'super_admin';
  
  const [formData, setFormData] = useState({
    name: '',
    capacity: 30,
    is_lab: false,
    building: '',
    accessibility_resources: '',
    institution_id: null as number | null,
  });

  useEffect(() => {
    fetchHalls();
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

  const fetchHalls = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/halls');
      setHalls(response.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load halls');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const trimmedData = {
        ...formData,
        name: formData.name.trim(),
        building: formData.building.trim() || null,
        accessibility_resources: formData.accessibility_resources.trim() || null,
        institution_id: formData.institution_id || (isSuperAdmin ? null : currentUser?.institutionId || null),
      };
      
      if (editingHall) {
        await apiClient.put(`/halls/${editingHall.id}`, trimmedData);
      } else {
        await apiClient.post('/halls', trimmedData);
      }
      
      setShowModal(false);
      setEditingHall(null);
      resetForm();
      fetchHalls();
    } catch (err: any) {
      setError(err.response?.data?.error || `Failed to ${editingHall ? 'update' : 'create'} hall`);
    }
  };

  const handleEdit = (hall: Hall) => {
    setEditingHall(hall);
    setFormData({
      name: hall.name,
      capacity: hall.capacity,
      is_lab: hall.is_lab,
      building: hall.building || '',
      accessibility_resources: hall.accessibility_resources || '',
      institution_id: null,
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this hall?')) return;
    try {
      await apiClient.delete(`/halls/${id}`);
      fetchHalls();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to delete hall');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      capacity: 30,
      is_lab: false,
      building: '',
      accessibility_resources: '',
      institution_id: isSuperAdmin ? null : currentUser?.institutionId || null,
    });
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingHall(null);
    resetForm();
  };

  return (
    <RoleLayout allowedRoles={['admin', 'super_admin']}>
      <div>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Halls</h1>
          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            <span>Add Hall</span>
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
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Capacity</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Building</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {halls.map((hall) => (
                  <tr key={hall.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{hall.name}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{hall.capacity}</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {hall.is_lab ? (
                        <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800">Lab</span>
                      ) : (
                        <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-800">Regular</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{hall.building || 'N/A'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end space-x-2">
                        <button
                          onClick={() => handleEdit(hall)}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(hall.id)}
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
                  {editingHall ? 'Edit Hall' : 'New Hall'}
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
                  <label className="block text-sm font-medium text-gray-700 mb-2">Capacity *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.capacity}
                    onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                  />
                </div>
                <div className="mb-4">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.is_lab}
                      onChange={(e) => setFormData({ ...formData, is_lab: e.target.checked })}
                      className="mr-2"
                    />
                    <span className="text-sm font-medium text-gray-700">Is Lab</span>
                  </label>
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Building</label>
                  <input
                    type="text"
                    value={formData.building}
                    onChange={(e) => setFormData({ ...formData, building: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Accessibility Resources</label>
                  <textarea
                    value={formData.accessibility_resources}
                    onChange={(e) => setFormData({ ...formData, accessibility_resources: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-primary-500"
                    rows={3}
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
                    {editingHall ? 'Update' : 'Create'}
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
