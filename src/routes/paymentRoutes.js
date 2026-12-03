import { Router } from 'express';
import { Payment } from '../models/Payment.js';
import {
  asTrimmedString,
  isValidDateStr,
  isValidMonthStr,
  isValidObjectId,
  parsePositiveNumber,
  sendValidation,
} from '../utils/validation.js';

const router = Router();

function validatePaymentBody(body) {
  const errors = {};
  const value = {};

  if (!isValidDateStr(body.date)) errors.date = 'Date must be a valid YYYY-MM-DD value';
  else value.date = body.date;

  const amountResult = parsePositiveNumber(body.amt, { min: 0, max: 10000000, allowZero: false });
  if (amountResult.error) errors.amt = `Amount ${amountResult.error}`;
  else value.amt = amountResult.value;

  const mode = asTrimmedString(body.mode);
  if (!mode) errors.mode = 'Payment mode is required';
  else if (mode.length > 60) errors.mode = 'Payment mode must be 60 characters or less';
  else value.mode = mode;

  const mo = asTrimmedString(body.mo);
  if (mo && !isValidMonthStr(mo)) errors.mo = 'Month must be a valid YYYY-MM value';
  else value.mo = mo;

  const note = asTrimmedString(body.note);
  if (note.length > 200) errors.note = 'Note must be 200 characters or less';
  else value.note = note;

  return { value, errors };
}

router.get('/', async (req, res, next) => {
  try {
    const { customerId } = req.query;
    if (!isValidObjectId(customerId)) {
      return res.status(400).json({
        error: 'A valid customerId query parameter is required',
        errors: { customerId: 'A valid customerId query parameter is required' },
      });
    }
    const payments = await Payment.find({ customerId }).sort({ date: -1, createdAt: -1 });
    res.json(payments.map((p) => p.toJSON()));
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.body.customerId)) {
      return res.status(400).json({
        error: 'A valid customerId is required',
        errors: { customerId: 'A valid customerId is required' },
      });
    }
    const { value, errors } = validatePaymentBody(req.body);
    if (Object.keys(errors).length > 0) return sendValidation(res, errors);

    const payment = await Payment.create({ customerId: req.body.customerId, ...value });

    res.status(201).json(payment.toJSON());
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid payment id', errors: { id: 'Invalid payment id' } });
    }
    const { value, errors } = validatePaymentBody(req.body);
    if (Object.keys(errors).length > 0) return sendValidation(res, errors);

    const updated = await Payment.findByIdAndUpdate(
      req.params.id,
      { $set: value },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    res.json(updated.toJSON());
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid payment id', errors: { id: 'Invalid payment id' } });
    }
    const deleted = await Payment.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Payment not found' });
    }
    res.json({ deletedId: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
