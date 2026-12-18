import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, MapPin, ShieldCheck, UserPlus, XCircle } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import MapSelector from '../../components/MapSelector';
import ComplaintTimeline from '../../components/ComplaintTimeline';
import ImageAuthenticityBadge from '../../components/ImageAuthenticityBadge';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  formatDateTime
} from '../../utils/constants';

export default function AdminComplaintDetailPage() {
  const { id } = useParams();
  const toast = useToast();

  const [detail, setDetail] = useState(null);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Review state
  const [reviewCategory, setReviewCategory] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [duplicateReason, setDuplicateReason] = useState('');

  // Assignment state
  const [teamId, setTeamId] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [assignNotes, setAssignNotes] = useState('');

  // Verification state
  const [verifyRemarks, setVerifyRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [compRes, teamsRes] = await Promise.all([
        api.get(`/complaints/${id}`),
        api.get('/admin/teams')
      ]);
      setDetail(compRes.data);
      setReviewCategory(compRes.data.complaint.category);
      setPriority(compRes.data.complaint.priority || 'MEDIUM');
      const activeTeams = (teamsRes.data.teams || []).filter((t) => t.isActive);
      setTeams(activeTeams);
      if (activeTeams.length > 0) {
        setTeamId(compRes.data.complaint.assignedTeamId?._id || activeTeams[0].id);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleReview = async (decision) => {
    setSubmitting(true);
    try {
      const payload = { decision, category: reviewCategory };
      if (decision === 'REJECT' || decision === 'REJECT_REOPEN') {
        payload.rejectionReason = rejectionReason;
      }
      if (decision === 'DUPLICATE') {
        payload.duplicateReason = duplicateReason;
      }
      await api.patch(`/admin/complaints/${id}/review`, payload);
      toast.success(`Review action (${decision}) completed.`);
      setRejectionReason('');
      setDuplicateReason('');
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post(`/admin/complaints/${id}/assign`, {
        teamId,
        priority,
        notes: assignNotes
      });
      toast.success('Maintenance team assigned successfully.');
      setAssignNotes('');
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (decision) => {
    setSubmitting(true);
    try {
      await api.patch(`/admin/complaints/${id}/verify`, {
        decision,
        remarks: verifyRemarks
      });
      toast.success(
        decision === 'APPROVE'
          ? 'Completion verified! Complaint marked RESOLVED.'
          : 'Revision requested from maintenance team.'
      );
      setVerifyRemarks('');
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading complaint review workspace..." />;
  if (error) return <ErrorMessage message={error} onRetry={loadData} />;
  if (!detail?.complaint) return null;

  const { complaint, workUpdates, timeline } = detail;
  const canReview = ['SUBMITTED', 'DUPLICATE_REVIEW'].includes(complaint.status);
  const canReviewReopen = complaint.status === 'REOPEN_REQUESTED';
  const canAssign = ['APPROVED', 'ASSIGNED'].includes(complaint.status);
  const canVerify = complaint.status === 'AWAITING_VERIFICATION';

  return (
    <div className="space-y-6">
      <Link
        to="/admin/complaints"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to All Complaints
      </Link>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-2.5 py-1 rounded bg-slate-900 text-white text-xs font-mono">
            {complaint.complaintId}
          </span>
          <StatusBadge status={complaint.status} />
          <PriorityBadge priority={complaint.priority} />
        </div>

        <h1 className="text-2xl font-bold text-slate-900">{complaint.title}</h1>
        <p className="text-sm text-slate-700">{complaint.description}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
          <div>
            <span className="font-semibold text-slate-800 block">Citizen</span>
            {complaint.citizenId?.name} ({complaint.citizenId?.area})
          </div>
          <div>
            <span className="font-semibold text-slate-800 block">Category</span>
            {complaint.category}
          </div>
          <div>
            <span className="font-semibold text-slate-800 block">Location</span>
            {complaint.area}, {complaint.city}, {complaint.state}
          </div>
          <div>
            <span className="font-semibold text-slate-800 block">Submitted</span>
            {formatDateTime(complaint.createdAt)}
          </div>
        </div>

        {(complaint.beforeImage?.authenticity || complaint.latestAfterImage?.authenticity) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            <ImageAuthenticityBadge
              authenticity={complaint.beforeImage?.authenticity}
              label="Citizen Photo Authenticity"
            />
            <ImageAuthenticityBadge
              authenticity={complaint.latestAfterImage?.authenticity}
              label="Completion Photo Authenticity"
            />
          </div>
        )}
      </section>

      {/* Step 2: Admin Review Panel */}
      {canReview && (
        <section className="bg-white border-2 border-blue-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-600" />
            Admin Complaint Review
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Verify / Adjust Category
            </label>
            <select
              value={reviewCategory}
              onChange={(e) => setReviewCategory(e.target.value)}
              className="w-full sm:w-80 px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Rejection Reason (required if rejecting)
              </label>
              <input
                type="text"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g., Insufficient evidence or outside municipal scope"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Duplicate Note (required if flagging duplicate)
              </label>
              <input
                type="text"
                value={duplicateReason}
                onChange={(e) => setDuplicateReason(e.target.value)}
                placeholder="e.g., Same pothole reported under CFX-2026-..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleReview('APPROVE')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              Approve Complaint
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleReview('DUPLICATE')}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
            >
              Flag for Duplicate Review
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleReview('REJECT')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <XCircle className="w-4 h-4" />
              Reject with Reason
            </button>
          </div>
        </section>
      )}

      {/* Reopen Request Review */}
      {canReviewReopen && (
        <section className="bg-amber-50 border-2 border-amber-300 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold text-amber-900">Citizen Reopen Request Pending</h2>
          <p className="text-sm text-amber-900">
            <strong>Reason:</strong> {complaint.reopenReason}
          </p>
          <input
            type="text"
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Reason (required only if declining reopen request)"
            className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg bg-white"
          />
          <div className="flex gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleReview('APPROVE_REOPEN')}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
            >
              Approve Reopen (Return to Queue)
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleReview('REJECT_REOPEN')}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700"
            >
              Decline Reopen
            </button>
          </div>
        </section>
      )}

      {/* Step 3: Team Assignment Panel */}
      {canAssign && (
        <section className="bg-white border-2 border-indigo-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-indigo-600" />
            {complaint.status === 'ASSIGNED' ? 'Reassign Maintenance Team' : 'Assign Maintenance Team'}
          </h2>

          {teams.length === 0 ? (
            <p className="text-sm text-rose-600">
              No active maintenance teams in {complaint.city}. Create one under Team Management.
            </p>
          ) : (
            <form onSubmit={handleAssign} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Maintenance Team Member
                </label>
                <select
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.specialization || 'General'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Priority Level
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  {COMPLAINT_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assignment Notes
                </label>
                <input
                  type="text"
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Optional dispatch instructions"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="md:col-span-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? 'Assigning...' : 'Confirm Team Assignment'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Step 6: Completion Verification Panel */}
      {canVerify && (
        <section className="bg-purple-50 border-2 border-purple-300 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold text-purple-950">
            Verify Maintenance Completion Evidence
          </h2>
          <p className="text-sm text-purple-900">
            Inspect the before-and-after photographs below before marking this complaint as
            RESOLVED. If proof is insufficient, request revisions with clear remarks.
          </p>

          <textarea
            rows={3}
            value={verifyRemarks}
            onChange={(e) => setVerifyRemarks(e.target.value)}
            placeholder="Verification remarks (required when requesting additional work)..."
            className="w-full px-3.5 py-2 text-sm border border-purple-300 rounded-lg bg-white"
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleVerify('APPROVE')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              Verify & Mark RESOLVED
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleVerify('REJECT')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50"
            >
              <XCircle className="w-4 h-4" />
              Request Revision
            </button>
          </div>
        </section>
      )}

      {complaint.location?.latitude != null && complaint.location?.longitude != null && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-600" />
            Problem Location ({complaint.location.latitude}, {complaint.location.longitude})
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
    </div>
  );
}
