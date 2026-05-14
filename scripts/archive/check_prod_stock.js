import mongoose from 'mongoose';
import Product from './models/Product.js';

mongoose.connect('mongodb://127.0.0.1:27017/lomda_erp').then(async () => {
  const p = await Product.find({ productionStockQty: { $gt: 0 } });
  console.log(p.map(x => x.name + ': ' + x.productionStockQty));
  process.exit(0);
});
