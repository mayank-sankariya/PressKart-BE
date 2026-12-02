import 'dotenv/config';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { seedDatabase } from './seed/seedService.js';

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  try {
    await connectDB();

    const syncResult = await seedDatabase({ reset: false });
    if (syncResult.seeded || syncResult.purged) {
      console.log('Synced seed data with database:', syncResult);
    } else {
      console.log('Database already in sync with seed data.');
    }

    const app = createApp();
    app.listen(PORT, () => {
      console.log(`PressKart API running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
