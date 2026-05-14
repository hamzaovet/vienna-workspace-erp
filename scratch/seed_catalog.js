const mongoose = require('mongoose');

async function seed() {
  const MONGODB_URI = "mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0";
  await mongoose.connect(MONGODB_URI);
  
  console.log("🚀 EMERGENCY SEED INITIATED...");

  const CategorySchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String },
    type: { type: String, required: true },
  }, { timestamps: true });

  const ProductSchema = new mongoose.Schema({
    name: String,
    sku: String,
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    isSellable: Boolean,
    productType: String,
    imageUrl: String,
    mainImage: String,
    description: String,
    components: [mongoose.Schema.Types.Mixed],
    prices: mongoose.Schema.Types.Mixed,
    costs: mongoose.Schema.Types.Mixed,
    stockQty: Number,
    baseUnitName: String,
    productLevel: String
  });

  const Category = mongoose.models.Category || mongoose.model('Category', CategorySchema);
  const Product = mongoose.models.Product || mongoose.model('Product', ProductSchema);

  await Product.deleteMany({});
  await Category.deleteMany({});

  const homeCat = await Category.create({ 
    name: "أثاث منزلي", 
    description: "تصميمات عصرية لراحتك المنزلية", 
    type: 'منزلي' 
  });

  const officeCat = await Category.create({ 
    name: "أثاث مكتبي", 
    description: "حلول مكتبية متكاملة للشركات والمديرين", 
    type: 'مكتبي' 
  });

  const products = [
    {
      name: "غرفة نوم ماستر - الأوركيد",
      sku: "HOME-ORCHID-001",
      category: homeCat._id,
      isSellable: true,
      productType: 'manufactured',
      imageUrl: "https://images.unsplash.com/photo-1505693314120-0d443867891c?auto=format&fit=crop&w=800&q=80",
      mainImage: "https://images.unsplash.com/photo-1505693314120-0d443867891c?auto=format&fit=crop&w=800&q=80",
      description: "غرفة نوم كلاسيكية بتصميم الأوركيد الساحر، تجمع بين الفخامة والراحة.",
      components: [
        { name: 'سرير كينج', dimensions: '200x200 سم', material: 'خشب زان روماني + تنجيد' },
        { name: 'دولاب 6 درفة', dimensions: '240x220 سم', material: 'MDF إسباني' }
      ],
      prices: { retail: 45000, wholesale: 38000, distributor: 35000, representative: 36000 },
      costs: { manufacturing: 0, purchase: 0, packagingCost: 0, overheadPercentage: 0 },
      stockQty: 5,
      baseUnitName: "طقم",
      productLevel: "طقم"
    },
    {
      name: "مكتب مدير تنفيذي - الألفا",
      sku: "OFFICE-ALPHA-001",
      category: officeCat._id,
      isSellable: true,
      productType: 'manufactured',
      imageUrl: "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=800&q=80",
      mainImage: "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=800&q=80",
      description: "مكتب مخصص للقيادة، يمنحك الهيبة والكفاءة في العمل.",
      components: [
        { name: 'مكتب مدير', dimensions: '220x100 سم', material: 'MDF مغطى بـ HPL' },
        { name: 'كرسي هيدروليك', dimensions: '75x70 سم', material: 'جلد طبيعي فاخر' }
      ],
      prices: { retail: 12500, wholesale: 10500, distributor: 9500, representative: 9800 },
      costs: { manufacturing: 0, purchase: 0, packagingCost: 0, overheadPercentage: 0 },
      stockQty: 10,
      baseUnitName: "قطعة",
      productLevel: "قطعة"
    }
  ];

  for (const p of products) {
    await Product.create(p);
  }

  console.log(`✅ Seed complete. Created ${products.length} premium products.`);
  process.exit(0);
}

seed().catch(err => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
