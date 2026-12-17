import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, X, CheckCircle2, AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function RecruiterCreateJob() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    department: 'Engineering',
    location: 'Remote',
    job_type: 'Full-time',
    min_experience_years: 1,
    max_experience_years: 5,
    required_education: 'Bachelor',
    salary_range: '',
    description: '',
    qualifications: '',
    expires_at: '',
  });
  const [skills, setSkills] = useState([
    { skill_name: 'Python', is_mandatory: true },
    { skill_name: 'React', is_mandatory: true },
  ]);
  const [newSkill, setNewSkill] = useState('');
  const [catalog, setCatalog] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/auth/skills').then((res) => setCatalog(res.data));
  }, []);

  const addSkill = (name) => {
    const clean = (name || newSkill).trim();
    if (!clean) return;
    if (!skills.some((s) => s.skill_name.toLowerCase() === clean.toLowerCase())) {
      setSkills([...skills, { skill_name: clean, is_mandatory: true }]);
    }
    if (!name) setNewSkill('');
  };

  const toggleMandatory = (name) => {
    setSkills(skills.map((s) => (s.skill_name === name ? { ...s, is_mandatory: !s.is_mandatory } : s)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const minExp = Number(form.min_experience_years);
    const maxExp = Number(form.max_experience_years);
    if (Number.isNaN(minExp) || Number.isNaN(maxExp) || minExp < 0 || maxExp < minExp) {
      setError('Maximum experience years must be greater than or equal to minimum experience years (and >= 0).');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/recruiter/jobs', { ...form, required_skills: skills });
      navigate('/recruiter/jobs');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create job posting. Please check your inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout title="Create Job Posting" subtitle="Publish a role to start AI candidate matching">
      <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900">Job Specifications</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Senior Python & ML Engineer" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
              <input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Job Type</label>
              <select value={form.job_type} onChange={(e) => setForm({ ...form, job_type: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm">
                <option value="Full-time">Full-time</option>
                <option value="Internship">Internship</option>
                <option value="Contract">Contract</option>
                <option value="Part-time">Part-time</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Salary Range</label>
              <input value={form.salary_range} onChange={(e) => setForm({ ...form, salary_range: e.target.value })} placeholder="e.g., 14 - 20 LPA" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Min Experience (Years)</label>
              <input type="number" step="0.5" min="0" value={form.min_experience_years} onChange={(e) => setForm({ ...form, min_experience_years: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Max Experience (Years)</label>
              <input type="number" step="0.5" min="0" value={form.max_experience_years} onChange={(e) => setForm({ ...form, max_experience_years: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Required Education</label>
              <select value={form.required_education} onChange={(e) => setForm({ ...form, required_education: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm">
                <option value="Diploma">Diploma</option>
                <option value="Bachelor">Bachelor</option>
                <option value="Master">Master</option>
                <option value="PhD">PhD</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Expiration Date (Optional)</label>
              <input type="date" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Job Description (Used in TF-IDF Matching)</label>
            <textarea required rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe responsibilities, tech stack, and engineering challenges..." className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Required Qualifications</label>
            <textarea required rows={3} value={form.qualifications} onChange={(e) => setForm({ ...form, qualifications: e.target.value })} placeholder="Degrees, certifications, hands-on engineering qualifications..." className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900">Required Skills (Click badge to toggle Mandatory vs Optional)</h2>
          <div className="flex flex-wrap gap-2">
            {skills.map((s) => (
              <div key={s.skill_name} className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${s.is_mandatory ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                <button type="button" onClick={() => toggleMandatory(s.skill_name)}>
                  {s.skill_name} ({s.is_mandatory ? 'Mandatory' : 'Optional'})
                </button>
                <button type="button" onClick={() => setSkills(skills.filter((x) => x.skill_name !== s.skill_name))}>
                  <X className="w-3.5 h-3.5 hover:text-rose-600" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2 max-w-md">
            <input value={newSkill} onChange={(e) => setNewSkill(e.target.value)} placeholder="Add skill..." className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <button type="button" onClick={() => addSkill()} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1">
              <Plus className="w-4 h-4" /> Add
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {catalog.slice(0, 16).map((c) => (
              <button key={c.id} type="button" onClick={() => addSkill(c.name)} className="px-2.5 py-1 rounded bg-slate-100 hover:bg-indigo-100 text-xs text-slate-700">
                + {c.name}
              </button>
            ))}
          </div>
        </div>

        <button disabled={submitting} type="submit" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm">
          <CheckCircle2 className="w-4 h-4" />
          {submitting ? 'Publishing...' : 'Publish Job Posting'}
        </button>
      </form>
    </PortalLayout>
  );
}
