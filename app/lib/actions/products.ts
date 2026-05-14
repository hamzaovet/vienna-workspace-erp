'use server'
// VERSION: 1.0.1 - EMERGENCY RECOVERY
import mongoose from 'mongoose';
import Category from '@/models/Category'; // TOP-LEVEL FORCE REGISTRATION
import connectToDatabase from '@/lib/mongodb';
import Product from '@/models/Product';
import { updateProductProductionCost } from './production';
import { revalidatePath } from 'next/cache';
import { checkLicenseStatus } from './license';

export async function getStorefrontProducts() {
  await connectToDatabase();
  try {
    const products = await Product.find({ isSellable: true })
      .populate('category', 'name type')
      .populate('manufacturingRecipe.materialId', 'name')
      .sort({ name: 1 })
      .lean();
    return JSON.parse(JSON.stringify(products));
  } catch (error) {
    console.error("❌ Error fetching storefront products:", error);
    return [];
  }
}

export async function getProducts(page = 1, limit = 50) {
  await connectToDatabase();
  
  const { isLicensed, trialExpired } = await checkLicenseStatus();
  if (trialExpired) {
    console.error("🛡️ [ORCA FLOW-License] API Blocked: Trial Expired.");
    return { data: [], totalPages: 0, currentPage: 1 };
  }

  // FORCE-USE TO PREVENT TREE SHAKING REGISTRATION BUG
  const _forceCategory = Category.modelName; 
  
  try {
    const skip = (page - 1) * limit;
    const totalCount = await Product.countDocuments({});
    
    const products = await Product.find({})
      .populate('category', 'name type')
      .populate('manufacturingRecipe.materialId', 'name')
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean();
      
    return {
      data: JSON.parse(JSON.stringify(products)),
      totalPages: Math.ceil(totalCount / limit),
      currentPage: page
    };
  } catch (error) {
    console.error("❌ Error fetching products:", error);
    return { data: [], totalPages: 0, currentPage: 1 };
  }
}

export async function getTradedProducts() {
  await connectToDatabase();
  
  // FORCE-USE TO PREVENT TREE SHAKING REGISTRATION BUG
  const _forceCategory = Category.modelName; 
  
  try {
    const products = await Product.find({ productType: 'traded' })
      .populate('category', 'name')
      .sort({ name: 1 })
      .lean();
    return JSON.parse(JSON.stringify(products));
  } catch (error) {
    console.error("❌ Error fetching traded products:", error);
    return [];
  }
}

