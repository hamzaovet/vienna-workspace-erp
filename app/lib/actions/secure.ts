'use server'

import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import Order from '@/models/Order';
import InventoryTicket from '@/models/InventoryTicket';
import PaymentReceipt from '@/models/PaymentReceipt';
import Product from '@/models/Product';
import Supplier from '@/models/Supplier';
import Customer from '@/models/Customer';
import CompanySettings from '@/models/CompanySettings';
import TreasuryTransaction from '@/models/TreasuryTransaction';
import { revalidatePath } from 'next/cache';

// 1. Secure Delete Order
export async function deleteOrderSecure(orderId: string, masterPin: string) {
  await connectToDatabase();
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // 1. Verify PIN
    const settings = await CompanySettings.findOne({}).session(session);
    if (!settings || settings.masterPin !== masterPin) {
      throw new Error("Invalid Master PIN. Authorization denied.");
    }

    const order = await Order.findById(orderId).session(session);
    if (!order) throw new Error("Order not found");

    // 2. Reverse Inventory Tickets
    const tickets = await InventoryTicket.find({ referenceOrderId: orderId, status: 'executed' }).session(session);
    
    for (const ticket of tickets) {
      for (const item of ticket.items) {
        const product = await Product.findById(item.itemId).session(session);
        if (product) {
          if (ticket.ticketType === 'Inbound') {
            // It was added, so we remove it
            product.stockQty -= item.qtyMoved;
          } else {
            // It was removed, so we add it back
            product.stockQty += item.qtyMoved;
          }
          await product.save({ session });
        }
      }
      ticket.status = 'reversed';
      await ticket.save({ session });
    }

    // 3. Reverse Payment Receipts
    const receipts = await PaymentReceipt.find({ referenceOrderId: orderId, status: 'posted' }).session(session);
    
    for (const receipt of receipts) {
      const PartyModel = receipt.partyModel === 'Supplier' ? Supplier : Customer;
      const party = await PartyModel.findById(receipt.partyId).session(session);
      
      if (party) {
        if (receipt.receiptType === 'CashIn') {
          // They paid us, so we reverse by increasing their debt back
          party.currentBalance += receipt.amount;
        } else {
          // We paid them, reverse by increasing our debt to them back
          party.currentBalance += receipt.amount;
        }
        await party.save({ session });
      }

      // Reverse Treasury (Create a counter-transaction)
      const treasuryTx = new TreasuryTransaction({
        type: receipt.receiptType === 'CashIn' ? 'out' : 'in',
        amount: receipt.amount,
        category: 'reversal',
        description: `إلغاء أمني لإيصال رقم ${receipt.receiptNumber} الخاص بطلب ${order.orderNumber}`,
        date: new Date()
      });
      await treasuryTx.save({ session });

      receipt.status = 'reversed';
      await receipt.save({ session });
    }

    // 4. Hard Delete Order (or mark cancelled)
    await Order.findByIdAndDelete(orderId).session(session);

    await session.commitTransaction();
    
    revalidatePath('/dashboard/orders');
    revalidatePath('/dashboard/inventory');
    revalidatePath('/dashboard/treasury');
    return { success: true };
  } catch (error: any) {
    await session.abortTransaction();
    console.error("❌ Error securely deleting order:", error);
    return { success: false, error: error.message };
  } finally {
    session.endSession();
  }
}
