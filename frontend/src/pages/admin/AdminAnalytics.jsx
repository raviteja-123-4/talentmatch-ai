import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { ShieldCheck } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function AdminAnalytics() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/admin/analytics').then((res) => setData(res.data));
  }, []);

  if (!data) {
    return (
      <PortalLayout title="Platform Analytics">
        <div className="p-8 text-center text-slate-500">Loading platform analytics...</div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout title="Platform Analytics" subtitle="Skill supply vs demand, pipeline health, and AI fairness governance">
      <div className="space-y-6">
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-2">
          <h2 className="font-bold text-emerald-900 text-sm flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" /> Responsible AI & Fairness Audit
          </h2>
          <p className="text-xs text-emerald-800">
            <strong>Policy:</strong> {data.fairness_audit.ai_decision_policy}
          </p>
          <p className="text-xs text-emerald-800">
            <strong>Protected Attributes Excluded:</strong> {data.fairness_audit.protected_attributes_excluded.join(', ')}
          </p>
          <p className="text-xs text-emerald-800">
            <strong>Average Platform Match Score:</strong> {data.avg_match_score}%
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 text-sm mb-4">Top Skills: Job Demand vs Candidate Supply</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.top_skills}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="skill" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="job_demand" name="Job Demand" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="candidate_supply" name="Candidate Supply" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h3 className="font-bold text-slate-900 text-sm mb-4">Applications by Pipeline Status</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.applications_by_status}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" name="Applications" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
}
