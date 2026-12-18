import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
import { configureCloudinary } from './config/cloudinary.js';
import { getJwtSecret } from './middleware/auth.js';

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Fail fast on startup if JWT_SECRET is missing, weak, or left as placeholder
    getJwtSecret();
    await connectDB();
    console.log('Connected to MongoDB');

    const cloudinaryReady = configureCloudinary();
    if (cloudinaryReady) {
      console.log('Cloudinary storage configured');
    } else {
      console.warn(
        'Cloudinary credentials not configured. Set CLOUDINARY_* env vars (or ALLOW_LOCAL_UPLOAD_FALLBACK=true in development).'
      );
    }

    app.listen(PORT, () => {
      console.log(`CivicFix API server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start CivicFix server:', err.message);
    process.exit(1);
  }
}

startServer();
