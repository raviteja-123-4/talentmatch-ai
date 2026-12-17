import React, { useEffect, useState } from 'react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function AdminCandidates() {
  const [candidates, setCandidates] = useState([]);

  useEffect(() => {
    api.get('/admin/candidates').then((res) => setCandidates(res.data));
  }, []);

  return (
    <PortalLayout title="Candidate Management" subtitle="Registered candidates, verified skills, and parsed resumes">
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
            <tr>
              <th className="px-4 py-3">Candidate</th>
              <th className="px-4 py-3">Headline</th>
              <th className="px-4 py-3">Exp</th>
              <th className="px-4 py-3">Education</th>
              <th className="px-4 py-3">Skills Count</th>
              <th className="px-4 py-3">Resume</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {candidates.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-slate-900">{c.full_name}</p>
                  <p className="text-slate-500">{c.email}</p>
                </td>
                <td className="px-4 py-3 text-slate-700">{c.headline}</td>
                <td className="px-4 py-3">{c.years_experience} yrs</td>
                <td className="px-4 py-3">{c.education_level}</td>
                <td className="px-4 py-3 font-semibold text-indigo-600">{c.skills?.length || 0}</td>
                <td className="px-4 py-3">{c.latest_resume ? c.latest_resume.file_name : 'None'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PortalLayout>
  );
}
