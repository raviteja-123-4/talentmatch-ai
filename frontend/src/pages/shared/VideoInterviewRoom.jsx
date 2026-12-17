import React, { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Video,
  Calendar,
  ArrowLeft,
  ExternalLink,
  Copy,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Mic,
  Camera,
} from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export default function VideoInterviewRoom() {
  const { interviewId } = useParams();
  const { user } = useAuth();
  const jitsiContainerRef = useRef(null);
  const jitsiApiRef = useRef(null);

  const [accessData, setAccessData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [useIframeFallback, setUseIframeFallback] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [markingComplete, setMarkingComplete] = useState(false);

  const fetchAccess = async () => {
    try {
      const res = await api.get(`/auth/interviews/${interviewId}/access`);
      setAccessData(res.data);
      setError('');
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Unable to verify interview access. Only the assigned candidate and job-owning recruiter may join.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchAccess();
  }, [interviewId]);

  // Initialize Jitsi Meet External API once authorized
  useEffect(() => {
    if (!accessData || !accessData.room_name || !jitsiContainerRef.current) return;

    let disposed = false;

    const initJitsi = () => {
      if (disposed || !window.JitsiMeetExternalAPI || !jitsiContainerRef.current) {
        if (!window.JitsiMeetExternalAPI) setUseIframeFallback(true);
        return;
      }

      if (jitsiApiRef.current) {
        try {
          jitsiApiRef.current.dispose();
        } catch {
          // ignore cleanup errors
        }
      }

      try {
        jitsiApiRef.current = new window.JitsiMeetExternalAPI(accessData.jitsi_domain, {
          roomName: accessData.room_name,
          parentNode: jitsiContainerRef.current,
          width: '100%',
          height: 580,
          userInfo: {
            displayName: accessData.display_name,
            email: accessData.email,
          },
          configOverwrite: {
            prejoinPageEnabled: false,
            startWithAudioMuted: false,
            startWithVideoMuted: false,
            disableDeepLinking: true,
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
          },
        });
      } catch {
        setUseIframeFallback(true);
      }
    };

    const targetDomain = accessData.jitsi_domain;
    if (!targetDomain) {
      setError('Video conferencing domain is not configured on the server.');
      return () => {};
    }

    if (window.JitsiMeetExternalAPI && document.getElementById('jitsi-external-api-script')?.dataset?.domain === targetDomain) {
      initJitsi();
    } else {
      const existingScript = document.getElementById('jitsi-external-api-script');
      if (existingScript && existingScript.dataset.domain === targetDomain) {
        existingScript.addEventListener('load', initJitsi);
        existingScript.addEventListener('error', () => setUseIframeFallback(true));
      } else {
        if (existingScript) existingScript.remove();
        const script = document.createElement('script');
        script.id = 'jitsi-external-api-script';
        script.dataset.domain = targetDomain;
        script.src = `https://${targetDomain}/external_api.js`;
        script.async = true;
        script.onload = initJitsi;
        script.onerror = () => setUseIframeFallback(true);
        document.body.appendChild(script);
      }
    }

    return () => {
      disposed = true;
      if (jitsiApiRef.current) {
        try {
          jitsiApiRef.current.dispose();
        } catch {
          // ignore dispose error
        }
        jitsiApiRef.current = null;
      }
    };
  }, [accessData]);

  const handleCopyLink = () => {
    if (!accessData?.interview?.meeting_link) return;
    navigator.clipboard.writeText(accessData.interview.meeting_link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleMarkCompleted = async () => {
    if (!accessData?.interview?.id || markingComplete) return;
    setMarkingComplete(true);
    try {
      await api.put(`/recruiter/interviews/${accessData.interview.id}`, { status: 'completed' });
      setStatusNotice('Interview manually marked as Completed.');
      await fetchAccess();
    } catch (err) {
      setStatusNotice(err.response?.data?.error || 'Could not update interview status.');
    } finally {
      setMarkingComplete(false);
    }
  };

  if (loading) {
    return (
      <PortalLayout title="Video Interview Room" subtitle="Verifying participant permissions...">
        <div className="p-10 text-center text-slate-500">Verifying interview access...</div>
      </PortalLayout>
    );
  }

  if (error || !accessData) {
    return (
      <PortalLayout title="Video Interview Room" subtitle="Protected Meeting Access">
        <div className="max-w-xl mx-auto bg-white rounded-2xl border border-rose-200 p-6 shadow-sm space-y-4">
          <div className="flex items-start gap-3 text-rose-700">
            <AlertCircle className="w-6 h-6 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-bold text-base">Interview Access Denied</h2>
              <p className="text-sm mt-1">{error}</p>
            </div>
          </div>
          <Link
            to={user?.role ? `/${user.role}/dashboard` : '/login'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
          >
            <ArrowLeft className="w-4 h-4" /> Return to Dashboard
          </Link>
        </div>
      </PortalLayout>
    );
  }

  const { interview, participant_role, room_name, jitsi_domain } = accessData;
  const backUrl = participant_role === 'recruiter' ? '/recruiter/interviews' : '/candidate/dashboard';
  const iframeSrc = `https://${jitsi_domain}/${encodeURIComponent(room_name)}#userInfo.displayName=${encodeURIComponent(
    accessData.display_name || ''
  )}`;

  return (
    <PortalLayout
      title={`Video Interview — ${interview.job_title}`}
      subtitle={`${interview.company_name || 'Company'} • Room ID: ${room_name}`}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to={backUrl} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600">
            <ArrowLeft className="w-4 h-4" /> Back to {participant_role === 'recruiter' ? 'Interviews' : 'Dashboard'}
          </Link>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" /> Protected Room • Assigned Participants Only
          </span>
        </div>

        {statusNotice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* Interview Metadata & Controls */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-bold text-slate-900 text-base">
                {interview.candidate_name} ↔ {interview.recruiter_name} ({interview.company_name})
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${
                  interview.status === 'completed'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                }`}
              >
                {interview.status}
              </span>
            </div>
            <p className="text-xs text-slate-500 flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                {new Date(interview.scheduled_at).toLocaleString()}
              </span>
              <span className="inline-flex items-center gap-1">
                <Video className="w-3.5 h-3.5 text-indigo-600" />
                {interview.interview_mode}
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <Camera className="w-3.5 h-3.5" />
                <Mic className="w-3.5 h-3.5" /> Camera & Audio Enabled
              </span>
            </p>
            <p className="text-xs text-slate-500 font-mono break-all">
              Meeting URL: <span className="text-indigo-700">{interview.meeting_link}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied!' : 'Copy Link'}
            </button>
            <a
              href={interview.meeting_link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Open in New Tab
            </a>
            {participant_role === 'recruiter' && interview.status !== 'completed' && (
              <button
                type="button"
                disabled={markingComplete}
                onClick={handleMarkCompleted}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {markingComplete ? 'Updating...' : 'Mark Interview Completed'}
              </button>
            )}
          </div>
        </div>

        {/* Jitsi Meet Embedded Container */}
        <div className="bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-lg">
          {useIframeFallback ? (
            <iframe
              src={iframeSrc}
              title={`Jitsi Interview Room ${room_name}`}
              allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write"
              className="w-full h-[580px] border-0"
            />
          ) : (
            <div ref={jitsiContainerRef} className="w-full min-h-[580px]" />
          )}
        </div>
      </div>
    </PortalLayout>
  );
}
