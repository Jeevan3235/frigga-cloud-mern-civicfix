import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, MapPin, Wrench } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import MapSelector from '../../components/MapSelector';
import ImageUploader from '../../components/ImageUploader';
import ComplaintTimeline from '../../components/ComplaintTimeline';
import { formatDateTime } from '../../utils/constants';

export default function MaintenanceComplaintDetailPage() {
  const { id } = useParams();
  const toast = useToast();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Progress update form
  const [progressText, setProgressText] = useState('');
  const [progressImages, setProgressImages] = useState([]);

  // Completion submission form
  const [completionNotes, setCompletionNotes] = useState('');
  const [afterImage, setAfterImage] = useState(null);

  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/complaints/${id}`);
      setDetail(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentAssignment = detail?.assignments?.find(
    (a) => a._id === detail?.complaint?.currentAssignmentId
  ) || detail?.assignments?.[0];

  const handleAccept = async () => {
    if (!currentAssignment) return;
    setSubmitting(true);
    try {
      await api.post(`/maintenance/assignments/${currentAssignment._id}/accept`);
      toast.success('Assignment accepted. Status is now IN_PROGRESS.');
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleProgressSubmit = async (e) => {
    e.preventDefault();
    if (!currentAssignment) return;
    if (progressText.trim().length < 5) {
      toast.error('Please enter at least 5 characters for progress description.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('assignmentId', currentAssignment._id);
      formData.append('updateType', 'PROGRESS');
      formData.append('progressDescription', progressText.trim());
      progressImages.forEach((file) => formData.append('progressImages', file));

      await api.post('/maintenance/work-updates', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      toast.success('Progress update logged.');
      setProgressText('');
      setProgressImages([]);
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompletionSubmit = async (e) => {
    e.preventDefault();
    if (!currentAssignment) return;
    if (!afterImage) {
      toast.error('A final completion photograph is required.');
      return;
    }
    if (completionNotes.trim().length < 5) {
      toast.error('Please add completion notes (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('assignmentId', currentAssignment._id);
      formData.append('updateType', 'COMPLETION');
      formData.append('completionNotes', completionNotes.trim());
      formData.append('afterImage', afterImage);

      await api.post('/maintenance/work-updates', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      toast.success('Completion evidence submitted for administrator verification!');
      setCompletionNotes('');
      setAfterImage(null);
      await loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading work order..." />;
  if (error) return <ErrorMessage message={error} onRetry={loadData} />;
  if (!detail?.complaint) return null;

  const { complaint, workUpdates, timeline } = detail;
  const canAccept = complaint.status === 'ASSIGNED' && currentAssignment?.status === 'ASSIGNED';
  const canWork = ['IN_PROGRESS', 'REVISION_REQUIRED'].includes(complaint.status);
  const latestRejectedCompletion = workUpdates.find(
    (w) => w.updateType === 'COMPLETION' && w.verificationStatus === 'REJECTED'
  );

  return (
    <div className="space-y-6">
      <Link
        to="/maintenance/assignments"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Assigned Work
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
          <div>
            <span className="font-semibold text-slate-800 block">Category</span>
            {complaint.category}
          </div>
          <div>
            <span className="font-semibold text-slate-800 block">Location</span>
            {complaint.area}, {complaint.city}, {complaint.state}
          </div>
          <div>
            <span className="font-semibold text-slate-800 block">Reported On</span>
            {formatDateTime(complaint.createdAt)}
          </div>
        </div>
      </section>

      {complaint.status === 'REVISION_REQUIRED' && latestRejectedCompletion && (
        <div className="p-4 rounded-xl bg-orange-50 border-2 border-orange-300 text-sm text-orange-950">
          <strong>Administrator Revision Feedback:</strong>{' '}
          {latestRejectedCompletion.verificationRemarks}
          <p className="text-xs mt-1">
            Please resolve the feedback and resubmit completion evidence below.
          </p>
        </div>
      )}

      {canAccept && (
        <section className="bg-blue-50 border-2 border-blue-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-blue-950">New Work Order Assigned</h2>
            <p className="text-sm text-blue-800">
              Accept this assignment to change status to IN_PROGRESS and unlock progress/completion
              uploads.
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={handleAccept}
            className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Accepting...' : 'Accept & Start Work'}
          </button>
        </section>
      )}

      {canWork && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Progress Update Form */}
          <form
            onSubmit={handleProgressSubmit}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-blue-600" />
              Post Progress Update
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Progress Description *
              </label>
              <textarea
                rows={3}
                value={progressText}
                onChange={(e) => setProgressText(e.target.value)}
                placeholder="Describe current repair progress..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>

            <ImageUploader
              label="Progress Photos (Optional, up to 4)"
              multiple
              maxFiles={4}
              value={progressImages}
              onChange={setProgressImages}
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? 'Uploading...' : 'Submit Progress Update'}
            </button>
          </form>

          {/* Final Completion Submission Form */}
          <form
            onSubmit={handleCompletionSubmit}
            className="bg-white border-2 border-emerald-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Submit Work Completion Evidence
            </h2>
            <p className="text-xs text-slate-600">
              Submitting completion changes status to AWAITING VERIFICATION. An administrator must
              verify your photo before marking the complaint RESOLVED.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Completion Notes *
              </label>
              <textarea
                rows={3}
                value={completionNotes}
                onChange={(e) => setCompletionNotes(e.target.value)}
                placeholder="Summarize the completed repair and materials used..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
            </div>

            <ImageUploader
              label="Final Completion Photograph (After)"
              required
              value={afterImage}
              onChange={setAfterImage}
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? 'Submitting Evidence...' : 'Submit for Admin Verification'}
            </button>
          </form>
        </div>
      )}

      {complaint.location?.latitude != null && complaint.location?.longitude != null && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-600" />
            Site Location ({complaint.location.latitude}, {complaint.location.longitude})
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
