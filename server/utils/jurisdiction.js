import { ALLOWED_STATUS_TRANSITIONS } from './constants.js';
import { AppError } from './AppError.js';

export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function exactCaseInsensitiveRegex(value = '') {
  return new RegExp(`^${escapeRegex(value.trim())}$`, 'i');
}

export function isSameCity(cityA = '', cityB = '') {
  return cityA.trim().toLowerCase() === cityB.trim().toLowerCase();
}

export function assertAdminJurisdiction(adminUser, targetCity) {
  if (!adminUser?.city) {
    throw new AppError('Administrator jurisdiction city is not configured.', 403);
  }
  if (!isSameCity(adminUser.city, targetCity)) {
    throw new AppError(
      `Access denied: Complaint belongs to ${targetCity}, outside your ${adminUser.city} jurisdiction.`,
      403
    );
  }
}

export function assertStatusTransition(currentStatus, nextStatus) {
  const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    throw new AppError(
      `Invalid status transition from ${currentStatus} to ${nextStatus}.`,
      400
    );
  }
}
