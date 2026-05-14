'use server'

import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import InventoryTicket from '@/models/InventoryTicket';
import Order from '@/models/Order';
import Product from '@/models/Product';
import User from '@/models/User';
import { revalidatePath } from 'next/cache';

// Reusable Role Verification
async function verifyRole(userId: string, allowedRoles: string[]) {
  const user = await User.findById(userId);
  if (!user || (!allowedRoles.includes(user.role) && user.role !== 'Admin')) {
    throw new Error('Unauthorized: Insufficient privileges for this action.');
  }
  return user;
}

// 1. Opening Stock Protocol
export async function setOpeningStock(productId: string, qty: number, cost: number, userId: string) {
  await connectToDatabase();
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    await verifyRole(userId, ['Admin', 'Inventory_Manager']);

    const product = await Product.findById(productId).session(session);
    if (!product) throw new Error("Product not found");

    // Create Initial Ticket
    const ticketNumber = `TKT-IN-OPEN-${Date.now()}`;
    const ticket = new InventoryTicket({
      ticketNumber,
      ticketType: 'Inbound',
      referenceOrderId: null, // No order for opening stock
      items: [{ itemId: productId, qtyMoved: qty, costAtTime: cost }],
      status: 'executed',
      executedBy: userId
    });

    await ticket.save({ session });

    // Update Product Stock and Cost
    product.stockQty = qty;
    product.avgCost = cost;
    product.purchaseCost = cost; // Legacy sync
    await product.save({ session });

    await session.commitTransaction();
    revalidatePath('/dashboard/inventory');
    return { success: true, ticket: JSON.parse(JSON.stringify(ticket)) };
  } catch (error: any) {
    await session.abortTransaction();
    console.error("❌ Error setting opening stock:", error);
    return { success: false, error: error.message };
  } finally {
    session.endSession();
  }
}

// 2. Execute Stock Ticket (3-Way Match)
export async function executeStockTicket(orderId: string, items: { itemId: string; qtyMoved: number }[], ticketType: 'Inbound' | 'Outbound', userId: string) {
  await connectToDatabase();
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    await verifyRole(userId, ['Admin', 'Inventory_Manager']);

    const order = await Order.findById(orderId).session(session);
    if (!order) throw new Error("Order not found");
    if (order.status !== 'approved' && order.status !== 'partial') {
      throw new Error("Order is not in a valid state to execute inventory movement.");
    }

    const ticketNumber = `TKT-${ticketType === 'Inbound' ? 'IN' : 'OUT'}-${Date.now()}`;
    const ticketItems = [];

    // Process each item
    for (const item of items) {
      const product = await Product.findById(item.itemId).session(session);
      if (!product) throw new Error(`Product ${item.itemId} not found`);

      if (ticketType === 'Outbound' && product.stockQty < item.qtyMoved) {
        throw new Error(`Insufficient stock for ${product.name}. Available: ${product.stockQty}`);
      }

      // Update Stock & Cost
      if (ticketType === 'Inbound') {
        const orderItem = order.items.find((i: any) => i.itemId.toString() === item.itemId);
        const unitCost = orderItem ? orderItem.unitPrice : 0;
        
        const totalNewStock = product.stockQty + item.qtyMoved;
        const newAvgCost = totalNewStock > 0 
          ? ((product.stockQty * (product.avgCost || 0)) + (item.qtyMoved * unitCost)) / totalNewStock
          : unitCost;
        
        product.stockQty += item.qtyMoved;
        product.avgCost = newAvgCost;
        ticketItems.push({ itemId: product._id, qtyMoved: item.qtyMoved, costAtTime: unitCost });
      } else {
        product.stockQty -= item.qtyMoved;
        ticketItems.push({ itemId: product._id, qtyMoved: item.qtyMoved, costAtTime: product.avgCost });
      }

      await product.save({ session });

      // Update Order Fulfillment
      const orderItem = order.items.find((i: any) => i.itemId.toString() === item.itemId);
      if (orderItem) {
        orderItem.qtyDelivered += item.qtyMoved;
      }
    }

    // Check overall fulfillment status
    let allDelivered = true;
    let anyDelivered = false;
    for (const oi of order.items) {
      if (oi.qtyDelivered >= oi.qtyOrdered) anyDelivered = true;
      else allDelivered = false;
      if (oi.qtyDelivered > 0) anyDelivered = true;
    }

    if (allDelivered) order.fulfillmentStatus = 'delivered';
    else if (anyDelivered) order.fulfillmentStatus = 'partial';
    
    // Auto-complete order if fully delivered and fully paid
    if (order.fulfillmentStatus === 'delivered' && order.paymentStatus === 'paid') {
      order.status = 'completed';
    }

    await order.save({ session });

    // Save Ticket
    const ticket = new InventoryTicket({
      ticketNumber,
      ticketType,
      referenceOrderId: order._id,
      items: ticketItems,
      status: 'executed',
      executedBy: userId
    });

    await ticket.save({ session });

    await session.commitTransaction();
    revalidatePath('/dashboard/inventory');
    revalidatePath('/dashboard/orders');
    return { success: true, ticket: JSON.parse(JSON.stringify(ticket)) };
  } catch (error: any) {
    await session.abortTransaction();
    console.error("❌ Error executing stock ticket:", error);
    return { success: false, error: error.message };
  } finally {
    session.endSession();
  }
}
