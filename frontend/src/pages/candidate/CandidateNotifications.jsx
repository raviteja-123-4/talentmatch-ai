import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function CandidateNotifications() {
  const [notifs, setNotifs] = useState([]);

  const load = () => api.get('/candidate/notifications').then((res) => setNotifs(res.data));

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id) => {
    await api.put(`/candidate/notifications/${id}/read`);
    load();
  };

  const markAll = async () => {
    await api.put('/candidate/notifications/read-all');
    load();
  };

  return (
    <PortalLayout title="Notifications" subtitle="Real-time alerts from recruiters and AI matching engine">
      <div className="space-y-4">
        <div className="flex justify-end">
          <button onClick={markAll} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800">
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        </div>
        <div className="space-y-3">
          {notifs.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400 text-sm">No notifications.</div>
          ) : (
            notifs.map((n) => (
              <div key={n.id} className={`p-4 rounded-xl border flex items-start justify-between gap-4 ${n.is_read ? 'bg-white border-slate-200' : 'bg-indigo-50/70 border-indigo-200'}`}>
                <div className="flex items-start gap-3">
                  <Bell className={`w-5 h-5 mt-0.5 ${n.is_read ? 'text-slate-400' : 'text-indigo-600'}`} />
                  <div>
                    <p className="font-bold text-sm text-slate-900">{n.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                    <p className="text-[11px] text-slate-400 mt-1">{new Date(n.created_at).toLocaleString()}</p>
                  </div>
                </div>
                {!n.is_read && (
                  <button onClick={() => markRead(n.id)} className="text-xs font-semibold text-indigo-600 hover:underline shrink-0">
                    Mark Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </PortalLayout>
  );
}