export async function addProduct(formData: FormData) {
  await connectToDatabase();
  
  const name = formData.get('name') as string;
  const sku = formData.get('sku') as string;
  const category = formData.get('category') as string;
  const productType = (formData.get('productType') as string) || 'manufactured';
  const origin = (formData.get('origin') as string) || 'مُصنع';
  const purchaseCost = Number(formData.get('purchaseCost')) || 0;
  const imageUrl = (formData.get('imageUrl') as string) || "";
  const mainImage = imageUrl; // Sync storefront image
  const description = (formData.get('description') as string) || "";
  const packagingSize = Number(formData.get('packagingSize')) || 1;
  const baseUnitName = formData.get('baseUnitName')?.toString() || 'قطعة';
  const unit = (formData.get('unit') as string) || 'قطعة'; // Default unit — furniture is always piece-based
  const productLevel = (formData.get('productLevel') as string) || 'قطعة';
  const isSellable = formData.get('isSellable') === 'true';

  // Parse Storefront Components Repeater (JSON-encoded from client)
  let components: any[] = [];
  try {
    const componentsRaw = formData.get('components') as string;
    if (componentsRaw) components = JSON.parse(componentsRaw);
  } catch { components = []; }
  
  console.log(`📥 Adding ${productType} Product: ${name} | SKU: ${sku}`);

  const wholesale = Number(formData.get('wholesale')) || 0;
  const retail = Number(formData.get('retail')) || 0;
  const distributor = Number(formData.get('distributor')) || 0;
  const representative = Number(formData.get('representative')) || 0;

  const packagingCost = Number(formData.get('packagingCost')) || 0;
  const overheadPercentage = Number(formData.get('overheadPercentage')) || 0;
  const openingStockQty = Number(formData.get('openingStockQty')) || 0;
  const openingCost = Number(formData.get('openingCost')) || 0;
  // Individual manufactured pieces → production inventory
  // Sets / finished goods / traded → regular stock
  const isManufacturedPiece = (formData.get('productType') === 'manufactured') && (formData.get('productLevel') === 'قطعة');
  const stockQty = isManufacturedPiece ? 0 : openingStockQty;
  const productionStockQty = isManufacturedPiece ? openingStockQty : 0;
  
  // Derive the schema `type` enum from UI inputs
  let productTypeEnum: 'raw_material' | 'part' | 'kit' = 'part';
  if (productLevel === 'طقم') {
    productTypeEnum = 'kit';
  } else if (productType === 'traded') {
    productTypeEnum = 'part'; // Traded finished goods are sellable parts
  } else {
    productTypeEnum = 'part'; // manufactured قطعة
  }

  let manufacturingRecipe: any[] = [];
  try {
    const recipeRaw = formData.get('manufacturingRecipe') as string;
    if (recipeRaw) manufacturingRecipe = JSON.parse(recipeRaw);
  } catch { manufacturingRecipe = []; }

  try {
    const existing = await Product.findOne({ sku });
    if (existing) return { success: false, error: "SKU is already registered." };

    const newProduct = new Product({
      name,
      sku,
      category,
      productType,
      origin,
      unit,
      purchaseCost: productType === 'traded' ? purchaseCost : 0,
      avgCost: openingCost || (productType === 'traded' ? purchaseCost : 0),
      imageUrl,
      mainImage,
      description,
      components,
      manufacturingRecipe,
      stockQty,
      productionStockQty,
      openingStockQty,
      openingCost,
      packagingSize,
      baseUnitName,
      productLevel,
      type: productTypeEnum,
      isSellable,
      prices: {
        wholesale,
        retail,
        distributor: productType === 'manufactured' ? distributor : 0,
        representative: productType === 'manufactured' ? representative : 0,
      },
      costs: {
        packagingCost: productType === 'manufactured' ? packagingCost : 0,
        overheadPercentage: productType === 'manufactured' ? overheadPercentage : 0,
        manufacturing: 0
      },
      formula: [],
    });

    await newProduct.save();
    
    if (productType === 'manufactured') {
      await updateProductProductionCost(newProduct._id.toString());
    }

    if (openingStockQty > 0) {
      const InventoryTicket = (await import('@/models/InventoryTicket')).default;
      const ticketNumber = `STK-IN-${Date.now()}`;
      await InventoryTicket.create({
        ticketNumber,
        ticketType: 'Inbound',
        notes: 'رصيد بداية المدة',
        items: [{
          itemId: newProduct._id,
          qtyMoved: openingStockQty,
          costAtTime: openingCost || (productType === 'traded' ? purchaseCost : 0)
        }],
        status: 'executed'
      });
    }
    
    revalidatePath('/dashboard/products');
    revalidatePath('/dashboard/inventory');
    revalidatePath('/');
    return { success: true };
  } catch (error: any) {
    console.error("❌ Error adding product:", error);
    return { success: false, error: error.message || "An error occurred while adding the product." };
  }
}

export async function updateProduct(id: string, formData: FormData) {
  await connectToDatabase();
  
  const name = formData.get('name') as string;
  const sku = formData.get('sku') as string;
  const category = formData.get('category') as string;
  const productType = (formData.get('productType') as string) || 'manufactured';
  const origin = (formData.get('origin') as string) || 'مُصنع';
  const purchaseCost = Number(formData.get('purchaseCost')) || 0;
  const imageUrl = (formData.get('imageUrl') as string) || "";
  const description = (formData.get('description') as string) || "";
  const packagingSize = Number(formData.get('packagingSize')) || 1;
  const baseUnitName = formData.get('baseUnitName')?.toString() || 'قطعة';
  const unit = (formData.get('unit') as string) || 'قطعة';
  const productLevel = (formData.get('productLevel') as string) || 'قطعة';
  const isSellable = formData.get('isSellable') === 'true';

  // Parse Storefront Components Repeater
  let components: any[] = [];
  try {
    const componentsRaw = formData.get('components') as string;
    if (componentsRaw) components = JSON.parse(componentsRaw);
  } catch { components = []; }
  
  console.log(`📥 Updating ${productType} Product: ${sku} | Image: ${imageUrl}`);

  const wholesale = Number(formData.get('wholesale')) || 0;
  const retail = Number(formData.get('retail')) || 0;
  const distributor = Number(formData.get('distributor')) || 0;
  const representative = Number(formData.get('representative')) || 0;

  const packagingCost = Number(formData.get('packagingCost')) || 0;
  const overheadPercentage = Number(formData.get('overheadPercentage')) || 0;
  
  const openingStockQty = Number(formData.get('openingStockQty')) || 0;
  const openingCost = Number(formData.get('openingCost')) || 0;

  let manufacturingRecipe: any[] = [];
  try {
    const recipeRaw = formData.get('manufacturingRecipe') as string;
    if (recipeRaw) manufacturingRecipe = JSON.parse(recipeRaw);
  } catch { manufacturingRecipe = []; }

  try {
    const updateData: any = {
      name,
      sku,
      category,
      productType,
      origin,
      unit,
      imageUrl,
      mainImage: imageUrl,
      description,
      components,
      packagingSize,
      baseUnitName,
      productLevel,
      isSellable,
      openingStockQty,
      openingCost,
      // Derive type enum from productLevel
      type: productLevel === 'طقم' ? 'kit' : 'part',
      'prices.wholesale': wholesale,
      'prices.retail': retail,
      manufacturingRecipe
    };

    if (productType === 'manufactured') {
      updateData['prices.distributor'] = distributor;
      updateData['prices.representative'] = representative;
      updateData['costs.packagingCost'] = packagingCost;
      updateData['costs.overheadPercentage'] = overheadPercentage;
      updateData.purchaseCost = 0;
    } else {
      updateData['prices.distributor'] = 0;
      updateData['prices.representative'] = 0;
      updateData['costs.packagingCost'] = 0;
      updateData['costs.overheadPercentage'] = 0;
      updateData['costs.manufacturing'] = 0;
      updateData.formula = [];
      if (purchaseCost > 0) updateData.purchaseCost = purchaseCost;
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      id, 
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!updatedProduct) return { success: false, error: "Product not found." };
    
    if (productType === 'manufactured') {
      await updateProductProductionCost(id);
    }

    revalidatePath('/dashboard/products');
    revalidatePath('/');
    return { success: true };
  } catch (error: any) {
    console.error("❌ Error updating product:", error);
    return { success: false, error: error.message || "An error occurred while updating the product data." };
  }
}

