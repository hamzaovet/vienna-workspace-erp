const mongoose = require('mongoose');

async function cleanup() {
  const URIS = [
    "mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orca_db?appName=Cluster0",
    "mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0"
  ];

  for (const uri of URIS) {
    console.log(`🧹 Cleaning DB: ${uri.split('/').pop().split('?')[0]}...`);
    const conn = await mongoose.createConnection(uri).asPromise();
    
    const Product = conn.models.Product || conn.model('Product', new mongoose.Schema({
      sku: String,
      name: String
    }));

    const TARGET_NAMES = ['ايفون 13 برو'];
    const TARGET_IDS = [
      '69ed258565cf7ea53d458be5', 
      '69ed258565cf7ea53d458be8'
    ];

    const result = await Product.deleteMany({
      $or: [
        { name: { $in: TARGET_NAMES } },
        { _id: { $in: TARGET_IDS.filter(id => mongoose.Types.ObjectId.isValid(id)).map(id => new mongoose.Types.ObjectId(id)) } },
        { sku: { $regex: /^(TABLE_|LEG_|WOOD_|NX-001|NX-MAT-01)/i } }
      ]
    });

    console.log(`✅ Deleted ${result.deletedCount} products from this DB.`);
    await conn.close();
  }
  
  process.exit(0);
}

cleanup().catch(err => {
  console.error("❌ Cleanup failed:", err);
  process.exit(1);
});
