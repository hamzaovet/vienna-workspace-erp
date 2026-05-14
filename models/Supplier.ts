import mongoose, { Schema, model, models } from 'mongoose';

const SupplierSchema = new Schema({
  name: { type: String, required: true },
  category: { type: String, enum: ['Raw', 'Finished'], required: true },
  phone: { type: String, required: true },
  openingBalance: { type: Number, default: 0 },
  currentBalance: { type: Number, default: 0 },
}, { timestamps: true });

// Force schema update in development
if (process.env.NODE_ENV === 'development') {
  delete models.Supplier;
}

export default models.Supplier || model('Supplier', SupplierSchema);