export async function deleteProduct(id: string) {
  await connectToDatabase();
  try {
    await Product.findByIdAndDelete(id);
    revalidatePath('/dashboard/products');
    return { success: true };
  } catch (error) {
    console.error("❌ Error deleting product:", error);
    return { success: false, error: "An error occurred while deleting the product." };
  }
}

export async function adjustStock(id: string, qty: number, mode: 'set' | 'add' | 'subtract') {
  await connectToDatabase();
  try {
    let update: any;
    if (mode === 'set') {
      update = { $set: { stockQty: Math.max(0, qty) } };
    } else if (mode === 'add') {
      update = { $inc: { stockQty: Math.abs(qty) } };
    } else {
      update = { $inc: { stockQty: -Math.abs(qty) } };
    }

    const updated = await Product.findByIdAndUpdate(id, update, { new: true });
    if (!updated) return { success: false, error: 'المنتج غير موجود' };
    
    // Prevent negative stock
    if (updated.stockQty < 0) {
      await Product.findByIdAndUpdate(id, { $set: { stockQty: 0 } });
    }

    revalidatePath('/dashboard/products');
    return { success: true, newQty: Math.max(0, updated.stockQty) };
  } catch (error: any) {
    console.error('❌ Error adjusting stock:', error);
    return { success: false, error: error.message };
  }
}

export async function seedInitialProducts() {
  await connectToDatabase();
  const Category = (await import('@/models/Category')).default;
  const WorkOrder = (await import('@/models/WorkOrder')).default;
  const SalesInvoice = (await import('@/models/SalesInvoice')).default;
  const PurchaseInvoice = (await import('@/models/PurchaseInvoice')).default;
  const Customer = (await import('@/models/Customer')).default;
  const Supplier = (await import('@/models/Supplier')).default;
  const TreasuryTransaction = (await import('@/models/TreasuryTransaction')).default;
  const Expense = (await import('@/models/Expense')).default;
  const PaymentReceipt = (await import('@/models/PaymentReceipt')).default;
  const { CustomerPayment, SupplierPayment } = await import('@/models/Payment');
  const InventoryTicket = (await import('@/models/InventoryTicket')).default;
  const SpecialContract = (await import('@/models/SpecialContract')).default;
  const Transaction = (await import('@/models/Transaction')).default;

  try {
    console.log("☢️ NUCLEAR PURGE INITIATED: Wiping business data, but keeping sellable products...");
    
    // Reset balances for sellable products
    await Product.updateMany(
      { isSellable: true },
      { $set: { stockQty: 0, openingStockQty: 0, openingCost: 0, avgCost: 0, purchaseCost: 0 } }
    );

    // Delete non-sellable products (raw materials, hidden parts, etc)
    await Product.deleteMany({ isSellable: { $ne: true } });
    
    // Wipe all transactional data
    await WorkOrder.deleteMany({});
    await SalesInvoice.deleteMany({});
    await PurchaseInvoice.deleteMany({});
    await Customer.deleteMany({});
    await Supplier.deleteMany({});
    await TreasuryTransaction.deleteMany({});
    await Expense.deleteMany({});
    await PaymentReceipt.deleteMany({});
    await CustomerPayment.deleteMany({});
    await SupplierPayment.deleteMany({});
    await Transaction.deleteMany({});
    await InventoryTicket.deleteMany({});
    await SpecialContract.deleteMany({});

    console.log("🌱 SEEDING COMPLETE: Kept sellable products and wiped all balances and transactions.");
    
    revalidatePath('/dashboard/products');
    revalidatePath('/dashboard/manufacturing');
    revalidatePath('/dashboard/treasury');
    revalidatePath('/dashboard/inventory');
    revalidatePath('/dashboard/reports');
    revalidatePath('/');
    
    return { 
      success: true, 
      message: "✅ تم الانتهاء من تصفير النظام. تم مسح كافة الحركات والأرصدة مع الاحتفاظ بمنتجات المتجر." 
    };
  } catch (error: any) {
    console.error("❌ Error during Nuclear Seed:", error);
    return { success: false, error: "An emergency occurred during data purge: " + error.message };
  }
}

