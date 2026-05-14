'use server'

import connectToDatabase from '@/lib/mongodb';
import SpecialContract from '@/models/SpecialContract';
import PurchaseInvoice from '@/models/PurchaseInvoice';
import WorkOrder from '@/models/WorkOrder';
import Product from '@/models/Product';
import Transaction from '@/models/Transaction';
import TreasuryTransaction from '@/models/TreasuryTransaction';
import Customer from '@/models/Customer';
import Supplier from '@/models/Supplier';
import Category from '@/models/Category';
import { revalidatePath } from 'next/cache';
import mongoose from 'mongoose';

export async function getContracts() {
  await connectToDatabase();
  try {
    const contracts = await SpecialContract.find()
      .populate('customerId', 'name')
      .sort({ createdAt: -1 })
      .lean();
    return JSON.parse(JSON.stringify(contracts));
  } catch (error: any) {
    console.error("Error fetching contracts:", error);
    return [];
  }
}

export async function getContractById(id: string) {
  await connectToDatabase();
  try {
    const contract = await SpecialContract.findById(id)
      .populate('customerId', 'name phone')
      .populate('items.productId', 'name sku')
      .populate('items.recipe.materialId', 'name unit avgCost')
      .populate({
        path: 'purchaseOrderId',
        populate: { path: 'items.itemId', model: 'Product', select: 'name unit' }
      })
      .populate('workOrderIds')
      .lean();
    return JSON.parse(JSON.stringify(contract));
  } catch (error: any) {
    console.error("Error fetching contract:", error);
    return null;
  }
}

export async function createContract(data: any) {
  await connectToDatabase();
  try {
    const lastContract = await SpecialContract.findOne().sort({ createdAt: -1 });
    let nextNum = 1001;
    if (lastContract && lastContract.contractNumber) {
      const match = lastContract.contractNumber.match(/\d+$/);
      if (match) nextNum = parseInt(match[0], 10) + 1;
    }
    const contractNumber = `CTR-${nextNum}`;

    const contract = new SpecialContract({
      ...data,
      contractNumber,
      status: 'draft'
    });

    await contract.save();
    revalidatePath('/dashboard/contracts');
    return { success: true, id: contract._id.toString() };
  } catch (error: any) {
    console.error("Error creating contract:", error);
    return { success: false, error: error.message };
  }
}

export async function approveContract(id: string) {
  await connectToDatabase();
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const contract = await SpecialContract.findById(id).session(session);
    if (!contract) throw new Error("Contract not found");
    if (contract.status !== 'draft') throw new Error("Contract is not in draft status");

    contract.status = 'approved';

    // Handle Down Payment if greater than 0
    if (contract.financials.downPayment > 0) {
      const customer = await Customer.findById(contract.customerId).session(session);
      if (!customer) throw new Error("Customer not found");

      // Register payment in Transaction ledger
      const transaction = new Transaction({
        type: 'Sale', // Using 'Sale' to represent income/receivable from customer
        amount: contract.financials.downPayment,
        amountPaid: contract.financials.downPayment,
        paymentMethod: 'Cash',
        partyId: customer._id,
        partyModel: 'Customer',
        description: `دفعة تعاقد مقدمة - طلبية خاصة رقم ${contract.contractNumber}`,
        date: new Date(),
      });
      await transaction.save({ session });

      // Register cash in Treasury
      await new TreasuryTransaction({
        type: 'in',
        amount: contract.financials.downPayment,
        category: 'sales_revenue',
        description: `دفعة تعاقد مقدمة - طلبية خاصة رقم ${contract.contractNumber}`,
        date: new Date()
      }).save({ session });

      // Update customer balance (down payment = credit on their account)
      customer.currentBalance -= contract.financials.downPayment;
      await customer.save({ session });
    }

    await contract.save({ session });
    await session.commitTransaction();
    session.endSession();

    revalidatePath('/dashboard/contracts');
    return { success: true };
  } catch (error: any) {
    await session.abortTransaction();
    session.endSession();
    return { success: false, error: error.message };
  }
}

