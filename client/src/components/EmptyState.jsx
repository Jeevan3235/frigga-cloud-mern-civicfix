import { Inbox } from 'lucide-react';

export default function EmptyState({
  title = 'No records found',
  description = 'Try adjusting your filters or create a new entry.',
  action
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4 bg-white border border-dashed border-slate-300 rounded-xl">
      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3 text-slate-500">
        <Inbox className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="text-sm text-slate-500 mt-1 max-w-md">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
