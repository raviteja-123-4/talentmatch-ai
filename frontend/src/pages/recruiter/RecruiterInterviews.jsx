import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Video, CheckCircle2, ExternalLink, AlertCircle, Clock, X } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

function toLocalDateTimeInput(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function RecruiterInterviews() {
  const [interviews, setInterviews] = useState([]);
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [busyId, setBusyId] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    scheduled_at: '',
    interview_mode: 'Video Call',
    feedback: '',
  });

  const load = () =>
    api
      .get('/recruiter/interviews')
      .then((res) => setInterviews(res.data))
      .catch(() => setNotice({ type: 'error', text: 'Failed to load interviews.' }));

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id, status) => {
    if (busyId) return;
    setBusyId(id);
    setNotice({ type: '', text: '' });
    try {
      await api.put(`/recruiter/interviews/${id}`, { status });
      setNotice({ type: 'success', text: `Interview marked as ${status}.` });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.error || 'Failed to update interview status.' });
    } finally {
      setBusyId(null);
    }
  };

  const openReschedule = (iv) => {
    setRescheduleTarget(iv);
    setRescheduleForm({
      scheduled_at: toLocalDateTimeInput(iv.scheduled_at),
      interview_mode: iv.interview_mode || 'Video Call',
      feedback: iv.feedback || '',
    });
  };

  const submitReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleForm.scheduled_at) return;
    setBusyId(rescheduleTarget.id);
    setNotice({ type: '', text: '' });
    try {
      await api.put(`/recruiter/interviews/${rescheduleTarget.id}`, {
        status: 'rescheduled',
        scheduled_at: rescheduleForm.scheduled_at,
        interview_mode: rescheduleForm.interview_mode,
        feedback: rescheduleForm.feedback,
      });
      setNotice({
        type: 'success',
        text: `Interview rescheduled for ${rescheduleTarget.candidate_name}. Candidate notification sent.`,
      });
      setRescheduleTarget(null);
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.error || 'Failed to reschedule interview.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PortalLayout title="Interview Status Management" subtitle="Join Jitsi Meet video calls, reschedule, and manage interview completion">
      <div className="space-y-4">
        {notice.text && (
          <div
            className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              notice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {notice.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
        )}

        {interviews.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-400">
            No interviews scheduled yet. Schedule interviews from View Applications.
          </div>
        ) : (
          interviews.map((iv) => (
            <div key={iv.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-xl">
                <h3 className="font-bold text-slate-900">{iv.candidate_name} — {iv.job_title}</h3>
                <p className="text-xs text-slate-500 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {new Date(iv.scheduled_at).toLocaleString()}</span>
                  <span className="inline-flex items-center gap-1"><Video className="w-3.5 h-3.5" /> {iv.interview_mode}</span>
                </p>
                {iv.meeting_link && (
                  <p className="text-xs font-mono text-indigo-700 break-all flex items-center gap-1.5">
                    <span>{iv.meeting_link}</span>
                    <a href={iv.meeting_link} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-indigo-600" title="Open directly in Jitsi">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </p>
                )}
                {iv.feedback && <p className="text-xs text-slate-600">{iv.feedback}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-bold capitalize ${
                  iv.status === 'completed'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : iv.status === 'cancelled'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : iv.status === 'rescheduled'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                }`}>
                  {iv.status}
                </span>

                {iv.meeting_link && iv.status !== 'cancelled' && (
                  <Link
                    to={`/interview/${iv.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                  >
                    <Video className="w-3.5 h-3.5" /> Join Video Interview
                  </Link>
                )}

                <button
                  disabled={busyId === iv.id || iv.status === 'completed' || iv.status === 'cancelled'}
                  onClick={() => updateStatus(iv.id, 'completed')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Mark Completed
                </button>
                <button
                  disabled={busyId === iv.id || iv.status === 'completed' || iv.status === 'cancelled'}
                  onClick={() => openReschedule(iv)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
                >
                  <Clock className="w-3.5 h-3.5" /> Reschedule
                </button>
                <button
                  disabled={busyId === iv.id || iv.status === 'cancelled' || iv.status === 'completed'}
                  onClick={() => updateStatus(iv.id, 'cancelled')}
                  className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          ))
        )}

        {rescheduleTarget && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <form onSubmit={submitReschedule} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900">Reschedule Interview — {rescheduleTarget.candidate_name}</h3>
                <button type="button" onClick={() => setRescheduleTarget(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">New Date & Time</label>
                <input
                  type="datetime-local"
                  required
                  value={rescheduleForm.scheduled_at}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, scheduled_at: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Interview Mode</label>
                <select
                  value={rescheduleForm.interview_mode}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, interview_mode: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="Video Call">Video Call</option>
                  <option value="Technical Panel">Technical Panel</option>
                  <option value="On-site">On-site</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reschedule Notes / Agenda</label>
                <textarea
                  rows={2}
                  value={rescheduleForm.feedback}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, feedback: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === rescheduleTarget.id}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {busyId === rescheduleTarget.id ? 'Saving...' : 'Confirm Reschedule'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
