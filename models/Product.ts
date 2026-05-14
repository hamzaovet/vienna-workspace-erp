import { Schema, model, models } from 'mongoose';
import { ProductType, ProductCategoryType } from '@/app/lib/enums';

const ProductSchema = new Schema({
  name: { type: String, required: true },
  sku: { type: String, unique: true, required: true },
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  origin: { type: String, enum: ['مُصنع', 'جاهز'], default: 'مُصنع' },

  /**
   * productLevel: Distinguishes individual production pieces from assembled sets.
   *
   * 'قطعة'  → Individual piece (سرير، دولاب، تسريحة)
   *           - Appears in Work Order dropdown for manufacturing
   *           - Has its own formula (raw materials)
   *           - Can be batched together to form a طقم
   *
   * 'طقم'   → Assembled set/room (غرفة نوم، غرفة سفرة)
   *           - Does NOT appear in Work Order dropdown
   *           - Assembled from completed piece work orders (via batchTag)
   *           - Has storefront components[] for catalog display
   *           - Sold as a complete unit to customers
   *
   * Default is 'قطعة' so all existing products remain in work orders.
   */
  type: { 
    type: String, 
    enum: Object.values(ProductCategoryType), 
    default: ProductCategoryType.PART,
    required: true,
    index: true
  },
  isSellable: { type: Boolean, default: false, index: true },
  stockQty: { type: Number, default: 0 },
  productionStockQty: { type: Number, default: 0 }, // وحدات خرجت من الإنتاج لم تُجمَّع بعد
  openingStockQty: { type: Number, default: 0 }, // رصيد أول المدة
  openingCost: { type: Number, default: 0 }, // تكلفة الافتتاحي
  unit: { type: String, required: true },
  packagingSize: { type: Number, default: 1 },
  baseUnitName: { type: String, default: 'قطعة' },
  costs: {
    manufacturing: { type: Number, default: 0 },
    purchase: { type: Number, default: 0 },
    packagingCost: { type: Number, default: 0 },
    overheadPercentage: { type: Number, default: 0 },
  },
  prices: {
    wholesale: { type: Number, required: true },
    retail: { type: Number, required: true },
    distributor: { type: Number, default: 0 },
    representative: { type: Number, default: 0 },
  },
  cartonPrice: { type: Number, default: 0 },
  unitsPerCarton: { type: Number, default: 1 },
  imageUrl: { type: String, default: "" },
  mainImage: { type: String, default: "" },
  description: { type: String, default: "" },
  components: [
    {
      name: { type: String },
      image: { type: String },
      dimensions: { type: String },
      material: { type: String }
    }
  ],
  productType: { type: String, enum: Object.values(ProductType), default: ProductType.MANUFACTURED, index: true },
  purchaseCost: { type: Number, default: 0 },
  avgCost: { type: Number, default: 0 },
  
  // التصنيع / التجميع
  manufacturingRecipe: [{
    materialId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true }
  }],
}, { timestamps: true });

// Clear the model from cache in development to force schema update
if (process.env.NODE_ENV === 'development') {
  delete models.Product;
}

export default models.Product || model('Product', ProductSchema);