export async function generateProcurementDraft(id: string) {
  await connectToDatabase();
  try {
    const contract = await SpecialContract.findById(id).populate('items.recipe.materialId');
    if (!contract) return { success: false, error: "Contract not found" };

    // 1. Calculate total raw materials required
    const requirements: Record<string, { material: any, neededQty: number }> = {};

    for (const item of contract.items) {
      for (const req of item.recipe) {
        const materialId = req.materialId._id.toString();
        // Calculate gross qty including planned waste
        const grossQtyPerUnit = req.quantityPerUnit * (1 + (req.plannedWastePct / 100));
        const totalNeeded = grossQtyPerUnit * item.quantity;
        
        if (!requirements[materialId]) {
          requirements[materialId] = { material: req.materialId, neededQty: 0 };
        }
        requirements[materialId].neededQty += totalNeeded;
      }
    }

    // 2. Compare against current inventory and find shortages
    const shortages = [];
    for (const matId of Object.keys(requirements)) {
      const req = requirements[matId];
      // Get fresh stock from DB
      const product = await Product.findById(matId);
      const available = product ? (product.stockQty || 0) : 0;
      
      if (available < req.neededQty) {
        shortages.push({
          itemId: matId,
          onModel: 'Product',
          qty: req.neededQty - available,
          price: product?.purchaseCost || product?.avgCost || 0,
          lineTotal: (req.neededQty - available) * (product?.purchaseCost || product?.avgCost || 0)
        });
      }
    }

    if (shortages.length === 0) {
      // No shortages! We can jump straight to in_production
      contract.status = 'in_production';
      await contract.save();
      
      // We MUST generate Work Orders here because we skip the PO step!
      await generateWorkOrdersForContract(contract._id.toString());
      
      return { success: true, message: "جميع الخامات متوفرة، تم إنشاء أوامر التشغيل والانتقال لمرحلة التصنيع." };
    }

    // 3. Create Draft Purchase Invoice
    const lastInvoice = await PurchaseInvoice.findOne().sort({ createdAt: -1 });
    let nextNum = 1001;
    if (lastInvoice && lastInvoice.invoiceNumber) {
      const match = lastInvoice.invoiceNumber.match(/\d+$/);
      if (match) nextNum = parseInt(match[0], 10) + 1;
    }
    const invoiceNumber = `PO-${nextNum}`;

    // For a draft PO, use the first available supplier as placeholder (user picks final supplier when converting)
    const defaultSupplier = await Supplier.findOne();
    if (!defaultSupplier) {
        return { success: false, error: "يجب تسجيل مورد واحد على الأقل في النظام أولاً لإنشاء أمر توريد مسودة." };
    }

    const draftPO = new PurchaseInvoice({
      invoiceNumber,
      supplier: defaultSupplier._id, // User will change this when converting to real invoice
      date: new Date(),
      items: shortages,
      totalAmount: shortages.reduce((acc, s) => acc + s.lineTotal, 0),
      status: 'draft'
    });

    await draftPO.save();
    
    contract.purchaseOrderId = draftPO._id;
    await contract.save();

    revalidatePath('/dashboard/contracts');
    revalidatePath('/dashboard/purchases');
    
    return { success: true, message: "تم إنشاء أمر توريد مسودة بالنواقص بنجاح.", poId: draftPO._id.toString() };

  } catch (error: any) {
    console.error("Error generating procurement:", error);
    return { success: false, error: error.message };
  }
}

