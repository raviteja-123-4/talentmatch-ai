import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, MapPin, Briefcase, GraduationCap, Send, CheckCircle2, AlertCircle, BookOpen } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import MatchBreakdownCard from '../../components/MatchBreakdownCard';
import api from '../../api/client';

export default function CandidateJobDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [coverNote, setCoverNote] = useState('');
  const [applying, setApplying] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const load = async () => {
    setLoadError('');
    try {
      const res = await api.get(`/candidate/jobs/${id}`);
      setData(res.data);
    } catch (err) {
      setLoadError(err.response?.data?.error || err.userMessage || 'Failed to load job details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    load();
  }, [id]);

  const handleApply = async (e) => {
    e.preventDefault();
    setApplying(true);
    setFeedback(null);
    try {
      const res = await api.post(`/candidate/jobs/${id}/apply`, { cover_note: coverNote });
      if (res.status === 201 && res.data?.application?.id) {
        setFeedback({
          type: 'success',
          text: res.data?.message || 'Application submitted! Recruiter notified with your AI match report.',
        });
        setData((prev) =>
          prev
            ? { ...prev, already_applied: true, application: res.data.application }
            : prev
        );
        await Promise.all([
          load(),
          api.get('/candidate/dashboard').catch(() => null),
        ]);
      } else {
        setFeedback({
          type: 'error',
          text: res.data?.error || 'Could not confirm application submission.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.error || err.userMessage || 'Could not submit application.',
      });
    } finally {
      setApplying(false);
    }
  };

  if (loading && !data) {
    return (
      <PortalLayout title="Job Details">
        <div className="p-8 text-center text-slate-500">Loading job analysis...</div>
      </PortalLayout>
    );
  }

  if (loadError && !data) {
    return (
      <PortalLayout title="Job Details">
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-rose-700 text-sm flex flex-wrap items-center justify-between gap-4">
          <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {loadError}</span>
          <button
            onClick={() => {
              setLoading(true);
              load();
            }}
            className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      </PortalLayout>
    );
  }

  const { job, match, already_applied, application } = data;

  return (
    <PortalLayout title={job.title} subtitle={`${job.company_name} • ${job.location}`}>
      <div className="space-y-6">
        <Link to="/candidate/jobs" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600">
          <ArrowLeft className="w-4 h-4" /> Back to Jobs
        </Link>

        {feedback && (
          <div
            className={`p-3.5 rounded-xl text-sm flex items-center gap-2 border ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                <span className="px-2.5 py-1 rounded-md bg-slate-100 inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {job.location}</span>
                <span className="px-2.5 py-1 rounded-md bg-slate-100 inline-flex items-center gap-1"><Briefcase className="w-3.5 h-3.5" /> {job.min_experience_years}-{job.max_experience_years} yrs</span>
                <span className="px-2.5 py-1 rounded-md bg-slate-100 inline-flex items-center gap-1"><GraduationCap className="w-3.5 h-3.5" /> {job.required_education}</span>
                {job.salary_range && <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 font-semibold">{job.salary_range}</span>}
              </div>

              <div>
                <h3 className="font-bold text-slate-900 text-sm mb-1">Role Description</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{job.description}</p>
              </div>

              <div>
                <h3 className="font-bold text-slate-900 text-sm mb-1">Required Qualifications</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{job.qualifications}</p>
              </div>

              <div>
                <h3 className="font-bold text-slate-900 text-sm mb-2">Required Skills</h3>
                <div className="flex flex-wrap gap-2">
                  {(job.required_skills || []).map((js) => (
                    <span
                      key={js.id}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                        js.is_mandatory ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {js.skill_name} {js.is_mandatory ? '• Mandatory' : '• Optional'}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <MatchBreakdownCard match={match} />
          </div>

          <div className="lg:col-span-5 space-y-6">
            {/* Apply Box */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h3 className="font-bold text-slate-900">Application Action</h3>
              {already_applied ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold capitalize">
                    Status: {application.status.replace('_', ' ')}
                  </div>
                  <Link
                    to={`/candidate/applications/${application.id}/track`}
                    className="block w-full text-center py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    Track Application & Interviews
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleApply} className="space-y-3">
                  <textarea
                    rows={3}
                    value={coverNote}
                    onChange={(e) => setCoverNote(e.target.value)}
                    placeholder="Optional cover note explaining your fit..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <button
                    disabled={applying}
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition"
                  >
                    <Send className="w-4 h-4" />
                    {applying ? 'Submitting...' : 'Apply with Verified Resume'}
                  </button>
                </form>
              )}
            </div>

            {/* Skill Gap Recommendations */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-3">
              <h3 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                <BookOpen className="w-4 h-4 text-amber-600" /> Skill Gap Learning Plan
              </h3>
              {(match.skill_gap_recommendations || []).length === 0 ? (
                <p className="text-xs text-emerald-600 font-medium">Zero skill gaps detected for this role!</p>
              ) : (
                <div className="space-y-3">
                  {match.skill_gap_recommendations.map((gap) => (
                    <div key={gap.skill} className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-slate-900">{gap.skill}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-200/70 text-amber-900">{gap.priority}</span>
                      </div>
                      <ul className="list-disc pl-4 text-xs text-slate-700 space-y-0.5">
                        {gap.suggested_topics.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
}
