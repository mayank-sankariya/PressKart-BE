import mongoose from 'mongoose';
import { DEFAULT_RATES } from '../constants/services.js';

const ratesSchema = new mongoose.Schema(
  {
    iron: { type: Number, default: DEFAULT_RATES.iron },
    kanji: { type: Number, default: DEFAULT_RATES.kanji },
    saree: { type: Number, default: DEFAULT_RATES.saree },
    wash: { type: Number, default: DEFAULT_RATES.wash },
    others: { type: Number, default: DEFAULT_RATES.others },
  },
  { _id: false }
);

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, default: '', trim: true },
    addr: { type: String, default: '', trim: true },
    name2: { type: String, default: '', trim: true },
    phone2: { type: String, default: '', trim: true },
    rates: { type: ratesSchema, default: () => ({ ...DEFAULT_RATES }) },
  },
  { timestamps: true }
);

customerSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    return ret;
  },
});

export const Customer = mongoose.model('Customer', customerSchema);
