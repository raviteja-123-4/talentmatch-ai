import React, { useState } from 'react';
import { Lock, CheckCircle2, AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/client';

export default function CandidateSettings() {
  const { user } = useAuth();
  const [form, setForm] = useState({ current_password: '', new_password: '' });
  const [status, setStatus] = useState({ type: '', msg: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: '', msg: '' });
    try {
      const res = await api.post('/auth/change-password', form);
      setStatus({ type: 'success', msg: res.data.message });
      setForm({ current_password: '', new_password: '' });
    } catch (err) {
      setStatus({ type: 'error', msg: err.response?.data?.error || 'Could not update password' });
    }
  };

  return (
    <PortalLayout title="Account Settings" subtitle="Manage security credentials and privacy controls">
      <div className="max-w-xl space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-2">
          <h2 className="font-bold text-slate-900">Account Identity</h2>
          <p className="text-sm text-slate-600">Name: <strong>{user?.full_name}</strong></p>
          <p className="text-sm text-slate-600">Email: <strong>{user?.email}</strong></p>
          <p className="text-sm text-slate-600 capitalize">Role: <strong>{user?.role}</strong></p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Lock className="w-4 h-4 text-indigo-600" /> Change Password
          </h2>
          {status.msg && (
            <div className={`p-3 rounded-lg text-xs flex items-center gap-2 ${status.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
              {status.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              <span>{status.msg}</span>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
              <input type="password" required value={form.current_password} onChange={(e) => setForm({ ...form, current_password: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">New Password (min 6 chars)</label>
              <input type="password" required minLength={6} value={form.new_password} onChange={(e) => setForm({ ...form, new_password: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">
              Update Password
            </button>
          </form>
        </div>
      </div>
    </PortalLayout>
  );
}
