import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, RotateCcw, Trash2 } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import MapSelector from '../../components/MapSelector';
import ComplaintTimeline from '../../components/ComplaintTimeline';
import ConfirmationDialog from '../../components/ConfirmationDialog';
import Modal from '../../components/Modal';
import { formatDateTime } from '../../utils/constants';

export default function CitizenComplaintDetailPage() {
  const { id } = useParams();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/complaints/${id}`);
      setData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleWithdraw = async () => {
    setActionLoading(true);
    try {
      await api.delete(`/complaints/${id}`);
      toast.success('Complaint withdrawn successfully.');
      setConfirmWithdraw(false);
      await loadDetails();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReopenSubmit = async (e) => {
    e.preventDefault();
    if (reopenReason.trim().length < 10) {
      toast.error('Please enter at least 10 characters explaining why reopening is needed.');
      return;
    }
    setActionLoading(true);
    try {
      await api.patch(`/complaints/${id}`, {
        action: 'REOPEN',
        reopenReason: reopenReason.trim()
      });
      toast.success('Reopening request submitted to administrators.');
      setReopenOpen(false);
      setReopenReason('');
      await loadDetails();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading complaint details..." />;
  if (error) return <ErrorMessage message={error} onRetry={loadDetails} />;
  if (!data?.complaint) return null;

  const { complaint, workUpdates, timeline } = data;
  const canWithdraw = ['SUBMITTED', 'DUPLICATE_REVIEW', 'APPROVED'].includes(complaint.status);
  const canReopen = complaint.status === 'RESOLVED';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/citizen/complaints"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to My Complaints
        </Link>

        <div className="flex items-center gap-2">
          {canWithdraw && (
            <button
              type="button"
              onClick={() => setConfirmWithdraw(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-rose-300 text-rose-700 bg-rose-50 hover:bg-rose-100"
            >
              <Trash2 className="w-4 h-4" />
              Withdraw Complaint
            </button>
          )}
          {canReopen && (
            <button
              type="button"
              onClick={() => setReopenOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700"
            >
              <RotateCcw className="w-4 h-4" />
              Request Reopening
            </button>
          )}
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-2.5 py-1 rounded bg-slate-900 text-white text-xs font-mono">
            {complaint.complaintId}
          </span>
          <StatusBadge status={complaint.status} />
          <PriorityBadge priority={complaint.priority} />
        </div>

        <h1 className="text-2xl font-bold text-slate-900">{complaint.title}</h1>
        <p className="text-sm text-slate-700 leading-relaxed">{complaint.description}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
          <div>
            <span className="font-semibold text-slate-800 block">Category</span>
            {complaint.category}
          </div>
          <div>
            <span className="font-semibold text-slate-800 block">Location</span>
            {complaint.area}, {complaint.city}, {complaint.state}
          </div>
          <div>
            <span className="font-semibold text-slate-800 block">Submitted On</span>
            {formatDateTime(complaint.createdAt)}
          </div>
          <div>
            <span className="font-semibold text-slate-800 block">Assigned Team</span>
            {complaint.assignedTeamId?.name || 'Not assigned yet'}
          </div>
        </div>

        {complaint.rejectionReason && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-900">
            <strong>Rejection Reason:</strong> {complaint.rejectionReason}
          </div>
        )}
        {complaint.duplicateReason && (
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
            <strong>Duplicate Review Note:</strong> {complaint.duplicateReason}
          </div>
        )}
        {complaint.reopenReason && (
          <div className="p-3.5 rounded-lg bg-yellow-50 border border-yellow-200 text-sm text-yellow-900">
            <strong>Reopen Request Reason:</strong> {complaint.reopenReason}
          </div>
        )}
      </section>

      {complaint.location?.latitude != null && complaint.location?.longitude != null && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-600" />
            Reported Map Coordinates ({complaint.location.latitude}, {complaint.location.longitude})
          </h2>
          <MapSelector
            latitude={complaint.location.latitude}
            longitude={complaint.location.longitude}
            readOnly
            height="h-60"
          />
        </section>
      )}

      <ComplaintTimeline complaint={complaint} workUpdates={workUpdates} timeline={timeline} />

      <ConfirmationDialog
        isOpen={confirmWithdraw}
        onClose={() => setConfirmWithdraw(false)}
        onConfirm={handleWithdraw}
        title="Withdraw Complaint?"
        message="Withdrawing marks this complaint as WITHDRAWN while preserving audit records. This cannot be undone."
        confirmLabel="Withdraw"
        confirmVariant="danger"
        loading={actionLoading}
      />

      <Modal
        isOpen={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title="Request Complaint Reopening"
      >
        <form onSubmit={handleReopenSubmit} className="space-y-4">
          <p className="text-sm text-slate-600">
            Explain why the resolved issue requires additional attention. An administrator will
            review your request.
          </p>
          <textarea
            rows={4}
            value={reopenReason}
            onChange={(e) => setReopenReason(e.target.value)}
            placeholder="Describe the remaining or recurring issue..."
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            required
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReopenOpen(false)}
              className="px-4 py-2 text-sm rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700"
            >
              {actionLoading ? 'Submitting...' : 'Submit Reopen Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
