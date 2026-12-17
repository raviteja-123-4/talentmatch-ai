import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend } from 'recharts';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

const COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'];

export default function RecruiterAnalytics() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/recruiter/analytics').then((res) => setData(res.data));
  }, []);

  if (!data) {
    return (
      <PortalLayout title="Recruitment Analytics">
        <div className="p-8 text-center text-slate-500">Loading analytics...</div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout title="Recruitment Analytics" subtitle="Pipeline funnel, job volume, and AI match distribution">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <p className="text-xs text-slate-500">Total Jobs</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{data.total_jobs}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <p className="text-xs text-slate-500">Total Applications</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{data.total_applications}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <p className="text-xs text-slate-500">Mean AI Match Score</p>
            <p className="text-2xl font-bold text-indigo-600 mt-1">{data.avg_match_score}%</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 text-sm mb-4">Applications & Shortlists per Job</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.applications_per_job}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="job_title" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="applications" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="shortlisted" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 text-sm mb-4">AI Match Score Distribution</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.match_score_distribution} dataKey="count" nameKey="range" cx="50%" cy="50%" outerRadius={85} label>
                    {data.match_score_distribution.map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
}