export async function generateWorkOrdersForContract(id: string) {
  await connectToDatabase();
  try {
    const contract = await SpecialContract.findById(id).populate('items.productId');
    if (!contract) return { success: false, error: "Contract not found" };

    // Prevent duplicate work order generation
    if (contract.workOrderIds && contract.workOrderIds.length > 0) {
       return { success: true, message: "Work orders already exist for this contract" };
    }

    const workOrderIds = [];

    // Create a WorkOrder for each item in the contract
    for (let i = 0; i < contract.items.length; i++) {
      const item = contract.items[i];
      
      const lastWO = await WorkOrder.findOne().sort({ createdAt: -1 });
      let nextNum = 100001;
      if (lastWO && lastWO.orderNumber) {
        const match = lastWO.orderNumber.match(/\d+$/);
        if (match) nextNum = parseInt(match[0], 10) + 1;
      }
      
      // If no productId (custom ad-hoc item), we might need to create a dummy product or just handle it.
      // Since WorkOrder schema requires an outputProduct.productId, let's create a temporary hidden product if needed.
      let targetProductId = item.productId;
      if (!targetProductId) {
         // Find a default category for custom items
         let defaultCategory = await Category.findOne({ name: 'طلبيات خاصة' });
         if (!defaultCategory) {
            defaultCategory = await Category.findOne();
         }
         
         const newProduct = new Product({
             name: item.productName,
             sku: `CUST-${contract.contractNumber}-${i+1}`,
             type: 'part',
             origin: 'مُصنع',
             unit: 'قطعة',
             productLevel: 'قطعة',
             category: defaultCategory ? defaultCategory._id : null,
             stockQty: 0,
             productionStockQty: 0,
             prices: {
                 wholesale: 0,
                 retail: 0
             }
         });
         await newProduct.save();
         targetProductId = newProduct._id;
         
         // Update contract item to link it so we don't lose it
         contract.items[i].productId = targetProductId;
      }

      const materialsUsed = item.recipe.map((r: any) => ({
          materialId: r.materialId,
          qty: r.quantityPerUnit * item.quantity * (1 + (r.plannedWastePct / 100))
      }));

      const newWO = new WorkOrder({
        orderNumber: `WO-${nextNum}`,
        batchTag: `طلبية خاصة ${contract.contractNumber}`,
        specialContractId: contract._id,
        status: 'pending',
        materialsUsed: materialsUsed,
        outputProduct: {
          productId: targetProductId,
          qty: item.quantity
        }
      });

      await newWO.save();
      workOrderIds.push(newWO._id);
    }

    contract.workOrderIds = workOrderIds;
    contract.status = 'in_production';
    await contract.save();

    revalidatePath('/dashboard/contracts');
    revalidatePath('/dashboard/manufacturing');

    return { success: true };
  } catch (error: any) {
    console.error("Error generating work orders:", error);
    return { success: false, error: error.message };
  }
}

export async function deleteContract(id: string) {
  await connectToDatabase();
  try {
    const contract = await SpecialContract.findById(id);
    if (!contract) return { success: false, error: "Contract not found" };
    if (contract.status !== 'draft') {
      return { success: false, error: "لا يمكن حذف التعاقد لأنه قيد التنفيذ أو معتمد." };
    }
    await SpecialContract.findByIdAndDelete(id);
    revalidatePath('/dashboard/contracts');
    return { success: true };
  } catch (error: any) {
    console.error("Error deleting contract:", error);
    return { success: false, error: error.message };
  }
}

