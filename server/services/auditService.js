import ActivityLog from '../models/ActivityLog.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { ROLES } from '../utils/constants.js';

export async function logActivity({
  actorId,
  actorRole,
  action,
  entityType,
  entityId,
  metadata = {}
}) {
  return ActivityLog.create({
    actorId,
    actorRole,
    action,
    entityType,
    entityId,
    metadata
  });
}

export async function createNotification({ recipientId, complaintId, message, type }) {
  return Notification.create({
    recipientId,
    complaintId,
    message,
    type
  });
}

export async function notifyCityAdmins({ city, complaintId, message, type }) {
  if (!city) return [];
  const admins = await User.find({
    role: ROLES.ADMIN,
    isActive: true,
    city: new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
  }).select('_id');

  if (admins.length === 0) return [];

  return Notification.insertMany(
    admins.map((admin) => ({
      recipientId: admin._id,
      complaintId,
      message,
      type
    }))
  );
}
