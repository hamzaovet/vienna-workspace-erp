'use server'

import connectToDatabase from '@/lib/mongodb';
import Customer from '@/models/Customer';
import Supplier from '@/models/Supplier';
import SalesInvoice from '@/models/SalesInvoice';
import PurchaseInvoice from '@/models/PurchaseInvoice';
import PaymentReceipt from '@/models/PaymentReceipt';
import TreasuryTransaction from '@/models/TreasuryTransaction';

// Helper to format dates consistently
const formatDate = (date: Date) => date.toISOString();

export async function getCustomerLedger(customerId: string) {
  await connectToDatabase();
  try {
    const customer = await Customer.findById(customerId).lean();
    if (!customer) throw new Error("العميل غير موجود");

    const entries: any[] = [];

    // 1. Sales Invoices & Returns
    const invoices = await SalesInvoice.find({ customer: customerId }).lean();
    for (const inv of invoices) {
      if (inv.invoiceType === 'invoice') {
        // Debit: Sale amount
        entries.push({
          id: `inv-${inv._id}`,
          date: inv.date || inv.createdAt,
          type: 'فاتورة مبيعات',
          reference: inv.invoiceNumber,
          debit: inv.totalAmount,
          credit: 0,
          description: `قيمة الفاتورة ${inv.invoiceNumber}`
        });
        // Credit: Cash paid at time of invoice
        if (inv.amountPaid > 0) {
          entries.push({
            id: `inv-pay-${inv._id}`,
            date: inv.date || inv.createdAt,
            type: 'سداد نقدي',
            reference: inv.invoiceNumber,
            debit: 0,
            credit: inv.amountPaid,
            description: `سداد نقدي للفاتورة ${inv.invoiceNumber}`
          });
        }
      } else if (inv.invoiceType === 'return') {
        // Credit: Return value
        entries.push({
          id: `ret-${inv._id}`,
          date: inv.date || inv.createdAt,
          type: 'مرتجع مبيعات',
          reference: inv.invoiceNumber,
          debit: 0,
          credit: inv.totalAmount,
          description: `قيمة المرتجع ${inv.invoiceNumber}`
        });
        // Debit: Cash refunded
        if (inv.amountPaid > 0) {
          entries.push({
            id: `ret-pay-${inv._id}`,
            date: inv.date || inv.createdAt,
            type: 'رد نقدي',
            reference: inv.invoiceNumber,
            debit: inv.amountPaid,
            credit: 0,
            description: `رد نقدي للمرتجع ${inv.invoiceNumber}`
          });
        }
      }
    }

    // NOTE: Special Contract down payments are NOT listed separately here.
    // They are already captured inside the SalesInvoice.amountPaid at delivery time.
    // Adding them again here would cause double-counting in the ledger.

    // 2. Independent Payment Receipts (if any exist later)
    const receipts = await PaymentReceipt.find({ partyId: customerId, partyModel: 'Customer', status: 'posted' }).lean();
    for (const rec of receipts) {
      if (rec.receiptType === 'CashIn') {
        entries.push({
          id: `rec-${rec._id}`,
          date: rec.date || rec.createdAt,
          type: 'سند قبض',
          reference: rec.receiptNumber,
          debit: 0,
          credit: rec.amount,
          description: rec.notes || 'دفعة نقدية'
        });
      } else {
        entries.push({
          id: `rec-${rec._id}`,
          date: rec.date || rec.createdAt,
          type: 'سند صرف',
          reference: rec.receiptNumber,
          debit: rec.amount,
          credit: 0,
          description: rec.notes || 'رد دفعة نقدية'
        });
      }
    }

    // Sort entries chronologically
    entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // Calculate historical balance and find opening balance
    let calculatedBalance = 0;
    for (const e of entries) {
      calculatedBalance += (e.debit - e.credit);
    }

    const openingBalance = Number((customer as any).openingBalance) || 0;
    if (openingBalance !== 0) {
      entries.unshift({
        id: 'opening',
        date: new Date(0), // Place at the very beginning
        type: 'رصيد افتتاحي',
        reference: '-',
        debit: openingBalance > 0 ? openingBalance : 0,
        credit: openingBalance < 0 ? Math.abs(openingBalance) : 0,
        description: 'الرصيد الافتتاحي المدخل'
      });
    }

    // Calculate running balance
    let running = 0;
    for (const e of entries) {
      running += (e.debit - e.credit);
      e.balance = running;
      e.dateStr = new Date(e.date).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }

    return { success: true, data: JSON.parse(JSON.stringify({ customer, entries })) };

  } catch (error: any) {
    console.error("❌ Error fetching customer ledger:", error);
    return { success: false, error: error.message };
  }
}

