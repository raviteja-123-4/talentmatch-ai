import React from 'react';
import { Link } from 'react-router-dom';
import { BrainCircuit, FileSearch, Sparkles, ShieldCheck, BarChart3, Users, ArrowRight, CheckCircle2 } from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';

export default function LandingPage() {
  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-medium">
                <Sparkles className="w-3.5 h-3.5" />
                Explainable AI Recruitment • TF-IDF & PyMuPDF Powered
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
                AI-Powered Recruitment &{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-300">
                  Talent Matching Platform
                </span>
              </h1>
              <p className="text-lg text-slate-300 max-w-2xl leading-relaxed">
                Parse PDF resumes automatically, compute transparent weighted job compatibility scores using Scikit-learn TF-IDF & Cosine Similarity, identify skill gaps, and empower human recruiters with bias-free candidate rankings.
              </p>
              <div className="flex flex-wrap gap-4 pt-2">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-lg shadow-indigo-600/30 transition"
                >
                  Create Free Account
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold border border-white/15 transition"
                >
                  Try Live Demo Portals
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-slate-800/80 backdrop-blur border border-slate-700 rounded-2xl p-6 shadow-2xl space-y-5">
                <div className="flex items-center justify-between border-b border-slate-700 pb-4">
                  <div className="flex items-center gap-2.5">
                    <BrainCircuit className="w-6 h-6 text-indigo-400" />
                    <div>
                      <p className="text-sm font-semibold text-white">Live Match Explainability</p>
                      <p className="text-xs text-slate-400">Weighted Scoring Model</p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-sm border border-emerald-500/30">
                    91.4% Match
                  </span>
                </div>

                {[
                  { label: 'Skills Overlap (50% weight)', val: '94%', w: '94%', color: 'bg-indigo-500' },
                  { label: 'Experience Fit (20% weight)', val: '100%', w: '100%', color: 'bg-emerald-500' },
                  { label: 'Education Fit (10% weight)', val: '100%', w: '100%', color: 'bg-cyan-500' },
                  { label: 'TF-IDF Similarity (20% weight)', val: '76%', w: '76%', color: 'bg-violet-500' },
                ].map((row) => (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">{row.label}</span>
                      <span className="font-semibold text-white">{row.val}</span>
                    </div>
                    <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                      <div className={`h-full ${row.color} rounded-full`} style={{ width: row.w }} />
                    </div>
                  </div>
                ))}

                <div className="pt-2 border-t border-slate-700 flex items-center gap-2 text-xs text-slate-400">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Demographic attributes excluded • Advisory human-in-the-loop</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Portals */}
      <section className="py-16 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-bold text-slate-900">Three Role-Based Intelligent Portals</h2>
            <p className="text-slate-600 mt-2">
              Unified Flask + MySQL architecture with strict JWT Role-Based Access Control (RBAC).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: 'Candidate Portal',
                icon: FileSearch,
                color: 'text-indigo-600 bg-indigo-50',
                points: [
                  'PDF Resume upload & PyMuPDF auto-extraction',
                  'Verify & edit extracted skills, education & experience',
                  'Personalized AI job recommendations & match breakdown',
                  'Actionable Skill Gap Analysis & application tracking',
                ],
              },
              {
                title: 'Recruiter Portal',
                icon: Users,
                color: 'text-emerald-600 bg-emerald-50',
                points: [
                  'Create & manage active/expiring job requisitions',
                  'AI-Ranked candidates with custom weight tuning',
                  'Side-by-side candidate profile & PDF resume preview',
                  'Shortlist, reject, interview scheduling & analytics',
                ],
              },
              {
                title: 'Admin Portal',
                icon: BarChart3,
                color: 'text-violet-600 bg-violet-50',
                points: [
                  'Full user, candidate & recruiter verification control',
                  'Cross-platform job & application oversight',
                  'Recharts supply/demand skill & funnel analytics',
                  'Real-time security audit & activity logs monitoring',
                ],
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="rounded-2xl border border-slate-200 p-6 bg-slate-50/50 hover:shadow-md transition">
                  <div className={`w-11 h-11 rounded-xl ${card.color} flex items-center justify-center mb-4`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-3">{card.title}</h3>
                  <ul className="space-y-2.5 text-sm text-slate-600">
                    {card.points.map((p) => (
                      <li key={p} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
