const mongoose = require('mongoose');

async function cleanUp() {
  await mongoose.connect('mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0');
  const Product = mongoose.models.Product || mongoose.model('Product', new mongoose.Schema({}, { strict: false }));
  const Category = mongoose.models.Category || mongoose.model('Category', new mongoose.Schema({}, { strict: false }));
  
  const allCats = await Category.find({}).lean();
  
  // Group by name
  const byName = {};
  for (const cat of allCats) {
    const name = cat.name.trim();
    if (!byName[name]) byName[name] = [];
    byName[name].push(cat);
  }
  
  let deletedCount = 0;
  let fixedProducts = 0;
  
  for (const [name, cats] of Object.entries(byName)) {
    if (cats.length > 1) {
      console.log(`Found ${cats.length} duplicates for "${name}"`);
      // Keep the first one
      const keep = cats[0];
      const removeIds = cats.slice(1).map(c => c._id);
      
      // Re-point products
      const res = await Product.updateMany(
        { category: { $in: removeIds } },
        { $set: { category: keep._id } }
      );
      fixedProducts += res.modifiedCount;
      
      // Delete duplicates
      const delRes = await Category.deleteMany({ _id: { $in: removeIds } });
      deletedCount += delRes.deletedCount;
    }
  }

  // Delete unused "Planet Emerald" materials just to clean up for him
  const emeraldNames = [
    'ديكور وإكسسوارات', 'مفروشات', 'خشب ومواد بناء', 'قماش وجلد',
    'معدن وتركيبات', 'زجاج ومرايا', 'دهانات وطلاء', 'إسفنج وحشو',
    'أخشاب', 'أقمشة', 'إكسسوارات ومستلزمات', 'مواد كيميائية ودهانات'
  ];
  
  const unusedCats = await Category.find({ name: { $in: emeraldNames } }).lean();
  for (const cat of unusedCats) {
    const isUsed = await Product.exists({ category: cat._id });
    if (!isUsed) {
      await Category.deleteOne({ _id: cat._id });
      console.log(`Deleted unused Emerald category: ${cat.name}`);
    }
  }

  console.log(`\n✅ Cleanup finished. Deleted ${deletedCount} duplicates, repointed ${fixedProducts} products.`);
  process.exit(0);
}

cleanUp().catch(console.error);
