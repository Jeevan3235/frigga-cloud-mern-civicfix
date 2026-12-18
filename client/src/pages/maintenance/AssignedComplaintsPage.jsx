import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import EmptyState from '../../components/EmptyState';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import { formatDateTime, resolveImageUrl } from '../../utils/constants';

export default function AssignedComplaintsPage() {
  const toast = useToast();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/maintenance/assignments');
      setAssignments(
        (data.assignments || []).filter((a) => !['COMPLETED', 'REASSIGNED'].includes(a.status))
      );
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAccept = async (assignmentId) => {
    setBusyId(assignmentId);
    try {
      await api.post(`/maintenance/assignments/${assignmentId}/accept`);
      toast.success('Work order accepted! Status is now IN_PROGRESS.');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Assigned Complaints</h1>
        <p className="text-sm text-slate-600">
          Accept new assignments, post field progress, and submit completion evidence.
        </p>
      </div>

      {loading && <LoadingSpinner label="Loading assigned complaints..." />}
      {!loading && error && <ErrorMessage message={error} onRetry={load} />}
      {!loading && !error && assignments.length === 0 && (
        <EmptyState
          title="No active assignments"
          description="You currently have no pending or in-progress maintenance tasks."
        />
      )}

      {!loading && !error && assignments.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {assignments.map((a) => {
            const c = a.complaintId;
            return (
              <div
                key={a._id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                {c?.beforeImage?.url && (
                  <img
                    src={resolveImageUrl(c.beforeImage)}
                    alt={c.title}
                    className="w-full h-40 object-cover bg-slate-100"
                  />
                )}
                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 text-white">
                      {c?.complaintId}
                    </span>
                    <StatusBadge status={c?.status || a.status} />
                    <PriorityBadge priority={a.priority} />
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-slate-900">{c?.title}</h2>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{c?.description}</p>
                  </div>

                  <div className="text-xs text-slate-500 space-y-1 mt-auto pt-2 border-t border-slate-100">
                    <p>
                      Location: {c?.area}, {c?.city}
                    </p>
                    <p>Assigned: {formatDateTime(a.assignedAt)}</p>
                    {a.notes && <p className="text-slate-700">Admin Notes: {a.notes}</p>}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {a.status === 'ASSIGNED' && (
                      <button
                        type="button"
                        disabled={busyId === a._id}
                        onClick={() => handleAccept(a._id)}
                        className="flex-1 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
                      >
                        {busyId === a._id ? 'Accepting...' : 'Accept Work'}
                      </button>
                    )}
                    <Link
                      to={`/maintenance/complaints/${c?._id}`}
                      className="flex-1 py-2 text-center rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                    >
                      Open & Update
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
