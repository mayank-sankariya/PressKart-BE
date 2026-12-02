import { Router } from 'express';
import { Entry } from '../models/Entry.js';
import { SERVICE_KEYS } from '../constants/services.js';

const router = Router();

/**
 * GET /api/entries?customerId=...&month=...
 * Strictly filters by customerId (and optionally month YYYY-MM).
 */
router.get('/', async (req, res, next) => {
  try {
    const { customerId, month } = req.query;
    if (!customerId) {
      return res.status(400).json({ error: 'customerId query parameter is required' });
    }
    const query = { customerId };
    if (month) {
      query.month = month;
    }
    const entries = await Entry.find(query).sort({ date: 1 });
    res.json(entries.map((e) => e.toJSON()));
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/entries/:customerId/:date
 * Upserts a single day's garment counts and per-cloth rates for one customer.
 */
router.put('/:customerId/:date', async (req, res, next) => {
  try {
    const { customerId, date } = req.params;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Date must be in YYYY-MM-DD format' });
    }

    const payload = {
      customerId,
      date,
      month: date.slice(0, 7),
      r: {},
    };

    for (const key of SERVICE_KEYS) {
      payload[key] = Math.max(0, Number(req.body[key]) || 0);
      const rateVal = req.body.r?.[key];
      payload.r[key] = rateVal !== undefined && rateVal !== null && rateVal !== '' ? Number(rateVal) : null;
    }

    const entry = await Entry.findOneAndUpdate(
      { customerId, date },
      { $set: payload },
      { upsert: true, new: true, runValidators: true }
    );

    res.json(entry.toJSON());
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/entries/:customerId/:date
 * Clears a single day's entry for a customer.
 */
router.delete('/:customerId/:date', async (req, res, next) => {
  try {
    const { customerId, date } = req.params;
    await Entry.findOneAndDelete({ customerId, date });
    res.json({ deleted: true, customerId, date });
  } catch (err) {
    next(err);
  }
});

export default router;
