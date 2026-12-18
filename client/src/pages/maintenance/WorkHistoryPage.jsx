import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { extractErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import EmptyState from '../../components/EmptyState';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import { formatDateTime } from '../../utils/constants';

export default function WorkHistoryPage() {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/maintenance/assignments');
        setAssignments(
          (data.assignments || []).filter(
            (a) => a.status === 'COMPLETED' || a.complaintId?.status === 'AWAITING_VERIFICATION'
          )
        );
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Work History</h1>
        <p className="text-sm text-slate-600">
          Review submitted completions and administrator-verified resolutions.
        </p>
      </div>

      {loading && <LoadingSpinner label="Loading work history..." />}
      {!loading && error && <ErrorMessage message={error} />}
      {!loading && !error && assignments.length === 0 && (
        <EmptyState
          title="No completed work history yet"
          description="Assignments submitted for verification or marked resolved will appear here."
        />
      )}

      {!loading && !error && assignments.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Complaint</th>
                  <th className="px-4 py-3">Area</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned On</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((a) => (
                  <tr key={a._id}>
                    <td className="px-4 py-3 font-mono text-xs">{a.complaintId?.complaintId}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {a.complaintId?.title}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{a.complaintId?.area}</td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={a.priority} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={a.complaintId?.status || a.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(a.assignedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/maintenance/complaints/${a.complaintId?._id}`}
                        className="text-xs font-semibold text-blue-600 hover:underline"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
