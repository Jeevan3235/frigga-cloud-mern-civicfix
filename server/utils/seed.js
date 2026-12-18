import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import { ROLES } from './constants.js';

dotenv.config();

async function seedDemoUsers() {
  try {
    await connectDB();

    const defaultPassword = process.env.SEED_DEMO_PASSWORD || 'CivicFix@2026';
    const passwordHash = await bcrypt.hash(defaultPassword, 12);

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
    console.log(`  Password:    ${defaultPassword}`);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

seedDemoUsers();
