import mongoose from 'mongoose';
import { ZodError } from 'zod';
import multer from 'multer';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || undefined;

  if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    details = err.errors.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message
    }));
  } else if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Uploaded file exceeds the 5 MB maximum size limit.';
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      message = 'Too many files uploaded in a single request.';
    } else {
      message = `File upload error: ${err.message}`;
    }
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid identifier for field "${err.path}".`;
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Database validation failed';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message
    }));
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'record';
    message = `A record with this ${duplicateField} already exists.`;
  }

  const isProd = process.env.NODE_ENV === 'production';

  if (statusCode >= 500 && !isProd) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 && isProd ? 'An unexpected server error occurred.' : message,
    ...(details ? { details } : {}),
    ...(!isProd && statusCode >= 500 ? { stack: err.stack } : {})
  });
}
