import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { cloudinary, configureCloudinary } from '../config/cloudinary.js';
import { AppError } from '../utils/AppError.js';

function isCloudinaryConfigured() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return false;
  }
  if (
    CLOUDINARY_CLOUD_NAME.startsWith('your_') ||
    CLOUDINARY_API_KEY.startsWith('your_') ||
    CLOUDINARY_API_SECRET.startsWith('your_')
  ) {
    return false;
  }
  return configureCloudinary();
}

export async function uploadImageBuffer(buffer, { folder = 'civicfix/complaints', ext = 'jpg' } = {}) {
  if (!buffer || buffer.length === 0) {
    throw new AppError('Cannot upload empty image buffer.', 400);
  }

  const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;

  if (isCloudinaryConfigured()) {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: uniqueName,
          resource_type: 'image',
          allowed_formats: ['jpg', 'jpeg', 'png', 'webp']
        },
        (error, result) => {
          if (error || !result) {
            return reject(
              new AppError(
                `Image upload to Cloudinary failed: ${error?.message || 'Unknown error'}`,
                502
              )
            );
          }
          return resolve({
            url: result.secure_url,
            publicId: result.public_id
          });
        }
      );
      uploadStream.end(buffer);
    });
  }

  // Optional local upload fallback ONLY when explicitly enabled in non-production demo mode
  if (
    process.env.NODE_ENV !== 'production' &&
    process.env.ALLOW_LOCAL_UPLOAD_FALLBACK === 'true'
  ) {
    const uploadsDir = path.resolve(process.cwd(), 'uploads');
    await fs.mkdir(uploadsDir, { recursive: true });
    const filename = `${uniqueName}.${ext}`;
    await fs.writeFile(path.join(uploadsDir, filename), buffer);
    return {
      url: `/uploads/${filename}`,
      publicId: `local:${filename}`
    };
  }

  throw new AppError(
    'Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env.',
    503
  );
}

export async function deleteStoredImage(publicId) {
  if (!publicId) return;

  if (publicId.startsWith('local:')) {
    const filename = publicId.replace('local:', '');
    const filePath = path.resolve(process.cwd(), 'uploads', path.basename(filename));
    await fs.unlink(filePath).catch(() => {});
    return;
  }

  if (isCloudinaryConfigured()) {
    await cloudinary.uploader.destroy(publicId).catch(() => {});
  }
}
