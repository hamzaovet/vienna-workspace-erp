import mongoose, { Schema, model, models } from 'mongoose';

const WorkOrderSchema = new Schema({
  orderNumber: { type: String, unique: true, required: true },
  /**
   * batchTag: Optional label to group multiple piece-level work orders into a set.
   * Example: "غرفة نوم فندقية - دفعة 1" can tag orders for:
   *   - 20x سرير
   *   - 20x دولاب
   *   - 20x تسريحة
   * This allows batch grouping after individual piece production is done.
   */
  batchTag: { type: String, default: '', trim: true },
  specialContractId: { type: Schema.Types.ObjectId, ref: 'SpecialContract' },
  status: { type: String, enum: ['pending', 'completed'], default: 'pending' },
  actualYield: { type: Number, default: 0 },
  normalSpoilage: { type: Number, default: 0 },
  abnormalSpoilage: { type: Number, default: 0 },
  abnormalLossValue: { type: Number, default: 0 },
  materialsUsed: [
    {
      materialId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
      qty: { type: Number, required: true },
    }
  ],
  outputProduct: {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    qty: { type: Number, required: true },
  },
  additionalCosts: { type: Number, default: 0 },
  normalWastePct: { type: Number, default: 0 },
  abnormalWastePct: { type: Number, default: 0 },
}, { timestamps: true });

if (mongoose.models.WorkOrder) {
  delete mongoose.models.WorkOrder;
}

export default models.WorkOrder || model('WorkOrder', WorkOrderSchema);
