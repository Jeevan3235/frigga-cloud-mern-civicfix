import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Wrench } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import EmptyState from '../../components/EmptyState';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import { formatDateTime } from '../../utils/constants';

export default function MaintenanceDashboard() {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/maintenance/assignments');
      setAssignments(data.assignments || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const newCount = assignments.filter((a) => a.status === 'ASSIGNED').length;
  const inProgressCount = assignments.filter((a) => a.status === 'IN_PROGRESS').length;
  const revisionCount = assignments.filter((a) => a.status === 'REVISION_REQUIRED').length;
  const completedCount = assignments.filter((a) => a.status === 'COMPLETED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Maintenance Dashboard — {user?.name}
          </h1>
          <p className="text-sm text-slate-600">
            {user?.specialization || 'Field Maintenance'} • {user?.city}
          </p>
        </div>
        <Link
          to="/maintenance/assignments"
          className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
        >
          View Active Queue
        </Link>
      </div>

      {loading && <LoadingSpinner label="Loading your assignments..." />}
      {!loading && error && <ErrorMessage message={error} onRetry={load} />}

      {!loading && !error && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">New Assigned</p>
                <p className="text-2xl font-bold text-slate-900">{newCount}</p>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
                <Wrench className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">In Progress</p>
                <p className="text-2xl font-bold text-slate-900">{inProgressCount}</p>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-orange-50 text-orange-600">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Revision Required</p>
                <p className="text-2xl font-bold text-slate-900">{revisionCount}</p>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Verified Completed</p>
                <p className="text-2xl font-bold text-slate-900">{completedCount}</p>
              </div>
            </div>
          </div>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">Active Work Orders</h2>
            {assignments.filter((a) => !['COMPLETED', 'REASSIGNED'].includes(a.status)).length ===
            0 ? (
              <EmptyState
                title="No active work orders"
                description="Assigned complaints from your jurisdiction administrator will appear here."
              />
            ) : (
              <div className="space-y-3">
                {assignments
                  .filter((a) => !['COMPLETED', 'REASSIGNED'].includes(a.status))
                  .map((a) => (
                    <div
                      key={a._id}
                      className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 text-white">
                            {a.complaintId?.complaintId}
                          </span>
                          <StatusBadge status={a.complaintId?.status || a.status} />
                          <PriorityBadge priority={a.priority} />
                        </div>
                        <h3 className="text-base font-semibold text-slate-900">
                          {a.complaintId?.title}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {a.complaintId?.area}, {a.complaintId?.city} • Assigned{' '}
                          {formatDateTime(a.assignedAt)}
                        </p>
                      </div>

                      <Link
                        to={`/maintenance/complaints/${a.complaintId?._id}`}
                        className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 shrink-0 text-center"
                      >
                        Open Work Order
                      </Link>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