/**
 * Migration: fixes products where `category` is stored as a plain name-string
 * instead of a proper ObjectId reference. Safe to call multiple times.
 */
export async function fixProductCategories() {
  await connectToDatabase();
  const CategoryModel = (await import('@/models/Category')).default;

  try {
    const allCategories = await CategoryModel.find({ type: { $ne: 'material' } }).lean() as any[];

    if (allCategories.length === 0) {
      return { success: false, fixed: 0, message: '⚠️ لا توجد تصنيفات في قاعدة البيانات. اضغط "تهيئة التصنيفات" أولاً.' };
    }

    // Build lookups
    const categoryByName = new Map<string, any>();
    for (const cat of allCategories) {
      categoryByName.set(cat.name.trim().toLowerCase(), cat);
    }
    const validIds = new Set(allCategories.map((c: any) => c._id.toString()));

    // Keyword → category name mapping for auto-assign
    const keywordMap: [RegExp, string][] = [
      [/سرير|نوم|مرتبة|bedroom/i,        'سراير'],
      [/دولاب|خزانة|تسريحة/i,            'غرف نوم'],
      [/سفرة|طعام|dining|مطبخ/i,         'غرف سفرة'],
      [/صالون|معيشة|كنبة|انتريه|living/i, 'أثاث معيشة'],
      [/مكتب|كرسي.*مكتب|office|اجتماع/i, 'أثاث مكتبي'],
      [/أطفال|children|kids/i,            'غرف أطفال'],
      [/ديكور|إكسسوار|decor/i,           'ديكور وإكسسوارات'],
    ];

    const findBestCategory = (productName: string): any | null => {
      for (const [regex, catName] of keywordMap) {
        if (regex.test(productName)) {
          const cat = categoryByName.get(catName.toLowerCase());
          if (cat) return cat;
        }
      }
      // Fallback: first available product category
      return allCategories[0] ?? null;
    };

    const allProducts = await Product.find({}).lean() as any[];
    let fixed = 0;

    for (const product of allProducts) {
      const rawCat = product.category;
      let needsFix = false;
      let targetCatId: string | null = null;

      if (!rawCat) {
        // Case 1: null / undefined
        needsFix = true;
      } else if (typeof rawCat === 'string' && rawCat.length < 24) {
        // Case 2: plain string name (e.g. "أثاث منزلي")
        const found = categoryByName.get(rawCat.trim().toLowerCase());
        if (found) {
          targetCatId = found._id.toString();
          needsFix = true;
        }
      } else {
        // Case 3: ObjectId — check if the referenced Category still exists
        const idStr = rawCat.toString();
        if (!validIds.has(idStr)) {
          needsFix = true; // Orphaned reference
        }
      }

      if (needsFix) {
        if (!targetCatId) {
          const best = findBestCategory(product.name || '');
          targetCatId = best?._id?.toString() ?? null;
        }
        if (targetCatId) {
          await Product.findByIdAndUpdate(product._id, { category: targetCatId });
          fixed++;
        }
      }
    }

    revalidatePath('/');
    revalidatePath('/dashboard/products');
    return {
      success: true,
      fixed,
      message: fixed > 0
        ? `✅ تم إصلاح ${fixed} منتج — تم ربطهم بالتصنيفات الصحيحة.`
        : `✅ كل المنتجات مربوطة بتصنيفات صحيحة بالفعل.`
    };
  } catch (error: any) {
    console.error("❌ Error fixing product categories:", error);
    return { success: false, fixed: 0, error: error.message };
  }
}

