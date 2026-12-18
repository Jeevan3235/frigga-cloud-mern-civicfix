import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import { ROLES } from './constants.js';

dotenv.config();

const DEFAULT_DEMO_PASSWORD = 'CivicFix@2026';

export function resolveSeedPassword(env = process.env) {
  const isProd = env.NODE_ENV === 'production';

  if (isProd) {
    if (env.ALLOW_PRODUCTION_SEED !== 'true') {
      throw new Error(
        'Refusing to seed demo accounts in production. Set ALLOW_PRODUCTION_SEED=true and a strong SEED_DEMO_PASSWORD only for intentional staging initialization.'
      );
    }
    const prodPassword = env.SEED_DEMO_PASSWORD?.trim();
    if (
      !prodPassword ||
      prodPassword === DEFAULT_DEMO_PASSWORD ||
      prodPassword.length < 12 ||
      !/[A-Z]/.test(prodPassword) ||
      !/[a-z]/.test(prodPassword) ||
      !/[0-9]/.test(prodPassword)
    ) {
      throw new Error(
        'Production seeding requires an explicit, non-default SEED_DEMO_PASSWORD (minimum 12 chars with upper, lower, and digit).'
      );
    }
    return prodPassword;
  }

  return env.SEED_DEMO_PASSWORD || DEFAULT_DEMO_PASSWORD;
}

export async function seedDemoUsers(env = process.env) {
  try {
    const seedPassword = resolveSeedPassword(env);
    await connectDB(env.MONGO_URI);

    const passwordHash = await bcrypt.hash(seedPassword, 12);

    const demoAccounts = [
      {
        name: 'Aarav Sharma (City Admin)',
        email: 'admin@civicfix.demo',
        passwordHash,
        phone: '+91-9800000001',
        role: ROLES.ADMIN,
        area: 'Central Ward',
        city: 'Bengaluru',
        state: 'Karnataka',
        isActive: true
      },
      {
        name: 'Vikram Rao (Roads & Civil Team)',
        email: 'team.roads@civicfix.demo',
        passwordHash,
        phone: '+91-9800000002',
        role: ROLES.MAINTENANCE,
        area: 'Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        specialization: 'Roads, Drainage & Civil Repair',
        isActive: true
      },
      {
        name: 'Meera Nair (Electrical & Utilities Team)',
        email: 'team.utilities@civicfix.demo',
        passwordHash,
        phone: '+91-9800000003',
        role: ROLES.MAINTENANCE,
        area: 'Koramangala',
        city: 'Bengaluru',
        state: 'Karnataka',
        specialization: 'Streetlights, Water & Sanitation',
        isActive: true
      },
      {
        name: 'Priya Menon (Citizen)',
        email: 'citizen@civicfix.demo',
        passwordHash,
        phone: '+91-9800000004',
        role: ROLES.CITIZEN,
        area: 'Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        isActive: true
      }
    ];

    for (const account of demoAccounts) {
      await User.findOneAndUpdate(
        { email: account.email },
        { $setOnInsert: account },
        { upsert: true, new: true }
      );
    }

    console.log('Seed completed. Demo accounts ready for Bengaluru jurisdiction:');
    console.log('  Admin:       admin@civicfix.demo');
    console.log('  Maintenance: team.roads@civicfix.demo / team.utilities@civicfix.demo');
    console.log('  Citizen:     citizen@civicfix.demo');
    if (env.NODE_ENV !== 'production') {
      console.log('  Credentials: Configured via SEED_DEMO_PASSWORD or local development default.');
    }
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
    throw err;
  } finally {
    await disconnectDB();
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  seedDemoUsers().catch(() => {});
}
