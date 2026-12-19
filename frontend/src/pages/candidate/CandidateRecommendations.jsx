import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, RefreshCw, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function CandidateRecommendations() {
  const [recs, setRecs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (forceRefresh = false) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/candidate/recommendations', {
        params: forceRefresh ? { refresh: true } : undefined,
      });
      setRecs(res.data);
    } catch (err) {
      setError(err.userMessage || err.response?.data?.error || 'Failed to load AI recommendations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(false);
  }, []);

  return (
    <PortalLayout
      title="AI Job Recommendations"
      subtitle="Active, non-expired jobs ranked via TF-IDF Cosine Similarity & Skill Graph"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span>Showing {recs.length} active positions (expired and closed postings automatically excluded).</span>
          </div>
          <button
            onClick={() => load(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh AI Recommendations
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-500">Running TF-IDF matching across active jobs...</div>
        ) : error ? (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-rose-700 text-sm flex items-center justify-between gap-4">
            <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {error}</span>
            <button onClick={() => load(false)} className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold">Retry</button>
          </div>
        ) : (
          <div className="space-y-4">
            {recs.map((item, idx) => (
              <div key={item.job.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">#{idx + 1}</span>
                      <h3 className="font-bold text-slate-900 text-base">{item.job.title}</h3>
                    </div>
                    <p className="text-xs text-slate-500">{item.job.company_name} • {item.job.location} • {item.job.salary_range || 'Competitive'}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-lg font-extrabold text-indigo-600">{item.match.overall_score}%</p>
                      <p className="text-[11px] text-slate-400">Overall Fit</p>
                    </div>
                    <Link
                      to={`/candidate/jobs/${item.job.id}`}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                    >
                      Inspect <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">{item.match.explanation}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {(item.match.matching_skills || []).map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                        ✓ {s}
                      </span>
                    ))}
                    {(item.match.missing_skills || []).map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                        Gap: {s}
                      </span>
                    ))}
                  </div>
                  {item.already_applied && (
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold capitalize">
                      <CheckCircle2 className="w-4 h-4" /> Applied
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
