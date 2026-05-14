const mongoose = require('mongoose');

async function check() {
  await mongoose.connect('mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0');
  const Product = mongoose.models.Product || mongoose.model('Product', new mongoose.Schema({}, { strict: false }));
  
  const products = await Product.find({ isSellable: true }).lean();
  products.forEach(p => {
    console.log(`${p.name} -> ${p.category} | type: ${typeof p.category} | isObjectId: ${p.category instanceof mongoose.Types.ObjectId}`);
  });
  process.exit(0);
}
check();
