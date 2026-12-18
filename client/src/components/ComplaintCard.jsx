import { Link } from 'react-router-dom';
import { Calendar, MapPin, Tag } from 'lucide-react';
import { PriorityBadge, StatusBadge } from './StatusBadge';
import { formatDateTime, resolveImageUrl } from '../utils/constants';

export default function ComplaintCard({ complaint, detailPath }) {
  return (
    <article className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col">
      <div className="relative h-44 bg-slate-100">
        {complaint.beforeImage?.url ? (
          <img
            src={resolveImageUrl(complaint.beforeImage)}
            alt={complaint.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
            No image
          </div>
        )}
        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md bg-slate-900/75 text-white text-xs font-mono">
          {complaint.complaintId}
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={complaint.status} />
          <PriorityBadge priority={complaint.priority} />
        </div>

        <div>
          <h3 className="text-base font-semibold text-slate-900 line-clamp-1">
            {complaint.title}
          </h3>
          <p className="text-sm text-slate-600 line-clamp-2 mt-1">
            {complaint.description}
          </p>
        </div>

        <div className="mt-auto space-y-1.5 text-xs text-slate-500 pt-2 border-t border-slate-100">
          <p className="flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{complaint.category}</span>
          </p>
          <p className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">
              {complaint.area}, {complaint.city}, {complaint.state}
            </span>
          </p>
          <p className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{formatDateTime(complaint.createdAt)}</span>
          </p>
        </div>

        <Link
          to={detailPath}
          className="mt-1 inline-flex items-center justify-center w-full px-3 py-2 text-sm font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors"
        >
          View Details & Timeline
        </Link>
      </div>
    </article>
  );
}
