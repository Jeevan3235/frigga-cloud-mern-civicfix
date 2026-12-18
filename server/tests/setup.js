import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'civicfix_test_only_jwt_secret_key_at_least_32_chars';
process.env.CLIENT_URL = 'http://localhost:5173';

// Mock external Cloudinary network upload while preserving real multer & file-type buffer checks
vi.mock('../services/cloudinaryService.js', () => ({
  uploadImageBuffer: vi.fn(async (_buffer, { folder = 'civicfix/test' } = {}) => ({
    url: `https://res.cloudinary.com/demo/image/upload/${folder}/sample-${Date.now()}.jpg`,
    publicId: `${folder}/sample-${Math.random().toString(36).slice(2, 8)}`
  })),
  deleteStoredImage: vi.fn(async () => {})
}));

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});
