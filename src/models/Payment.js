import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    date: { type: String, required: true }, // YYYY-MM-DD
    amt: { type: Number, required: true, min: 0.01 },
    mode: { type: String, required: true, trim: true },
    mo: { type: String, default: '' }, // YYYY-MM or "" for on-account
    note: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

paymentSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    ret.cid = String(ret.customerId);
    delete ret._id;
    return ret;
  },
});

export const Payment = mongoose.model('Payment', paymentSchema);
