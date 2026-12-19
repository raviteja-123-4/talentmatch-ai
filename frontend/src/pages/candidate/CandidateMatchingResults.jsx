import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import MatchBreakdownCard from '../../components/MatchBreakdownCard';
import api from '../../api/client';

export default function CandidateMatchingResults() {
  const [results, setResults] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api
      .get('/candidate/matching-results')
      .then((res) => setResults(res.data))
      .catch((err) => setError(err.userMessage || err.response?.data?.error || 'Failed to load matching results.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const chartData = results.map((r) => ({
    name: r.job.title.length > 18 ? r.job.title.slice(0, 18) + '...' : r.job.title,
    Overall: r.match.overall_score,
    Skills: r.match.skills_score,
    TextSim: r.match.text_similarity_score,
  }));

  const current = results[selectedIdx];

  return (
    <PortalLayout title="AI Matching Results" subtitle="Detailed score breakdown across all active roles">
      {loading ? (
        <div className="p-8 text-center text-slate-500">Loading matching results...</div>
      ) : error ? (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-rose-700 text-sm flex items-center justify-between gap-4">
          <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {error}</span>
          <button onClick={load} className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold">Retry</button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="font-bold text-slate-900 text-sm mb-4">Match Score Comparison Across Jobs (%)</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Overall" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Skills" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="TextSim" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">Select Job Analysis</h3>
              {results.map((r, i) => (
                <button
                  key={r.job.id}
                  onClick={() => setSelectedIdx(i)}
                  className={`w-full text-left p-3.5 rounded-xl border transition ${
                    selectedIdx === i ? 'border-indigo-600 bg-indigo-50/70' : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-slate-900 truncate">{r.job.title}</p>
                    <span className="text-xs font-bold text-indigo-600 shrink-0">{r.match.overall_score}%</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{r.job.company_name}</p>
                </button>
              ))}
            </div>

            <div className="lg:col-span-8">
              {current && <MatchBreakdownCard match={current.match} />}
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
