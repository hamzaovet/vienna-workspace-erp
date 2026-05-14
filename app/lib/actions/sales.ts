'use server'

import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import SalesInvoice from '@/models/SalesInvoice';
import Product from '@/models/Product';
import Customer from '@/models/Customer';
import TreasuryTransaction from '@/models/TreasuryTransaction';
import { revalidatePath } from 'next/cache';
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { z } from 'zod';

const salesInvoiceSchema = z.object({
  customerId: z.string().min(24, "معرف العميل غير صالح"),
  items: z.array(z.object({
    productId: z.string().min(24, "معرف المنتج غير صالح"),
    qtyCartons: z.number().min(0).default(0),
    qtyPieces: z.number().min(0).default(0),
    unitPrice: z.number().min(0)
  })).min(1, "يجب إضافة منتج واحد على الأقل"),
  amountPaid: z.number().min(0).default(0),
  paymentMethod: z.enum(['Cash', 'Transfer', 'Check', 'Credit']).default('Cash'),
  date: z.string().or(z.date()).optional()
});

const salesReturnSchema = z.object({
  customerId: z.string().min(24, "معرف العميل غير صالح"),
  items: z.array(z.object({
    productId: z.string().min(24, "معرف المنتج غير صالح"),
    qtyCartons: z.number().min(0).default(0),
    qtyPieces: z.number().min(0).default(0),
    unitPrice: z.number().min(0)
  })).min(1, "يجب إضافة منتج واحد على الأقل"),
  amountRefunded: z.number().min(0).default(0),
  paymentMethod: z.enum(['Cash', 'Transfer', 'Check', 'Credit']).default('Cash'),
  date: z.string().or(z.date()).optional()
});

async function requireAuth() {
  const session = await getServerSession(authOptions);
  if (!session) {
    throw new Error("غير مصرح لك بإجراء هذه العملية. يرجى تسجيل الدخول.");
  }
  return session;
}

export async function getSalesInvoices() {
  await connectToDatabase();
  await requireAuth();
  
  try {
    const invoices = await SalesInvoice.find({})
      .populate('customer', 'name phone pricingTier')
      .sort({ date: -1 })
      .lean();
    return JSON.parse(JSON.stringify(invoices));
  } catch (error) {
    console.error("❌ Error fetching invoices:", error);
    return [];
  }
}

export async function createSalesInvoice(invoiceData: any) {
  await connectToDatabase();
  await requireAuth();

  const validatedData = salesInvoiceSchema.parse(invoiceData);

  const {
    customerId,
    items,
    amountPaid,
    paymentMethod,
    date
  } = validatedData;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // 1. Validate Stock & Calculate Totals
    let totalAmount = 0;
    let totalManufacturingCost = 0;
    const itemsToSave = [];

    for (const item of items) {
      const product = await Product.findById(item.productId).session(session);
      if (!product) throw new Error(`المنتج غير موجود: ${item.productId}`);

      const totalPiecesSold = (item.qtyCartons * product.packagingSize) + item.qtyPieces;
      
      // Check stock
      if (product.stockQty < totalPiecesSold) {
        throw new Error(`عجز في مخزن المنتج: ${product.name}. الكمية المتاحة: ${product.stockQty} قطعة.`);
      }

      const lineTotal = totalPiecesSold * item.unitPrice;
      totalAmount += lineTotal;
      totalManufacturingCost += (product.costs.manufacturing * totalPiecesSold);

      itemsToSave.push({
        product: product._id,
        qtyCartons: item.qtyCartons,
        qtyPieces: item.qtyPieces,
        unitPrice: item.unitPrice,
        lineTotal
      });

      // 2. Deduct Stock
      await Product.findByIdAndUpdate(product._id, { 
        $inc: { stockQty: Number(-totalPiecesSold) } 
      }, { session });
    }

    // 3. Update Customer Balance (Increase debt)
    const netDebt = totalAmount - amountPaid;
    if (netDebt !== 0) {
      await Customer.findByIdAndUpdate(customerId, {
        $inc: { currentBalance: Number(netDebt) }
      }, { session });
    }

    // 4. Generate Invoice Number (e.g., INV-20231027-001)
    const today = new Date().toISOString().split('T')[0].replace(/-/g, '');
    const count = await SalesInvoice.countDocuments({ 
        date: { $gte: new Date(new Date().setHours(0,0,0,0)) } 
    }).session(session);
    const invoiceNumber = `INV-${today}-${(count + 1).toString().padStart(3, '0')}`;

    // 5. Save Sales Invoice
    const newInvoice = new SalesInvoice({
      invoiceNumber,
      customer: customerId,
      date: date || new Date(),
      items: itemsToSave,
      totalAmount,
      amountPaid,
      paymentMethod,
      totalManufacturingCost
    });

    await newInvoice.save({ session });

    // 🚀 Treasury Integration: Log Sales Revenue
    if (amountPaid > 0) {
      const treasuryTransaction = new TreasuryTransaction({
        type: 'in',
        amount: Number(amountPaid),
        category: 'sales_revenue',
        description: `تحصيل نقدي - فاتورة مبيعات رقم ${invoiceNumber}`,
        date: date || new Date()
      });
      await treasuryTransaction.save({ session });
    }

    await session.commitTransaction();
    session.endSession();

    revalidatePath('/dashboard/sales');
    revalidatePath('/dashboard/treasury'); // Update Treasury dashboard
    revalidatePath('/dashboard/products');
    revalidatePath('/dashboard/customers');
    
    return { success: true, invoice: JSON.parse(JSON.stringify(newInvoice)) };
  } catch (error: any) {
    await session.abortTransaction();
    session.endSession();
    console.error("❌ Error creating sales invoice:", error);
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors.map(e => e.message).join(', ') };
    }
    return { success: false, error: error.message || "حدث خطأ غير متوقع أثناء إصدار الفاتورة" };
  }
}

