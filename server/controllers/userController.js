import User from '../models/User.js';
import { ROLES } from '../utils/constants.js';
import { AppError } from '../utils/AppError.js';
import { isSameCity } from '../utils/jurisdiction.js';
import { logActivity } from '../services/auditService.js';

export async function getProfile(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user.toSafeObject()
  });
}

export async function updateProfile(req, res, next) {
  try {
    // Prevent privileged staff (ADMIN / MAINTENANCE) from changing their jurisdiction city/state
    if (req.user.role !== ROLES.CITIZEN) {
      if (req.body.city !== undefined && !isSameCity(req.body.city, req.user.city)) {
        return next(
          new AppError(
            'Administrators and maintenance staff cannot change their jurisdiction city via profile settings.',
            403
          )
        );
      }
      if (req.body.state !== undefined && !isSameCity(req.body.state, req.user.state)) {
        return next(
          new AppError(
            'Administrators and maintenance staff cannot change their jurisdiction state via profile settings.',
            403
          )
        );
      }
    }

    const allowedFields =
      req.user.role === ROLES.CITIZEN
        ? ['name', 'phone', 'area', 'city', 'state', 'specialization']
        : ['name', 'phone', 'area', 'specialization'];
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
