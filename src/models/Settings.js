import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    shop: {
      name: { type: String, default: 'PressKart' },
      phone: { type: String, default: '' },
    },
    currentCustomerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    currentMonth: {
      type: String,
      default: null, // YYYY-MM
    },
    fyCounters: {
      type: Map,
      of: Number,
      default: () => ({}),
    },
  },
  { timestamps: true }
);

export const Settings = mongoose.model('Settings', settingsSchema);
