import { Router } from 'express';
import { Invoice } from '../models/Invoice.js';
import { getOrCreateSettings, fyOf } from '../utils/settingsHelper.js';
import { isValidMonthStr, isValidObjectId, sendValidation } from '../utils/validation.js';

const router = Router();

/**
 * POST /api/invoices/assign
 * Returns existing invoice number for (customerId, month) or assigns next FY sequence.
 */
router.post('/assign', async (req, res, next) => {
  try {
    const { customerId, month } = req.body;
    const errors = {};
    if (!isValidObjectId(customerId)) errors.customerId = 'A valid customerId is required';
    if (!isValidMonthStr(month)) errors.month = 'month must be a valid YYYY-MM value';
    if (Object.keys(errors).length > 0) return sendValidation(res, errors);

    const existing = await Invoice.findOne({ customerId, month });
    if (existing) {
      return res.json({ invoiceNo: existing.invoiceNo, created: false });
    }

    const fy = fyOf(month);
    const settings = await getOrCreateSettings();
    const currentCount = settings.fyCounters.get(fy) || 0;
    const nextCount = currentCount + 1;
    settings.fyCounters.set(fy, nextCount);
    await settings.save();

    const invoiceNo = `${fy}-${String(nextCount).padStart(3, '0')}`;
    const invoice = await Invoice.create({ customerId, month, invoiceNo });

    res.status(201).json({
      invoiceNo: invoice.invoiceNo,
      fy,
      fyCount: nextCount,
      created: true,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
