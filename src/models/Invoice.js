import mongoose from 'mongoose';

const invoiceSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    month: { type: String, required: true }, // YYYY-MM
    invoiceNo: { type: String, required: true }, // YY-YY-NNN
  },
  { timestamps: true }
);

invoiceSchema.index({ customerId: 1, month: 1 }, { unique: true });

invoiceSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = String(ret._id);
    ret.cid = String(ret.customerId);
    delete ret._id;
    return ret;
  },
});

export const Invoice = mongoose.model('Invoice', invoiceSchema);
