import crypto from 'crypto';

export function generateComplaintId() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CFX-${year}-${suffix}`;
}
