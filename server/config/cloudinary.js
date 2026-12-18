import { v2 as cloudinary } from 'cloudinary';

let configured = false;

export function configureCloudinary() {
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

  if (!configured) {
    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
      secure: true
    });
    configured = true;
  }

  return true;
}

export { cloudinary };
