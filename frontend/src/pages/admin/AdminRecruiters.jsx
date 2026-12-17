import React, { useEffect, useState } from 'react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function AdminRecruiters() {
  const [recruiters, setRecruiters] = useState([]);

  const load = () => api.get('/admin/recruiters').then((res) => setRecruiters(res.data));

  useEffect(() => {
    load();
  }, []);

  const toggleVerify = async (id) => {
    await api.put(`/admin/recruiters/${id}/verify`);
    load();
  };

  return (
    <PortalLayout title="Recruiter Management" subtitle="Verify recruiter organizations and company credentials">
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
            <tr>
              <th className="px-4 py-3">Recruiter</th>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Industry</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Verified</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {recruiters.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-900">{r.full_name}</p>
                  <p className="text-slate-500">{r.email}</p>
                </td>
                <td className="px-4 py-3 font-semibold text-slate-800">{r.company_name}</td>
                <td className="px-4 py-3">{r.industry}</td>
                <td className="px-4 py-3">{r.location}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full font-semibold ${r.verified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                    {r.verified ? 'Verified' : 'Unverified'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button onClick={() => toggleVerify(r.id)} className="px-3 py-1 rounded bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700">
                    {r.verified ? 'Revoke' : 'Verify'}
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
