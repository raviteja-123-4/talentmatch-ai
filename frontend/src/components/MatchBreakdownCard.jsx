import React from 'react';
import { CheckCircle2, AlertTriangle, Info, ShieldCheck } from 'lucide-react';

export default function MatchBreakdownCard({ match }) {
  if (!match) return null;

  const scoreColor =
    match.overall_score >= 75
      ? 'text-emerald-600 bg-emerald-50 border-emerald-200'
      : match.overall_score >= 50
      ? 'text-amber-600 bg-amber-50 border-amber-200'
      : 'text-rose-600 bg-rose-50 border-rose-200';

  const metrics = [
    { label: 'Skills Overlap', value: match.skills_score, weight: match.weights_used?.skills ? `${Math.round(match.weights_used.skills * 100)}%` : '50%', color: 'bg-indigo-600' },
    { label: 'Experience Fit', value: match.experience_score, weight: match.weights_used?.experience ? `${Math.round(match.weights_used.experience * 100)}%` : '20%', color: 'bg-emerald-500' },
    { label: 'Education Fit', value: match.education_score, weight: match.weights_used?.education ? `${Math.round(match.weights_used.education * 100)}%` : '10%', color: 'bg-sky-500' },
    { label: 'TF-IDF Text Similarity', value: match.text_similarity_score, weight: match.weights_used?.text_similarity ? `${Math.round(match.weights_used.text_similarity * 100)}%` : '20%', color: 'bg-violet-500' },
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Explainable AI Match Breakdown</h3>
          <p className="text-xs text-slate-500">Computed deterministically via TF-IDF Cosine Similarity & Skill Graph</p>
        </div>
        <div className={`px-3.5 py-1.5 rounded-lg border font-bold text-lg ${scoreColor}`}>
          {match.overall_score}% Match
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {metrics.map((m) => (
          <div key={m.label} className="bg-slate-50 rounded-lg p-3 border border-slate-100">
            <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
              <span>{m.label} <span className="text-slate-400">({m.weight} wt)</span></span>
              <span className="font-semibold text-slate-900">{m.value}%</span>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div className={`h-full ${m.color} rounded-full transition-all duration-300`} style={{ width: `${Math.min(100, m.value)}%` }} />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        <div>
          <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5 mb-2">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Verified Matching Skills ({match.matching_skills?.length || 0})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(match.matching_skills || []).length > 0 ? (
              match.matching_skills.map((s) => (
                <span key={s} className="px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {s}
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400">No overlapping verified skills yet</span>
            )}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-amber-700 flex items-center gap-1.5 mb-2">
            <AlertTriangle className="w-3.5 h-3.5" />
            Missing Skills / Gaps ({match.missing_skills?.length || 0})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(match.missing_skills || []).length > 0 ? (
              match.missing_skills.map((s) => (
                <span key={s} className="px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                  {s}
                </span>
              ))
            ) : (
              <span className="text-xs text-emerald-600 font-medium">All required skills verified!</span>
            )}
          </div>
        </div>
      </div>

      {match.explanation && (
        <div className="bg-indigo-50/60 border border-indigo-100 rounded-lg p-3 text-xs text-slate-700 flex items-start gap-2">
          <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{match.explanation}</p>
        </div>
      )}

      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 pt-1 border-t border-slate-100">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
        <span>Fairness verified: Protected personal attributes are strictly excluded. Human review makes all final hiring decisions.</span>
      </div>
    </div>
  );
}
