import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  BrainCircuit,
  LogIn,
  UserPlus,
  AlertCircle,
  UserCheck,
  User,
  Briefcase,
  ShieldCheck,
  Eye,
  EyeOff,
  Mail,
  Lock,
  Building2,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';
import { useAuth } from '../../context/AuthContext';

const REMEMBER_ME_KEY = 'tm_remember_me';
const REMEMBER_EMAIL_KEY = 'tm_remember_email';
const REMEMBER_ROLE_KEY = 'tm_remember_role';

const LOGIN_ROLES = [
  {
    id: 'candidate',
    label: 'Candidate',
    icon: User,
    hint: 'Upload PDF resumes, view AI match scores & track applications.',
    activeClass: 'bg-blue-600 text-white border-blue-600 shadow-sm ring-2 ring-blue-100',
    demoClass: 'border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700',
  },
  {
    id: 'recruiter',
    label: 'Recruiter',
    icon: Briefcase,
    hint: 'Post jobs, review applicants & rank talent transparently.',
    activeClass: 'bg-blue-600 text-white border-blue-600 shadow-sm ring-2 ring-blue-100',
    demoClass: 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700',
  },
  {
    id: 'admin',
    label: 'Admin',
    icon: ShieldCheck,
    hint: 'Govern accounts, inspect platform analytics & fairness audit logs.',
    activeClass: 'bg-blue-600 text-white border-blue-600 shadow-sm ring-2 ring-blue-100',
    demoClass: 'border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700',
  },
];

const REGISTER_ROLES = [
  {
    id: 'candidate',
    label: 'Candidate',
    icon: User,
    caption: 'Find matched jobs & analyze skill gaps',
  },
  {
    id: 'recruiter',
    label: 'Recruiter',
    icon: Briefcase,
    caption: 'Hire candidates with explainable AI',
  },
];

