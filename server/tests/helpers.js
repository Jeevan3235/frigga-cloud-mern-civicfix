import bcrypt from 'bcryptjs';
import { PNG } from 'pngjs';
import User from '../models/User.js';
import { ROLES } from '../utils/constants.js';

// Minimal valid JPEG magic bytes (SOI + APP0 + EOI) so file-type detects image/jpeg
export const VALID_JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01,
  0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xd9
]);

export function createValidPngBuffer(seed = 1) {
  const png = new PNG({ width: 12, height: 12 });
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      const idx = (y * 12 + x) * 4;
      png.data[idx] = (x * 19 + seed * 37) % 255;
      png.data[idx + 1] = (y * 23 + seed * 13) % 255;
      png.data[idx + 2] = 120;
      png.data[idx + 3] = 255;
    }
  }
  return PNG.sync.write(png);
}

// Minimal valid RIFF/WEBP header recognized by file-type as image/webp
export const VALID_WEBP_BUFFER = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
  0x0e, 0x00, 0x00, 0x00, 0x10, 0x00, 0x00, 0x9d,
  0x01, 0x2a, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00,
  0x00, 0x00
]);

export const INVALID_TEXT_BUFFER = Buffer.from('This is plain text pretending to be an image');
export const INVALID_SVG_XSS_BUFFER = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg"><script>alert("xss")</script></svg>'
);

export async function createUserWithRole({
  name = 'Test User',
  email = 'user@test.local',
  password = 'Password123',
  role = ROLES.CITIZEN,
  area = 'Indiranagar',
  city = 'Bengaluru',
  state = 'Karnataka',
  specialization = '',
  isActive = true
} = {}) {
  const passwordHash = await bcrypt.hash(password, 10);
  return User.create({
    name,
    email,
    passwordHash,
    role,
    area,
    city,
    state,
    specialization,
    isActive
  });
}
