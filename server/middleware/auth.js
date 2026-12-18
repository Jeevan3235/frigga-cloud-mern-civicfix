import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export const AUTH_COOKIE_NAME = 'civicfix_token';

const TEST_ONLY_JWT_SECRET = 'civicfix_test_only_jwt_secret_key_at_least_32_chars';
const DISALLOWED_PLACEHOLDER_SECRETS = new Set([
  'replace_with_64_byte_random_hex_secret',
  'your_jwt_secret_here',
  'changeme',
  'civicfix_secret_key',
  TEST_ONLY_JWT_SECRET
]);

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET?.trim();
  if (process.env.NODE_ENV === 'test') {
    return secret && secret.length >= 32 ? secret : TEST_ONLY_JWT_SECRET;
  }

  if (!secret || secret.length < 32 || DISALLOWED_PLACEHOLDER_SECRETS.has(secret)) {
    throw new Error(
      'JWT_SECRET must be configured with a strong non-placeholder secret of at least 32 characters.'
    );
  }
  return secret;
}

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    }
  );
}

export function getAuthCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  const secureCookie = process.env.COOKIE_SECURE === 'true' || isProd;

  return {
    httpOnly: true,
    secure: secureCookie,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/'
  };
}

export async function protect(req, _res, next) {
  try {
    let token = req.cookies?.[AUTH_COOKIE_NAME];

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    } catch {
      return next(new AppError('Session expired or invalid token. Please log in again.', 401));
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      return next(new AppError('Account not found or deactivated.', 401));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    return next();
  };
}

/**
 * Strict Origin/Referer verification for cookie-authenticated state-changing requests.
 */
export function csrfOriginCheck(req, _res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  // Only enforce origin check when request authenticates via browser cookies (not Bearer token API calls)
  const usesBearerAuth = Boolean(req.headers.authorization?.startsWith('Bearer '));
  const usesCookieAuth = Boolean(req.cookies?.[AUTH_COOKIE_NAME]) && !usesBearerAuth;
  if (!usesCookieAuth) {
    return next();
  }

  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''));

  const origin = req.headers.origin?.replace(/\/$/, '');
  const referer = req.headers.referer;

  if (origin) {
    if (!allowedOrigins.includes(origin)) {
      return next(new AppError('Blocked cross-origin state-changing request.', 403));
    }
    return next();
  }

  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!allowedOrigins.includes(refOrigin)) {
        return next(new AppError('Blocked untrusted referer on state-changing request.', 403));
      }
      return next();
    } catch {
      return next(new AppError('Invalid referer header.', 403));
    }
  }

  // Require Origin or Referer on cookie-authenticated state-changing requests outside test mode (or when strictly enforced)
  if (process.env.NODE_ENV !== 'test' || process.env.ENFORCE_CSRF_ORIGIN === 'true') {
    return next(
      new AppError('Missing Origin or Referer header on cookie-authenticated request.', 403)
    );
  }

  return next();
}
