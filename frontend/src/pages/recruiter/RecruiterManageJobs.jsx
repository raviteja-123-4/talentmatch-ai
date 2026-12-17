import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Power, Trash2, Award, PlusCircle, Pencil, X, Plus, CheckCircle2, AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function RecruiterManageJobs() {
  const [jobs, setJobs] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [editingJob, setEditingJob] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [editSkills, setEditSkills] = useState([]);
  const [newSkill, setNewSkill] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [modalError, setModalError] = useState('');

  const load = async () => {
    const res = await api.get('/recruiter/jobs');
    setJobs(res.data);
  };

  useEffect(() => {
    load();
    api.get('/auth/skills').then((res) => setCatalog(res.data));
  }, []);

  const toggleActive = async (job) => {
    setStatusMsg({ type: '', text: '' });
    try {
      await api.put(`/recruiter/jobs/${job.id}`, { is_active: !job.is_active });
      setStatusMsg({
        type: 'success',
        text: `Job "${job.title}" ${!job.is_active ? 'activated' : 'deactivated'} successfully.`,
      });
      load();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.response?.data?.error || 'Failed to update job status.' });
    }
  };

  const deleteJob = async (id) => {
    if (!window.confirm('Delete this job posting?')) return;
    setStatusMsg({ type: '', text: '' });
    try {
      await api.delete(`/recruiter/jobs/${id}`);
      setStatusMsg({ type: 'success', text: 'Job posting deleted.' });
      load();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.response?.data?.error || 'Failed to delete job.' });
    }
  };

  const openEditModal = (job) => {
    setModalError('');
    setEditingJob(job);
    setEditForm({
      title: job.title || '',
      description: job.description || '',
      qualifications: job.qualifications || '',
      department: job.department || '',
      location: job.location || '',
      job_type: job.job_type || 'Full-time',
      min_experience_years: job.min_experience_years ?? 0,
      max_experience_years: job.max_experience_years ?? 10,
      required_education: job.required_education || 'Bachelor',
      salary_range: job.salary_range || '',
      expires_at: job.expires_at ? job.expires_at.slice(0, 10) : '',
      is_active: Boolean(job.is_active),
    });
    setEditSkills(
      (job.required_skills || []).map((s) => ({
        skill_name: s.skill_name,
        is_mandatory: Boolean(s.is_mandatory),
      }))
    );
    setNewSkill('');
  };

  const closeEditModal = () => {
    setEditingJob(null);
    setEditForm(null);
    setModalError('');
  };

  const addSkill = (name) => {
    const clean = (name || newSkill).trim();
    if (!clean) return;
    if (!editSkills.some((s) => s.skill_name.toLowerCase() === clean.toLowerCase())) {
      setEditSkills([...editSkills, { skill_name: clean, is_mandatory: true }]);
    }
    if (!name) setNewSkill('');
  };

  const toggleMandatory = (skillName) => {
    setEditSkills(
      editSkills.map((s) => (s.skill_name === skillName ? { ...s, is_mandatory: !s.is_mandatory } : s))
    );
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setModalError('');

    if (!editForm.title.trim()) {
      setModalError('Job title is required.');
      return;
    }
    if (!editForm.description.trim()) {
      setModalError('Job description cannot be empty.');
      return;
    }
    if (!editForm.qualifications.trim()) {
      setModalError('Required qualifications cannot be empty.');
      return;
    }
    if (Number(editForm.max_experience_years) < Number(editForm.min_experience_years)) {
      setModalError('Max experience years must be greater than or equal to min experience years.');
      return;
    }
    if (editSkills.length === 0) {
      setModalError('Please include at least one required skill.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...editForm,
        min_experience_years: Number(editForm.min_experience_years),
        max_experience_years: Number(editForm.max_experience_years),
        expires_at: editForm.expires_at ? `${editForm.expires_at}T23:59:59` : null,
        required_skills: editSkills,
      };
      const res = await api.put(`/recruiter/jobs/${editingJob.id}`, payload);
      setStatusMsg({ type: 'success', text: res.data.message || `Updated "${editForm.title}" successfully.` });
      closeEditModal();
      await load();
    } catch (err) {
      setModalError(err.response?.data?.error || 'Failed to update job posting.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout title="Manage Jobs" subtitle="Edit details, activate, close, or inspect applicants for your job requisitions">
      <div className="space-y-4">
        {statusMsg.text && (
          <div
            className={`p-3.5 rounded-xl border text-sm flex items-center gap-2 ${
              statusMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {statusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <div className="flex justify-end">
          <Link to="/recruiter/jobs/new" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">
            <PlusCircle className="w-4 h-4" /> Create Job
          </Link>
        </div>

        <div className="space-y-4">
          {jobs.map((job) => (
            <div key={job.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="font-bold text-slate-900">{job.title}</h3>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${job.is_active && !job.is_expired ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'}`}>
                    {job.is_expired ? 'Expired' : job.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {job.location} • {job.min_experience_years}-{job.max_experience_years} yrs • {job.applications_count} Applicants
                  {job.expires_at ? ` • Expires ${new Date(job.expires_at).toLocaleDateString()}` : ''}
                </p>
                <div className="flex flex-wrap gap-1">
                  {(job.required_skills || []).map((s) => (
                    <span key={s.id} className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px]">{s.skill_name}</span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/recruiter/ranked-candidates?job_id=${job.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold"
                >
                  <Award className="w-3.5 h-3.5" /> AI Rank
                </Link>
                <button
                  onClick={() => openEditModal(job)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-semibold"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  onClick={() => toggleActive(job)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                >
                  <Power className="w-3.5 h-3.5" /> {job.is_active ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  onClick={() => deleteJob(job.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Edit Job Modal */}
        {editingJob && editForm && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
              <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Edit Job Posting</h2>
                  <p className="text-xs text-slate-500">Update job requirements, description, skills, and expiration date</p>
                </div>
                <button onClick={closeEditModal} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="p-6 space-y-5">
                {modalError && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{modalError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title *</label>
                    <input
                      required
                      value={editForm.title}
                      onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
                    <input
                      value={editForm.location}
                      onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                    <input
                      value={editForm.department}
                      onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Job Type</label>
                    <select
                      value={editForm.job_type}
                      onChange={(e) => setEditForm({ ...editForm, job_type: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Internship">Internship</option>
                      <option value="Contract">Contract</option>
                      <option value="Part-time">Part-time</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Salary Range</label>
                    <input
                      value={editForm.salary_range}
                      onChange={(e) => setEditForm({ ...editForm, salary_range: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Min Experience (Years)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={editForm.min_experience_years}
                      onChange={(e) => setEditForm({ ...editForm, min_experience_years: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Max Experience (Years)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={editForm.max_experience_years}
                      onChange={(e) => setEditForm({ ...editForm, max_experience_years: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Required Education</label>
                    <select
                      value={editForm.required_education}
                      onChange={(e) => setEditForm({ ...editForm, required_education: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    >
                      <option value="Diploma">Diploma</option>
                      <option value="Bachelor">Bachelor</option>
                      <option value="Master">Master</option>
                      <option value="PhD">PhD</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Expiration Date</label>
                    <div className="flex gap-2">
                      <input
                        type="date"
                        value={editForm.expires_at}
                        onChange={(e) => setEditForm({ ...editForm, expires_at: e.target.value })}
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                      />
                      {editForm.expires_at && (
                        <button
                          type="button"
                          onClick={() => setEditForm({ ...editForm, expires_at: '' })}
                          className="px-2.5 py-2 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Job Description *</label>
                  <textarea
                    required
                    rows={4}
                    value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Required Qualifications *</label>
                  <textarea
                    required
                    rows={3}
                    value={editForm.qualifications}
                    onChange={(e) => setEditForm({ ...editForm, qualifications: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>

                <div className="space-y-3 border-t border-slate-100 pt-4">
                  <label className="block text-xs font-semibold text-slate-700">
                    Required Skills * (Click skill to toggle Mandatory / Optional)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {editSkills.map((s) => (
                      <div
                        key={s.skill_name}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                          s.is_mandatory
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        <button type="button" onClick={() => toggleMandatory(s.skill_name)}>
                          {s.skill_name} ({s.is_mandatory ? 'Mandatory' : 'Optional'})
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditSkills(editSkills.filter((x) => x.skill_name !== s.skill_name))}
                        >
                          <X className="w-3.5 h-3.5 hover:text-rose-600" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2 max-w-md">
                    <input
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                      placeholder="Add required skill..."
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => addSkill()}
                      className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" /> Add
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {catalog.slice(0, 14).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => addSkill(c.name)}
                        className="px-2 py-1 rounded bg-slate-100 hover:bg-indigo-100 text-[11px] text-slate-700"
                      >
                        + {c.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editForm.is_active}
                      onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                      className="rounded text-indigo-600"
                    />
                    Posting Active
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={closeEditModal}
                      className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      disabled={saving}
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {saving ? 'Saving Changes...' : 'Save Changes'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
