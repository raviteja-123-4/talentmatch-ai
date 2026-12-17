import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Award, Sliders, CheckCircle2, XCircle, FileText, User, ShieldCheck } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function RecruiterRankedCandidates() {
  const [searchParams] = useSearchParams();
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(searchParams.get('job_id') || '');
  const [applicantsOnly, setApplicantsOnly] = useState(true);
  const [weights, setWeights] = useState({ skills: 50, experience: 20, education: 10, text: 20 });
  const [ranked, setRanked] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/recruiter/jobs').then((res) => {
      setJobs(res.data);
      if (!selectedJobId && res.data.length > 0) {
        setSelectedJobId(String(res.data[0].id));
      }
    });
  }, []);

  const fetchRanked = async () => {
    if (!selectedJobId) return;
    setLoading(true);
    try {
      const res = await api.get(`/recruiter/jobs/${selectedJobId}/ranked-candidates`, {
        params: {
          applicants_only: applicantsOnly,
          w_skills: weights.skills / 100,
          w_experience: weights.experience / 100,
          w_education: weights.education / 100,
          w_text: weights.text / 100,
        },
      });
      setRanked(res.data.ranked_candidates || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRanked();
  }, [selectedJobId, applicantsOnly]);

  const handleAction = async (appId, action) => {
    if (!appId) return;
    await api.post(`/recruiter/applications/${appId}/${action}`);
    fetchRanked();
  };

  return (
    <PortalLayout
      title="AI-Ranked Candidates"
      subtitle="Transparent TF-IDF & Skill-Weighted Candidate Ranking with Fairness Guardrails"
    >
      <div className="space-y-6">
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 text-xs text-indigo-900 flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0" />
          <span>
            <strong>Human-in-the-Loop Policy:</strong> AI rankings assist recruiters with explainable merit scores. Protected attributes (gender, age, religion, caste, photos) are strictly excluded, and recruiters manually approve all shortlist/reject decisions.
          </span>
        </div>

        {/* Job Selector & Configurable Weights */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-bold text-slate-700">Target Job:</label>
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-medium min-w-[260px]"
              >
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>{j.title} ({j.applications_count} apps)</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applicantsOnly}
                  onChange={(e) => setApplicantsOnly(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                Applicants Only (uncheck to scan all talent pool)
              </label>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-indigo-600" /> Configurable Matching Weights (Auto-Normalized)
              </span>
              <button
                onClick={fetchRanked}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                Recalculate Rankings
              </button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { key: 'skills', label: 'Skills' },
                { key: 'experience', label: 'Experience' },
                { key: 'education', label: 'Education' },
                { key: 'text', label: 'TF-IDF Text' },
              ].map((w) => (
                <div key={w.key} className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>{w.label}</span>
                    <span>{weights[w.key]}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={weights[w.key]}
                    onChange={(e) => setWeights({ ...weights, [w.key]: Number(e.target.value) })}
                    className="w-full accent-indigo-600"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Ranked Candidates List */}
        {loading ? (
          <div className="p-8 text-center text-slate-500">Ranking candidates with Scikit-learn TF-IDF...</div>
        ) : ranked.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400">
            No candidates found for this filter. Try unchecking "Applicants Only" to search the full talent pool.
          </div>
        ) : (
          <div className="space-y-4">
            {ranked.map((item) => (
              <div key={item.candidate.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white font-extrabold flex items-center justify-center shrink-0">
                      #{item.rank}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-base">{item.candidate.full_name}</h3>
                      <p className="text-xs text-slate-500">
                        {item.candidate.headline} • {item.candidate.years_experience} yrs exp • {item.candidate.education_level}
                      </p>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold capitalize">
                        Status: {item.application_status.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold text-base">
                      <Award className="w-4 h-4" /> {item.match.overall_score}% Match
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Skills {item.match.skills_score}% • Exp {item.match.experience_score}% • TF-IDF {item.match.text_similarity_score}%
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
                  {item.match.explanation}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {(item.match.matching_skills || []).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                      ✓ {s}
                    </span>
                  ))}
                  {(item.match.missing_skills || []).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-semibold">
                      Missing: {s}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <Link
                    to={`/recruiter/candidates/${item.candidate.id}${item.application_id ? `?application_id=${item.application_id}` : ''}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold"
                  >
                    <User className="w-3.5 h-3.5" /> View Profile
                  </Link>
                  <Link
                    to={`/recruiter/candidates/${item.candidate.id}/resume${item.application_id ? `?application_id=${item.application_id}` : ''}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold"
                  >
                    <FileText className="w-3.5 h-3.5" /> Preview Resume
                  </Link>
                  {item.application_id && (
                    <>
                      <button
                        disabled={item.application_status === 'shortlisted' || item.application_status === 'hired'}
                        onClick={() => handleAction(item.application_id, 'shortlist')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> {item.application_status === 'shortlisted' ? 'Shortlisted' : 'Shortlist'}
                      </button>
                      <button
                        disabled={item.application_status === 'rejected'}
                        onClick={() => handleAction(item.application_id, 'reject')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> {item.application_status === 'rejected' ? 'Rejected' : 'Reject'}
                      </button>
                    </>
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
