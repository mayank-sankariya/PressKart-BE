import { Router } from 'express';
import { Customer } from '../models/Customer.js';
import { Entry } from '../models/Entry.js';
import { Payment } from '../models/Payment.js';
import { Invoice } from '../models/Invoice.js';
import { getOrCreateSettings } from '../utils/settingsHelper.js';
import { seedDatabase } from '../seed/seedService.js';
import { SERVICE_KEYS, DEFAULT_RATES } from '../constants/services.js';
import {
  asTrimmedString,
  isValidMonthStr,
  isValidObjectId,
  sendValidation,
  validatePhone,
} from '../utils/validation.js';

const router = Router();

function currentMonthStr(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Format entries array into { [date]: entryObj } map for a single customer.
 */
function buildEntryMap(entries) {
  const map = {};
  for (const e of entries) {
    map[e.date] = {
      iron: e.iron || 0,
      kanji: e.kanji || 0,
      saree: e.saree || 0,
      wash: e.wash || 0,
      others: e.others || 0,
      r: e.r ? { ...(e.r.toObject?.() ?? e.r) } : {},
    };
  }
  return map;
}

/**
 * Resolve the rate for a service on a given date, mirroring the client logic:
 * nearest earlier override -> nearest later override -> customer default -> global default.
 */
function rateOn(custRates, date, key, map) {
  const keys = Object.keys(map)
    .filter((x) => map[x].r && map[x].r[key] != null && map[x].r[key] !== '')
    .sort();
  let prev = null;
  let next = null;
  for (const x of keys) {
    if (x < date) prev = x;
    else if (x > date && next === null) next = x;
  }
  if (prev) return +map[prev].r[key];
  if (next) return +map[next].r[key];
  return custRates && custRates[key] != null ? +custRates[key] || 0 : DEFAULT_RATES[key];
}

function entryAmount(custRates, entry, date, map) {
  let total = 0;
  for (const key of SERVICE_KEYS) {
    const qty = +entry[key] || 0;
    if (!qty) continue;
    const rate =
      entry.r && entry.r[key] != null && entry.r[key] !== ''
        ? +entry.r[key]
        : rateOn(custRates, date, key, map);
    total += qty * rate;
  }
  return total;
}

/**
 * GET /api/state?customerId=...&month=YYYY-MM
 * Returns shop settings, customer list, active customer, the selected month, and
 * ONLY the active customer's data. Daily entries are filtered server-side by month,
 * while month-wise billed totals and payment history (needed by the Payments tab)
 * are aggregated server-side.
 */
router.get('/', async (req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    const customers = await Customer.find().sort({ createdAt: 1 });

    let activeId = req.query.customerId || (settings.currentCustomerId ? String(settings.currentCustomerId) : null);
    if (!activeId || !customers.some((c) => String(c._id) === String(activeId))) {
      activeId = customers.length ? String(customers[0]._id) : null;
    }

    const requestedMonth = /^\d{4}-\d{2}$/.test(req.query.month || '')
      ? req.query.month
      : settings.currentMonth || currentMonthStr();

    let entries = {};
    let pay = [];
    const inv = {};
    const billedByMonth = {};
    const monthSet = new Set();

    if (activeId) {
      const [custEntries, custPayments, custInvoices] = await Promise.all([
        Entry.find({ customerId: activeId }).sort({ date: 1 }),
        Payment.find({ customerId: activeId }).sort({ date: -1, createdAt: -1 }),
        Invoice.find({ customerId: activeId }),
      ]);

      const activeCustomer = customers.find((c) => String(c._id) === String(activeId));
      const custRates = activeCustomer?.rates?.toObject?.() ?? activeCustomer?.rates ?? {};
      const fullMap = buildEntryMap(custEntries);

      for (const e of custEntries) {
        const plain = fullMap[e.date];
        if (!plain) continue;
        if (SERVICE_KEYS.some((k) => +plain[k] > 0)) {
          const mo = e.date.slice(0, 7);
          billedByMonth[mo] = (billedByMonth[mo] || 0) + entryAmount(custRates, plain, e.date, fullMap);
          monthSet.add(mo);
        }
      }

      pay = custPayments.map((p) => p.toJSON());
      for (const p of custPayments) {
        if (p.mo) monthSet.add(p.mo);
      }

      for (const item of custInvoices) {
        inv[`${activeId}|${item.month}`] = item.invoiceNo;
      }

      const prefix = `${requestedMonth}-`;
      for (const d of Object.keys(fullMap)) {
        if (d.startsWith(prefix)) entries[d] = fullMap[d];
      }
    }

    const fy = Object.fromEntries(settings.fyCounters || []);

    res.json({
      shop: {
        name: settings.shop?.name || '',
        phone: settings.shop?.phone || '',
      },
      cur: activeId,
      customers: customers.map((c) => c.toJSON()),
      month: requestedMonth,
      months: [...monthSet].sort().reverse(),
      billedByMonth,
      entries,
      pay,
      inv,
      fy,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/state/shop
 * Update shop header (name, phone).
 */
router.put('/shop', async (req, res, next) => {
  try {
    const errors = {};
    const name = asTrimmedString(req.body.name);
    if (!name) errors.name = 'Shop name is required';
    else if (name.length > 120) errors.name = 'Shop name must be 120 characters or less';

    const phoneResult = validatePhone(req.body.phone, { label: 'Phone' });
    if (phoneResult.error) errors.phone = phoneResult.error;
    if (Object.keys(errors).length > 0) return sendValidation(res, errors);

    const settings = await getOrCreateSettings();
    settings.shop = { name, phone: phoneResult.value };
    await settings.save();
    res.json({ shop: settings.shop });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/state/current-customer
 * Persist currently selected customer ID.
 */
router.put('/current-customer', async (req, res, next) => {
  try {
    const { customerId } = req.body;
    if (customerId !== null && customerId !== undefined && customerId !== '' && !isValidObjectId(customerId)) {
      return res.status(400).json({
        error: 'Invalid customer id',
        errors: { customerId: 'Invalid customer id' },
      });
    }
    const settings = await getOrCreateSettings();
    settings.currentCustomerId = customerId || null;
    await settings.save();
    res.json({ cur: settings.currentCustomerId ? String(settings.currentCustomerId) : null });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/state/current-month
 * Persist currently selected month (YYYY-MM) so the view stays in sync with the DB.
 */
router.put('/current-month', async (req, res, next) => {
  try {
    const { month } = req.body;
    if (!isValidMonthStr(month)) {
      return sendValidation(res, { month: 'Month must be a valid YYYY-MM value' });
    }
    const settings = await getOrCreateSettings();
    settings.currentMonth = month;
    await settings.save();
    res.json({ month: settings.currentMonth });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/state/seed
 * Reset and re-seed database from the sample data files.
 */
router.post('/seed', async (_req, res, next) => {
  try {
    const result = await seedDatabase({ reset: true });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
