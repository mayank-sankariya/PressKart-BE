import { Router } from 'express';
import { Entry } from '../models/Entry.js';
import { SERVICE_KEYS } from '../constants/services.js';
import {
  isValidDateStr,
  isValidMonthStr,
  isValidObjectId,
  parsePositiveNumber,
  sendValidation,
} from '../utils/validation.js';

const router = Router();

/**
 * GET /api/entries?customerId=...&month=...
 * Strictly filters by customerId (and optionally month YYYY-MM).
 */
router.get('/', async (req, res, next) => {
  try {
    const { customerId, month } = req.query;
    const errors = {};
    if (!isValidObjectId(customerId)) errors.customerId = 'A valid customerId query parameter is required';
    if (month && !isValidMonthStr(month)) errors.month = 'month must be a valid YYYY-MM value';
    if (Object.keys(errors).length > 0) return sendValidation(res, errors);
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
    const errors = {};
    if (!isValidObjectId(customerId)) errors.customerId = 'Invalid customer id';
    if (!isValidDateStr(date)) errors.date = 'Date must be a valid YYYY-MM-DD value';
    if (Object.keys(errors).length > 0) return sendValidation(res, errors);

    const payload = { customerId, date, month: date.slice(0, 7), r: {} };

    for (const key of SERVICE_KEYS) {
      const countResult = parsePositiveNumber(req.body[key] ?? 0, {
        min: 0,
        max: 100000,
        allowZero: true,
      });
      if (countResult.error) {
        errors[key] = `Count ${countResult.error}`;
      } else {
        payload[key] = countResult.value;
      }

      const rateVal = req.body.r?.[key];
      if (rateVal === undefined || rateVal === null || rateVal === '') {
        payload.r[key] = null;
      } else {
        const rateResult = parsePositiveNumber(rateVal, { min: 0, max: 100000, allowZero: true });
        if (rateResult.error) errors[`rates.${key}`] = `Rate ${rateResult.error}`;
        else payload.r[key] = rateResult.value;
      }
    }

    if (Object.keys(errors).length > 0) return sendValidation(res, errors);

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
    const errors = {};
    if (!isValidObjectId(customerId)) errors.customerId = 'Invalid customer id';
    if (!isValidDateStr(date)) errors.date = 'Date must be a valid YYYY-MM-DD value';
    if (Object.keys(errors).length > 0) return sendValidation(res, errors);
    await Entry.findOneAndDelete({ customerId, date });
    res.json({ deleted: true, customerId, date });
  } catch (err) {
    next(err);
  }
});

export default router;
