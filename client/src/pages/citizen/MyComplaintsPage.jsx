import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2 } from 'lucide-react';
import api, { extractErrorMessage } from '../../services/api';
import SearchBar from '../../components/SearchBar';
import Filters from '../../components/Filters';
import Pagination from '../../components/Pagination';
import ComplaintCard from '../../components/ComplaintCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import EmptyState from '../../components/EmptyState';

export default function MyComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '9' });
      if (q.trim()) params.set('q', q.trim());
      if (status) params.set('status', status);
      if (category) params.set('category', category);

      const { data } = await api.get(`/complaints/my?${params.toString()}`);
      setComplaints(data.complaints || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, q, status, category]);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  const handleReset = () => {
    setQ('');
    setStatus('');
    setCategory('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Complaints</h1>
          <p className="text-sm text-slate-600">
            Search, filter, and review all issues you have submitted ({pagination.total} total).
          </p>
        </div>
        <Link
          to="/citizen/create"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
        >
          <FilePlus2 className="w-4 h-4" />
          New Complaint
        </Link>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row gap-3">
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
          onReset={handleReset}
        />
      </div>

      {loading && <LoadingSpinner label="Loading your complaints..." />}
      {!loading && error && <ErrorMessage message={error} onRetry={fetchComplaints} />}
      {!loading && !error && complaints.length === 0 && (
        <EmptyState
          title="No matching complaints found"
          description="Try clearing your search or filters, or submit a new civic issue."
        />
      )}

      {!loading && !error && complaints.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {complaints.map((c) => (
              <ComplaintCard
                key={c._id}
                complaint={c}
                detailPath={`/citizen/complaints/${c._id}`}
              />
            ))}
          </div>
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
