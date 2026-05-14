'use server'

import connectToDatabase from '@/lib/mongodb';
import Customer from '@/models/Customer';
import { revalidatePath } from 'next/cache';

export async function getCustomers() {
  await connectToDatabase();
  try {
    const customers = await Customer.find({}).sort({ name: 1 }).lean();
    return JSON.parse(JSON.stringify(customers));
  } catch (error) {
    console.error("❌ Error fetching customers:", error);
    return [];
  }
}

export async function addCustomer(formData: FormData) {
  await connectToDatabase();
  
  const name = formData.get('name') as string;
  const phone = formData.get('phone') as string;
  const address = formData.get('address') as string;
  const pricingTier = formData.get('pricingTier') as string;
  const customerType = formData.get('customerType') as string;
  const currentBalance = Number(formData.get('currentBalance')) || 0;

  try {
    const newCustomer = new Customer({
      name,
      phone,
      address,
      pricingTier,
      customerType,
      openingBalance: currentBalance,
      currentBalance
    });

    await newCustomer.save();
    revalidatePath('/dashboard/customers');
    return { success: true };
  } catch (error) {
    console.error("❌ Error adding customer:", error);
    return { success: false, error: "حدث خطأ أثناء إضافة العميل" };
  }
}

export async function updateCustomer(id: string, formData: FormData) {
  await connectToDatabase();
  
  const name = formData.get('name') as string;
  const phone = formData.get('phone') as string;
  const address = formData.get('address') as string;
  const pricingTier = formData.get('pricingTier') as string;
  const customerType = formData.get('customerType') as string;
  const openingBalanceRaw = formData.get('openingBalance');
  const openingBalance = openingBalanceRaw !== null ? Number(openingBalanceRaw) : null;

  try {
    const updateData: any = {
      name,
      phone,
      address,
      pricingTier,
      customerType,
    };

    // If openingBalance was explicitly submitted, save it and recompute currentBalance
    if (openingBalance !== null && !isNaN(openingBalance)) {
      updateData.openingBalance = openingBalance;
      // Recompute net transactions to derive currentBalance accurately
      const SalesInvoice = (await import('@/models/SalesInvoice')).default;
      const PaymentReceipt = (await import('@/models/PaymentReceipt')).default;
      const invoices = await SalesInvoice.find({ customer: id }).lean();
      let netTx = 0;
      for (const inv of invoices as any[]) {
        if (inv.invoiceType === 'invoice') { netTx += inv.totalAmount || 0; netTx -= inv.amountPaid || 0; }
        else if (inv.invoiceType === 'return') { netTx -= inv.totalAmount || 0; netTx += inv.amountPaid || 0; }
      }
      const receipts = await PaymentReceipt.find({ partyId: id, partyModel: 'Customer', status: 'posted' }).lean();
      for (const rec of receipts as any[]) {
        if (rec.receiptType === 'CashIn') { netTx -= rec.amount || 0; }
        else { netTx += rec.amount || 0; }
      }
      updateData.currentBalance = openingBalance + netTx;
    }

    const updated = await Customer.findByIdAndUpdate(
      id, 
      { $set: updateData },
      { new: true }
    );

    if (!updated) return { success: false, error: "العميل غير موجود" };

    revalidatePath('/dashboard/customers');
    revalidatePath('/dashboard/reports');
    return { success: true };
  } catch (error) {
    console.error("❌ Error updating customer:", error);
    return { success: false, error: "حدث خطأ أثناء تحديث بيانات العميل" };
  }
}

export async function deleteCustomer(id: string) {
  await connectToDatabase();
  try {
    await Customer.findByIdAndDelete(id);
    revalidatePath('/dashboard/customers');
    return { success: true };
  } catch (error) {
    console.error("❌ Error deleting customer:", error);
    return { success: false, error: "حدث خطأ أثناء حذف العميل" };
  }
}