export default function AuthPage({ mode = 'login' }) {
  const { user, login, demoLogin, register } = useAuth();
  const navigate = useNavigate();

  const isRegister = mode === 'register';

  // Sign-In state
  const [rememberMe, setRememberMe] = useState(
    () => localStorage.getItem(REMEMBER_ME_KEY) === 'true'
  );
  const [selectedRole, setSelectedRole] = useState(() => {
    if (localStorage.getItem(REMEMBER_ME_KEY) !== 'true') return 'candidate';
    const saved = localStorage.getItem(REMEMBER_ROLE_KEY);
    return LOGIN_ROLES.some((r) => r.id === saved) ? saved : 'candidate';
  });
  const [loginEmail, setLoginEmail] = useState(() =>
    localStorage.getItem(REMEMBER_ME_KEY) === 'true'
      ? localStorage.getItem(REMEMBER_EMAIL_KEY) || ''
      : ''
  );
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Registration state (Candidate & Recruiter only; Admin self-registration strictly disabled)
  const [regForm, setRegForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'candidate',
    company_name: '',
    desired_role: '',
  });
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState('');

  if (user) {
    return <Navigate to={`/${user.role}/dashboard`} replace />;
  }

  const activeRoleMeta = LOGIN_ROLES.find((r) => r.id === selectedRole) || LOGIN_ROLES[0];

  const switchMode = (targetMode) => {
    setError('');
    navigate(targetMode === 'register' ? '/register' : '/login');
  };

  const handleRoleChange = (roleId) => {
    setSelectedRole(roleId);
    setError('');
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanEmail = loginEmail.trim();
    if (!cleanEmail || !loginPassword) {
      setError('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const authenticatedUser = await login(cleanEmail, loginPassword, selectedRole);
      if (authenticatedUser.role !== selectedRole) {
        setError(
          `Role mismatch: this account belongs to the ${authenticatedUser.role} portal.`
        );
        return;
      }

      if (rememberMe) {
        localStorage.setItem(REMEMBER_ME_KEY, 'true');
        localStorage.setItem(REMEMBER_EMAIL_KEY, cleanEmail);
        localStorage.setItem(REMEMBER_ROLE_KEY, selectedRole);
      } else {
        localStorage.removeItem(REMEMBER_ME_KEY);
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
        localStorage.removeItem(REMEMBER_ROLE_KEY);
      }

      navigate(`/${authenticatedUser.role}/dashboard`, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.userMessage ||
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
        err.response?.data?.error ||
          err.userMessage ||
          `Development demo login failed for ${roleId}.`
      );
    } finally {
      setDemoLoadingRole('');
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!regForm.full_name.trim() || !regForm.email.trim()) {
      setError('Full name and email address are required.');
      return;
    }
    if (regForm.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (regForm.role === 'recruiter' && !regForm.company_name.trim()) {
      setError('Company name is required for recruiter registration.');
      return;
    }

    setLoading(true);
    try {
      const createdUser = await register({
        ...regForm,
        full_name: regForm.full_name.trim(),
        email: regForm.email.trim(),
        company_name: regForm.company_name.trim(),
        desired_role: regForm.desired_role.trim(),
      });
      navigate(`/${createdUser.role}/dashboard`, { replace: true });
    } catch (err) {
      if (!err.response) {
        setError('Unable to reach authentication server. Please verify backend API configuration.');
      } else {
        setError(err.response?.data?.error || 'Registration failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="min-h-[calc(100vh-11rem)] bg-gradient-to-b from-white via-slate-50 to-blue-50/40 py-8 sm:py-12 px-4">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left SaaS Brand & Platform Assurance Panel */}
          <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-blue-700 via-blue-600 to-sky-600 text-white p-7 sm:p-9 shadow-lg flex flex-col justify-between space-y-8">
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 backdrop-blur flex items-center justify-center">
                  <BrainCircuit className="w-6 h-6 text-white" />
                </div>
                <div>
                  <span className="font-bold text-xl tracking-tight text-white">TalentMatch AI</span>
                  <p className="text-xs text-blue-100">Explainable Recruitment & Talent Matching</p>
                </div>
              </div>

              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-medium text-blue-50">
                  <Sparkles className="w-3.5 h-3.5" /> Unified Role-Based Access
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold leading-snug">
                  {isRegister
                    ? 'Start hiring or matching with transparent AI.'
                    : 'One secure portal for Candidates, Recruiters, and Admins.'}
                </h1>
                <p className="text-sm text-blue-100 leading-relaxed">
                  Powered by PyMuPDF resume extraction, Scikit-learn TF-IDF cosine similarity, and strict JWT role authorization.
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-white/20 text-xs text-blue-50">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-sky-200 shrink-0 mt-0.5" />
                <span>Role verification ensures users access only their authorized portal.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-sky-200 shrink-0 mt-0.5" />
                <span>Fairness-first AI excludes personal demographic attributes from ranking.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-sky-200 shrink-0 mt-0.5" />
                <span>Admin accounts are centrally provisioned and never publicly registered.</span>
              </div>
            </div>
          </div>

          {/* Right Central Authentication Card */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm flex flex-col justify-center space-y-6">
            {/* Unified Mode Switcher */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {isRegister ? 'Create Your Account' : 'Sign In to TalentMatch AI'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isRegister
                    ? 'Register as a Candidate or Recruiter to get started'
                    : 'Select your role and enter your credentials'}
                </p>
              </div>

              <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    !isRegister
                      ? 'bg-white text-blue-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                    isRegister
                      ? 'bg-white text-blue-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create Account
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {!isRegister ? (
              /* ======================= SIGN IN FORM ======================= */
              <div className="space-y-5">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Select Account Role
                  </label>
                  <div
                    className="grid grid-cols-3 gap-2.5"
                    role="tablist"
                    aria-label="Account role selector"
                  >
                    {LOGIN_ROLES.map((role) => {
                      const Icon = role.icon;
                      const isSelected = selectedRole === role.id;
                      return (
                        <button
                          key={role.id}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          onClick={() => handleRoleChange(role.id)}
                          className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-semibold transition ${
                            isSelected
                              ? role.activeClass
                              : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 hover:text-slate-900'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span>{role.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-500 text-center bg-slate-50 py-2 px-3 rounded-lg border border-slate-100">
                    {activeRoleMeta.hint}
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                        placeholder="name@company.com"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Password
                      </label>
                      <Link
                        to="/forgot-password"
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        id="login-password"
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((prev) => !prev)}
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-700"
                      >
                        {showLoginPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="remember-me"
                      className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none"
                    >
                      <input
                        id="remember-me"
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>Remember my email and role on this device</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || Boolean(demoLoadingRole)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition disabled:opacity-60 shadow-sm"
                  >
                    <LogIn className="w-4 h-4" />
                    {loading
                      ? `Signing in as ${activeRoleMeta.label}...`
                      : `Sign In as ${activeRoleMeta.label}`}
                  </button>
                </form>

                {/* Development-Only Demo Login Buttons (Zero hardcoded passwords in client code) */}
                {import.meta.env.DEV && (
                  <div className="pt-4 border-t border-slate-200 space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                      Development Demo Login (1-Click)
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {LOGIN_ROLES.map((role) => (
                        <button
                          key={role.id}
                          type="button"
                          disabled={loading || Boolean(demoLoadingRole)}
                          onClick={() => handleDemoLogin(role.id)}
                          className={`px-2 py-2 rounded-lg border text-xs font-semibold transition disabled:opacity-50 ${role.demoClass}`}
                        >
                          {demoLoadingRole === role.id
                            ? 'Signing in...'
                            : `${role.label} Demo`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-center text-xs text-slate-500 pt-1">
                  New to TalentMatch AI?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    Create Account
                  </button>
                </p>
              </div>
            ) : (
              /* ======================= CREATE ACCOUNT FORM ======================= */
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      Register As
                    </label>
                    <span className="text-[11px] text-slate-400">
                      Admin accounts are provisioned internally
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {REGISTER_ROLES.map((r) => {
                      const Icon = r.icon;
                      const active = regForm.role === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setError('');
                            setRegForm({ ...regForm, role: r.id });
                          }}
                          className={`flex items-center gap-3 p-3 rounded-xl border text-left transition ${
                            active
                              ? 'border-blue-600 bg-blue-50 text-blue-800 ring-2 ring-blue-100'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50/30'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold">{r.label}</p>
                            <p className="text-[11px] opacity-80">{r.caption}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="reg-fullname"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        id="reg-fullname"
                        required
                        value={regForm.full_name}
                        onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                        placeholder="John Doe"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-email"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        id="reg-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={regForm.email}
                        onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                        placeholder="you@example.com"
                      />
                    </div>
                  </div>

                  {regForm.role === 'recruiter' ? (
                    <div>
                      <label
                        htmlFor="reg-company"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Company Name
                      </label>
                      <div className="relative">
                        <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                        <input
                          id="reg-company"
                          required
                          value={regForm.company_name}
                          onChange={(e) =>
                            setRegForm({ ...regForm, company_name: e.target.value })
                          }
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                          placeholder="Acme Tech Pvt Ltd"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label
                        htmlFor="reg-target-role"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Target Role
                      </label>
                      <div className="relative">
                        <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                        <input
                          id="reg-target-role"
                          value={regForm.desired_role}
                          onChange={(e) =>
                            setRegForm({ ...regForm, desired_role: e.target.value })
                          }
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                          placeholder="Full-Stack / ML Engineer"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Password (min 6 characters)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        id="reg-password"
                        type={showRegPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={regForm.password}
                        onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((prev) => !prev)}
                        aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-700"
                      >
                        {showRegPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition disabled:opacity-60 shadow-sm"
                  >
                    <UserPlus className="w-4 h-4" />
                    {loading
                      ? 'Creating Account...'
                      : `Create ${regForm.role === 'recruiter' ? 'Recruiter' : 'Candidate'} Account`}
                  </button>
                </form>

                <p className="text-center text-xs text-slate-500 pt-1">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    Sign in here
                  </button>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