export async function deliverSpecialContract(id: string) {
  await connectToDatabase();
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const contract = await SpecialContract.findById(id)
      .populate('workOrderIds')
      .session(session);

    if (!contract) {
      await session.abortTransaction(); session.endSession();
      return { success: false, error: "Contract not found" };
    }
    if (contract.status !== 'in_production') {
      await session.abortTransaction(); session.endSession();
      return { success: false, error: "التعاقد ليس في مرحلة الإنتاج للتسليم" };
    }

    // Verify all work orders are completed
    const workOrders = (contract.workOrderIds || []) as any[];
    const pendingWOs = workOrders.filter((wo: any) => wo.status !== 'completed');
    if (pendingWOs.length > 0) {
      await session.abortTransaction(); session.endSession();
      return { success: false, error: `يجب إنهاء جميع أوامر التشغيل أولاً. متبقي ${pendingWOs.length} أمر.` };
    }

    const SalesInvoice = (await import('@/models/SalesInvoice')).default;

    // ─── 1. Build Invoice Items & Deduct productionStockQty ───────────
    const invoiceItems: any[] = [];
    let totalManufacturingCost = 0;

    for (const item of contract.items) {
      if (!item.productId) {
        await session.abortTransaction(); session.endSession();
        return { success: false, error: `المنتج "${item.productName}" ليس له مرجع في قاعدة البيانات` };
      }

      const product = await Product.findById(item.productId).session(session);
      if (!product) {
        await session.abortTransaction(); session.endSession();
        return { success: false, error: `المنتج "${item.productName}" غير موجود` };
      }

      const qty = Number(item.quantity);

      if (Number(product.productionStockQty) < qty) {
        await session.abortTransaction(); session.endSession();
        return { success: false, error: `الرصيد المتاح من المنتج التام "${item.productName}" لا يكفي للتسليم. المتاح: ${product.productionStockQty}، المطلوب: ${qty}` };
      }

      const unitPrice = Number(item.unitPrice) || (Number(item.totalPrice) / qty);
      const lineTotal = qty * unitPrice;
      const unitCost = Number(product.costs?.manufacturing) || Number(product.avgCost) || 0;
      totalManufacturingCost += qty * unitCost;

      // Deduct finished goods from production holding area — they never pass through the showroom
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { productionStockQty: -qty }
      }, { session });

      invoiceItems.push({
        product: item.productId,
        qtyCartons: 0,
        qtyPieces: qty,
        unitPrice,
        lineTotal
      });
    }

    // ─── 2. Source of truth: use the contract's agreed financials ──────
    const contractTotal = Number(contract.financials.totalAmount);
    const downPayment   = Number(contract.financials.downPayment) || 0;

    // ─── 3. Create the Sales Invoice ──────────────────────────────────
    const today = new Date().toISOString().split('T')[0].replace(/-/g, '');
    const invCount = await SalesInvoice.countDocuments({}).session(session);
    const invoiceNumber = `CTR-INV-${today}-${(invCount + 1).toString().padStart(3, '0')}`;

    const salesInvoice = new SalesInvoice({
      invoiceNumber,
      customer: contract.customerId,
      date: new Date(),
      items: invoiceItems,
      totalAmount: contractTotal,
      // Down payment was already collected in treasury at contract approval.
      // Recording it here so the invoice correctly shows remaining balance.
      amountPaid: downPayment,
      paymentMethod: 'Cash',
      totalManufacturingCost,
      invoiceType: 'invoice',
    });
    await salesInvoice.save({ session });

    // ─── 4. Update Customer Ledger ────────────────────────────────────
    // At approval: customer balance was DECREMENTED by downPayment (credit).
    // Now we INCREMENT by the full contract amount (debit = they owe us).
    // Net result: customer's balance = contractTotal - downPayment = remaining debt.
    await Customer.findByIdAndUpdate(contract.customerId, {
      $inc: { currentBalance: contractTotal }
    }, { session });

    // ─── 5. Journal Entry (Transaction Ledger) ────────────────────────
    await new Transaction({
      type: 'Sale',
      amount: contractTotal,
      amountPaid: downPayment,
      paymentMethod: 'Cash',
      partyId: contract.customerId,
      partyModel: 'Customer',
      description: `تسليم طلبية خاصة رقم ${contract.contractNumber} — فاتورة ${invoiceNumber}`,
      date: new Date(),
    }).save({ session });

    // ─── 6. Close the Contract ────────────────────────────────────────
    contract.status = 'delivered';
    await contract.save({ session });

    await session.commitTransaction();
    session.endSession();

    revalidatePath('/dashboard/contracts');
    revalidatePath('/dashboard/manufacturing');
    revalidatePath('/dashboard/sales');
    revalidatePath('/dashboard/products');
    revalidatePath('/dashboard/customers');
    revalidatePath('/dashboard/reports');

    return { success: true, invoiceNumber };
  } catch (error: any) {
    await session.abortTransaction();
    session.endSession();
    console.error("Error delivering contract:", error);
    return { success: false, error: error.message };
  }
}

