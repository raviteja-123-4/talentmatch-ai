import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  GraduationCap,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Sparkles,
  Download,
} from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

const STATUS_BADGE_CLASSES = {
  applied: 'bg-slate-100 text-slate-700 border-slate-200',
  under_review: 'bg-sky-50 text-sky-700 border-sky-200',
  shortlisted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  interview_scheduled: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  hired: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function RecruiterCandidateDetail({ resumeMode = false }) {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedAppId = searchParams.get('application_id');

  const [candidate, setCandidate] = useState(null);
  const [selectedAppId, setSelectedAppId] = useState(requestedAppId ? Number(requestedAppId) : null);
  const [recruiterNotes, setRecruiterNotes] = useState('');
  const [submittingAction, setSubmittingAction] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [pdfBlobUrl, setPdfBlobUrl] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');

  const loadCandidate = async (preferredAppId = null) => {
    try {
      const res = await api.get(`/recruiter/candidates/${id}`);
      const data = res.data;
      setCandidate(data);

      const apps = data.applications || [];
      if (apps.length > 0) {
        const targetId = preferredAppId || (requestedAppId ? Number(requestedAppId) : null);
        const matchApp = apps.find((a) => a.id === targetId) || apps[0];
        setSelectedAppId(matchApp.id);
        setRecruiterNotes(matchApp.recruiter_notes || '');
      } else {
        setSelectedAppId(null);
        setRecruiterNotes('');
      }
      setLoadError('');
    } catch (err) {
      setLoadError(err.response?.data?.error || 'Failed to load candidate profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadCandidate(requestedAppId ? Number(requestedAppId) : null);
  }, [id]);

  const applications = candidate?.applications || [];
  const selectedApp = applications.find((a) => a.id === selectedAppId) || applications[0] || null;

  const handleSelectApplication = (appId) => {
    const numId = Number(appId);
    setSelectedAppId(numId);
    const found = applications.find((a) => a.id === numId);
    setRecruiterNotes(found?.recruiter_notes || '');
    setSearchParams({ application_id: String(numId) });
    setFeedback({ type: '', text: '' });
  };

  const handleApplicationAction = async (actionType) => {
    if (!selectedApp || submittingAction) return;

    setSubmittingAction(actionType);
    setFeedback({ type: '', text: '' });

    try {
      let res;
      if (actionType === 'shortlist') {
        res = await api.post(`/recruiter/applications/${selectedApp.id}/shortlist`, {
          recruiter_notes: recruiterNotes,
        });
      } else if (actionType === 'reject') {
        res = await api.post(`/recruiter/applications/${selectedApp.id}/reject`, {
          recruiter_notes: recruiterNotes,
        });
      } else if (actionType === 'under_review') {
        res = await api.put(`/recruiter/applications/${selectedApp.id}/status`, {
          status: 'under_review',
          recruiter_notes: recruiterNotes,
        });
      } else if (actionType === 'hired') {
        res = await api.put(`/recruiter/applications/${selectedApp.id}/status`, {
          status: 'hired',
          recruiter_notes: recruiterNotes,
        });
      }

      // Refresh candidate applications & recruiter dashboard counts
      await Promise.all([
        loadCandidate(selectedApp.id),
        api.get('/recruiter/dashboard').catch(() => null),
      ]);

      setFeedback({
        type: 'success',
        text: res?.data?.message || 'Application status updated successfully.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Failed to update application status. Please try again.',
      });
    } finally {
      setSubmittingAction('');
    }
  };

  const latestResume = candidate?.latest_resume;
  const appQuery = selectedApp ? `?application_id=${selectedApp.id}` : '';

  useEffect(() => {
    let active = true;
    let objectUrl = '';

    if (!candidate?.id || !latestResume?.id) {
      setPdfBlobUrl('');
      setPdfError('');
      return () => {};
    }

    setPdfLoading(true);
    setPdfError('');
    setPdfBlobUrl('');

    api
      .get(`/recruiter/candidates/${candidate.id}/resume/preview`, {
        params: { resume_id: latestResume.id },
        responseType: 'blob',
      })
      .then((res) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(res.data);
        setPdfBlobUrl(objectUrl);
      })
      .catch((err) => {
        if (!active) return;
        setPdfError(err.response?.data?.error || 'Unable to load protected candidate resume PDF.');
      })
      .finally(() => {
        if (active) setPdfLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [candidate?.id, latestResume?.id]);

  if (loading) {
    return (
      <PortalLayout title="Candidate Profile">
        <div className="p-8 text-center text-slate-500">Loading candidate profile...</div>
      </PortalLayout>
    );
  }

  if (loadError || !candidate) {
    return (
      <PortalLayout title="Candidate Profile">
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-rose-700 text-sm">
          {loadError || 'Candidate not found.'}
        </div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout title={candidate.full_name} subtitle={candidate.headline || 'Candidate Profile & Application Review'}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <Link to="/recruiter/applications" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600">
              <ArrowLeft className="w-4 h-4" /> Back to Applications
            </Link>
            <Link to="/recruiter/candidates/search" className="text-xs font-semibold text-slate-500 hover:text-indigo-600">
              Candidate Search
            </Link>
          </div>
          <div className="flex gap-2">
            <Link
              to={`/recruiter/candidates/${id}${appQuery}`}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${!resumeMode ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
            >
              Profile Overview
            </Link>
            <Link
              to={`/recruiter/candidates/${id}/resume${appQuery}`}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${resumeMode ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
            >
              Resume Preview
            </Link>
          </div>
        </div>

        {feedback.text && (
          <div
            className={`p-3.5 rounded-xl border text-sm flex items-center gap-2 ${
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

        {/* Application Review & Decision Actions Card */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-bold text-slate-900 text-sm">Application Review & Hiring Decision</h2>
              <p className="text-xs text-slate-500">
                Review AI compatibility and update the candidate&apos;s application status in MySQL
              </p>
            </div>
            {selectedApp && (
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold capitalize border ${
                  STATUS_BADGE_CLASSES[selectedApp.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                Status: {selectedApp.status.replace('_', ' ')}
              </span>
            )}
          </div>

          {!selectedApp ? (
            <p className="text-xs text-slate-500">
              No application submitted by this candidate to your job postings yet. Once they apply, Shortlist, Under Review, and Reject actions will appear here.
            </p>
          ) : (
            <div className="space-y-4">
              {applications.length > 1 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Application ({applications.length} found for your jobs)
                  </label>
                  <select
                    value={selectedApp.id}
                    onChange={(e) => handleSelectApplication(e.target.value)}
                    className="w-full max-w-md px-3 py-2 rounded-lg border border-slate-300 text-sm font-medium"
                  >
                    {applications.map((a) => (
                      <option key={a.id} value={a.id}>
                        #{a.id} — {a.job_title} ({a.status.replace('_', ' ')})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-slate-900">
                    Application #{selectedApp.id} • {selectedApp.job_title}
                  </p>
                  <p className="text-xs text-slate-500">
                    Applied on {new Date(selectedApp.applied_at).toLocaleString()}
                  </p>
                </div>
                {selectedApp.match_result && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    {selectedApp.match_result.overall_score}% AI Match
                  </div>
                )}
              </div>

              {selectedApp.match_result?.explanation && (
                <p className="text-xs text-slate-600 bg-indigo-50/40 p-3 rounded-lg border border-indigo-100">
                  {selectedApp.match_result.explanation}
                </p>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Recruiter Review Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={recruiterNotes}
                  onChange={(e) => setRecruiterNotes(e.target.value)}
                  placeholder="Add review notes visible in application tracking..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={Boolean(submittingAction) || selectedApp.status === 'shortlisted' || selectedApp.status === 'hired'}
                  onClick={() => handleApplicationAction('shortlist')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submittingAction === 'shortlist'
                    ? 'Shortlisting...'
                    : selectedApp.status === 'shortlisted'
                    ? 'Already Shortlisted'
                    : 'Shortlist Candidate'}
                </button>

                <button
                  type="button"
                  disabled={Boolean(submittingAction) || selectedApp.status === 'under_review'}
                  onClick={() => handleApplicationAction('under_review')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Clock className="w-4 h-4" />
                  {submittingAction === 'under_review'
                    ? 'Updating...'
                    : selectedApp.status === 'under_review'
                    ? 'Currently Under Review'
                    : 'Move to Under Review'}
                </button>

                <button
                  type="button"
                  disabled={Boolean(submittingAction) || selectedApp.status === 'hired' || selectedApp.status === 'rejected'}
                  onClick={() => handleApplicationAction('hired')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submittingAction === 'hired'
                    ? 'Hiring...'
                    : selectedApp.status === 'hired'
                    ? 'Hired'
                    : 'Mark as Hired'}
                </button>

                <button
                  type="button"
                  disabled={Boolean(submittingAction) || selectedApp.status === 'rejected'}
                  onClick={() => handleApplicationAction('reject')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <XCircle className="w-4 h-4" />
                  {submittingAction === 'reject'
                    ? 'Rejecting...'
                    : selectedApp.status === 'rejected'
                    ? 'Already Rejected'
                    : 'Reject Candidate'}
                </button>
              </div>
            </div>
          )}
        </div>

        {!resumeMode ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap gap-4 text-xs text-slate-600 border-b border-slate-100 pb-4">
              <span className="inline-flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-indigo-600" /> {candidate.email}</span>
              {candidate.phone && <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-indigo-600" /> {candidate.phone}</span>}
              {candidate.location && <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-indigo-600" /> {candidate.location}</span>}
              <span className="inline-flex items-center gap-1"><Briefcase className="w-3.5 h-3.5 text-indigo-600" /> {candidate.years_experience} years experience</span>
              <span className="inline-flex items-center gap-1"><GraduationCap className="w-3.5 h-3.5 text-indigo-600" /> {candidate.education_level}</span>
            </div>

            {candidate.summary && (
              <div>
                <h3 className="font-bold text-slate-900 text-sm mb-1">Summary</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{candidate.summary}</p>
              </div>
            )}

            <div>
              <h3 className="font-bold text-slate-900 text-sm mb-2">Verified Technical Skills</h3>
              <div className="flex flex-wrap gap-2">
                {(candidate.skills || []).map((s) => (
                  <span key={s.id} className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">
                    {s.skill_name}
                  </span>
                ))}
              </div>
            </div>

            {latestResume && (
              <div className="pt-2">
                <Link to={`/recruiter/candidates/${id}/resume${appQuery}`} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600">
                  <FileText className="w-4 h-4" /> Open PDF Resume ({latestResume.file_name})
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            {!latestResume ? (
              <p className="text-sm text-slate-500">This candidate has not uploaded a PDF resume yet.</p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">Resume PDF — {latestResume.file_name}</h3>
                    {pdfBlobUrl && (
                      <a
                        href={pdfBlobUrl}
                        download={latestResume.file_name || 'candidate_resume.pdf'}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                      >
                        <Download className="w-3.5 h-3.5" /> Download PDF
                      </a>
                    )}
                  </div>
                  {pdfLoading ? (
                    <div className="w-full h-[580px] rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
                      Loading protected PDF document...
                    </div>
                  ) : pdfError ? (
                    <div className="w-full h-[580px] rounded-xl border border-rose-200 bg-rose-50 flex items-center justify-center p-6 text-xs text-rose-700">
                      {pdfError}
                    </div>
                  ) : (
                    <iframe src={pdfBlobUrl} title="Candidate Resume PDF" className="w-full h-[580px] rounded-xl border border-slate-200 bg-slate-100" />
                  )}
                </div>
                <div className="lg:col-span-5 space-y-2">
                  <h3 className="font-bold text-slate-900 text-sm">Extracted Text & NLP Entities</h3>
                  <pre className="w-full h-[580px] overflow-auto p-4 rounded-xl bg-slate-900 text-slate-200 text-xs whitespace-pre-wrap font-mono">
                    {latestResume.raw_text}
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
