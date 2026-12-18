import { AlertTriangle, Camera, ShieldAlert, ShieldCheck } from 'lucide-react';
import { formatDateTime } from '../utils/constants';

export default function ImageAuthenticityBadge({ authenticity, label = 'Image Forensics' }) {
  if (!authenticity) return null;

  const isDuplicate = authenticity.status === 'POSSIBLE_DUPLICATE';
  const isVerified = authenticity.status === 'CAMERA_VERIFIED';

  const boxStyle = isDuplicate
    ? 'bg-rose-50 border-rose-200 text-rose-900'
    : isVerified
    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
    : 'bg-amber-50 border-amber-200 text-amber-900';

  const Icon = isDuplicate ? ShieldAlert : isVerified ? ShieldCheck : AlertTriangle;

  const cameraLabel = [authenticity.cameraMake, authenticity.cameraModel]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`p-3 rounded-lg border text-xs space-y-1.5 ${boxStyle}`}>
      <div className="flex items-center justify-between gap-2 font-semibold">
        <span className="inline-flex items-center gap-1.5">
          <Icon className="w-4 h-4 shrink-0" />
          {label}:{' '}
          {isDuplicate
            ? 'Possible Duplicate Image'
            : isVerified
            ? 'Camera EXIF Verified'
            : 'Unverified Source (No Camera EXIF)'}
        </span>
      </div>

      {cameraLabel && (
        <p className="flex items-center gap-1.5 opacity-90">
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span>
            Device: {cameraLabel}
            {authenticity.capturedAt ? ` • Taken ${formatDateTime(authenticity.capturedAt)}` : ''}
          </span>
        </p>
      )}

      {authenticity.aiProbability != null && (
        <p className="opacity-90">
          AI-Generation Detector Score: {Math.round(authenticity.aiProbability * 100)}%
        </p>
      )}

      {authenticity.warnings?.length > 0 && (
        <ul className="list-disc pl-4 space-y-0.5 opacity-95">
          {authenticity.warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
