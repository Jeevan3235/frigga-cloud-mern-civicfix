import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import { StatusBadge, PriorityBadge } from '../../components/StatusBadge';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  formatDateTime
} from '../../utils/constants';

export default function ReportsAnalyticsPage() {
  const [report, setReport] = useState(null);
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      if (category) params.set('category', category);
      if (priority) params.set('priority', priority);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const { data } = await api.get(`/admin/reports?${params.toString()}`);
      setReport(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [status, category, priority, startDate, endDate]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const exportCsv = () => {
    if (!report?.records?.length) return;
    const headers = ['ComplaintID', 'Title', 'Category', 'Priority', 'Status', 'Area', 'City', 'CreatedAt'];
    const rows = report.records.map((r) => [
      r.complaintId,
      `"${(r.title || '').replaceAll('"', '""')}"`,
      `"${r.category}"`,
      r.priority,
      r.status,
      `"${r.area}"`,
      `"${r.city}"`,
      r.createdAt
    ]);
    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `civicfix-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports & Analytics</h1>
          <p className="text-sm text-slate-600">
            Generate filtered jurisdiction complaint reports from live database records.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          disabled={!report?.records?.length}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-40"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        >
          <option value="">All Statuses</option>
          {COMPLAINT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replaceAll('_', ' ')}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        >
          <option value="">All Categories</option>
          {COMPLAINT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        >
          <option value="">All Priorities</option>
          {COMPLAINT_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          aria-label="Start date"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />

        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          aria-label="End date"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
      </div>

      {loading && <LoadingSpinner label="Generating report..." />}
      {!loading && error && <ErrorMessage message={error} onRetry={fetchReport} />}

      {!loading && !error && report && (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap gap-6 text-sm">
            <div>
              <span className="text-slate-500 block text-xs">Jurisdiction</span>
              <span className="font-bold text-slate-900">{report.jurisdiction}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-xs">Total Matched Records</span>
              <span className="font-bold text-slate-900">{report.summary.totalMatched}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-xs">Generated At</span>
              <span className="font-medium text-slate-700">{formatDateTime(report.generatedAt)}</span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Area</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Team</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.records.map((r) => (
                    <tr key={r._id}>
                      <td className="px-4 py-3 font-mono text-xs">{r.complaintId}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{r.title}</td>
                      <td className="px-4 py-3 text-slate-600">{r.category}</td>
                      <td className="px-4 py-3 text-slate-600">{r.area}</td>
                      <td className="px-4 py-3">
                        <PriorityBadge priority={r.priority} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {r.assignedTeamId?.name || '—'}
                      </td>
                    </tr>
                  ))}
                  {report.records.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No records matched the selected report criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
