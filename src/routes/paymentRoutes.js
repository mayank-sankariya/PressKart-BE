import { Router } from 'express';
import { Payment } from '../models/Payment.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const { customerId } = req.query;
    if (!customerId) {
      return res.status(400).json({ error: 'customerId query parameter is required' });
    }
    const payments = await Payment.find({ customerId }).sort({ date: -1, createdAt: -1 });
    res.json(payments.map((p) => p.toJSON()));
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { customerId, date, amt, mode, mo, note } = req.body;
    const amount = Number(amt);
    if (!customerId || !date || !(amount > 0)) {
      return res.status(400).json({ error: 'customerId, date, and positive amt are required' });
    }

    const payment = await Payment.create({
      customerId,
      date,
      amt: amount,
      mode: String(mode || 'Cash').trim() || 'Cash',
      mo: String(mo || ''),
      note: String(note || '').trim(),
    });

    res.status(201).json(payment.toJSON());
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { date, amt, mode, mo, note } = req.body;
    const amount = Number(amt);
    if (!date || !(amount > 0)) {
      return res.status(400).json({ error: 'date and positive amt are required' });
    }

    const updated = await Payment.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          date,
          amt: amount,
          mode: String(mode || 'Cash').trim() || 'Cash',
          mo: String(mo || ''),
          note: String(note || '').trim(),
        },
      },
      { new: true }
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
