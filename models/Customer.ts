import { Schema, model, models } from 'mongoose';

const CustomerSchema = new Schema({
  name: { type: String, required: true },
  phone: { type: String },
  address: { type: String },
  pricingTier: { 
    type: String, 
    enum: ['قطاعي', 'جملة', 'موزع', 'مندوب'], 
    default: 'قطاعي' 
  },
  customerType: { 
    type: String, 
    enum: ['external', 'internal_branch'], 
    default: 'external' 
  },
  openingBalance: { type: Number, default: 0 },
  currentBalance: { type: Number, default: 0 },
}, { timestamps: true });

// Force schema update in development
if (process.env.NODE_ENV === 'development') {
  delete models.Customer;
}

export default models.Customer || model('Customer', CustomerSchema);
