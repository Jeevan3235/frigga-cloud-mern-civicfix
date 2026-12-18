import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { logActivity } from '../services/auditService.js';

export async function getProfile(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user.toSafeObject()
  });
}

export async function updateProfile(req, res, next) {
  try {
    const allowedFields = ['name', 'phone', 'area', 'city', 'state', 'specialization'];
    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      return next(new AppError('User profile not found.', 404));
    }

    await logActivity({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'PROFILE_UPDATED',
      entityType: 'USER',
      entityId: req.user._id,
      metadata: { updatedFields: Object.keys(updates) }
    });

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: updatedUser.toSafeObject()
    });
  } catch (err) {
    return next(err);
  }
}
