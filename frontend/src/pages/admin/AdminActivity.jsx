import React, { useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function AdminActivity() {
  const [logs, setLogs] = useState([]);

  const load = () => api.get('/admin/activity').then((res) => setLogs(res.data));

  useEffect(() => {
    load();
  }, []);

  return (
    <PortalLayout title="Activity Monitoring" subtitle="Immutable audit trail of system actions stored in MySQL">
      <div className="space-y-4">
        <div className="flex justify-end">
          <button onClick={load} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Logs
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{new Date(l.created_at).toLocaleString()}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{l.user_name} ({l.user_role})</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">
                      <Activity className="w-3 h-3" /> {l.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{l.details}</td>
                  <td className="px-4 py-3 font-mono text-slate-400">{l.ip_address || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PortalLayout>
  );
}
