import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, User, FileText } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function RecruiterCandidateSearch() {
  const [candidates, setCandidates] = useState([]);
  const [q, setQ] = useState('');
  const [skill, setSkill] = useState('');
  const [minExp, setMinExp] = useState('');

  const search = async () => {
    const res = await api.get('/recruiter/candidates/search', {
      params: {
        ...(q ? { q } : {}),
        ...(skill ? { skill } : {}),
        ...(minExp ? { min_experience: minExp } : {}),
      },
    });
    setCandidates(res.data);
  };

  useEffect(() => {
    search();
  }, []);

  return (
    <PortalLayout title="Candidate Search" subtitle="Search talent pool by skill, experience, and domain">
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3 shadow-sm">
          <div className="flex-1 min-w-[200px] relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, headline, role..." className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <input value={skill} onChange={(e) => setSkill(e.target.value)} placeholder="Skill (e.g. Python, React)" className="w-44 px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          <input type="number" min="0" step="0.5" value={minExp} onChange={(e) => setMinExp(e.target.value)} placeholder="Min Exp (yrs)" className="w-36 px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          <button onClick={search} className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">
            Search
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {candidates.map((c) => (
            <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div>
                <h3 className="font-bold text-slate-900">{c.full_name}</h3>
                <p className="text-xs text-slate-500">{c.headline} • {c.location}</p>
                <p className="text-xs font-medium text-indigo-600 mt-1">
                  {c.years_experience} yrs exp • {c.education_level}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(c.skills || []).slice(0, 8).map((s) => (
                  <span key={s.id} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium">
                    {s.skill_name}
                  </span>
                ))}
              </div>
              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Link to={`/recruiter/candidates/${c.id}`} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600">
                  <User className="w-3.5 h-3.5" /> Full Profile
                </Link>
                <Link to={`/recruiter/candidates/${c.id}/resume`} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50">
                  <FileText className="w-3.5 h-3.5" /> Resume PDF
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </PortalLayout>
  );
}
