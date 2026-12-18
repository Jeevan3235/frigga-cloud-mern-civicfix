import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import api from '../services/api';

export default function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    const loadUnread = async () => {
      try {
        const { data } = await api.get('/notifications?limit=1');
        if (active) {
          setUnreadCount(data.unreadCount || 0);
        }
      } catch {
        // Ignore transient badge fetch errors
      }
    };
    loadUnread();
    const timer = setInterval(loadUnread, 15000);
    window.addEventListener('focus', loadUnread);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', loadUnread);
    };
  }, []);

  return (
    <Link
      to="/notifications"
      className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      aria-label="View notifications"
    >
      <Bell className="w-5 h-5" />
      {unreadCount > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </Link>
  );
}
