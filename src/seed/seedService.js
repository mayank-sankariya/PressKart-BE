import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import { Customer } from '../models/Customer.js';
import { Entry } from '../models/Entry.js';
import { Payment } from '../models/Payment.js';
import { Invoice } from '../models/Invoice.js';
import { Settings } from '../models/Settings.js';
import { DEFAULT_RATES } from '../constants/services.js';

function loadDummyData() {
  const raw = readFileSync(new URL('./dummyData.json', import.meta.url), 'utf8');
  return JSON.parse(raw);
}

function customerPayload(c) {
  return {
    name: c.name,
    phone: c.phone || '',
    addr: c.addr || '',
    name2: c.name2 || '',
    phone2: c.phone2 || '',
    rates: { ...DEFAULT_RATES, ...(c.rates || {}) },
  };
}

/**
 * Records imported directly from the seed JSON files (e.g. via mongoimport) have
 * a `customerName` field but no `customerId`, so they can never be linked to a
 * customer. Those rows are unusable and are removed here before re-syncing.
 */
async function purgeOrphaned() {
  const db = mongoose.connection.db;
  const filter = { $or: [{ customerId: { $exists: false } }, { customerId: null }] };
  let removed = 0;
  for (const name of ['entries', 'payments', 'invoices']) {
    try {
      const res = await db.collection(name).deleteMany(filter);
      removed += res.deletedCount || 0;
    } catch {
      // collection may not exist yet
    }
  }
  return removed;
}

/**
 * Seed / sync the database from dummyData.json.
 *
 * - `reset: true` wipes every collection first (used by `npm run seed`).
 * - `reset: false` (server startup) is non-destructive: it adds missing customers
 *   and missing sample entries/payments/invoices, repairs orphaned rows, and never
 *   overwrites records the user has already edited.
 */
export async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Promise.all([
      Customer.deleteMany({}),
      Entry.deleteMany({}),
      Payment.deleteMany({}),
      Invoice.deleteMany({}),
      Settings.deleteMany({}),
    ]);
  }

  const data = loadDummyData();
  const purged = reset ? 0 : await purgeOrphaned();

  let createdCustomers = 0;
  for (const c of data.customers || []) {
    const exists = await Customer.findOne({ name: c.name });
    if (!exists) {
      await Customer.create(customerPayload(c));
      createdCustomers++;
    }
  }

  const customers = await Customer.find().sort({ createdAt: 1 });
  const byName = new Map(customers.map((c) => [c.name, c]));
  const defaultCust = byName.get(data.defaultCustomer) || customers[0] || null;

  let entries = 0;
  for (const row of data.entries || []) {
    const cust = byName.get(row.customerName);
    if (!cust) continue;
    const date = row.date;
    const payload = {
      customerId: cust._id,
      date,
      month: row.month || date.slice(0, 7),
      iron: row.iron || 0,
      kanji: row.kanji || 0,
      saree: row.saree || 0,
      wash: row.wash || 0,
      others: row.others || 0,
      r: { ...DEFAULT_RATES, ...(cust.rates?.toObject?.() ?? cust.rates), ...(row.r || {}) },
    };
    const res = await Entry.updateOne(
      { customerId: cust._id, date },
      { $setOnInsert: payload },
      { upsert: true }
    );
    if (res.upsertedCount) entries++;
  }

  let payments = 0;
  for (const p of data.payments || []) {
    const cust = byName.get(p.customerName);
    if (!cust) continue;
    const payload = {
      customerId: cust._id,
      date: p.date,
      amt: p.amt,
      mode: p.mode || 'Cash',
      mo: p.mo || '',
      note: p.note || '',
    };
    const exists = await Payment.exists({
      customerId: cust._id,
      date: payload.date,
      amt: payload.amt,
      mo: payload.mo,
      mode: payload.mode,
    });
    if (!exists) {
      await Payment.create(payload);
      payments++;
    }
  }

  let invoices = 0;
  for (const inv of data.invoices || []) {
    const cust = byName.get(inv.customerName);
    if (!cust) continue;
    const res = await Invoice.updateOne(
      { customerId: cust._id, month: inv.month },
      { $setOnInsert: { customerId: cust._id, month: inv.month, invoiceNo: inv.invoiceNo } },
      { upsert: true }
    );
    if (res.upsertedCount) invoices++;
  }

  let settings = await Settings.findOne({ key: 'default' });
  if (!settings) {
    settings = new Settings({ key: 'default', shop: data.shop || { name: 'PressKart', phone: '' } });
  }
  if (!settings.shop || !settings.shop.name) {
    settings.shop = data.shop || { name: 'PressKart', phone: '' };
  }
  if (!settings.currentCustomerId && defaultCust) {
    settings.currentCustomerId = defaultCust._id;
  }
  const fy = Object.fromEntries(settings.fyCounters || []);
  for (const [key, value] of Object.entries(data.fyCounters || {})) {
    fy[key] = Math.max(fy[key] || 0, value);
  }
  settings.fyCounters = fy;
  await settings.save();

  return {
    seeded: createdCustomers > 0 || entries > 0 || payments > 0 || invoices > 0,
    createdCustomers,
    entries,
    payments,
    invoices,
    purged,
    customers: customers.length,
    selectedCustomerId: defaultCust ? String(defaultCust._id) : null,
  };
}
