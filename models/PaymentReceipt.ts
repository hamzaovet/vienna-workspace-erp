import mongoose from 'mongoose';

const PaymentReceiptSchema = new mongoose.Schema({
  receiptNumber: { type: String, required: true, unique: true },
  receiptType: { type: String, enum: ['CashIn', 'CashOut'], required: true }, // CashIn (Customer), CashOut (Supplier)
  referenceOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' }, // Can be null for independent payments
  
  partyId: { type: mongoose.Schema.Types.ObjectId, refPath: 'partyModel', required: true },
  partyModel: { type: String, enum: ['Customer', 'Supplier'], required: true },
  
  amount: { type: Number, required: true },
  paymentMethod: { type: String, enum: ['Cash', 'Transfer', 'Check'], required: true },
  notes: { type: String },
  
  status: { type: String, enum: ['draft', 'posted', 'reversed'], default: 'posted' },
  postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' } // Must be Cashier
}, { timestamps: true });

export default mongoose.models.PaymentReceipt || mongoose.model('PaymentReceipt', PaymentReceiptSchema);
