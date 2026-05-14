const mongoose = require('mongoose');

async function runMigration() {
  const URIS = [
    "mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orca_db?appName=Cluster0",
    "mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0"
  ];

  for (const uri of URIS) {
    console.log(`\n======================================================`);
    console.log(`🚀 MIGRATING DB: ${uri.split('/').pop().split('?')[0]}`);
    console.log(`======================================================`);
    
    const conn = await mongoose.createConnection(uri).asPromise();
    
    // We access the collection directly to bypass Mongoose schema validations 
    // since we are migrating fields that might conflict with the current strict schema.
    const collection = conn.collection('products');
    
    const products = await collection.find({}).toArray();
    let migratedCount = 0;

    for (const prod of products) {
      let needsUpdate = false;
      let updateDoc = { $set: {}, $unset: {} };

      // 1. Migrate type: 'raw' -> 'raw_material'
      if (prod.type === 'raw') {
        updateDoc.$set.type = 'raw_material';
        needsUpdate = true;
      }
      // If it doesn't have a type, set a default
      if (!prod.type) {
         updateDoc.$set.type = 'part';
         needsUpdate = true;
      }

      // 2. Ensure unit exists
      if (!prod.unit) {
         if (prod.type === 'raw' || prod.type === 'raw_material') {
           updateDoc.$set.unit = 'لوح'; // default for raw
         } else {
           updateDoc.$set.unit = 'قطعة'; // default for part/kit
         }
         needsUpdate = true;
      }

      // 3. Migrate recipe/formula to manufacturingRecipe
      if (!prod.manufacturingRecipe) {
        let newRecipe = [];
        if (prod.recipe && Array.isArray(prod.recipe)) {
          newRecipe = prod.recipe.map(r => ({
            materialId: r.materialId,
            quantity: r.qtyNeeded || 0
          }));
          updateDoc.$unset.recipe = "";
        } else if (prod.formula && Array.isArray(prod.formula)) {
          newRecipe = prod.formula.map(f => ({
            materialId: f.materialId,
            quantity: f.qtyPerUnit || 0
          }));
          updateDoc.$unset.formula = "";
        }
        updateDoc.$set.manufacturingRecipe = newRecipe;
        needsUpdate = true;
      } else {
        // if it exists, check if old fields need deleting
        if (prod.recipe !== undefined) { updateDoc.$unset.recipe = ""; needsUpdate = true; }
        if (prod.formula !== undefined) { updateDoc.$unset.formula = ""; needsUpdate = true; }
      }

      if (needsUpdate) {
        // Clean up empty $set / $unset
        if (Object.keys(updateDoc.$set).length === 0) delete updateDoc.$set;
        if (Object.keys(updateDoc.$unset).length === 0) delete updateDoc.$unset;
        
        await collection.updateOne({ _id: prod._id }, updateDoc);
        migratedCount++;
      }
    }
    
    console.log(`✅ Migrated ${migratedCount} products in this DB.`);
    await conn.close();
  }
  
  console.log(`\n🎉 MIGRATION COMPLETED SUCCESSFULLY.`);
  process.exit(0);
}

runMigration().catch(err => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});