export async function getSupplierLedger(supplierId: string) {
  await connectToDatabase();
  try {
    const supplier = await Supplier.findById(supplierId).lean();
    if (!supplier) throw new Error("المورد غير موجود");

    const entries: any[] = [];

    // 1. Purchase Invoices & Returns
    const invoices = await PurchaseInvoice.find({ supplier: supplierId }).lean();
    for (const inv of invoices) {
      if (inv.invoiceType !== 'return') {
        // Credit: Purchase amount (Supplier is a creditor)
        entries.push({
          id: `inv-${inv._id}`,
          date: inv.date || inv.createdAt,
          type: 'فاتورة مشتريات',
          reference: inv.invoiceNumber,
          debit: 0,
          credit: inv.totalAmount,
          description: `قيمة الفاتورة ${inv.invoiceNumber}`
        });
        // Debit: Cash paid at time of invoice
        if (inv.amountPaid > 0) {
          entries.push({
            id: `inv-pay-${inv._id}`,
            date: inv.date || inv.createdAt,
            type: 'سداد نقدي',
            reference: inv.invoiceNumber,
            debit: inv.amountPaid,
            credit: 0,
            description: `سداد نقدي للفاتورة ${inv.invoiceNumber}`
          });
        }
      } else {
        // Debit: Return value
        entries.push({
          id: `ret-${inv._id}`,
          date: inv.date || inv.createdAt,
          type: 'مرتجع مشتريات',
          reference: inv.invoiceNumber,
          debit: inv.totalAmount,
          credit: 0,
          description: `قيمة المرتجع ${inv.invoiceNumber}`
        });
        // Credit: Cash refunded by supplier
        if (inv.amountPaid > 0) {
          entries.push({
            id: `ret-pay-${inv._id}`,
            date: inv.date || inv.createdAt,
            type: 'رد نقدي',
            reference: inv.invoiceNumber,
            debit: 0,
            credit: inv.amountPaid,
            description: `رد نقدي من المورد للمرتجع ${inv.invoiceNumber}`
          });
        }
      }
    }

    // 2. Independent Payment Receipts (if any exist later)
    const receipts = await PaymentReceipt.find({ partyId: supplierId, partyModel: 'Supplier', status: 'posted' }).lean();
    for (const rec of receipts) {
      if (rec.receiptType === 'CashOut') {
        entries.push({
          id: `rec-${rec._id}`,
          date: rec.date || rec.createdAt,
          type: 'سند صرف',
          reference: rec.receiptNumber,
          debit: rec.amount,
          credit: 0,
          description: rec.notes || 'سداد دفعة نقدية'
        });
      } else {
        entries.push({
          id: `rec-${rec._id}`,
          date: rec.date || rec.createdAt,
          type: 'سند قبض',
          reference: rec.receiptNumber,
          debit: 0,
          credit: rec.amount,
          description: rec.notes || 'استرداد دفعة نقدية'
        });
      }
    }

    // Sort entries chronologically
    entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // Calculate historical balance and find opening balance
    // For Supplier, Balance = Credits (what we owe them) - Debits (what we paid them)
    let calculatedBalance = 0;
    for (const e of entries) {
      calculatedBalance += (e.credit - e.debit);
    }

    const openingBalance = Number((supplier as any).openingBalance) || 0;
    if (openingBalance !== 0) {
      entries.unshift({
        id: 'opening',
        date: new Date(0), // Place at the very beginning
        type: 'رصيد افتتاحي',
        reference: '-',
        debit: openingBalance < 0 ? Math.abs(openingBalance) : 0,
        credit: openingBalance > 0 ? openingBalance : 0,
        description: 'الرصيد الافتتاحي المدخل'
      });
    }

    // Calculate running balance
    let running = 0;
    for (const e of entries) {
      running += (e.credit - e.debit);
      e.balance = running;
      e.dateStr = new Date(e.date).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }

    return { success: true, data: JSON.parse(JSON.stringify({ supplier, entries })) };

  } catch (error: any) {
    console.error("❌ Error fetching supplier ledger:", error);
    return { success: false, error: error.message };
  }
}
