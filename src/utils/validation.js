export function asTrimmedString(v) {
  return String(v ?? '').trim();
}

export function isValidObjectId(v) {
  return typeof v === 'string' && /^[a-f\d]{24}$/i.test(v);
}

export function isValidDateStr(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function isValidMonthStr(v) {
  if (!/^\d{4}-\d{2}$/.test(v || '')) return false;
  const [y, m] = v.split('-').map(Number);
  return y >= 2000 && y <= 2100 && m >= 1 && m <= 12;
}

export function parsePositiveNumber(v, { min = 0, max = Infinity, allowZero = true } = {}) {
  if (v === '' || v === null || v === undefined) {
    return { error: 'is required' };
  }
  const n = Number(v);
  if (!Number.isFinite(n)) return { error: 'must be a number' };
  if (!allowZero && !(n > min)) return { error: `must be greater than ${min}` };
  if (allowZero && n < min) return { error: `must be at least ${min}` };
  if (n > max) return { error: `must be at most ${max}` };
  return { value: n };
}

export function validatePhone(v, { required = false, label = 'Phone' } = {}) {
  const s = asTrimmedString(v);
  if (!s) return required ? { error: `${label} is required` } : { value: '' };
  if (!/^[0-9+\-\s()]{7,20}$/.test(s)) {
    return { error: `${label} must be 7-20 characters (digits, spaces, + - ( ))` };
  }
  const digits = s.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return { error: `${label} must contain 7-15 digits` };
  }
  return { value: s };
}

export function validateRates(rates, serviceKeys) {
  const errors = {};
  const clean = {};
  if (rates === undefined) return { value: clean, errors };
  if (!rates || typeof rates !== 'object' || Array.isArray(rates)) {
    return { value: clean, errors: { rates: 'Rates must be an object' } };
  }
  for (const key of serviceKeys) {
    if (rates[key] === undefined) continue;
    const { value, error } = parsePositiveNumber(rates[key], { min: 0, max: 100000, allowZero: true });
    if (error) errors[`rates.${key}`] = `Rate ${error}`;
    else clean[key] = value;
  }
  return { value: clean, errors };
}

export function sendValidation(res, errors, message = 'Validation failed') {
  return res.status(400).json({ error: message, errors });
}
