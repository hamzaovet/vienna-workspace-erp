const mongoose = require('mongoose');

async function checkCollections() {
  const MONGODB_URI = "mongodb://localhost:27017/lomda_erp";
  await mongoose.connect(MONGODB_URI);
  
  const collections = await mongoose.connection.db.listCollections().toArray();
  console.log("Collections:", collections.map(c => c.name));
  
  for (const coll of collections) {
    const count = await mongoose.connection.db.collection(coll.name).countDocuments({
      $or: [
        { sku: { $regex: /^(TABLE|LEG)/i } },
        { name: { $regex: /^(TABLE|LEG)/i } }
      ]
    });
    if (count > 0) {
      console.log(`Found ${count} matches in ${coll.name}`);
    }
  }
  
  process.exit(0);
}

checkCollections();
