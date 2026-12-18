import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import { AppError } from '../utils/AppError.js';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const storage = multer.memoryStorage();

export const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 5
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError('Only JPEG, PNG, and WebP images are allowed.', 400));
    }
    return cb(null, true);
  }
});

/**
 * Inspects actual file buffer magic bytes instead of trusting extension or client MIME type.
 */
export async function verifyImageBuffers(req, _res, next) {
  try {
    const files = [];
    if (req.file) files.push(req.file);
    if (Array.isArray(req.files)) files.push(...req.files);
    if (req.files && !Array.isArray(req.files)) {
      Object.values(req.files).forEach((group) => {
        if (Array.isArray(group)) files.push(...group);
      });
    }

    for (const file of files) {
      if (!file?.buffer || file.buffer.length === 0) {
        return next(new AppError('Uploaded image file is empty.', 400));
      }
      const detected = await fileTypeFromBuffer(file.buffer);
      if (!detected || !ALLOWED_MIME_TYPES.has(detected.mime)) {
        return next(
          new AppError(
            'Invalid image file content. File signature must be JPEG, PNG, or WebP.',
            400
          )
        );
      }
      file.detectedMime = detected.mime;
      file.detectedExt = detected.ext;
    }

    return next();
  } catch (err) {
    return next(err);
  }
}
