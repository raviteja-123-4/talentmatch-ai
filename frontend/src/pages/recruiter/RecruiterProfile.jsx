import React, { useEffect, useState } from 'react';
import { Save, CheckCircle2 } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function RecruiterProfile() {
  const [form, setForm] = useState({
    full_name: '',
    company_name: '',
    company_website: '',
    company_size: '',
    industry: '',
    designation: '',
    location: '',
    bio: '',
  });
  const [verified, setVerified] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/recruiter/profile').then((res) => {
      const p = res.data;
      setForm({
        full_name: p.full_name || '',
        company_name: p.company_name || '',
        company_website: p.company_website || '',
        company_size: p.company_size || '',
        industry: p.industry || '',
        designation: p.designation || '',
        location: p.location || '',
        bio: p.bio || '',
      });
      setVerified(p.verified);
    });
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    const res = await api.put('/recruiter/profile', form);
    setMsg(res.data.message);
  };

  return (
    <PortalLayout title="Recruiter Profile" subtitle="Company and hiring team profile">
      <form onSubmit={handleSave} className="max-w-3xl bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
        {msg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {msg}
          </div>
        )}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="font-bold text-slate-900">Organization Details</h2>
          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${verified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
            {verified ? 'Verified Organization' : 'Pending Verification'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Recruiter Name</label>
            <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name</label>
            <input required value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
            <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Industry</label>
            <input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Company Size</label>
            <input value={form.company_size} onChange={(e) => setForm({ ...form, company_size: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Headquarters Location</label>
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Company Website</label>
          <input value={form.company_website} onChange={(e) => setForm({ ...form, company_website: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Company Bio</label>
          <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
        </div>

        <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">
          <Save className="w-4 h-4" /> Save Profile
        </button>
      </form>
    </PortalLayout>
  );
}
