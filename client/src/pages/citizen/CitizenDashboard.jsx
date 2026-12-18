import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, FilePlus2, FolderOpen } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import EmptyState from '../../components/EmptyState';
import ComplaintCard from '../../components/ComplaintCard';

export default function CitizenDashboard() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/complaints/my?limit=50');
      setComplaints(data.complaints || []);
      setTotal(data.pagination?.total || 0);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const activeCount = complaints.filter((c) =>
    ['SUBMITTED', 'DUPLICATE_REVIEW', 'APPROVED', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_VERIFICATION', 'REVISION_REQUIRED', 'REOPEN_REQUESTED'].includes(c.status)
  ).length;
  const resolvedCount = complaints.filter((c) => c.status === 'RESOLVED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome, {user?.name}
          </h1>
          <p className="text-sm text-slate-600">
            Report civic problems in {user?.area}, {user?.city} and track verified resolutions.
          </p>
        </div>
        <Link
          to="/citizen/create"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
        >
          <FilePlus2 className="w-4 h-4" />
          Report New Issue
        </Link>
      </div>

      {loading && <LoadingSpinner label="Loading your complaints..." />}
      {!loading && error && <ErrorMessage message={error} onRetry={loadDashboard} />}

      {!loading && !error && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-blue-50 text-blue-600">
                <FolderOpen className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Total Submitted</p>
                <p className="text-2xl font-bold text-slate-900">{total}</p>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-amber-50 text-amber-600">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Active / In Progress</p>
                <p className="text-2xl font-bold text-slate-900">{activeCount}</p>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
              <div className="p-3 rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Resolved</p>
                <p className="text-2xl font-bold text-slate-900">{resolvedCount}</p>
              </div>
            </div>
          </div>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Recent Complaints</h2>
              <Link to="/citizen/complaints" className="text-sm font-medium text-blue-600 hover:underline">
                View All
              </Link>
            </div>

            {complaints.length === 0 ? (
              <EmptyState
                title="No complaints submitted yet"
                description="Spot a pothole, streetlight outage, or garbage issue? Submit your first report with a photo."
                action={
                  <Link
                    to="/citizen/create"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
                  >
                    <FilePlus2 className="w-4 h-4" />
                    Report Problem
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {complaints.slice(0, 6).map((c) => (
                  <ComplaintCard
                    key={c._id}
                    complaint={c}
                    detailPath={`/citizen/complaints/${c._id}`}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
