import 'dotenv/config';
import { connectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/seed/seedService.js';

const app = createApp();
let ready;

async function init() {
  if (!ready) {
    ready = (async () => {
      await connectDB();
      await seedDatabase({ reset: false });
    })().catch((err) => {
      ready = undefined;
      throw err;
    });
  }
  return ready;
}

export default async function handler(req, res) {
  await init();
  return app(req, res);
}
