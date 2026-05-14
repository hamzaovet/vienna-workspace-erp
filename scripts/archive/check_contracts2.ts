import connectToDatabase from './app/lib/mongodb.js';
import SpecialContract from './models/SpecialContract.js';

async function run() {
  await connectToDatabase();
  const c = await SpecialContract.findOne();
  if (c) {
    console.log("Contract:", c.orderNumber, c.status);
  } else {
    console.log("No contracts found.");
  }
  process.exit(0);
}
run();
