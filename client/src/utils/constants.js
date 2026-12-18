export const COMPLAINT_CATEGORIES = [
  'Road Damage and Potholes',
  'Garbage Accumulation',
  'Water Leakage',
  'Drainage Blockage',
  'Broken Streetlights',
  'Damaged Public Infrastructure',
  'Water Supply Problems',
  'Public Sanitation',
  'Other Public Issues'
];

export const COMPLAINT_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export const COMPLAINT_STATUSES = [
  'SUBMITTED',
  'DUPLICATE_REVIEW',
  'APPROVED',
  'REJECTED',
  'ASSIGNED',
  'IN_PROGRESS',
  'AWAITING_VERIFICATION',
  'REVISION_REQUIRED',
  'RESOLVED',
  'REOPEN_REQUESTED',
  'WITHDRAWN'
];

export const STATUS_STYLES = {
  SUBMITTED: 'bg-slate-100 text-slate-700 border-slate-300',
  DUPLICATE_REVIEW: 'bg-amber-100 text-amber-800 border-amber-300',
  APPROVED: 'bg-sky-100 text-sky-800 border-sky-300',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-300',
  ASSIGNED: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  IN_PROGRESS: 'bg-blue-100 text-blue-800 border-blue-300',
  AWAITING_VERIFICATION: 'bg-purple-100 text-purple-800 border-purple-300',
  REVISION_REQUIRED: 'bg-orange-100 text-orange-800 border-orange-300',
  RESOLVED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  REOPEN_REQUESTED: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  WITHDRAWN: 'bg-gray-100 text-gray-600 border-gray-300'
};

export const PRIORITY_STYLES = {
  LOW: 'bg-slate-100 text-slate-700 border-slate-200',
  MEDIUM: 'bg-sky-100 text-sky-700 border-sky-200',
  HIGH: 'bg-amber-100 text-amber-800 border-amber-200',
  URGENT: 'bg-rose-100 text-rose-800 border-rose-200'
};

export function formatDateTime(dateValue) {
  if (!dateValue) return 'N/A';
  return new Date(dateValue).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function resolveImageUrl(imageObj) {
  if (!imageObj?.url) return '';
  if (imageObj.url.startsWith('http://') || imageObj.url.startsWith('https://')) {
    return imageObj.url;
  }
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const origin = apiUrl.replace(/\/api\/?$/, '');
  return `${origin}${imageObj.url}`;
}
