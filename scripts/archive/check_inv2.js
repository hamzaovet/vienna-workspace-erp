const mongoose = require('mongoose');

async function check() {
  await mongoose.connect('mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0');
  const Product = mongoose.models.Product || mongoose.model('Product', new mongoose.Schema({}, { strict: false }));
  
  const products = await Product.find({}).lean();
  let totalValue = 0;
  console.log("INVENTORY BREAKDOWN:");
  products.forEach(p => {
    const qty = p.stockQty || 0;
    const avg = p.avgCost || 0;
    const val = qty * avg;
    totalValue += val;
    if (qty > 0) {
      console.log(`- ${p.name}: Qty ${qty} * avgCost ${avg} = ${val} (Type: ${p.productType})`);
      console.log(`  purchaseCost: ${p.purchaseCost}, manufacturingCost: ${p.costs?.manufacturing}, openingCost: ${p.openingCost}`);
    }
  });
  console.log(`TOTAL CALCULATED VALUE: ${totalValue}`);
  process.exit(0);
}
check();
