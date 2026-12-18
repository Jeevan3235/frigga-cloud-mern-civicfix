import { useCallback, useEffect, useState } from 'react';
import { Map, LayoutGrid } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import SearchBar from '../../components/SearchBar';
import Filters from '../../components/Filters';
import Pagination from '../../components/Pagination';
import ComplaintCard from '../../components/ComplaintCard';
import MapSelector from '../../components/MapSelector';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import EmptyState from '../../components/EmptyState';

export default function AdminComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState('grid');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '12' });
      if (q.trim()) params.set('q', q.trim());
      if (status) params.set('status', status);
      if (category) params.set('category', category);
      if (priority) params.set('priority', priority);

      const { data } = await api.get(`/complaints?${params.toString()}`);
      setComplaints(data.complaints || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, q, status, category, priority]);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  const handleReset = () => {
    setQ('');
    setStatus('');
    setCategory('');
    setPriority('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">All Jurisdiction Complaints</h1>
          <p className="text-sm text-slate-600">
            Review, categorize, assign, and verify complaints ({pagination.total} matched).
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold ${
              viewMode === 'grid' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Cards
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold ${
              viewMode === 'map' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            Map View
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row gap-3">
        <SearchBar
          value={q}
          onChange={(val) => {
            setQ(val);
            setPage(1);
          }}
        />
        <Filters
          status={status}
          onStatusChange={(val) => {
            setStatus(val);
            setPage(1);
          }}
          category={category}
          onCategoryChange={(val) => {
            setCategory(val);
            setPage(1);
          }}
          priority={priority}
          onPriorityChange={(val) => {
            setPriority(val);
            setPage(1);
          }}
          showPriority
          onReset={handleReset}
        />
      </div>

      {loading && <LoadingSpinner label="Loading jurisdiction complaints..." />}
      {!loading && error && <ErrorMessage message={error} onRetry={fetchComplaints} />}
      {!loading && !error && complaints.length === 0 && (
        <EmptyState
          title="No complaints match these filters"
          description="Try broadening your search or status filter."
        />
      )}

      {!loading && !error && complaints.length > 0 && (
        <>
          {viewMode === 'map' ? (
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <p className="text-xs text-slate-600">
                Showing markers for complaints that include GPS/map coordinates.
              </p>
              <MapSelector readOnly markers={complaints} height="h-[460px]" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {complaints.map((c) => (
                <ComplaintCard
                  key={c._id}
                  complaint={c}
                  detailPath={`/admin/complaints/${c._id}`}
                />
              ))}
            </div>
          )}

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
