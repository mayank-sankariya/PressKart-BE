import { Router } from 'express';
import { Customer } from '../models/Customer.js';
import { Entry } from '../models/Entry.js';
import { Payment } from '../models/Payment.js';
import { Invoice } from '../models/Invoice.js';
import { getOrCreateSettings } from '../utils/settingsHelper.js';
import { DEFAULT_RATES, SERVICE_KEYS } from '../constants/services.js';
import {
  asTrimmedString,
  isValidObjectId,
  sendValidation,
  validatePhone,
  validateRates,
} from '../utils/validation.js';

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
    const errors = {};
    const name = asTrimmedString(req.body.name);
    if (!name) errors.name = 'Customer name is required';
    else if (name.length > 120) errors.name = 'Customer name must be 120 characters or less';

    const phoneResult = validatePhone(req.body.phone, { label: 'Mobile number' });
    if (phoneResult.error) errors.phone = phoneResult.error;
    const phone2Result = validatePhone(req.body.phone2, { label: 'Secondary mobile number' });
    if (phone2Result.error) errors.phone2 = phone2Result.error;

    const addr = asTrimmedString(req.body.addr);
    const name2 = asTrimmedString(req.body.name2);
    if (addr.length > 500) errors.addr = 'Address must be 500 characters or less';
    if (name2.length > 120) errors.name2 = 'Secondary contact name must be 120 characters or less';

    const { value: rates, errors: rateErrors } = validateRates(req.body.rates, SERVICE_KEYS);
    Object.assign(errors, rateErrors);

    if (Object.keys(errors).length > 0) {
      return sendValidation(res, errors);
    }

    const customer = await Customer.create({
      name,
      phone: phoneResult.value,
      addr,
      name2,
      phone2: phone2Result.value,
      rates: { ...DEFAULT_RATES, ...rates },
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
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid customer id', errors: { id: 'Invalid customer id' } });
    }
    const errors = {};
    const name = asTrimmedString(req.body.name);
    if (!name) errors.name = 'Customer name is required';
    else if (name.length > 120) errors.name = 'Customer name must be 120 characters or less';

    const phoneResult = validatePhone(req.body.phone, { label: 'Mobile number' });
    if (phoneResult.error) errors.phone = phoneResult.error;
    const phone2Result = validatePhone(req.body.phone2, { label: 'Secondary mobile number' });
    if (phone2Result.error) errors.phone2 = phone2Result.error;

    const addr = asTrimmedString(req.body.addr);
    const name2 = asTrimmedString(req.body.name2);
    if (addr.length > 500) errors.addr = 'Address must be 500 characters or less';
    if (name2.length > 120) errors.name2 = 'Secondary contact name must be 120 characters or less';

    const { value: rates, errors: rateErrors } = validateRates(req.body.rates, SERVICE_KEYS);
    Object.assign(errors, rateErrors);

    if (Object.keys(errors).length > 0) {
      return sendValidation(res, errors);
    }

    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    customer.name = name;
    customer.phone = phoneResult.value;
    customer.addr = addr;
    customer.name2 = name2;
    customer.phone2 = phone2Result.value;

    if (req.body.rates && typeof req.body.rates === 'object') {
      customer.rates = { ...customer.rates, ...rates };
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
    if (!isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid customer id', errors: { id: 'Invalid customer id' } });
    }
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
