import { Schema, model, models } from 'mongoose';

const ContractItemSchema = new Schema({
  productId: { type: Schema.Types.ObjectId, ref: 'Product' }, // Optional, null if ad-hoc
  productName: { type: String, required: true },
  quantity: { type: Number, required: true },
  unitPrice: { type: Number, default: 0 },
  recipe: [{
    materialId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantityPerUnit: { type: Number, required: true },
    plannedWastePct: { type: Number, default: 0 } // Planned waste percentage for this material
  }]
});

const SpecialContractSchema = new Schema({
  contractNumber: { type: String, unique: true, required: true },
  customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
  title: { type: String }, // e.g. "فرش فندق الماسة"
  date: { type: Date, default: Date.now },
  deliveryDate: { type: Date },
  
  items: [ContractItemSchema],
  
  financials: {
    totalAmount: { type: Number, required: true },
    downPayment: { type: Number, default: 0 },
    remainingAmount: { type: Number, default: 0 }
  },

  status: { 
    type: String, 
    enum: ['draft', 'approved', 'in_production', 'completed', 'delivered', 'cancelled'], 
    default: 'draft' 
  },
  
  // Cross-references to auto-generated documents
  purchaseOrderId: { type: Schema.Types.ObjectId, ref: 'PurchaseInvoice' },
  workOrderIds: [{ type: Schema.Types.ObjectId, ref: 'WorkOrder' }],
  
}, { timestamps: true });

export default models.SpecialContract || model('SpecialContract', SpecialContractSchema);
