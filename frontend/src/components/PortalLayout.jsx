import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BrainCircuit,
  LayoutDashboard,
  User,
  Upload,
  FileText,
  FileCheck2,
  Briefcase,
  Sparkles,
  BarChart3,
  GraduationCap,
  ClipboardList,
  Bell,
  Settings,
  PlusCircle,
  Search,
  Award,
  CalendarCheck,
  Users,
  ShieldCheck,
  Activity,
  LogOut,
  Menu,
  X,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLE_NAV = {
  candidate: [
    { label: 'Dashboard', to: '/candidate/dashboard', icon: LayoutDashboard },
    { label: 'My Profile', to: '/candidate/profile', icon: User },
    { label: 'Resume Upload', to: '/candidate/resume', icon: Upload },
    { label: 'Resume Preview', to: '/candidate/resume/preview', icon: FileText },
    { label: 'Extracted Info', to: '/candidate/resume/extracted', icon: FileCheck2 },
    { label: 'Explore Jobs', to: '/candidate/jobs', icon: Search },
    { label: 'AI Recommendations', to: '/candidate/recommendations', icon: Sparkles },
    { label: 'AI Matching Results', to: '/candidate/matching-results', icon: BarChart3 },
    { label: 'Skill Gap Analysis', to: '/candidate/skill-gap', icon: GraduationCap },
    { label: 'My Applications', to: '/candidate/applications', icon: ClipboardList },
    { label: 'Notifications', to: '/candidate/notifications', icon: Bell },
    { label: 'Account Settings', to: '/candidate/settings', icon: Settings },
  ],
  recruiter: [
    { label: 'Dashboard', to: '/recruiter/dashboard', icon: LayoutDashboard },
    { label: 'Recruiter Profile', to: '/recruiter/profile', icon: Building2 },
    { label: 'Create Job', to: '/recruiter/jobs/new', icon: PlusCircle },
    { label: 'Manage Jobs', to: '/recruiter/jobs', icon: Briefcase },
    { label: 'View Applications', to: '/recruiter/applications', icon: ClipboardList },
    { label: 'AI-Ranked Candidates', to: '/recruiter/ranked-candidates', icon: Award },
    { label: 'Candidate Search', to: '/recruiter/candidates/search', icon: Search },
    { label: 'Interviews & Shortlist', to: '/recruiter/interviews', icon: CalendarCheck },
    { label: 'Recruitment Analytics', to: '/recruiter/analytics', icon: BarChart3 },
    { label: 'Notifications', to: '/recruiter/notifications', icon: Bell },
  ],
  admin: [
    { label: 'Admin Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'User Management', to: '/admin/users', icon: Users },
    { label: 'Candidate Management', to: '/admin/candidates', icon: User },
    { label: 'Recruiter Management', to: '/admin/recruiters', icon: Building2 },
    { label: 'Job Management', to: '/admin/jobs', icon: Briefcase },
    { label: 'Application Management', to: '/admin/applications', icon: ClipboardList },
    { label: 'Platform Analytics', to: '/admin/analytics', icon: BarChart3 },
    { label: 'Activity Monitoring', to: '/admin/activity', icon: Activity },
  ],
};

export default function PortalLayout({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = ROLE_NAV[user?.role] || [];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-300 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center text-white">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-white text-base">TalentMatch AI</span>
              <p className="text-[10px] uppercase tracking-wider text-indigo-400 font-semibold">
                {user?.role} Portal
              </p>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-full bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-300 font-bold text-sm">
              {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.full_name}</p>
              <p className="text-xs text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-rose-600/20 hover:text-rose-300 text-slate-300 text-sm font-medium transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">{title}</h1>
              {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              Fair AI Enabled
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
