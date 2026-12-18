import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import EmptyState from '../components/EmptyState';
import { formatDateTime } from '../utils/constants';

export default function NotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/notifications?limit=50');
      setNotifications(data.notifications || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const detailPrefix =
    user?.role === 'ADMIN'
      ? '/admin/complaints'
      : user?.role === 'MAINTENANCE'
      ? '/maintenance/complaints'
      : '/citizen/complaints';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-600">
            Real-time updates on complaint review, assignment, progress, and verification.
          </p>
        </div>
        {notifications.some((n) => !n.isRead) && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50"
          >
            <CheckCheck className="w-4 h-4" />
            Mark All Read
          </button>
        )}
      </div>

      {loading && <LoadingSpinner label="Loading notifications..." />}
      {!loading && error && <ErrorMessage message={error} onRetry={loadNotifications} />}
      {!loading && !error && notifications.length === 0 && (
        <EmptyState
          title="No notifications yet"
          description="Updates will appear here whenever complaint statuses change."
        />
      )}

      {!loading && !error && notifications.length > 0 && (
        <div className="space-y-3">
          {notifications.map((item) => (
            <div
              key={item._id}
              className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                item.isRead
                  ? 'bg-white border-slate-200'
                  : 'bg-blue-50/70 border-blue-200'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    item.isRead ? 'bg-slate-100 text-slate-500' : 'bg-blue-100 text-blue-700'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">{item.message}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {formatDateTime(item.createdAt)} • {item.type.replaceAll('_', ' ')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.complaintId?._id && (
                  <Link
                    to={`${detailPrefix}/${item.complaintId._id}`}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                  >
                    View Complaint
                  </Link>
                )}
                {!item.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(item._id)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
