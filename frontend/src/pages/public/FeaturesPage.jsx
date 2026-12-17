import React from 'react';
import { FileText, Target, TrendingUp, Lock, Award, Bell } from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';

export default function FeaturesPage() {
  const features = [
    { icon: FileText, title: 'PyMuPDF Resume Parsing', desc: 'Upload real PDF resumes. Automatically extracts email, phone, skills, education degree, and years of experience with manual candidate verification.' },
    { icon: Target, title: 'Weighted AI Job Matching', desc: 'Configurable scoring weights (50% Skills, 20% Experience, 10% Education, 20% TF-IDF Cosine Similarity) normalized strictly without random values.' },
    { icon: TrendingUp, title: 'Skill Gap Analysis', desc: 'Identifies exact missing skills relative to target roles and displays curated learning topics—never claiming mastery without evidence.' },
    { icon: Award, title: 'AI Candidate Ranking', desc: 'Recruiters compare all applicants per role with dynamic weight sliders, transparent score explanations, and instant shortlist/reject workflows.' },
    { icon: Lock, title: 'JWT & Role-Based Security', desc: 'Werkzeug salted password hashing and Flask-JWT-Extended role guards enforce strict isolation across Candidate, Recruiter, and Admin portals.' },
    { icon: Bell, title: 'Notifications & Audit Trail', desc: 'Real-time notifications on applications and interviews, paired with Admin platform analytics and MySQL activity monitoring logs.' },
  ];

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 py-14 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900">Platform Features</h1>
          <p className="text-slate-600">Every module operates on live MySQL records and real Scikit-learn & PyMuPDF inference.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 hover:shadow-md transition">
                <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">{f.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </PublicLayout>
  );
}
