const mongoose = require('mongoose');

async function listProducts() {
  const MONGODB_URI = "mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0";
  await mongoose.connect(MONGODB_URI);
  
  const Product = mongoose.models.Product || mongoose.model('Product', new mongoose.Schema({
    sku: String,
    name: String
  }));

  const products = await Product.find({}, 'sku name').lean();
  console.log(JSON.stringify(products, null, 2));
  process.exit(0);
}

listProducts();
