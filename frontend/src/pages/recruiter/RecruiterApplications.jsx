import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, XCircle, Calendar, FileText, User, Clock, AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function RecruiterApplications() {
  const [apps, setApps] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [jobFilter, setJobFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [interviewModal, setInterviewModal] = useState(null);
  const [ivForm, setIvForm] = useState({ scheduled_at: '2026-12-22T11:00', interview_mode: 'Video Call', feedback: '' });
  const [actionBusy, setActionBusy] = useState('');
  const [notice, setNotice] = useState({ type: '', text: '' });

  const load = async () => {
    const [aRes, jRes] = await Promise.all([
      api.get('/recruiter/applications', {
        params: {
          ...(jobFilter ? { job_id: jobFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        },
      }),
      api.get('/recruiter/jobs'),
    ]);
    setApps(aRes.data);
    setJobs(jRes.data);
  };

  useEffect(() => {
    load();
  }, [jobFilter, statusFilter]);

  const updateStatus = async (appId, action) => {
    if (actionBusy) return;
    setActionBusy(`${appId}-${action}`);
    setNotice({ type: '', text: '' });
    try {
      let res;
      if (action === 'under_review' || action === 'hired') {
        res = await api.put(`/recruiter/applications/${appId}/status`, { status: action });
      } else {
        res = await api.post(`/recruiter/applications/${appId}/${action}`);
      }
      setNotice({ type: 'success', text: res.data?.message || 'Application status updated.' });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.error || 'Failed to update application status.' });
    } finally {
      setActionBusy('');
    }
  };

  const scheduleInterview = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/recruiter/applications/${interviewModal.id}/interview`, ivForm);
      setNotice({ type: 'success', text: `Interview scheduled for ${interviewModal.candidate_name}.` });
      setInterviewModal(null);
      load();
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.error || 'Failed to schedule interview.' });
    }
  };

  return (
    <PortalLayout title="View Applications" subtitle="Manually review applicants, inspect AI scores, shortlist, reject, or schedule interviews">
      <div className="space-y-6">
        {notice.text && (
          <div className={`p-3.5 rounded-xl border text-sm flex items-center gap-2 ${notice.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
            {notice.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 shadow-sm">
          <select value={jobFilter} onChange={(e) => setJobFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm">
            <option value="">All Job Postings</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>{j.title}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm">
            <option value="">All Statuses</option>
            <option value="applied">Applied</option>
            <option value="under_review">Under Review</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="interview_scheduled">Interview Scheduled</option>
            <option value="rejected">Rejected</option>
            <option value="hired">Hired</option>
          </select>
        </div>

        <div className="space-y-4">
          {apps.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400">No applications found.</div>
          ) : (
            apps.map((app) => (
              <div key={app.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{app.candidate_name}</h3>
                    <p className="text-xs text-slate-500">
                      {app.candidate_headline} • {app.candidate_experience} yrs exp • {app.candidate_education}
                    </p>
                    <p className="text-xs font-semibold text-indigo-600 mt-1">Applied Role: {app.job_title}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {app.match_result && (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {app.match_result.overall_score}% AI Match
                      </span>
                    )}
                    <span className="px-3 py-1 rounded-full text-xs font-bold capitalize bg-slate-100 text-slate-700">
                      {app.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                {app.match_result?.explanation && (
                  <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
                    {app.match_result.explanation}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <Link to={`/recruiter/candidates/${app.candidate_id}?application_id=${app.id}`} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700">
                    <User className="w-3.5 h-3.5" /> Profile
                  </Link>
                  <Link to={`/recruiter/candidates/${app.candidate_id}/resume?application_id=${app.id}`} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700">
                    <FileText className="w-3.5 h-3.5" /> Preview Resume
                  </Link>
                  <button
                    disabled={Boolean(actionBusy) || app.status === 'shortlisted' || app.status === 'hired'}
                    onClick={() => updateStatus(app.id, 'shortlist')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> {app.status === 'shortlisted' ? 'Shortlisted' : 'Shortlist'}
                  </button>
                  <button
                    disabled={Boolean(actionBusy) || app.status === 'under_review'}
                    onClick={() => updateStatus(app.id, 'under_review')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <Clock className="w-3.5 h-3.5" /> {app.status === 'under_review' ? 'Under Review' : 'Move to Under Review'}
                  </button>
                  <button onClick={() => setInterviewModal(app)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">
                    <Calendar className="w-3.5 h-3.5" /> Schedule Interview
                  </button>
                  <button
                    disabled={Boolean(actionBusy) || app.status === 'hired' || app.status === 'rejected'}
                    onClick={() => updateStatus(app.id, 'hired')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> {app.status === 'hired' ? 'Hired' : 'Mark Hired'}
                  </button>
                  <button
                    disabled={Boolean(actionBusy) || app.status === 'rejected'}
                    onClick={() => updateStatus(app.id, 'reject')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" /> {app.status === 'rejected' ? 'Rejected' : 'Reject'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {interviewModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <form onSubmit={scheduleInterview} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
              <h3 className="font-bold text-slate-900">Schedule Interview — {interviewModal.candidate_name}</h3>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date & Time</label>
                <input type="datetime-local" required value={ivForm.scheduled_at} onChange={(e) => setIvForm({ ...ivForm, scheduled_at: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Interview Mode</label>
                <select value={ivForm.interview_mode} onChange={(e) => setIvForm({ ...ivForm, interview_mode: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm">
                  <option value="Video Call">Video Call</option>
                  <option value="Technical Panel">Technical Panel</option>
                  <option value="On-site">On-site</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes / Agenda</label>
                <textarea rows={2} value={ivForm.feedback} onChange={(e) => setIvForm({ ...ivForm, feedback: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setInterviewModal(null)} className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">Confirm Schedule</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
