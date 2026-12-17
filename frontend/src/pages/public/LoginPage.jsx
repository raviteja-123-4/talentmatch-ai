import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  LogIn,
  AlertCircle,
  UserCheck,
  User,
  Briefcase,
  ShieldCheck,
  Eye,
  EyeOff,
  Mail,
  Lock,
} from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import { useAuth } from '../../context/AuthContext';

const ROLE_OPTIONS = [
  {
    id: 'candidate',
    label: 'Candidate',
    icon: User,
    hint: 'Upload PDF resume, inspect AI job matches & skill gaps',
    activeClass: 'bg-indigo-600 text-white border-indigo-600 shadow-sm',
    demoClass: 'border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700',
  },
  {
    id: 'recruiter',
    label: 'Recruiter',
    icon: Briefcase,
    hint: 'Manage jobs, review applicants & view AI-ranked candidates',
    activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
    demoClass: 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700',
  },
  {
    id: 'admin',
    label: 'Admin',
    icon: ShieldCheck,
    hint: 'Govern users, monitor activity logs & audit platform AI',
    activeClass: 'bg-violet-600 text-white border-violet-600 shadow-sm',
    demoClass: 'border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-700',
  },
];

export default function LoginPage() {
  const { user, login, demoLogin } = useAuth();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState('candidate');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState('');

  if (user) {
    return <Navigate to={`/${user.role}/dashboard`} replace />;
  }

  const activeRoleMeta = ROLE_OPTIONS.find((r) => r.id === selectedRole) || ROLE_OPTIONS[0];

  const handleRoleChange = (roleId) => {
    setSelectedRole(roleId);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const authenticatedUser = await login(cleanEmail, password, selectedRole);
      if (authenticatedUser.role !== selectedRole) {
        setError(
          `Role mismatch: this account belongs to the ${authenticatedUser.role} portal.`
        );
        return;
      }
      navigate(`/${authenticatedUser.role}/dashboard`, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Unable to sign in. Please verify your email, password, and selected role.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (roleId) => {
    setSelectedRole(roleId);
    setError('');
    setDemoLoadingRole(roleId);
    try {
      const demoUser = await demoLogin(roleId);
      navigate(`/${demoUser.role}/dashboard`, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.error || `Development demo login failed for ${roleId}.`
      );
    } finally {
      setDemoLoadingRole('');
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-200 p-7 shadow-sm space-y-6">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-bold text-slate-900">Sign In to TalentMatch AI</h1>
            <p className="text-xs text-slate-500">Select your portal role and enter your credentials</p>
          </div>

          {/* 3-Role Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">Select Account Role</label>
            <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Account role selector">
              {ROLE_OPTIONS.map((role) => {
                const Icon = role.icon;
                const isSelected = selectedRole === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleRoleChange(role.id)}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-semibold transition ${
                      isSelected
                        ? role.activeClass
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{role.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 text-center bg-slate-50 py-1.5 px-3 rounded-lg border border-slate-100">
              {activeRoleMeta.hint}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="name@company.com"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || Boolean(demoLoadingRole)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition disabled:opacity-60 shadow-sm"
            >
              <LogIn className="w-4 h-4" />
              {loading ? `Signing in as ${activeRoleMeta.label}...` : `Sign In as ${activeRoleMeta.label}`}
            </button>
          </form>

          {/* Development-Only Demo Login Buttons (Zero hardcoded passwords in client code) */}
          {import.meta.env.DEV && (
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                Development Demo Login (1-Click)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {ROLE_OPTIONS.map((role) => (
                  <button
                    key={role.id}
                    type="button"
                    disabled={loading || Boolean(demoLoadingRole)}
                    onClick={() => handleDemoLogin(role.id)}
                    className={`px-2 py-2 rounded-lg border text-xs font-semibold transition disabled:opacity-50 ${role.demoClass}`}
                  >
                    {demoLoadingRole === role.id ? 'Signing in...' : `${role.label} Demo`}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-center text-xs text-slate-500 pt-1">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="text-indigo-600 font-semibold hover:underline">
              Register now
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
