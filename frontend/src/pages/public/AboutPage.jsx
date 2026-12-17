import React from 'react';
import { Database, Cpu, ShieldCheck, Layers } from 'lucide-react';
import PublicLayout from '../../components/PublicLayout';

export default function AboutPage() {
  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-4 py-14 space-y-10">
        <div className="space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">B.Tech CSE Final Year Project</span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900">About TalentMatch AI</h1>
          <p className="text-slate-600 text-lg leading-relaxed">
            TalentMatch AI bridges candidates and engineering teams using transparent Natural Language Processing (NLP), deterministic skill taxonomy graphs, and ethical, explainable machine learning.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <Cpu className="w-7 h-7 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">AI / ML Engine Architecture</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Our dedicated <code className="px-1.5 py-0.5 bg-slate-100 rounded">ai_engine</code> Python module combines <strong>PyMuPDF (fitz)</strong> for PDF parsing, regex contact/experience extraction, and <strong>Scikit-learn TF-IDF Vectorizer + Cosine Similarity</strong> for semantic resume-to-job matching.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <Database className="w-7 h-7 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900">13-Table Normalized MySQL Database</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Designed in 3NF with foreign keys and unique constraints across users, candidate/recruiter profiles, resumes, skills, jobs, applications, explainable matching results, interview records, notifications, and activity audit logs.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <ShieldCheck className="w-7 h-7 text-violet-600" />
            <h2 className="text-lg font-bold text-slate-900">Fairness & Responsible AI</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Protected attributes (gender, religion, caste, age, marital status, photographs) are strictly excluded from vectorization and scoring. AI scores serve purely as transparent decision-support for human recruiters—never automated rejections.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <Layers className="w-7 h-7 text-sky-600" />
            <h2 className="text-lg font-bold text-slate-900">Production Full-Stack Stack</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Frontend built with <strong>React 19, Vite, Tailwind CSS, Axios, Lucide React & Recharts</strong>; Backend built with <strong>Python Flask, SQLAlchemy, Werkzeug Security & Flask-JWT-Extended</strong>.
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
