import React, { useEffect, useState } from 'react';
import { Save, Plus, X, CheckCircle2 } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function CandidateProfile() {
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    location: '',
    headline: '',
    desired_role: '',
    years_experience: 0,
    education_level: 'Bachelor',
    education_details: '',
    summary: '',
    portfolio_url: '',
  });
  const [skills, setSkills] = useState([]);
  const [newSkill, setNewSkill] = useState('');
  const [catalogSkills, setCatalogSkills] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    Promise.all([api.get('/candidate/profile'), api.get('/auth/skills')]).then(([pRes, sRes]) => {
      const p = pRes.data;
      setForm({
        full_name: p.full_name || '',
        phone: p.phone || '',
        location: p.location || '',
        headline: p.headline || '',
        desired_role: p.desired_role || '',
        years_experience: p.years_experience || 0,
        education_level: p.education_level || 'Bachelor',
        education_details: p.education_details || '',
        summary: p.summary || '',
        portfolio_url: p.portfolio_url || '',
      });
      setSkills((p.skills || []).map((s) => s.skill_name));
      setCatalogSkills(sRes.data || []);
    });
  }, []);

  const addSkill = (name) => {
    const clean = (name || newSkill).trim();
    if (!clean) return;
    if (!skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkills([...skills, clean]);
    }
    if (!name) setNewSkill('');
  };

  const removeSkill = (name) => {
    setSkills(skills.filter((s) => s !== name));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await api.put('/candidate/profile', { ...form, skills });
      setMsg('Profile saved and AI job recommendations refreshed!');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout title="My Profile" subtitle="Manage professional details and verified skills">
      <form onSubmit={handleSave} className="space-y-6">
        {msg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {msg}
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900">Personal & Career Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Headline</label>
              <input value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Desired Role</label>
              <input value={form.desired_role} onChange={(e) => setForm({ ...form, desired_role: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Years of Experience</label>
              <input type="number" step="0.5" min="0" value={form.years_experience} onChange={(e) => setForm({ ...form, years_experience: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Education Level</label>
              <select value={form.education_level} onChange={(e) => setForm({ ...form, education_level: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm">
                <option value="Diploma">Diploma</option>
                <option value="Bachelor">Bachelor (B.Tech / B.E / B.Sc)</option>
                <option value="Master">Master (M.Tech / MCA / M.Sc / MBA)</option>
                <option value="PhD">PhD / Doctorate</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Portfolio / GitHub URL</label>
              <input value={form.portfolio_url} onChange={(e) => setForm({ ...form, portfolio_url: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Education Details</label>
            <input value={form.education_details} onChange={(e) => setForm({ ...form, education_details: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Professional Summary</label>
            <textarea rows={3} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900">Verified Technical Skills</h2>
          <div className="flex flex-wrap gap-2">
            {skills.map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">
                {s}
                <button type="button" onClick={() => removeSkill(s)} className="hover:text-rose-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex gap-2 max-w-md">
            <input
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
              placeholder="Add skill (e.g., Python, Docker)..."
              className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <button type="button" onClick={() => addSkill()} className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1">
              <Plus className="w-4 h-4" /> Add
            </button>
          </div>

          <div>
            <p className="text-xs text-slate-500 mb-2">Quick-add from Skill Dictionary:</p>
            <div className="flex flex-wrap gap-1.5">
              {catalogSkills.slice(0, 18).map((cs) => (
                <button
                  key={cs.id}
                  type="button"
                  onClick={() => addSkill(cs.name)}
                  className="px-2.5 py-1 rounded-md text-xs bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700 transition"
                >
                  + {cs.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button disabled={saving} type="submit" className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm">
          <Save className="w-4 h-4" />
          {saving ? 'Saving & Refreshing AI Matches...' : 'Save Profile & Refresh Recommendations'}
        </button>
      </form>
    </PortalLayout>
  );
}