export async function deleteSalesInvoice(id: string) {
  await connectToDatabase();
  await requireAuth();

  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const invoice = await SalesInvoice.findById(id).populate('items.product').session(session);
    if (!invoice) throw new Error("الفاتورة غير موجودة");

      // 1. Reverse Stock Effects
    for (const item of invoice.items) {
      const product = await Product.findById(item.product).session(session);
      if (product) {
        const totalPiecesToRestore = (Number(item.qtyCartons) * Number(product.packagingSize)) + Number(item.qtyPieces);
        await Product.findByIdAndUpdate(product._id, {
          $inc: { stockQty: Number(totalPiecesToRestore) }
        }, { session });
      }
    }

    // 2. Reverse Customer Balance Effects
    // We must reverse the ENTIRE totalAmount so that any cash they paid (amountPaid)
    // stays on their account as a credit (negative balance).
    const totalAmountToReverse = Number(invoice.totalAmount);
    if (totalAmountToReverse !== 0) {
      await Customer.findByIdAndUpdate(invoice.customer, {
        $inc: { currentBalance: Number(-totalAmountToReverse) }
      }, { session });
    }

    // 3. Delete the Invoice
    await SalesInvoice.findByIdAndDelete(id, { session });

    // 4. Reverse Treasury Transaction if amount was paid
    if (invoice.amountPaid > 0) {
      await TreasuryTransaction.findOneAndDelete({
        description: { $regex: `فاتورة مبيعات رقم ${invoice.invoiceNumber}` }
      }, { session });
    }

    await session.commitTransaction();
    session.endSession();

    revalidatePath('/dashboard/sales');
    revalidatePath('/dashboard/products');
    revalidatePath('/dashboard/customers');
    revalidatePath('/dashboard/treasury');

    return { success: true };
  } catch (error: any) {
    await session.abortTransaction();
    session.endSession();
    console.error("❌ Error deleting sales invoice:", error);
    return { success: false, error: error.message || "حدث خطأ أثناء حذف وعكس حركة الفاتورة" };
  }
}

export async function createSalesReturn(returnData: any) {
  await connectToDatabase();
  await requireAuth();

  const validatedData = salesReturnSchema.parse(returnData);

  const {
    customerId,
    items,
    amountRefunded,
    paymentMethod,
    date
  } = validatedData;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    let totalAmount = 0;
    let totalManufacturingCost = 0;
    const itemsToSave = [];

    for (const item of items) {
      const product = await Product.findById(item.productId).session(session);
      if (!product) throw new Error(`المنتج غير موجود: ${item.productId}`);

      const totalPiecesReturned = (item.qtyCartons * product.packagingSize) + item.qtyPieces;
      
      const lineTotal = totalPiecesReturned * item.unitPrice;
      totalAmount += lineTotal;
      totalManufacturingCost += (product.costs.manufacturing * totalPiecesReturned);

      itemsToSave.push({
        product: product._id,
        qtyCartons: item.qtyCartons,
        qtyPieces: item.qtyPieces,
        unitPrice: item.unitPrice,
        lineTotal
      });

      // 1. INCREASE STOCK (Returning to warehouse)
      await Product.findByIdAndUpdate(product._id, { 
        $inc: { stockQty: Number(totalPiecesReturned) } 
      }, { session });
    }

    // 2. Update Customer Balance (Decrease debt by total value - what was already refunded in cash)
    // If the return value is 1000 and we gave them 200 cash, their remaining debt decreases by 800.
    const netCreditToCustomer = Number(totalAmount) - Number(amountRefunded);
    if (netCreditToCustomer !== 0) {
      await Customer.findByIdAndUpdate(customerId, {
        $inc: { currentBalance: Number(-netCreditToCustomer) }
      }, { session });
    }

    // 3. Generate Return Number
    const today = new Date().toISOString().split('T')[0].replace(/-/g, '');
    const count = await SalesInvoice.countDocuments({ 
        invoiceType: 'return',
        date: { $gte: new Date(new Date().setHours(0,0,0,0)) } 
    }).session(session);
    const invoiceNumber = `RET-S-${today}-${(count + 1).toString().padStart(3, '0')}`;

    // 4. Save Return Document
    const newReturn = new SalesInvoice({
      invoiceNumber,
      customer: customerId,
      date: date || new Date(),
      items: itemsToSave,
      totalAmount,
      amountPaid: amountRefunded, // In returns, amountPaid tracks the refund
      paymentMethod,
      totalManufacturingCost,
      invoiceType: 'return'
    });

    await newReturn.save({ session });

    // 🚀 Treasury Integration: Log Sales Refund (OUT)
    if (amountRefunded > 0) {
      const treasuryTransaction = new TreasuryTransaction({
        type: 'out',
        amount: Number(amountRefunded),
        category: 'sales_revenue',
        description: `مرتجع مبيعات نقدي - رقم ${invoiceNumber}`,
        date: date || new Date()
      });
      await treasuryTransaction.save({ session });
    }

    await session.commitTransaction();
    session.endSession();

    revalidatePath('/dashboard/sales');
    revalidatePath('/dashboard/treasury'); // Update Treasury dashboard
    revalidatePath('/dashboard/products');
    revalidatePath('/dashboard/customers');
    
    return { success: true, invoice: JSON.parse(JSON.stringify(newReturn)) };
  } catch (error: any) {
    await session.abortTransaction();
    session.endSession();
    console.error("❌ Error creating sales return:", error);
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors.map(e => e.message).join(', ') };
    }
    return { success: false, error: error.message || "حدث خطأ أثناء معالجة المرتجع" };
  }
}
