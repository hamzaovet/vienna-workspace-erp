import mongoose from 'mongoose';

const OrderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true },
  orderType: { type: String, enum: ['Sales', 'Purchase'], required: true },
  partyId: { type: mongoose.Schema.Types.ObjectId, refPath: 'partyModel', required: true },
  partyModel: { type: String, enum: ['Customer', 'Supplier'], required: true },
  
  items: [{
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    qtyOrdered: { type: Number, required: true },
    qtyDelivered: { type: Number, default: 0 }, // Track fulfillment
    unitPrice: { type: Number, required: true },
    lineTotal: { type: Number, required: true }
  }],
  
  totalAmount: { type: Number, required: true },
  amountPaid: { type: Number, default: 0 }, // Track financial settlement
  
  // Workflow Statuses
  fulfillmentStatus: { 
    type: String, 
    enum: ['pending', 'partial', 'delivered'], 
    default: 'pending' 
  },
  paymentStatus: { 
    type: String, 
    enum: ['unpaid', 'partially_paid', 'paid'], 
    default: 'unpaid' 
  },
  status: { // Overall Status
    type: String, 
    enum: ['draft', 'approved', 'completed', 'cancelled'], 
    default: 'draft' 
  },
  
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

export default mongoose.models.Order || mongoose.model('Order', OrderSchema);
