import mongoose from 'mongoose';

const entryRatesSchema = new mongoose.Schema(
  {
    iron: { type: Number, default: null },
    kanji: { type: Number, default: null },
    saree: { type: Number, default: null },
    wash: { type: Number, default: null },
    others: { type: Number, default: null },
  },
  { _id: false }
);

const entrySchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    date: { type: String, required: true }, // YYYY-MM-DD
    month: { type: String, required: true, index: true }, // YYYY-MM
    iron: { type: Number, default: 0, min: 0 },
    kanji: { type: Number, default: 0, min: 0 },
    saree: { type: Number, default: 0, min: 0 },
    wash: { type: Number, default: 0, min: 0 },
    others: { type: Number, default: 0, min: 0 },
    r: { type: entryRatesSchema, default: () => ({}) },
  },
  { timestamps: true }
);

entrySchema.index({ customerId: 1, date: 1 }, { unique: true });

entrySchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    ret.cid = String(ret.customerId);
    delete ret._id;
    return ret;
  },
});

export const Entry = mongoose.model('Entry', entrySchema);
