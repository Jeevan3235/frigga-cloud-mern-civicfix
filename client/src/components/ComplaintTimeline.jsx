import { CheckCircle2, Clock, Wrench } from 'lucide-react';
import { formatDateTime, resolveImageUrl } from '../utils/constants';
import { StatusBadge } from './StatusBadge';
import ImageAuthenticityBadge from './ImageAuthenticityBadge';

export default function ComplaintTimeline({ complaint, workUpdates = [], timeline = [] }) {
  return (
    <div className="space-y-6">
      {/* Before and After Photograph Comparison */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-4">
          Photographic Evidence (Before & After)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
              Original Citizen Photograph (Before)
            </div>
            <img
              src={resolveImageUrl(complaint.beforeImage)}
              alt="Before repair"
              className="w-full h-64 object-cover bg-slate-100"
            />
            {complaint.beforeImage?.authenticity && (
              <div className="p-2.5 bg-white border-t border-slate-200">
                <ImageAuthenticityBadge
                  authenticity={complaint.beforeImage.authenticity}
                  label="Before Photo"
                />
              </div>
            )}
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden flex flex-col">
            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
              Completion Photograph (After)
            </div>
            {complaint.latestAfterImage?.url ? (
              <>
                <img
                  src={resolveImageUrl(complaint.latestAfterImage)}
                  alt="After repair"
                  className="w-full h-64 object-cover bg-slate-100"
                />
                {complaint.latestAfterImage?.authenticity && (
                  <div className="p-2.5 bg-white border-t border-slate-200">
                    <ImageAuthenticityBadge
                      authenticity={complaint.latestAfterImage.authenticity}
                      label="After Photo"
                    />
                  </div>
                )}
              </>
            ) : (
              <div className="w-full h-64 flex items-center justify-center bg-slate-50 text-sm text-slate-500 px-4 text-center">
                Completion photograph will appear here after maintenance submits work evidence.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Maintenance Work Updates */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <Wrench className="w-4 h-4 text-blue-600" />
          Maintenance Progress & Completion Updates ({workUpdates.length})
        </h3>

        {workUpdates.length === 0 ? (
          <p className="text-sm text-slate-500">No work updates recorded yet.</p>
        ) : (
          <div className="space-y-4">
            {workUpdates.map((upd) => (
              <div key={upd._id} className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                      {upd.updateType}
                    </span>
                    <span className="text-xs text-slate-600">
                      by {upd.teamId?.name || 'Maintenance Team'}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">{formatDateTime(upd.submittedAt)}</span>
                </div>

                {upd.progressDescription && (
                  <p className="text-sm text-slate-700">{upd.progressDescription}</p>
                )}
                {upd.completionNotes && (
                  <p className="text-sm text-slate-800 font-medium">
                    Completion Notes: {upd.completionNotes}
                  </p>
                )}

                {upd.progressImages?.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    {upd.progressImages.map((img, idx) => (
                      <img
                        key={img.publicId || idx}
                        src={resolveImageUrl(img)}
                        alt={`Progress ${idx + 1}`}
                        className="w-full h-24 object-cover rounded border border-slate-200"
                      />
                    ))}
                  </div>
                )}

                {upd.afterImage?.url && (
                  <div className="pt-1">
                    <p className="text-xs font-medium text-slate-600 mb-1">Submitted After Image:</p>
                    <img
                      src={resolveImageUrl(upd.afterImage)}
                      alt="Submitted completion evidence"
                      className="w-56 h-36 object-cover rounded border border-slate-200"
                    />
                  </div>
                )}

                {upd.updateType === 'COMPLETION' && (
                  <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-700">Verification:</span>
                    <StatusBadge status={upd.verificationStatus} />
                    {upd.verificationRemarks && (
                      <span className="text-slate-600">— {upd.verificationRemarks}</span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Immutable Audit Timeline */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <Clock className="w-4 h-4 text-blue-600" />
          Complete Complaint Timeline
        </h3>

        {timeline.length === 0 ? (
          <p className="text-sm text-slate-500">No timeline events recorded.</p>
        ) : (
          <ol className="relative border-l border-slate-200 ml-3 space-y-4">
            {timeline.map((entry) => (
              <li key={entry._id} className="ml-5">
                <span className="absolute -left-2.5 flex items-center justify-center w-5 h-5 bg-blue-50 rounded-full ring-4 ring-white">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {entry.action.replaceAll('_', ' ')}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    {entry.actorRole}
                  </span>
                  <span className="text-xs text-slate-500">{formatDateTime(entry.timestamp)}</span>
                </div>
                {entry.actorId?.name && (
                  <p className="text-xs text-slate-600 mt-0.5">Actor: {entry.actorId.name}</p>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
