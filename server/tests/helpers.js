import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { ROLES } from '../utils/constants.js';

// Minimal valid JPEG magic bytes (SOI + APP0 + EOI) so file-type detects image/jpeg
export const VALID_JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01,
  0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xd9
]);

export const INVALID_TEXT_BUFFER = Buffer.from('This is plain text pretending to be an image');

export async function createUserWithRole({
  name = 'Test User',
  email = 'user@test.local',
  password = 'Password123',
  role = ROLES.CITIZEN,
  area = 'Indiranagar',
  city = 'Bengaluru',
  state = 'Karnataka',
  specialization = ''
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
    isActive: true
  });
}
