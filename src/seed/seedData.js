import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { seedDatabase } from './seedService.js';

async function run() {
  try {
    await connectDB();
    const result = await seedDatabase({ reset: true });
    console.log('Seed completed:', result);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

run();
