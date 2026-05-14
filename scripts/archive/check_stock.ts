import connectToDatabase from './app/lib/mongodb';
import Product from './models/Product';

async function checkStock() {
  await connectToDatabase();
  const products = await Product.find({ name: /أوركيد/ });
  for (const p of products) {
    console.log(`Name: ${p.name}`);
    console.log(`stockQty: ${p.stockQty}`);
    console.log(`productionStockQty: ${p.productionStockQty}`);
    console.log(`openingStockQty: ${p.openingStockQty}`);
    console.log('---');
  }
  process.exit(0);
}

checkStock();
