import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calendar, Clock, Video, ArrowLeft } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

const STEPS = ['applied', 'under_review', 'shortlisted', 'interview_scheduled', 'hired'];

export default function CandidateApplications({ trackMode = false }) {
  const { id } = useParams();
  const [apps, setApps] = useState([]);
  const [tracked, setTracked] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    if (trackMode && id) {
      api.get(`/candidate/applications/${id}`).then((res) => setTracked(res.data)).finally(() => setLoading(false));
    } else {
      api.get('/candidate/applications').then((res) => setApps(res.data)).finally(() => setLoading(false));
    }
  }, [trackMode, id]);

  if (trackMode && id) {
    return (
      <PortalLayout title="Application Tracking" subtitle="Real-time hiring stage timeline and interview schedule">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading tracking details...</div>
        ) : !tracked ? (
          <div className="p-8 text-center text-slate-500">Application not found.</div>
        ) : (
          <div className="space-y-6">
            <Link to="/candidate/applications" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600">
              <ArrowLeft className="w-4 h-4" /> Back to My Applications
            </Link>

            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{tracked.job_title}</h2>
                  <p className="text-xs text-slate-500">{tracked.company_name} • {tracked.job_location}</p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold uppercase bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {tracked.status.replace('_', ' ')}
                </span>
              </div>

              {tracked.status === 'rejected' ? (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
                  Application Status: Not Selected. Keep improving skills highlighted in your Skill Gap Analysis!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {STEPS.map((step, idx) => {
                    const activeIdx = STEPS.indexOf(tracked.status);
                    const done = idx <= activeIdx;
                    return (
                      <div key={step} className={`p-3 rounded-xl border text-center ${done ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                        <div className="text-xs font-bold capitalize">{step.replace('_', ' ')}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              {tracked.recruiter_notes && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-700">
                  <strong>Recruiter Notes:</strong> {tracked.recruiter_notes}
                </div>
              )}

              <div>
                <h3 className="font-bold text-slate-900 text-sm mb-3">Interview Schedule</h3>
                {(tracked.interviews || []).length === 0 ? (
                  <p className="text-xs text-slate-400">No interview scheduled yet.</p>
                ) : (
                  <div className="space-y-3">
                    {tracked.interviews.map((iv) => (
                      <div key={iv.id} className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                              <Video className="w-4 h-4 text-emerald-600" /> {iv.interview_mode}
                            </p>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold capitalize bg-white border border-emerald-200 text-emerald-700">
                              {iv.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5" /> {new Date(iv.scheduled_at).toLocaleString()}
                          </p>
                          {iv.meeting_link && (
                            <p className="text-[11px] font-mono text-indigo-700 break-all">{iv.meeting_link}</p>
                          )}
                          {iv.feedback && <p className="text-xs text-slate-500">Notes: {iv.feedback}</p>}
                        </div>
                        {iv.meeting_link && iv.status !== 'cancelled' && (
                          <Link to={`/interview/${iv.id}`} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">
                            <Video className="w-3.5 h-3.5" /> Join Video Interview
                          </Link>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </PortalLayout>
    );
  }

  return (
    <PortalLayout title="My Applications" subtitle="Monitor every submitted application and interview progress">
      {loading ? (
        <div className="p-8 text-center text-slate-500">Loading applications...</div>
      ) : apps.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3">
          <p className="text-slate-500 text-sm">You haven't applied to any positions yet.</p>
          <Link to="/candidate/jobs" className="inline-block px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
            Explore Jobs
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {apps.map((app) => (
            <div key={app.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="font-bold text-slate-900">{app.job_title}</h3>
                <p className="text-xs text-slate-500">{app.company_name} • Applied {new Date(app.applied_at).toLocaleDateString()}</p>
                {app.match_result && (
                  <p className="text-xs text-indigo-600 font-semibold">AI Match Score: {app.match_result.overall_score}%</p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className={`px-3 py-1 rounded-full text-xs font-bold capitalize ${
                  app.status === 'shortlisted' || app.status === 'hired'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : app.status === 'rejected'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}>
                  {app.status.replace('_', ' ')}
                </span>
                <Link
                  to={`/candidate/applications/${app.id}/track`}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-slate-900 hover:bg-indigo-600 text-white text-xs font-semibold transition"
                >
                  <Clock className="w-3.5 h-3.5" /> Track
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </PortalLayout>
  );
}
