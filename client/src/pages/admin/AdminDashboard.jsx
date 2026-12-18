import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FolderKanban,
  Users
} from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import { formatDateTime } from '../../utils/constants';

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/admin/dashboard');
      setDashboard(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingSpinner label="Loading jurisdiction analytics..." />;
  if (error) return <ErrorMessage message={error} onRetry={load} />;
  if (!dashboard) return null;

  const { stats, jurisdiction, recentComplaints } = dashboard;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Administrator Dashboard ({jurisdiction})
          </h1>
          <p className="text-sm text-slate-600">
            Live statistics calculated directly from verified MongoDB complaint records.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/admin/verifications"
            className="px-4 py-2 rounded-lg bg-purple-600 text-white text-sm font-semibold hover:bg-purple-700"
          >
            Verification Queue ({stats.awaitingVerificationCount})
          </Link>
          <Link
            to="/admin/complaints"
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
          >
            Review Complaints
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            label: 'Total Complaints',
            value: stats.totalComplaints,
            icon: FolderKanban,
            color: 'bg-blue-50 text-blue-600'
          },
          {
            label: 'Pending Review',
            value: stats.pendingReviewCount,
            icon: Clock,
            color: 'bg-amber-50 text-amber-600'
          },
          {
            label: 'In Progress',
            value: stats.inProgressCount,
            icon: Users,
            color: 'bg-indigo-50 text-indigo-600'
          },
          {
            label: 'Awaiting Verification',
            value: stats.awaitingVerificationCount,
            icon: ClipboardCheck,
            color: 'bg-purple-50 text-purple-600'
          },
          {
            label: `Resolved (${stats.resolutionRate}%)`,
            value: stats.resolvedCount,
            icon: CheckCircle2,
            color: 'bg-emerald-50 text-emerald-600'
          }
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <div className={`p-2 rounded-lg ${card.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2">{card.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Complaints by Category</h2>
          {stats.categoryBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500">No complaints recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {stats.categoryBreakdown.map((item) => {
                const pct =
                  stats.totalComplaints > 0
                    ? Math.round((item.count / stats.totalComplaints) * 100)
                    : 0;
                return (
                  <div key={item.category} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium text-slate-700">
                      <span>{item.category}</span>
                      <span>
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Operational Metrics</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Avg. Resolution Time</p>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {stats.avgResolutionHours} hrs
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Active Maintenance Teams</p>
              <p className="text-xl font-bold text-slate-900 mt-1">{stats.activeTeamsCount}</p>
            </div>
          </div>

          <h3 className="text-sm font-semibold text-slate-800 pt-2">Priority Distribution</h3>
          <div className="flex flex-wrap gap-2">
            {stats.priorityBreakdown.map((p) => (
              <div
                key={p.priority}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
              >
                <PriorityBadge priority={p.priority} />
                <span className="font-bold text-slate-800">{p.count}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Recent Jurisdiction Complaints</h2>
          <Link to="/admin/complaints" className="text-sm font-medium text-blue-600 hover:underline">
            Manage All
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Area</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentComplaints.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs">{c.complaintId}</td>
                  <td className="px-4 py-3 font-medium text-slate-900 max-w-xs truncate">
                    {c.title}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c.area}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={c.priority} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {formatDateTime(c.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/admin/complaints/${c._id}`}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Inspect
                    </Link>
                  </td>
                </tr>
              ))}
              {recentComplaints.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No complaints in your jurisdiction yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
