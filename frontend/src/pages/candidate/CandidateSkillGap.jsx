import React, { useEffect, useState } from 'react';
import { GraduationCap, CheckCircle2, AlertTriangle, BookOpen, AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function CandidateSkillGap() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api
      .get('/candidate/matching-results')
      .then((res) => setResults(res.data))
      .catch((err) => setError(err.userMessage || err.response?.data?.error || 'Failed to analyze skill gaps.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <PortalLayout
      title="Skill Gap Analysis"
      subtitle="Compare verified skills against job requirements with personalized learning topics"
    >
      {loading ? (
        <div className="p-8 text-center text-slate-500">Analyzing skill gaps...</div>
      ) : error ? (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-rose-700 text-sm flex items-center justify-between gap-4">
          <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {error}</span>
          <button onClick={load} className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold">Retry</button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 text-xs text-indigo-900 flex items-center gap-2.5">
            <GraduationCap className="w-5 h-5 text-indigo-600 shrink-0" />
            <span>
              <strong>Evidence-Based Skill Policy:</strong> Skills are marked as verified only when evidenced in your parsed resume or verified skill profile. Any unverified requirement appears below as a targeted learning opportunity.
            </span>
          </div>

          <div className="space-y-5">
            {results.map(({ job, match }) => (
              <div key={job.id} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{job.title}</h3>
                    <p className="text-xs text-slate-500">{job.company_name} • Skills Compatibility: {match.skills_score}%</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-bold">
                    {match.matching_skills?.length || 0} Matched / {match.missing_skills?.length || 0} Missing
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(match.matching_skills || []).map((s) => (
                    <span key={s} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {s} (Verified)
                    </span>
                  ))}
                </div>

                {(match.skill_gap_recommendations || []).length === 0 ? (
                  <p className="text-xs font-semibold text-emerald-600">All required skills for this job are verified in your profile!</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {match.skill_gap_recommendations.map((gap) => (
                      <div key={gap.skill} className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4 text-amber-600" /> {gap.skill}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">{gap.priority}</span>
                        </div>
                        <p className="text-[11px] text-slate-500">{gap.reason}</p>
                        <div className="pt-1">
                          <p className="text-xs font-semibold text-slate-700 flex items-center gap-1 mb-1">
                            <BookOpen className="w-3.5 h-3.5 text-indigo-600" /> Suggested Learning Topics:
                          </p>
                          <ul className="list-disc pl-4 text-xs text-slate-700 space-y-0.5">
                            {gap.suggested_topics.map((topic) => (
                              <li key={topic}>{topic}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
