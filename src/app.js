import express from 'express';
import cors from 'cors';
import stateRoutes from './routes/stateRoutes.js';
import customerRoutes from './routes/customerRoutes.js';
import entryRoutes from './routes/entryRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import invoiceRoutes from './routes/invoiceRoutes.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN || true,
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/', (_req, res) => {
    res.json({ ok: true, service: 'presskart-api', message: 'Use /api/health or /api/state' });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'presskart-api' });
  });

  app.use('/api/state', stateRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/entries', entryRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/invoices', invoiceRoutes);

  app.use((err, _req, res, _next) => {
    console.error(err);
    const status = err.status || (err.name === 'ValidationError' ? 400 : 500);
    res.status(status).json({ error: err.message || 'Internal server error' });
  });

  return app;
}
