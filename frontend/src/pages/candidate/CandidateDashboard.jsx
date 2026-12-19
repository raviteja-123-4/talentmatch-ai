import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Sparkles, CheckCircle2, Calendar, Upload, ArrowRight, Bell, Video, AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function CandidateDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = () => {
    setLoading(true);
    setError('');
    api
      .get('/candidate/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.userMessage || err.response?.data?.error || 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <PortalLayout title="Candidate Dashboard" subtitle="Overview of your applications and AI matches">
        <div className="p-10 text-center text-slate-500">Loading dashboard...</div>
      </PortalLayout>
    );
  }

  if (error) {
    return (
      <PortalLayout title="Candidate Dashboard" subtitle="Overview of your applications and AI matches">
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
    { label: 'Applications Submitted', value: stats.total_applications || 0, icon: Briefcase, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Shortlisted', value: stats.shortlisted_count || 0, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Avg AI Match Score', value: `${stats.avg_match_score || 0}%`, icon: Sparkles, color: 'text-violet-600 bg-violet-50' },
    { label: 'Scheduled Interviews', value: stats.interview_count || 0, icon: Calendar, color: 'text-amber-600 bg-amber-50' },
  ];

  return (
    <PortalLayout title="Candidate Dashboard" subtitle={`Welcome back, ${data?.profile?.full_name || 'Candidate'}`}>
      <div className="space-y-6">
        {!stats.has_resume && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-amber-900 text-sm">Upload your PDF resume to unlock personalized AI matching</p>
              <p className="text-xs text-amber-700">PyMuPDF extracts your skills, education, and experience automatically.</p>
            </div>
            <Link to="/candidate/resume" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700">
              <Upload className="w-4 h-4" /> Upload PDF Resume
            </Link>
          </div>
        )}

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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Top AI Recommendations */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" /> Top AI Job Recommendations
              </h2>
              <Link to="/candidate/recommendations" className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1">
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="space-y-3">
              {(data?.top_recommendations || []).map((rec) => (
                <div key={rec.job.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Link to={`/candidate/jobs/${rec.job.id}`} className="font-semibold text-slate-900 hover:text-indigo-600 text-sm">
                      {rec.job.title}
                    </Link>
                    <p className="text-xs text-slate-500">{rec.job.company_name} • {rec.job.location}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {rec.match.overall_score}% Match
                    </span>
                    <Link to={`/candidate/jobs/${rec.job.id}`} className="text-xs font-semibold text-indigo-600 hover:underline">
                      Details
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Applications & Notifications */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-slate-900 text-sm">Recent Applications</h2>
                <Link to="/candidate/applications" className="text-xs font-semibold text-indigo-600 hover:underline">Track All</Link>
              </div>
              {(data?.recent_applications || []).length === 0 ? (
                <p className="text-xs text-slate-400">No applications yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.recent_applications.map((app) => (
                    <Link
                      key={app.id}
                      to={`/candidate/applications/${app.id}/track`}
                      className="block p-3 rounded-lg border border-slate-100 hover:bg-slate-50 transition"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-900 truncate">{app.job_title}</p>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize bg-slate-100 text-slate-700">
                          {app.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{app.company_name}</p>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{stats.unread_notifications || 0} Unread Notifications</p>
                  <p className="text-xs text-slate-500">Application & interview updates</p>
                </div>
              </div>
              <Link to="/candidate/notifications" className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700">
                Open
              </Link>
            </div>
          </div>
        </div>

        {/* Upcoming Video Interviews */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Video className="w-4 h-4 text-emerald-600" /> Scheduled Video Interviews
            </h2>
            <Link to="/candidate/applications" className="text-xs font-semibold text-indigo-600 hover:underline">View Applications</Link>
          </div>

          {(data?.upcoming_interviews || []).length === 0 ? (
            <p className="text-xs text-slate-400">No interviews scheduled yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.upcoming_interviews.map((iv) => (
                <div key={iv.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-sm text-slate-900">{iv.job_title}</p>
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
                    <p className="text-xs text-slate-500">
                      {iv.company_name} • {iv.interview_mode}
                    </p>
                    <p className="text-xs text-slate-600 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                      {new Date(iv.scheduled_at).toLocaleString()}
                    </p>
                    {iv.meeting_link && (
                      <p className="text-[11px] text-slate-500 font-mono truncate">
                        {iv.meeting_link}
                      </p>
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
