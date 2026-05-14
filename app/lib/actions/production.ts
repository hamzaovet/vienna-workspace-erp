'use server'

import connectToDatabase from '@/lib/mongodb';
import WorkOrder from '@/models/WorkOrder';
import Product from '@/models/Product';
import Supplier from '@/models/Supplier';
import PurchaseInvoice from '@/models/PurchaseInvoice';
import Transaction from '@/models/Transaction';
import mongoose from 'mongoose';
import { revalidatePath } from 'next/cache';

export async function getActiveProducts(mode: 'manufacturing' | 'assembly') {
  await connectToDatabase();
  try {
    const targetType = mode === 'manufacturing' ? 'part' : 'kit';
    const products = await Product.find({
      type: targetType
    }).sort({ name: 1 }).lean();
    return JSON.parse(JSON.stringify(products));
  } catch (error) {
    console.error(`❌ Error fetching ${mode} products:`, error);
    return [];
  }
}

export async function getAvailableMaterials(mode: 'manufacturing' | 'assembly') {
  await connectToDatabase();
  try {
    const targetType = mode === 'manufacturing' ? 'raw_material' : 'part';
    const materials = await Product.find({
      type: targetType
    }).sort({ name: 1 }).lean();
    return JSON.parse(JSON.stringify(materials));
  } catch (error) {
    console.error(`❌ Error fetching ${mode} materials:`, error);
    return [];
  }
}


export async function getWorkOrders() {
  await connectToDatabase();
  try {
    const orders = await WorkOrder.find({})
      .populate('outputProduct.productId', 'name sku costs baseUnitName avgCost')
      .populate('materialsUsed.materialId', 'name avgCost purchaseCost')
      .sort({ createdAt: -1 })
      .lean();
    return JSON.parse(JSON.stringify(orders));
  } catch (error) {
    console.error("❌ Error fetching work orders:", error);
    return [];
  }
}

export async function createManufacturingOrder(data: { productId: string; qty: number; batchTag?: string; normalWastePct?: number; abnormalWastePct?: number; }) {
  return await _createOrderCore(data.productId, data.qty, data.batchTag, 'part', data.normalWastePct, data.abnormalWastePct);
}

// NOTE: createAssemblyOrder is defined below (line ~273) with the full new signature.

async function _createOrderCore(productId: string, qty: number, batchTag: string = '', expectedType: string, normalWastePct: number = 0, abnormalWastePct: number = 0) {
  await connectToDatabase();
  try {
    const product = await Product.findById(productId).populate('manufacturingRecipe.materialId');
    if (!product) return { success: false, error: "المنتج غير موجود" };
    if (product.type !== expectedType) {
      return { success: false, error: `هذا المنتج ليس من نوع ${expectedType}` };
    }
    if (!product.manufacturingRecipe || product.manufacturingRecipe.length === 0) {
      return { success: false, error: "هذا المنتج لا يحتوي على تركيبة مسجلة" };
    }

    const wasteFactor = 1 + ((normalWastePct + abnormalWastePct) / 100);
    const materialsUsed = [];
    for (const item of product.manufacturingRecipe) {
      const requiredQty = item.quantity * qty * wasteFactor;
      const material = await Product.findById(item.materialId);
      
      const expectedMaterialType = expectedType === 'part' ? 'raw_material' : 'part';
      if (!material || material.type !== expectedMaterialType) {
        return { success: false, error: `المكون ${material?.name || ''} يجب أن يكون من نوع ${expectedMaterialType}` };
      }

      if (material.stockQty < requiredQty) {
        return { 
          success: false, 
          error: `نقص في المكونات: ${material.name}. المتوفر: ${material.stockQty}، المطلوب: ${requiredQty}` 
        };
      }

      materialsUsed.push({
        materialId: item.materialId,
        qty: requiredQty
      });
    }

    const count = await WorkOrder.countDocuments();
    const orderNumber = `WO-${new Date().getFullYear()}-${(count + 1).toString().padStart(3, '0')}`;

    const newOrder = new WorkOrder({
      orderNumber,
      batchTag: batchTag || '',
      status: 'pending',
      materialsUsed,
      normalWastePct,
      abnormalWastePct,
      outputProduct: { productId, qty }
    });

    await newOrder.save();
    revalidatePath('/dashboard/manufacturing');
    return { success: true };
  } catch (error) {
    console.error("❌ Error creating order:", error);
    return { success: false, error: "حدث خطأ أثناء بدء أمر التشغيل" };
  }
}

