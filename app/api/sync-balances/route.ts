import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Supplier from '@/models/Supplier';
import Customer from '@/models/Customer';
import PurchaseInvoice from '@/models/PurchaseInvoice';
import SalesInvoice from '@/models/SalesInvoice';
import PaymentReceipt from '@/models/PaymentReceipt';

export const dynamic = 'force-dynamic';

/**
 * Computes a supplier's net transaction balance (excluding openingBalance).
 * Net = credits (purchases) - debits (payments & returns)
 */
async function computeSupplierNetTransactions(supplierId: string): Promise<number> {
  const invoices = await PurchaseInvoice.find({ supplier: supplierId }).lean();
  let net = 0;
  for (const inv of invoices) {
    if ((inv as any).invoiceType !== 'return') {
      net += Number((inv as any).totalAmount || 0);  // credit: they're owed
      net -= Number((inv as any).amountPaid || 0);   // debit: we paid
    } else {
      net -= Number((inv as any).totalAmount || 0);  // debit: return reduces their credit
      net += Number((inv as any).amountPaid || 0);   // credit: they refunded us
    }
  }

  const receipts = await PaymentReceipt.find({ partyId: supplierId, partyModel: 'Supplier', status: 'posted' }).lean();
  for (const rec of receipts) {
    if ((rec as any).receiptType === 'CashOut') {
      net -= Number((rec as any).amount || 0);  // debit: we paid them
    } else {
      net += Number((rec as any).amount || 0);  // credit: they refunded us
    }
  }

  return net;
}

/**
 * Computes a customer's net transaction balance (excluding openingBalance).
 * Net = debits (our sales to them) - credits (their payments to us)
 * 
 * NOTE: Contract down payments are captured inside SalesInvoice.amountPaid.
 * We do NOT add them separately to avoid double-counting.
 */
async function computeCustomerNetTransactions(customerId: string): Promise<number> {
  const invoices = await SalesInvoice.find({ customer: customerId }).lean();
  let net = 0;
  for (const inv of invoices) {
    if ((inv as any).invoiceType === 'invoice') {
      net += Number((inv as any).totalAmount || 0);  // debit: customer owes us
      net -= Number((inv as any).amountPaid || 0);   // credit: they already paid
    } else if ((inv as any).invoiceType === 'return') {
      net -= Number((inv as any).totalAmount || 0);  // credit: we returned
      net += Number((inv as any).amountPaid || 0);   // debit: refund to us
    }
  }

  const receipts = await PaymentReceipt.find({ partyId: customerId, partyModel: 'Customer', status: 'posted' }).lean();
  for (const rec of receipts) {
    if ((rec as any).receiptType === 'CashIn') {
      net -= Number((rec as any).amount || 0);  // credit: they paid us
    } else {
      net += Number((rec as any).amount || 0);  // debit: we refunded them
    }
  }

  return net;
}

export async function GET() {
  await connectToDatabase();
  const results: string[] = [];

  // ─── Sync Suppliers ───────────────────────────────────────────────────
  const suppliers = await Supplier.find({});
  for (const sup of suppliers) {
    const existingOpening = Number((sup as any).openingBalance) || 0;
    const netTx = await computeSupplierNetTransactions(sup._id.toString());

    // MIGRATION: If openingBalance was never explicitly set (=0) but we know the
    // current balance is correct, derive openingBalance from the difference.
    let openingBalance = existingOpening;
    if (existingOpening === 0) {
      const prevBalance = Number((sup as any).currentBalance) || 0;
      const impliedOpening = prevBalance - netTx;
      // Only use implied opening if it's a non-trivial positive/negative value
      if (Math.abs(impliedOpening) > 0.01) {
        openingBalance = impliedOpening;
        (sup as any).openingBalance = openingBalance;
      }
    }

    const computed = openingBalance + netTx;
    const prev = Number((sup as any).currentBalance);
    results.push(`Supplier "${(sup as any).name}": opening=${openingBalance.toFixed(2)}, netTx=${netTx.toFixed(2)}, balance ${prev.toFixed(2)} → ${computed.toFixed(2)}`);
    (sup as any).currentBalance = computed;
    await sup.save();
  }

  // ─── Sync Customers ───────────────────────────────────────────────────
  const customers = await Customer.find({});
  for (const cus of customers) {
    const existingOpening = Number((cus as any).openingBalance) || 0;
    const netTx = await computeCustomerNetTransactions(cus._id.toString());

    let openingBalance = existingOpening;
    if (existingOpening === 0) {
      const prevBalance = Number((cus as any).currentBalance) || 0;
      const impliedOpening = prevBalance - netTx;
      if (Math.abs(impliedOpening) > 0.01) {
        openingBalance = impliedOpening;
        (cus as any).openingBalance = openingBalance;
      }
    }

    const computed = openingBalance + netTx;
    const prev = Number((cus as any).currentBalance);
    results.push(`Customer "${(cus as any).name}": opening=${openingBalance.toFixed(2)}, netTx=${netTx.toFixed(2)}, balance ${prev.toFixed(2)} → ${computed.toFixed(2)}`);
    (cus as any).currentBalance = computed;
    await cus.save();
  }

  return NextResponse.json({ success: true, results });
}
