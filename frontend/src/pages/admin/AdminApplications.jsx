import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function AdminApplications() {
  const [apps, setApps] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadApplications = () => {
    setLoading(true);
    setError('');
    api
      .get('/admin/applications')
      .then((res) => setApps(Array.isArray(res.data) ? res.data : []))
      .catch((err) =>
        setError(err.response?.data?.error || err.userMessage || 'Failed to load applications.')
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadApplications();
  }, []);

  const filtered = apps.filter((a) => {
    if (statusFilter && a.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${a.candidate_name || ''} ${a.job_title || ''} ${a.company_name || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <PortalLayout title="Application Management" subtitle="End-to-end overview of candidate applications and AI scores">
      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 items-center shadow-sm">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by candidate, job title, or company..."
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs flex-1 min-w-[220px]"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
          >
            <option value="">All Statuses</option>
            <option value="applied">Applied</option>
            <option value="under_review">Under Review</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="interview_scheduled">Interview Scheduled</option>
            <option value="hired">Hired</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
            Loading applications...
          </div>
        ) : error ? (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-rose-700 text-sm flex flex-wrap items-center justify-between gap-4">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </span>
            <button
              onClick={loadApplications}
              className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Job & Company</th>
                <th className="px-4 py-3">AI Match</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Applied At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No applications match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{a.candidate_name}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{a.job_title}</p>
                      <p className="text-slate-500">{a.company_name}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-indigo-600">{a.match_result ? `${a.match_result.overall_score}%` : '-'}</td>
                    <td className="px-4 py-3 capitalize font-semibold">{a.status.replace('_', ' ')}</td>
                    <td className="px-4 py-3 text-slate-500">{new Date(a.applied_at).toLocaleDateString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        )}
      </div>
    </PortalLayout>
  );
}