export async function cancelWorkOrder(orderId: string) {
  await connectToDatabase();
  try {
    const order = await WorkOrder.findById(orderId);
    if (!order || order.status !== 'pending') {
      return { success: false, error: 'الأمر غير موجود أو مكتمل بالفعل' };
    }
    // Return materials to stock
    for (const item of order.materialsUsed) {
      await Product.findByIdAndUpdate(item.materialId, { $inc: { stockQty: Number(item.qty) } });
    }
    await WorkOrder.findByIdAndDelete(orderId);
    revalidatePath('/dashboard/manufacturing');
    revalidatePath('/dashboard/products');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function completeWorkOrder(formData: FormData) {
  await connectToDatabase();

  const orderId = formData.get('orderId') as string;
  // Actual waste percentages (may differ from planned if exceptions occurred)
  const actualNormalWastePct = formData.get('actualNormalWastePct') !== null
    ? Number(formData.get('actualNormalWastePct'))
    : null;
  const actualAbnormalWastePct = formData.get('actualAbnormalWastePct') !== null
    ? Number(formData.get('actualAbnormalWastePct'))
    : null;

  try {
    const order = await WorkOrder.findById(orderId).populate('outputProduct.productId');
    if (!order || order.status !== 'pending') {
      return { success: false, error: "فشل استرجاع أمر التشغيل أو الطلب مكتمل بالفعل" };
    }

    const product = order.outputProduct.productId; // Populated
    const targetQuantity = Number(order.outputProduct.qty);
    // Output is always the full target - waste is on INPUTS not OUTPUTS
    const actualYield = targetQuantity;

    // 1. Calculate Total Batch Cost (CMA Style)
    let totalMaterialCost = 0;
    let abnormalMaterialCost = 0;
    // Use actual waste percentages if provided, otherwise fall back to planned
    const plannedNormalWastePct = Number((order as any).normalWastePct || 0);
    const plannedAbnormalWastePct = Number((order as any).abnormalWastePct || 0);
    const normalWastePct = actualNormalWastePct !== null ? actualNormalWastePct : plannedNormalWastePct;
    const abnormalWastePct = actualAbnormalWastePct !== null ? actualAbnormalWastePct : plannedAbnormalWastePct;
    const totalWasteFactor = 1 + ((normalWastePct + abnormalWastePct) / 100);

    const plannedTotalWasteFactor = 1 + (plannedNormalWastePct + plannedAbnormalWastePct) / 100;

    for (const item of order.materialsUsed) {
      const material = await Product.findById(item.materialId);
      if (material) {
        const matCost = Number(material.avgCost) || Number(material.openingCost) || Number(material.purchaseCost) || 0;
        
        // Reverse engineer the base formulation quantity without planned waste, then apply actual waste
        const trueActualQty = (Number(item.qty) / plannedTotalWasteFactor) * totalWasteFactor;
        
        // --- STRICT INVENTORY CHECK ---
        if (Number(material.stockQty) < trueActualQty) {
          return { success: false, error: `الرصيد المتاح من الخامة "${material.name}" لا يكفي لإتمام التصنيع. المتاح: ${material.stockQty}، المطلوب: ${trueActualQty}` };
        }

        const itemTotalCost = trueActualQty * matCost;
        totalMaterialCost += itemTotalCost;
        
        // Isolate the financial value of the Abnormal Material Waste
        if (abnormalWastePct > 0 && totalWasteFactor > 1) {
          const abnormalRatio = (abnormalWastePct / 100) / totalWasteFactor;
          abnormalMaterialCost += itemTotalCost * abnormalRatio;
        }

        // Deduct from stock based on TRUE consumed quantity
        await Product.findByIdAndUpdate(material._id, {
           $inc: { stockQty: Number(-trueActualQty) }
        });
      }
    }

    const pkgPerUnit = Number(product.costs?.packagingCost) || 0;
    const totalPkgCost = pkgPerUnit * targetQuantity;
    const ovhRate = (Number(product.costs?.overheadPercentage) || 0) / 100;
    
    const batchTotalBase = totalMaterialCost + totalPkgCost;
    const totalBatchCost = batchTotalBase * (1 + ovhRate);

    // 2. Cost Allocation Math
    // Abnormal Material Waste cost is isolated and expensed to P&L
    const abnormalMaterialLossWithOvh = abnormalMaterialCost * (1 + ovhRate);
    
    // The good units absorb ONLY the Normal Waste portion
    const totalAbnormalLossValue = abnormalMaterialLossWithOvh;
    const goodUnitsTotalCost = totalBatchCost - totalAbnormalLossValue;
    
    // Safety check for divide by zero
    const absorbedUnitCost = actualYield > 0 ? (goodUnitsTotalCost / actualYield) : 0;

    // 3. ATOMIC UPDATES (Inventory -> Cost -> Order)
    
    // Update Product Production Stock and Cost
    // Finished units go to productionStockQty (production warehouse)
    // They stay there until assembled into a set OR transferred to showroom individually
    await Product.findByIdAndUpdate(product._id, {
      $inc: { productionStockQty: Number(actualYield) },
      $set: { 
        'costs.manufacturing': Number(absorbedUnitCost),
        avgCost: Number(absorbedUnitCost)
      }
    });

    // Update WorkOrder status and metrics
    await WorkOrder.findByIdAndUpdate(orderId, {
      $set: {
        status: 'completed',
        actualYield: Number(actualYield),
        // Record the actual waste percentages used for the final costing
        normalWastePct: normalWastePct,
        abnormalWastePct: abnormalWastePct,
        abnormalLossValue: Number(totalAbnormalLossValue)
      }
    });



    revalidatePath('/dashboard/manufacturing');
    revalidatePath('/dashboard/products');
    
    return { 
      success: true, 
      data: {
        absorbedUnitCost,
        abnormalLossValue: totalAbnormalLossValue
      }
    };
  } catch (error: any) {
    console.error("❌ Error completing work order:", error);
    return { success: false, error: error.message || "حدث خطأ أثناء إتمام عملية التصنيع" };
  }
}

/**
 * getProductionPieces: Returns all manufactured pieces that have stock in the production warehouse.
 */
export async function getProductionPieces() {
  await connectToDatabase();
  try {
    const pieces = await Product.find({
      $and: [
        {
          $or: [
            { type: 'part' },
            { productLevel: 'قطعة', origin: 'مُصنع' }
          ]
        },
        {
          $or: [
            { productionStockQty: { $gt: 0 } },
            { stockQty: { $gt: 0 } }
          ]
        }
      ]
    }).select('name sku unit baseUnitName stockQty productionStockQty avgCost costs').sort({ name: 1 }).lean();
    
    // Add stockQty to productionStockQty so the UI can see the total available for assembly
    const formattedPieces = pieces.map((p: any) => ({
      ...p,
      productionStockQty: (Number(p.productionStockQty) || 0) + (Number(p.stockQty) || 0)
    }));
    return JSON.parse(JSON.stringify(formattedPieces));
  } catch (error) {
    console.error("❌ Error fetching production pieces:", error);
    return [];
  }
}

/**
 * createAssemblyOrder: Assembles finished pieces from production warehouse into a set/طقم.
 * Deducts from productionStockQty of each component and adds to stockQty of the target product.
 */
export async function createAssemblyOrder(data: {
  targetProductId: string;
  assemblyQty: number;
  components: { productId: string; qty: number }[];
  batchTag?: string;
}) {
  await connectToDatabase();
  try {
    const { targetProductId, assemblyQty, components, batchTag } = data;

    const targetProduct = await Product.findById(targetProductId);
    if (!targetProduct) return { success: false, error: 'المنتج المستهدف غير موجود' };

    // 1. Validate stock availability for all components
    for (const comp of components) {
      const piece = await Product.findById(comp.productId);
      if (!piece) return { success: false, error: `قطعة غير موجودة: ${comp.productId}` };
      const needed = comp.qty * assemblyQty;
      const totalAvailable = (Number(piece.productionStockQty) || 0) + (Number(piece.stockQty) || 0);
      if (totalAvailable < needed) {
        return { success: false, error: `مخزون غير كافٍ لـ: ${piece.name}. متاح: ${totalAvailable}، مطلوب: ${needed}` };
      }
    }

    // 2. Deduct from productionStockQty (and stockQty if needed) and calculate total cost
    let totalComponentCost = 0;
    for (const comp of components) {
      const piece = await Product.findById(comp.productId);
      if (!piece) continue;
      let needed = comp.qty * assemblyQty;
      const unitCost = Number(piece.avgCost) || Number(piece.openingCost) || 0;
      totalComponentCost += unitCost * needed;
      
      const prodStock = Number(piece.productionStockQty) || 0;
      if (prodStock >= needed) {
        await Product.findByIdAndUpdate(piece._id, { $inc: { productionStockQty: -needed } });
      } else {
        const remainingNeeded = needed - prodStock;
        await Product.findByIdAndUpdate(piece._id, { 
          $inc: { 
            productionStockQty: -prodStock, 
            stockQty: -remainingNeeded 
          } 
        });
      }
    }

    // 3. Calculate cost per assembled set and update target product
    const costPerSet = assemblyQty > 0 ? totalComponentCost / assemblyQty : 0;
    await Product.findByIdAndUpdate(targetProduct._id, {
      $inc: { stockQty: assemblyQty },
      $set: { avgCost: costPerSet, 'costs.manufacturing': costPerSet }
    });

    revalidatePath('/dashboard/manufacturing');
    revalidatePath('/dashboard/products');
    return { success: true, data: { assemblyQty, costPerSet } };
  } catch (error: any) {
    console.error("❌ Error creating assembly order:", error);
    return { success: false, error: error.message || "حدث خطأ أثناء التجميع" };
  }
}

/**
 * transferToShowroom: Moves N units of a manufactured piece from production warehouse
 * to regular stock so they can be sold individually.
 */
export async function transferToShowroom(productId: string, qty: number) {
  await connectToDatabase();
  try {
    const piece = await Product.findById(productId);
    if (!piece) return { success: false, error: 'المنتج غير موجود' };
    if (Number(piece.productionStockQty) < qty) {
      return { success: false, error: `الكمية المطلوبة (${qty}) أكبر من المتاح في مخزن الإنتاج (${piece.productionStockQty})` };
    }
    await Product.findByIdAndUpdate(productId, {
      $inc: { productionStockQty: -qty, stockQty: qty },
      $set: { isSellable: true }
    });
    revalidatePath('/dashboard/manufacturing');
    revalidatePath('/dashboard/products');
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}



export async function updateProductFormula(productId: string, ingredients: { materialId: string; qtyPerUnit: number }[], overheadPct?: number) {
  await connectToDatabase();

  try {
    const product = await Product.findById(productId);
    if (!product) return { success: false, error: "المنتج غير موجود" };

    // Update the recipe
    product.manufacturingRecipe = ingredients.map(ing => ({
      materialId: ing.materialId,
      quantity: ing.qtyPerUnit 
    }));
    
    if (overheadPct !== undefined) {
      if (!product.costs) product.costs = {};
      product.costs.overheadPercentage = overheadPct;
    }

    await product.save();
    revalidatePath('/dashboard/products');
    revalidatePath('/dashboard/manufacturing'); // Manufacturing needs to see new formulas for WOs
    
    // Trigger Cost Update
    await updateProductProductionCost(productId);

    return { success: true };
  } catch (error) {
    console.error("❌ Error updating product formula:", error);
    return { success: false, error: "حدث خطأ أثناء تحديث التركيبة" };
  }
}

export async function updateProductProductionCost(productId: string) {
  await connectToDatabase();

  try {
    // Fresh fetch to ensure we have the newest industrial variables (packaging/overhead)
    const product = await Product.findById(productId);
    if (!product) return { success: false, error: "المنتج غير موجود" };

    const pkg = Number(product.costs?.packagingCost) || 0;
    const ovh = Number(product.costs?.overheadPercentage) || 0;
    
    console.log(`🛠️ Recalculating Production Cost for: ${product.name} (${productId})`);
    console.log(`👉 Ind. Params: Packaging=${pkg}, Overhead=${ovh}%`);

    let baseMaterialCost = 0;
    
    // 1. Calculate Base Material Cost from Recipe
    if (product.manufacturingRecipe && product.manufacturingRecipe.length > 0) {
      for (const item of product.manufacturingRecipe) {
        const material = await Product.findById(item.materialId);
        if (material) {
          const matCost = Number(material.avgCost) || Number(material.openingCost) || Number(material.purchaseCost) || 0;
          baseMaterialCost += item.quantity * matCost;
        }
      }
    }

    // 2. Apply Industrial Formula: (Material + Packaging) * (1 + Overhead%)
    const trueManufacturingCost = (baseMaterialCost + pkg) * (1 + (ovh / 100));
    
    console.log(`✅ Final Industrial Cost: ${trueManufacturingCost}`);

    // 3. Persist the final calculated cost using findByIdAndUpdate for safety
    await Product.findByIdAndUpdate(productId, { 
      'costs.manufacturing': trueManufacturingCost 
    });
    
    revalidatePath('/dashboard/products');
    return { success: true, cost: trueManufacturingCost };
  } catch (error) {
    console.error("❌ Error calculating production cost:", error);
    return { success: false, error: "حدث خطأ أثناء حساب التكلفة" };
  }
}

/**
 * getBatchSummary: Groups work orders by batchTag for the Assembly / Batch view.
 * Lets the user see: "غرفة نوم - دفعة A" → 20 سرير + 20 دولاب + 20 تسريحة
 */
export async function getBatchSummary() {
  await connectToDatabase();
  try {
    const orders = await WorkOrder.find({ batchTag: { $nin: ['', null] } })
      .populate('outputProduct.productId', 'name sku unit')
      .sort({ batchTag: 1, createdAt: -1 })
      .lean();

    // Group by batchTag
    const batchMap: Record<string, any> = {};
    for (const order of orders as any[]) {
      const tag = (order as any).batchTag;
      if (!batchMap[tag]) {
        batchMap[tag] = { batchTag: tag, orders: [], totalPieces: 0, allCompleted: true, completedCount: 0 };
      }
      batchMap[tag].orders.push(order);
      batchMap[tag].totalPieces += (order as any).outputProduct?.qty || 0;
      if ((order as any).status === 'completed') {
        batchMap[tag].completedCount += 1;
      } else {
        batchMap[tag].allCompleted = false;
      }
    }

    return JSON.parse(JSON.stringify(Object.values(batchMap)));
  } catch (error) {
    console.error('❌ Error fetching batch summary:', error);
    return [];
  }
}

/**
 * Deprecated atomic process. Use createManufacturingOrder / completeWorkOrder.
 */
export async function processWorkOrder(productId: string, orderQty: number) {
  return { success: false, error: "Deprecated." };
}
