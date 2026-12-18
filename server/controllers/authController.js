import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { ROLES } from '../utils/constants.js';
import { AppError } from '../utils/AppError.js';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  signAuthToken
} from '../middleware/auth.js';
import { logActivity } from '../services/auditService.js';

export async function register(req, res, next) {
  try {
    const { name, email, password, phone, area, city, state } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Public registration strictly assigns CITIZEN role regardless of any client claim
    const user = await User.create({
      name,
      email,
      passwordHash,
      phone: phone || '',
      role: ROLES.CITIZEN,
      area,
      city,
      state,
      isActive: true
    });

    await logActivity({
      actorId: user._id,
      actorRole: user.role,
      action: 'USER_REGISTERED',
      entityType: 'USER',
      entityId: user._id,
      metadata: { city: user.city, state: user.state }
    });

    const token = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      user: user.toSafeObject()
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return next(new AppError('Invalid email or password.', 401));
    }

    if (!user.isActive) {
      return next(
        new AppError('Your account has been deactivated. Contact an administrator.', 403)
      );
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const token = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

    await logActivity({
      actorId: user._id,
      actorRole: user.role,
      action: 'USER_LOGGED_IN',
      entityType: 'USER',
      entityId: user._id
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      user: user.toSafeObject()
    });
  } catch (err) {
    return next(err);
  }
}

export async function logout(_req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/'
  });

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.'
  });
}

export async function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user.toSafeObject()
  });
}
