import { Settings } from '../models/Settings.js';

/**
 * Ensure singleton settings document exists and return it.
 */
export async function getOrCreateSettings() {
  let settings = await Settings.findOne({ key: 'default' });
  if (!settings) {
    settings = await Settings.create({
      key: 'default',
      shop: { name: 'PressKart', phone: '' },
      currentCustomerId: null,
      currentMonth: null,
      fyCounters: {},
    });
  }
  return settings;
}

/**
 * Compute Indian financial year label (e.g. '26-27') for a YYYY-MM month string.
 */
export function fyOf(mo) {
  const [y, m] = mo.split('-').map(Number);
  const a = m >= 4 ? y : y - 1;
  return String(a % 100).padStart(2, '0') + '-' + String((a + 1) % 100).padStart(2, '0');
}
