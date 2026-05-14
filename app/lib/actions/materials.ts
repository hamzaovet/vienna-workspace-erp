'use server'

import connectToDatabase from '@/lib/mongodb';
import Product from '@/models/Product';
import { revalidatePath } from 'next/cache';

export async function addRawMaterial(formData: FormData) {
  await connectToDatabase();

  const name = formData.get('name') as string;
  const code = formData.get('code') as string; // Will use as SKU
  const unit = formData.get('unit') as string;
  const category = formData.get('category') as string;
  const minLevel = parseFloat(formData.get('minLevel') as string || '0');
  const openingStockQty = parseFloat(formData.get('openingStockQty') as string || '0');
  const openingCost = parseFloat(formData.get('openingCost') as string || '0');

  try {
    const existingMaterial = await Product.findOne({ sku: code });
    if (existingMaterial) {
      return { success: false, error: "كود الصنف (SKU) مسجل مسبقاً" };
    }

    const newMaterial = new Product({
      name,
      sku: code,
      unit,
      category,
      type: 'raw_material',
      productType: 'manufactured',
      stockQty: openingStockQty,
      openingStockQty,
      openingCost,
      avgCost: openingCost,
      purchaseCost: openingCost,
      minLevel,
      prices: { wholesale: 0, retail: 0 } // Default prices for raw materials
    });

    await newMaterial.save();

    if (openingStockQty > 0) {
      const InventoryTicket = (await import('@/models/InventoryTicket')).default;
      const ticketNumber = `STK-IN-${Date.now()}`;
      await InventoryTicket.create({
        ticketNumber,
        ticketType: 'Inbound',
        notes: 'رصيد بداية المدة',
        items: [{
          itemId: newMaterial._id,
          qtyMoved: openingStockQty,
          costAtTime: openingCost
        }],
        status: 'executed'
      });
    }

    revalidatePath('/dashboard/manufacturing');
    revalidatePath('/dashboard/inventory');
    return { success: true };
  } catch (error) {
    console.error("❌ Error adding raw material:", error);
    return { success: false, error: "حدث خطأ أثناء تسجيل الخامة" };
  }
}
