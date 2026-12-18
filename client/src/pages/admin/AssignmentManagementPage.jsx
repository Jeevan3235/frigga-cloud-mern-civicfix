import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { extractErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import EmptyState from '../../components/EmptyState';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { COMPLAINT_PRIORITIES } from '../../utils/constants';

export default function AssignmentManagementPage() {
  const toast = useToast();
  const [complaints, setComplaints] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [teamId, setTeamId] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [approvedRes, assignedRes, teamRes] = await Promise.all([
        api.get('/complaints?status=APPROVED&limit=50'),
        api.get('/complaints?status=ASSIGNED&limit=50'),
        api.get('/admin/teams')
      ]);
      setComplaints([
        ...(approvedRes.data.complaints || []),
        ...(assignedRes.data.complaints || [])
      ]);
      const activeTeams = (teamRes.data.teams || []).filter((t) => t.isActive);
      setTeams(activeTeams);
      if (activeTeams.length > 0) setTeamId(activeTeams[0].id);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setSaving(true);
    try {
      await api.post(`/admin/complaints/${selectedComplaint._id}/assign`, {
        teamId,
        priority,
        notes
      });
      toast.success(`Assigned ${selectedComplaint.complaintId} successfully.`);
      setSelectedComplaint(null);
      setNotes('');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Assignment Management</h1>
        <p className="text-sm text-slate-600">
          Dispatch approved complaints to authorized maintenance teams and set priority.
        </p>
      </div>

      {loading && <LoadingSpinner label="Loading assignment queue..." />}
      {!loading && error && <ErrorMessage message={error} onRetry={load} />}
      {!loading && !error && complaints.length === 0 && (
        <EmptyState
          title="No approved or assigned complaints pending dispatch"
          description="Approve submitted complaints first to assign them to maintenance teams."
        />
      )}

      {!loading && !error && complaints.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Area</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Assigned Team</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {complaints.map((c) => (
                  <tr key={c._id}>
                    <td className="px-4 py-3 font-mono text-xs">{c.complaintId}</td>
                    <td className="px-4 py-3 font-medium">
                      <Link
                        to={`/admin/complaints/${c._id}`}
                        className="text-slate-900 hover:text-blue-600"
                      >
                        {c.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{c.area}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={c.priority} />
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {c.assignedTeamId?.name || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedComplaint(c);
                          setPriority(c.priority || 'MEDIUM');
                          if (c.assignedTeamId?._id) setTeamId(c.assignedTeamId._id);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                      >
                        {c.assignedTeamId ? 'Reassign' : 'Assign Team'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedComplaint)}
        onClose={() => setSelectedComplaint(null)}
        title={`Assign ${selectedComplaint?.complaintId || ''}`}
      >
        <form onSubmit={handleAssign} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Maintenance Team Member
            </label>
            <select
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              required
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.specialization || 'General'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional dispatch notes"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSelectedComplaint(null)}
              className="px-4 py-2 text-sm rounded-lg border border-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || teams.length === 0}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Assigning...' : 'Confirm Assignment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
