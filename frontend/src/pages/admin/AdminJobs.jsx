import React, { useEffect, useState } from 'react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function AdminJobs() {
  const [jobs, setJobs] = useState([]);

  const load = () => api.get('/admin/jobs').then((res) => setJobs(res.data));

  useEffect(() => {
    load();
  }, []);

  const toggleJob = async (id) => {
    await api.put(`/admin/jobs/${id}/toggle`);
    load();
  };

  const deleteJob = async (id) => {
    if (!window.confirm('Remove this job posting permanently?')) return;
    await api.delete(`/admin/jobs/${id}`);
    load();
  };

  return (
    <PortalLayout title="Job Management" subtitle="Moderate all platform job postings">
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
            <tr>
              <th className="px-4 py-3">Job Title</th>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Apps</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {jobs.map((j) => (
              <tr key={j.id}>
                <td className="px-4 py-3 font-semibold text-slate-900">{j.title}</td>
                <td className="px-4 py-3 text-slate-600">{j.company_name}</td>
                <td className="px-4 py-3 font-semibold">{j.applications_count}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full font-semibold ${j.is_active && !j.is_expired ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                    {j.is_expired ? 'Expired' : j.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3 flex gap-2">
                  <button onClick={() => toggleJob(j.id)} className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 font-semibold">
                    {j.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                  <button onClick={() => deleteJob(j.id)} className="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PortalLayout>
  );
}
