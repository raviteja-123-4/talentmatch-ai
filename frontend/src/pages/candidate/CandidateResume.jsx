import React, { useEffect, useState } from 'react';
import { Upload, FileText, CheckCircle2, AlertCircle, Plus, X, FileCheck2, Download } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function CandidateResume({ initialTab = 'upload' }) {
  const [tab, setTab] = useState(initialTab);
  const [resumes, setResumes] = useState([]);
  const [selectedResume, setSelectedResume] = useState(null);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', msg: '' });
  const [previewBlobUrl, setPreviewBlobUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  // Verification editable state
  const [editForm, setEditForm] = useState({
    extracted_email: '',
    extracted_phone: '',
    extracted_education: '',
    extracted_experience_years: 0,
    extracted_skills: [],
  });
  const [newSkill, setNewSkill] = useState('');

  const selectResume = (r) => {
    setSelectedResume(r);
    setEditForm({
      extracted_email: r.extracted_email || '',
      extracted_phone: r.extracted_phone || '',
      extracted_education: r.extracted_education || '',
      extracted_experience_years: r.extracted_experience_years || 0,
      extracted_skills: r.extracted_skills || [],
    });
  };

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadResumes = async () => {
    const res = await api.get('/candidate/resume');
    setResumes(res.data);
    if (res.data.length > 0) {
      selectResume(res.data[0]);
    }
  };

  useEffect(() => {
    loadResumes();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setStatus({ type: '', msg: '' });
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.post('/candidate/resume/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setStatus({ type: 'success', msg: res.data.message });
      setFile(null);
      await loadResumes();
      setTab('extracted');
    } catch (err) {
      setStatus({ type: 'error', msg: err.response?.data?.error || 'Upload failed' });
    } finally {
      setUploading(false);
    }
  };

  const handleVerifySave = async (e) => {
    e.preventDefault();
    if (!selectedResume) return;
    setSaving(true);
    setStatus({ type: '', msg: '' });
    try {
      const res = await api.put(`/candidate/resume/${selectedResume.id}/verify`, editForm);
      setStatus({ type: 'success', msg: res.data.message });
      await loadResumes();
    } catch (err) {
      setStatus({ type: 'error', msg: err.response?.data?.error || 'Verification failed' });
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    let active = true;
    let objectUrl = '';

    if (!selectedResume?.id) {
      setPreviewBlobUrl('');
      setPreviewError('');
      return () => {};
    }

    setPreviewLoading(true);
    setPreviewError('');
    setPreviewBlobUrl('');

    api
      .get(`/candidate/resume/${selectedResume.id}/preview`, { responseType: 'blob' })
      .then((res) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(res.data);
        setPreviewBlobUrl(objectUrl);
      })
      .catch((err) => {
        if (!active) return;
        setPreviewError(err.response?.data?.error || 'Unable to load secure PDF preview.');
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [selectedResume?.id]);

  return (
    <PortalLayout title="Resume Center" subtitle="PyMuPDF Resume Upload, Live PDF Preview & Extracted Info Verification">
      <div className="space-y-6">
        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-xl border border-slate-200 w-fit">
          {[
            { id: 'upload', label: 'Resume Upload', icon: Upload },
            { id: 'preview', label: 'Resume Preview', icon: FileText },
            { id: 'extracted', label: 'Extracted Resume Information', icon: FileCheck2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
                  tab === t.id ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {status.msg && (
          <div className={`p-3.5 rounded-xl text-sm flex items-center gap-2 border ${status.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
            {status.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{status.msg}</span>
          </div>
        )}

        {/* TAB 1: UPLOAD */}
        {tab === 'upload' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="font-bold text-slate-900">Upload PDF Resume</h2>
              <p className="text-xs text-slate-500">
                PyMuPDF extracts raw text, email, phone regex, academic degrees, years of experience, and technical skills from our skill dictionary.
              </p>
              <form onSubmit={handleUpload} className="space-y-4">
                <label className="block border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-xl p-8 text-center cursor-pointer transition bg-slate-50">
                  <Upload className="w-8 h-8 text-indigo-600 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-800">
                    {file ? file.name : 'Click to select a PDF resume'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">PDF up to 10 MB</p>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setFile(e.target.files[0])}
                    className="hidden"
                  />
                </label>
                <button
                  type="submit"
                  disabled={!file || uploading}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-50 transition"
                >
                  {uploading ? 'Parsing PDF with PyMuPDF...' : 'Upload & Extract with AI'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="font-bold text-slate-900">Uploaded Resumes ({resumes.length})</h2>
              {resumes.length === 0 ? (
                <p className="text-sm text-slate-400">No resumes uploaded yet.</p>
              ) : (
                <div className="space-y-3">
                  {resumes.map((r) => (
                    <div
                      key={r.id}
                      onClick={() => selectResume(r)}
                      className={`p-3.5 rounded-xl border cursor-pointer transition ${
                        selectedResume?.id === r.id ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-semibold text-sm text-slate-900">{r.file_name}</p>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${r.is_verified ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                          {r.is_verified ? 'Verified' : 'Needs Review'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {r.extracted_skills?.length || 0} skills extracted • {r.extracted_experience_years || 0} yrs exp
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: PREVIEW */}
        {tab === 'preview' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            {!selectedResume ? (
              <p className="text-sm text-slate-500">Upload a PDF resume first to preview it.</p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">PDF Document Viewer — {selectedResume.file_name}</h3>
                    {previewBlobUrl && (
                      <a
                        href={previewBlobUrl}
                        download={selectedResume.file_name || 'resume.pdf'}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                      >
                        <Download className="w-3.5 h-3.5" /> Download PDF
                      </a>
                    )}
                  </div>
                  {previewLoading ? (
                    <div className="w-full h-[580px] rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
                      Loading protected PDF document...
                    </div>
                  ) : previewError ? (
                    <div className="w-full h-[580px] rounded-xl border border-rose-200 bg-rose-50 flex items-center justify-center p-6 text-xs text-rose-700">
                      {previewError}
                    </div>
                  ) : (
                    <iframe
                      src={previewBlobUrl}
                      title="Resume PDF Preview"
                      className="w-full h-[580px] rounded-xl border border-slate-200 bg-slate-100"
                    />
                  )}
                </div>
                <div className="lg:col-span-5 space-y-2">
                  <h3 className="font-bold text-slate-900 text-sm">Raw Extracted Plain Text (PyMuPDF)</h3>
                  <pre className="w-full h-[580px] overflow-auto p-4 rounded-xl bg-slate-900 text-slate-200 text-xs whitespace-pre-wrap font-mono">
                    {selectedResume.raw_text || 'No text extracted.'}
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: EXTRACTED INFO & VERIFY */}
        {tab === 'extracted' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            {!selectedResume ? (
              <p className="text-sm text-slate-500">No parsed resume found. Upload a PDF first.</p>
            ) : (
              <form onSubmit={handleVerifySave} className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="font-bold text-slate-900">Verify Extracted Resume Data</h2>
                    <p className="text-xs text-slate-500">Confirm or edit NLP-extracted fields saved in MySQL before AI scoring.</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${selectedResume.is_verified ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                    {selectedResume.is_verified ? 'Verified in MySQL' : 'Pending Verification'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Extracted Email</label>
                    <input value={editForm.extracted_email} onChange={(e) => setEditForm({ ...editForm, extracted_email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Extracted Phone</label>
                    <input value={editForm.extracted_phone} onChange={(e) => setEditForm({ ...editForm, extracted_phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Extracted Education</label>
                    <input value={editForm.extracted_education} onChange={(e) => setEditForm({ ...editForm, extracted_education: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Extracted Experience (Years)</label>
                    <input type="number" step="0.5" min="0" value={editForm.extracted_experience_years} onChange={(e) => setEditForm({ ...editForm, extracted_experience_years: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">Extracted Technical Skills</label>
                  <div className="flex flex-wrap gap-2">
                    {editForm.extracted_skills.map((s) => (
                      <span key={s} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">
                        {s}
                        <button
                          type="button"
                          onClick={() => setEditForm({ ...editForm, extracted_skills: editForm.extracted_skills.filter((x) => x !== s) })}
                        >
                          <X className="w-3.5 h-3.5 hover:text-rose-600" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2 max-w-sm pt-2">
                    <input
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                      placeholder="Add missing skill..."
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newSkill.trim()) return;
                        setEditForm({ ...editForm, extracted_skills: [...editForm.extracted_skills, newSkill.trim()] });
                        setNewSkill('');
                      }}
                      className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" /> Add
                    </button>
                  </div>
                </div>

                <button disabled={saving} type="submit" className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition">
                  {saving ? 'Saving...' : 'Verify & Sync to Profile + AI Recommendations'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
