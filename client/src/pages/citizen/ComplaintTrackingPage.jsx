import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { extractErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import EmptyState from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';

const WORKFLOW_STEPS = [
  'SUBMITTED',
  'APPROVED',
  'ASSIGNED',
  'IN_PROGRESS',
  'AWAITING_VERIFICATION',
  'RESOLVED'
];

function getStepIndex(status) {
  if (status === 'REVISION_REQUIRED') return 3;
  if (status === 'REOPEN_REQUESTED') return 4;
  return WORKFLOW_STEPS.indexOf(status);
}

export default function ComplaintTrackingPage() {
  const [complaints, setComplaints] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/complaints/my?limit=25');
        const list = data.complaints || [];
        setComplaints(list);
        if (list.length > 0) {
          setSelectedId(list[0]._id);
        }
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    const loadDetail = async () => {
      try {
        const { data } = await api.get(`/complaints/${selectedId}`);
        setDetail(data);
      } catch (err) {
        setError(extractErrorMessage(err));
      }
    };
    loadDetail();
  }, [selectedId]);

  if (loading) return <LoadingSpinner label="Loading complaint tracker..." />;
  if (error) return <ErrorMessage message={error} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Complaint Progress Tracker</h1>
        <p className="text-sm text-slate-600">
          Select a complaint to inspect its real-time workflow stage and verification status.
        </p>
      </div>

      {complaints.length === 0 ? (
        <EmptyState
          title="No complaints to track"
          description="Submit a complaint first to track its step-by-step lifecycle."
        />
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <label htmlFor="trackSelect" className="block text-sm font-medium text-slate-700 mb-2">
              Select Complaint
            </label>
            <select
              id="trackSelect"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            >
              {complaints.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.complaintId} — {c.title} ({c.status})
                </option>
              ))}
            </select>
          </div>

          {detail?.complaint && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-mono text-slate-500">{detail.complaint.complaintId}</p>
                  <h2 className="text-lg font-bold text-slate-900">{detail.complaint.title}</h2>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={detail.complaint.status} />
                  <Link
                    to={`/citizen/complaints/${detail.complaint._id}`}
                    className="text-sm font-semibold text-blue-600 hover:underline"
                  >
                    Full Details &rarr;
                  </Link>
                </div>
              </div>

              {['REJECTED', 'WITHDRAWN', 'DUPLICATE_REVIEW'].includes(detail.complaint.status) ? (
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-700">
                  Current status: <strong>{detail.complaint.status.replaceAll('_', ' ')}</strong>
                  {detail.complaint.rejectionReason && ` — ${detail.complaint.rejectionReason}`}
                  {detail.complaint.duplicateReason && ` — ${detail.complaint.duplicateReason}`}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {WORKFLOW_STEPS.map((step, idx) => {
                    const currentIdx = getStepIndex(detail.complaint.status);
                    const reached = currentIdx >= idx;
                    return (
                      <div
                        key={step}
                        className={`p-3 rounded-lg border text-center ${
                          reached
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        <p className="text-[11px] font-bold">Step {idx + 1}</p>
                        <p className="text-xs font-medium mt-1">{step.replaceAll('_', ' ')}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
