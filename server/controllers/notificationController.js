import Notification from '../models/Notification.js';
import { AppError } from '../utils/AppError.js';

export async function getMyNotifications(req, res, next) {
  try {
    const limit = Math.min(Number(req.query.limit) || 30, 100);
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipientId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate('complaintId', 'complaintId title status'),
      Notification.countDocuments({ recipientId: req.user._id, isRead: false })
    ]);

    return res.status(200).json({
      success: true,
      unreadCount,
      notifications
    });
  } catch (err) {
    return next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.user._id },
      { $set: { isRead: true } },
      { new: true }
    );

    if (!notification) {
      return next(new AppError('Notification not found.', 404));
    }

    return res.status(200).json({
      success: true,
      notification
    });
  } catch (err) {
    return next(err);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { recipientId: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );

    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read.'
    });
  } catch (err) {
    return next(err);
  }
}
