import { PRIORITY_STYLES, STATUS_STYLES } from '../utils/constants';

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style}`}
    >
      {status?.replaceAll('_', ' ')}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  if (!priority) return null;
  const style = PRIORITY_STYLES[priority] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${style}`}
    >
      {priority}
    </span>
  );
}
