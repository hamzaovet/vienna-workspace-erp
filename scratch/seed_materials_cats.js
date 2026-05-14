const mongoose = require('mongoose');

async function seedMaterialCategories() {
  const MONGODB_URI = "mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0";
  
  await mongoose.connect(MONGODB_URI);
  const collection = mongoose.connection.db.collection('categories');

  const defaultMaterialCategories = [
    { name: "أخشاب", description: "أخشاب طبيعية وصناعية", type: "material", createdAt: new Date(), updatedAt: new Date() },
    { name: "أقمشة", description: "أقمشة تنجيد وستائر", type: "material", createdAt: new Date(), updatedAt: new Date() },
    { name: "إكسسوارات ومستلزمات", description: "مسامير، مفصلات، زجاج", type: "material", createdAt: new Date(), updatedAt: new Date() },
    { name: "مواد كيميائية ودهانات", description: "غراء، لاكيه، ورنيش", type: "material", createdAt: new Date(), updatedAt: new Date() }
  ];

  let added = 0;
  for (const cat of defaultMaterialCategories) {
    const exists = await collection.findOne({ name: cat.name, type: "material" });
    if (!exists) {
      await collection.insertOne(cat);
      added++;
    }
  }

  console.log(`✅ Added ${added} material categories.`);
  process.exit(0);
}

seedMaterialCategories().catch(console.error);
