const mongoose = require('mongoose');

async function check() {
  await mongoose.connect('mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0');
  const Product = mongoose.models.Product || mongoose.model('Product', new mongoose.Schema({}, { strict: false }));
  
  const products = await Product.find({}).lean();
  let totalValue = 0;
  console.log("INVENTORY BREAKDOWN:");
  products.forEach(p => {
    const qty = p.stock || 0;
    let cost = 0;
    if (p.productType === 'traded') {
      cost = p.purchaseCost || 0;
    } else {
      cost = (p.costs?.manufacturing || 0) + (p.costs?.packagingCost || 0);
    }
    const val = qty * cost;
    totalValue += val;
    if (qty > 0) {
      console.log(`- ${p.name}: Qty ${qty} * Cost ${cost} = ${val} (Type: ${p.productType})`);
    }
    
    if (p.name.includes('سرير')) {
       console.log(`\nRECIPE for ${p.name}:`);
       console.log(JSON.stringify(p.manufacturingRecipe, null, 2));
    }
  });
  console.log(`TOTAL CALCULATED VALUE: ${totalValue}`);
  process.exit(0);
}
check();
