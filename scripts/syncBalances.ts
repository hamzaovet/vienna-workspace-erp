import fs from 'fs';
import path from 'path';

// Parse .env.local manually
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envConfig = fs.readFileSync(envPath, 'utf-8').split('\n');
  envConfig.forEach(line => {
    const match = line.match(/^([^=]+)=(.*)$/);
    if (match) {
      process.env[match[1].trim()] = match[2].trim().replace(/^"|"$/g, '');
    }
  });
}

async function run() {
  const connectToDatabase = (await import('../lib/mongodb')).default;
  const Supplier = (await import('../models/Supplier')).default;
  const Customer = (await import('../models/Customer')).default;
  const { getSupplierLedger, getCustomerLedger } = await import('../app/lib/actions/ledgers');

  await connectToDatabase();
  console.log('connected');

  // Suppliers
  const suppliers = await Supplier.find({});
  for (const sup of suppliers) {
    const res = await getSupplierLedger(sup._id.toString());
    if (res.success) {
      let finalBalance = 0;
      if (res.data.entries.length > 0) {
        finalBalance = res.data.entries[res.data.entries.length - 1].balance;
      } else {
        finalBalance = sup.openingBalance || 0;
      }
      
      console.log(`Supplier ${sup.name}: Updating currentBalance from ${sup.currentBalance} to ${finalBalance}`);
      sup.currentBalance = finalBalance;
      await sup.save();
    }
  }

  // Customers
  const customers = await Customer.find({});
  for (const cus of customers) {
    const res = await getCustomerLedger(cus._id.toString());
    if (res.success) {
      let finalBalance = 0;
      if (res.data.entries.length > 0) {
        finalBalance = res.data.entries[res.data.entries.length - 1].balance;
      } else {
        finalBalance = cus.openingBalance || 0;
      }
      
      console.log(`Customer ${cus.name}: Updating currentBalance from ${cus.currentBalance} to ${finalBalance}`);
      cus.currentBalance = finalBalance;
      await cus.save();
    }
  }

  console.log('done');
  process.exit(0);
}

run().catch(console.error);
