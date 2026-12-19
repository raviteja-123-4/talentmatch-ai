import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Briefcase, ClipboardList, Activity, Building2, UserCheck, AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = () => {
    setLoading(true);
    setError('');
    api
      .get('/admin/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.userMessage || err.response?.data?.error || 'Failed to load admin dashboard.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <PortalLayout title="Admin Dashboard">
        <div className="p-8 text-center text-slate-500">Loading platform overview...</div>
      </PortalLayout>
    );
  }

  if (error || !data) {
    return (
      <PortalLayout title="Admin Dashboard">
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-rose-700 text-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error || 'Unable to load platform overview.'}</span>
          </div>
          <button onClick={loadDashboard} className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700">
            Retry
          </button>
        </div>
      </PortalLayout>
    );
  }

  const s = data.stats;
  const cards = [
    { label: 'Total Users', value: s.total_users, icon: Users, color: 'text-indigo-600 bg-indigo-50', to: '/admin/users' },
    { label: 'Candidates', value: s.total_candidates, icon: UserCheck, color: 'text-sky-600 bg-sky-50', to: '/admin/candidates' },
    { label: 'Recruiters', value: s.total_recruiters, icon: Building2, color: 'text-emerald-600 bg-emerald-50', to: '/admin/recruiters' },
    { label: 'Active / Total Jobs', value: `${s.active_jobs} / ${s.total_jobs}`, icon: Briefcase, color: 'text-amber-600 bg-amber-50', to: '/admin/jobs' },
    { label: 'Applications', value: s.total_applications, icon: ClipboardList, color: 'text-violet-600 bg-violet-50', to: '/admin/applications' },
  ];

  return (
    <PortalLayout title="Admin Dashboard" subtitle="Platform-wide governance, analytics, and security monitoring">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <Link key={c.label} to={c.to} className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">{c.label}</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{c.value}</p>
                </div>
                <div className={`w-10 h-10 rounded-lg ${c.color} flex items-center justify-center`}>
                  <Icon className="w-5 h-5" />
                </div>
              </Link>
            );
          })}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-600" /> Recent Platform Activity Logs
            </h2>
            <Link to="/admin/activity" className="text-xs font-semibold text-indigo-600 hover:underline">View Full Audit Log</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recent_activity.map((log) => (
              <div key={log.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold mr-2">{log.action}</span>
                  <span className="text-slate-700">{log.details}</span>
                </div>
                <div className="text-slate-400">
                  {log.user_name} ({log.user_role}) • {new Date(log.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PortalLayout>
  );
}
