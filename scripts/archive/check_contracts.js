import mongoose from 'mongoose';
import SpecialContract from './models/SpecialContract.js';
import WorkOrder from './models/WorkOrder.js';

mongoose.connect('mongodb://127.0.0.1:27017/lomda_erp').then(async () => {
  const c = await SpecialContract.findById("69f2aea4b1ee921bf693dbad") || await SpecialContract.findOne();
  if (c) {
    console.log("Contract:", c.orderNumber, c.status);
    const wos = await WorkOrder.find({ contractId: c._id });
    console.log("Work Orders:", wos.map(w => w.status));
  } else {
    console.log("Contract not found.");
  }
  process.exit(0);
});
