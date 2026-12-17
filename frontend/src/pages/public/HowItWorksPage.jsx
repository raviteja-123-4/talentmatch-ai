import React from 'react';
import { Upload, Cpu, CheckSquare, Calendar } from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';

export default function HowItWorksPage() {
  const steps = [
    { step: '01', icon: Upload, title: 'Upload & Verify Resume', desc: 'Candidates upload their PDF resume. PyMuPDF extracts text, contact info, skills, education, and experience, letting the candidate review and verify before matching.' },
    { step: '02', icon: Cpu, title: 'TF-IDF & Weighted Matching', desc: 'Our ai_engine vectorizes sanitized resume and job descriptions using Scikit-learn TF-IDF, computes cosine similarity, and merges skill, experience, and education metrics.' },
    { step: '03', icon: CheckSquare, title: 'Transparent Rankings & Skill Gaps', desc: 'Candidates see ranked active jobs plus missing-skill learning guides. Recruiters inspect ranked applicants with adjustable scoring weights.' },
    { step: '04', icon: Calendar, title: 'Human Review & Interviews', desc: 'Recruiters manually review candidate profiles and PDFs, shortlist qualified talent, schedule interviews, and notify candidates seamlessly.' },
  ];

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-4 py-14 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900">How TalentMatch AI Works</h1>
          <p className="text-slate-600">End-to-end automated pipeline from PDF parsing to explainable hiring decisions.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.step} className="bg-white rounded-2xl border border-slate-200 p-6 flex gap-4">
                <div className="shrink-0">
                  <span className="inline-flex w-10 h-10 rounded-xl bg-indigo-600 text-white font-bold text-sm items-center justify-center">
                    {s.step}
                  </span>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-indigo-600" />
                    <h3 className="text-lg font-bold text-slate-900">{s.title}</h3>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{s.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </PublicLayout>
  );
}
