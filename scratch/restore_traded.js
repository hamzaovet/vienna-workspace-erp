const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

async function restoreTradedProducts() {
  const MONGODB_URI = "mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0";
  
  const backupFile = "d:\\Work\\orcaflow\\db_backup_1777249998471\\products.json";
  
  if (!fs.existsSync(backupFile)) {
    console.error("Backup file not found!");
    process.exit(1);
  }

  const backupData = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  const tradedProducts = backupData.filter(p => p.productType === 'traded');
  
  console.log(`Found ${tradedProducts.length} traded products to restore...`);

  await mongoose.connect(MONGODB_URI);
  const collection = mongoose.connection.db.collection('products');

  let restoredCount = 0;

  for (const prod of tradedProducts) {
    // Check if it already exists by SKU to avoid duplicates
    const exists = await collection.findOne({ sku: prod.sku });
    if (!exists) {
      // Transform to match IRON BOM Schema
      prod.type = 'kit'; // Or 'part', kit makes sense for full rooms/sets
      prod.unit = prod.baseUnitName || 'طقم';
      prod.isSellable = true; // Ensure they show on Storefront
      prod.manufacturingRecipe = []; // Empty since they are traded
      
      delete prod.recipe;
      delete prod.formula;
      // delete the _id to let mongo assign a new one, or keep it to preserve links. 
      // Keeping it is usually fine as long as there are no conflicts. 
      // I'll keep the _id to preserve their exact identity.
      
      await collection.insertOne(prod);
      console.log(`Restored: ${prod.name} (SKU: ${prod.sku})`);
      restoredCount++;
    } else {
       console.log(`Skipped (Already exists): ${prod.name} (SKU: ${prod.sku})`);
    }
  }

  console.log(`\n🎉 Successfully restored ${restoredCount} products!`);
  process.exit(0);
}

restoreTradedProducts().catch(err => {
  console.error("❌ Restore failed:", err);
  process.exit(1);
});
