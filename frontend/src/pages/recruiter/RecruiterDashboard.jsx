import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, ClipboardList, CheckCircle2, CalendarCheck, PlusCircle, Award, Video, Calendar, AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function RecruiterDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = () => {
    setLoading(true);
    setError('');
    api
      .get('/recruiter/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.userMessage || err.response?.data?.error || 'Failed to load recruiter dashboard.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <PortalLayout title="Recruiter Dashboard" subtitle="Hiring pipeline overview">
        <div className="p-10 text-center text-slate-500">Loading recruiter dashboard...</div>
      </PortalLayout>
    );
  }

  if (error) {
    return (
      <PortalLayout title="Recruiter Dashboard" subtitle="Hiring pipeline overview">
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-rose-700 text-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={loadDashboard} className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700">
            Retry
          </button>
        </div>
      </PortalLayout>
    );
  }

  const stats = data?.stats || {};
  const cards = [
    { label: 'Active Jobs', value: `${stats.active_jobs || 0} / ${stats.total_jobs || 0}`, icon: Briefcase, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Total Applications', value: stats.total_applications || 0, icon: ClipboardList, color: 'text-sky-600 bg-sky-50' },
    { label: 'Shortlisted Talent', value: stats.shortlisted_count || 0, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Scheduled Interviews', value: stats.interviews_scheduled || 0, icon: CalendarCheck, color: 'text-amber-600 bg-amber-50' },
  ];

  return (
    <PortalLayout title="Recruiter Dashboard" subtitle={`${data?.profile?.company_name || 'Company'} • Recruitment Command Center`}>
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between shadow-sm">
                <div>
                  <p className="text-xs font-medium text-slate-500">{c.label}</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{c.value}</p>
                </div>
                <div className={`w-11 h-11 rounded-xl ${c.color} flex items-center justify-center`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-3">
          <Link to="/recruiter/jobs/new" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm">
            <PlusCircle className="w-4 h-4" /> Post New Job
          </Link>
          <Link to="/recruiter/ranked-candidates" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm">
            <Award className="w-4 h-4" /> View AI-Ranked Candidates
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900 text-sm">Recent Applications (With AI Scores)</h2>
              <Link to="/recruiter/applications" className="text-xs font-semibold text-indigo-600 hover:underline">Manage All</Link>
            </div>
            <div className="space-y-3">
              {(data?.recent_applications || []).map((app) => (
                <div key={app.id} className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Link to={`/recruiter/candidates/${app.candidate_id}?application_id=${app.id}`} className="font-semibold text-sm text-slate-900 hover:text-indigo-600">
                      {app.candidate_name}
                    </Link>
                    <p className="text-xs text-slate-500">Applied for: {app.job_title}</p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {app.match_result && (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {app.match_result.overall_score}% AI Match
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize bg-white border border-slate-200 text-slate-700">
                      {app.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900 text-sm">Your Posted Jobs</h2>
              <Link to="/recruiter/jobs" className="text-xs font-semibold text-indigo-600 hover:underline">Manage Jobs</Link>
            </div>
            <div className="space-y-2.5">
              {(data?.recent_jobs || []).map((job) => (
                <div key={job.id} className="p-3 rounded-lg border border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm text-slate-900">{job.title}</p>
                    <p className="text-xs text-slate-500">{job.applications_count} applicants • {job.location}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${job.is_active && !job.is_expired ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                    {job.is_active && !job.is_expired ? 'Active' : 'Closed'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Scheduled Video Interviews */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Video className="w-4 h-4 text-emerald-600" /> Scheduled Video Interviews
            </h2>
            <Link to="/recruiter/interviews" className="text-xs font-semibold text-indigo-600 hover:underline">Manage All Interviews</Link>
          </div>
          {(data?.upcoming_interviews || []).length === 0 ? (
            <p className="text-xs text-slate-400">No interviews scheduled yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.upcoming_interviews.map((iv) => (
                <div key={iv.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-sm text-slate-900">{iv.candidate_name} — {iv.job_title}</p>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize ${
                        iv.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : iv.status === 'cancelled'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      }`}>
                        {iv.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 flex items-center gap-2">
                      <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-indigo-600" /> {new Date(iv.scheduled_at).toLocaleString()}</span>
                      <span>• {iv.interview_mode}</span>
                    </p>
                    {iv.meeting_link && (
                      <p className="text-[11px] text-slate-500 font-mono truncate">{iv.meeting_link}</p>
                    )}
                  </div>
                  {iv.meeting_link && iv.status !== 'cancelled' && (
                    <Link
                      to={`/interview/${iv.id}`}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                    >
                      <Video className="w-4 h-4" /> Join Video Interview
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </PortalLayout>
  );
}
