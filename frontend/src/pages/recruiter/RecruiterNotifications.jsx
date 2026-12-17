import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import PortalLayout from '../../components/PortalLayout';
import api from '../../api/client';

export default function RecruiterNotifications() {
  const [notifs, setNotifs] = useState([]);
  const [msg, setMsg] = useState('');

  const load = () => api.get('/recruiter/notifications').then((res) => setNotifs(res.data));

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id) => {
    await api.put(`/recruiter/notifications/${id}/read`);
    load();
  };

  const markAllRead = async () => {
    const res = await api.put('/recruiter/notifications/read-all');
    setMsg(res.data.message || 'All notifications marked as read.');
    load();
  };

  const unreadCount = notifs.filter((n) => !n.is_read).length;

  return (
    <PortalLayout title="Recruiter Notifications" subtitle="Real-time alerts when candidates apply or AI rankings update">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {unreadCount} unread of {notifs.length} notifications
          </span>
          <button
            onClick={markAllRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40"
          >
            <CheckCheck className="w-4 h-4" /> Mark All Read
          </button>
        </div>

        {msg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
            {msg}
          </div>
        )}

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
