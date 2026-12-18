import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { extractErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import EmptyState from '../../components/EmptyState';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import { resolveImageUrl } from '../../utils/constants';

export default function VerificationQueuePage() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/complaints?status=AWAITING_VERIFICATION&limit=50');
      setComplaints(data.complaints || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Completion Verification Queue</h1>
        <p className="text-sm text-slate-600">
          Examine before-and-after photographs before marking complaints as RESOLVED.
        </p>
      </div>

      {loading && <LoadingSpinner label="Loading awaiting verifications..." />}
      {!loading && error && <ErrorMessage message={error} onRetry={load} />}
      {!loading && !error && complaints.length === 0 && (
        <EmptyState
          title="No completions awaiting verification"
          description="Submitted maintenance completions will appear here for inspection."
        />
      )}

      {!loading && !error && complaints.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {complaints.map((c) => (
            <div
              key={c._id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-900 text-white">
                    {c.complaintId}
                  </span>
                  <StatusBadge status={c.status} />
                  <PriorityBadge priority={c.priority} />
                </div>
                <span className="text-xs text-slate-500">{c.area}</span>
              </div>

              <h2 className="text-base font-bold text-slate-900">{c.title}</h2>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 mb-1">Before</p>
                  <img
                    src={resolveImageUrl(c.beforeImage)}
                    alt="Before"
                    className="w-full h-32 object-cover rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 mb-1">After</p>
                  {c.latestAfterImage?.url ? (
                    <img
                      src={resolveImageUrl(c.latestAfterImage)}
                      alt="After"
                      className="w-full h-32 object-cover rounded-lg border border-slate-200"
                    />
                  ) : (
                    <div className="w-full h-32 rounded-lg bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                      Pending image
                    </div>
                  )}
                </div>
              </div>

              <Link
                to={`/admin/complaints/${c._id}`}
                className="inline-flex items-center justify-center w-full py-2 rounded-lg bg-purple-600 text-white text-sm font-semibold hover:bg-purple-700"
              >
                Inspect Evidence & Verify
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
