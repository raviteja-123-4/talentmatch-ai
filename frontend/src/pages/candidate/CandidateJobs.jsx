import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Briefcase, DollarSign, CheckCircle2, AlertCircle } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function CandidateJobs() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchJobs = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/candidate/jobs', { params: { q, location } });
      setItems(res.data);
    } catch (err) {
      setError(err.userMessage || err.response?.data?.error || 'Failed to load jobs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  return (
    <PortalLayout title="Explore Jobs" subtitle="Browse active positions with real-time AI compatibility scores">
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-3">
          <div className="flex-1 min-w-[220px] relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search title, skill, or company..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location (e.g., Bengaluru, Remote)..."
            className="w-56 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <button onClick={fetchJobs} className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">
            Filter Jobs
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-500">Computing AI compatibility for active jobs...</div>
        ) : error ? (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-rose-700 text-sm flex items-center justify-between gap-4">
            <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" /> {error}</span>
            <button onClick={fetchJobs} className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold">Retry</button>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500">
            No matching active jobs found.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {items.map(({ job, match, already_applied, application_status }) => (
              <div key={job.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900 text-base">{job.title}</h3>
                      <p className="text-xs text-slate-500 font-medium">{job.company_name}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                      {match.overall_score}% Match
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {job.location}</span>
                    <span className="inline-flex items-center gap-1"><Briefcase className="w-3.5 h-3.5" /> {job.min_experience_years}-{job.max_experience_years} yrs</span>
                    {job.salary_range && <span className="inline-flex items-center gap-1"><DollarSign className="w-3.5 h-3.5" /> {job.salary_range}</span>}
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2">{job.description}</p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(job.required_skills || []).slice(0, 6).map((js) => (
                      <span key={js.id} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium">
                        {js.skill_name}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  {already_applied ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 capitalize">
                      <CheckCircle2 className="w-4 h-4" /> Applied ({application_status.replace('_', ' ')})
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">{match.matching_skills?.length || 0} skills matched</span>
                  )}
                  <Link
                    to={`/candidate/jobs/${job.id}`}
                    className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-indigo-600 text-white text-xs font-semibold transition"
                  >
                    View & Match Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
