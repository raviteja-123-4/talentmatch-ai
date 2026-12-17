import React, { useEffect, useState } from 'react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [role, setRole] = useState('');

  const load = () => api.get('/admin/users', { params: role ? { role } : {} }).then((res) => setUsers(res.data));

  useEffect(() => {
    load();
  }, [role]);

  const toggleStatus = async (id) => {
    await api.put(`/admin/users/${id}/toggle-status`);
    load();
  };

  return (
    <PortalLayout title="User Management" subtitle="Manage platform accounts and RBAC roles">
      <div className="space-y-4">
        <div className="flex gap-2">
          {['', 'candidate', 'recruiter', 'admin'].map((r) => (
            <button
              key={r || 'all'}
              onClick={() => setRole(r)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize ${role === r ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
            >
              {r || 'All Roles'}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-mono text-slate-500">#{u.id}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{u.full_name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3 capitalize font-medium text-indigo-700">{u.role}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full font-semibold ${u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {u.role !== 'admin' && (
                      <button onClick={() => toggleStatus(u.id)} className="px-3 py-1 rounded bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700">
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PortalLayout>
  );
}
