import { Router } from 'express';
import { Customer } from '../models/Customer.js';
import { Entry } from '../models/Entry.js';
import { Payment } from '../models/Payment.js';
import { Invoice } from '../models/Invoice.js';
import { getOrCreateSettings } from '../utils/settingsHelper.js';
import { DEFAULT_RATES, SERVICE_KEYS } from '../constants/services.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const customers = await Customer.find().sort({ createdAt: 1 });
    res.json(customers.map((c) => c.toJSON()));
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'Customer name is required' });
    }

    const customer = await Customer.create({
      name,
      phone: String(req.body.phone || '').trim(),
      addr: String(req.body.addr || '').trim(),
      name2: String(req.body.name2 || '').trim(),
      phone2: String(req.body.phone2 || '').trim(),
      rates: { ...DEFAULT_RATES, ...(req.body.rates || {}) },
    });

    const settings = await getOrCreateSettings();
    settings.currentCustomerId = customer._id;
    await settings.save();

    res.status(201).json(customer.toJSON());
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'Customer name is required' });
    }

    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    customer.name = name;
    customer.phone = String(req.body.phone || '').trim();
    customer.addr = String(req.body.addr || '').trim();
    customer.name2 = String(req.body.name2 || '').trim();
    customer.phone2 = String(req.body.phone2 || '').trim();

    if (req.body.rates && typeof req.body.rates === 'object') {
      for (const key of SERVICE_KEYS) {
        if (req.body.rates[key] !== undefined) {
          customer.rates[key] = Math.max(0, Number(req.body.rates[key]) || 0);
        }
      }
    }

    await customer.save();
    res.json(customer.toJSON());
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await Customer.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    await Promise.all([
      Entry.deleteMany({ customerId: id }),
      Payment.deleteMany({ customerId: id }),
      Invoice.deleteMany({ customerId: id }),
    ]);

    const remaining = await Customer.find().sort({ createdAt: 1 });
    const nextId = remaining.length ? remaining[0]._id : null;

    const settings = await getOrCreateSettings();
    if (String(settings.currentCustomerId) === String(id)) {
      settings.currentCustomerId = nextId;
      await settings.save();
    }

    res.json({
      deletedId: id,
      nextCustomerId: nextId ? String(nextId) : null,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
