const mongoose = require('mongoose');

async function exorcise() {
  await mongoose.connect('mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0');
  const Product = mongoose.models.Product || mongoose.model('Product', new mongoose.Schema({}, { strict: false }));
  const Category = mongoose.models.Category || mongoose.model('Category', new mongoose.Schema({}, { strict: false }));
  
  // Find his 3 holy categories
  const homeCat = await Category.findOne({ name: 'أثاث منزلي' }).lean();
  const officeCat = await Category.findOne({ name: 'أثاث مكتبي' }).lean();
  const bedsCat = await Category.findOne({ name: 'سراير' }).lean();

  if (!homeCat || !officeCat || !bedsCat) {
    console.log("Missing holy categories!");
  }

  // 1. Move products to the 3 holy categories
  const products = await Product.find({}).lean();
  let updated = 0;
  for (const p of products) {
    const name = p.name.toLowerCase();
    let targetCatId = null;
    
    if (name.includes('مكتب') || name.includes('اجتماعات') || name.includes('office') || name.includes('boardroom')) {
      targetCatId = officeCat._id;
    } else if (name.includes('سرير') || name.includes('مرتبة') || name.includes('bed')) {
      targetCatId = bedsCat._id;
    } else {
      // Anything else (سفرة، معيشة، نوم، انتريه، صالون) goes to أثاث منزلي
      targetCatId = homeCat._id;
    }

    if (p.category?.toString() !== targetCatId.toString()) {
      await Product.findByIdAndUpdate(p._id, { category: targetCatId });
      updated++;
      console.log(`Re-linked: ${p.name} -> ${targetCatId === homeCat._id ? 'أثاث منزلي' : targetCatId === officeCat._id ? 'أثاث مكتبي' : 'سراير'}`);
    }
  }

  // 2. Delete ALL categories except the 3 holy ones
  const allowedIds = [homeCat._id.toString(), officeCat._id.toString(), bedsCat._id.toString()];
  const ghosts = await Category.find({ _id: { $nin: allowedIds } }).lean();
  
  let deleted = 0;
  for (const ghost of ghosts) {
    await Category.findByIdAndDelete(ghost._id);
    console.log(`Exorcised ghost category: ${ghost.name}`);
    deleted++;
  }

  console.log(`\n✅ Exorcism complete! Repointed ${updated} products and deleted ${deleted} ghost categories.`);
  process.exit(0);
}

exorcise().catch(console.error);
