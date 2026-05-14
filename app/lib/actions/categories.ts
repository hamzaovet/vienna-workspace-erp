'use server'

import connectToDatabase from '@/lib/mongodb';
import Category from '@/models/Category';
import { revalidatePath } from 'next/cache';

export async function getCategories(type?: 'product' | 'material') {
  await connectToDatabase();
  try {
    // If type is 'product': fetch everything EXCEPT raw material categories
    // This covers 'product', 'منزلي', 'مكتبي', and any future storefront types
    const filter = type === 'material' 
      ? { type: 'material' } 
      : type === 'product' 
        ? { type: { $nin: ['material'] } } 
        : {};
    const categories = await Category.find(filter).sort({ name: 1 }).lean();
    return JSON.parse(JSON.stringify(categories));
  } catch (error) {
    console.error("❌ Error fetching categories:", error);
    return [];
  }
}

export async function createCategory(formData: FormData) {
  await connectToDatabase();
  const name = formData.get('name') as string;
  const description = formData.get('description') as string;
  const type = formData.get('type') as 'product' | 'material';

  try {
    const newCategory = new Category({ name, description, type });
    await newCategory.save();
    revalidatePath('/dashboard/settings/categories');
    return { success: true };
  } catch (error: any) {
    console.error("❌ Error creating category:", error);
    return { success: false, error: error.message };
  }
}

export async function updateCategory(id: string, formData: FormData) {
  await connectToDatabase();
  const name = formData.get('name') as string;
  const description = formData.get('description') as string;
  const type = formData.get('type') as 'product' | 'material';

  try {
    await Category.findByIdAndUpdate(id, { name, description, type });
    revalidatePath('/dashboard/settings/categories');
    return { success: true };
  } catch (error: any) {
    console.error("❌ Error updating category:", error);
    return { success: false, error: error.message };
  }
}

export async function deleteCategory(id: string) {
  await connectToDatabase();
  try {
    await Category.findByIdAndDelete(id);
    revalidatePath('/dashboard/settings/categories');
    return { success: true };
  } catch (error: any) {
    console.error("❌ Error deleting category:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Seeds the default category taxonomy for a furniture manufacturing ERP.
 * Safe to call multiple times — uses upsert logic (insertIfNotExists).
 * Categories cover:
 *  - Manufactured products (قطعة / طقم): غرف نوم، معيشة، مكتب، قطع صناعية فردية
 *  - Traded/ready products: أثاث جاهز، ديكور، إكسسوارات
 *  - Raw materials: خشب، قماش، معدن، إلخ
 */
export async function seedDefaultCategories() {
  await connectToDatabase();

  const defaults = [
    // ─── Manufactured / Storefront product categories ───
    { name: 'غرف نوم', type: 'product', description: 'أطقم غرف النوم الكاملة' },
    { name: 'غرف أطفال', type: 'product', description: 'أطقم غرف الأطفال' },
    { name: 'غرف سفرة', type: 'product', description: 'أطقم غرف السفرة والطعام' },
    { name: 'أثاث معيشة', type: 'product', description: 'صالونات وأثاث صالة المعيشة' },
    { name: 'أثاث مكتبي', type: 'product', description: 'مكاتب وكراسي وأثاث العمل' },
    { name: 'أثاث منزلي', type: 'product', description: 'أثاث منزلي متنوع' },
    { name: 'قطع صناعية فردية', type: 'product', description: 'قطع مصنعة منفردة قابلة للبيع (سرير، دولاب، تسريحة)' },
    { name: 'أثاث جاهز (تداول)', type: 'product', description: 'منتجات جاهزة مشتراة للبيع المباشر' },
    { name: 'ديكور وإكسسوارات', type: 'product', description: 'قطع ديكور وإكسسوارات داخلية' },
    { name: 'مفروشات', type: 'product', description: 'ستائر، سجاد، بياضات' },
    // ─── Raw material categories ───
    { name: 'خشب ومواد بناء', type: 'material', description: 'ألواح MDF، خشب طبيعي، بلاط' },
    { name: 'قماش وجلد', type: 'material', description: 'أقمشة تنجيد وجلد صناعي وطبيعي' },
    { name: 'معدن وتركيبات', type: 'material', description: 'حديد، براغي، مفصلات، معدن' },
    { name: 'زجاج ومرايا', type: 'material', description: 'زجاج شفاف، مرايا، جرانيت' },
    { name: 'دهانات وطلاء', type: 'material', description: 'دهانات، لاكيه، مواد تشطيب' },
    { name: 'إسفنج وحشو', type: 'material', description: 'إسفنج، حشو مقاعد وظهائر' },
  ];

  let inserted = 0;
  for (const cat of defaults) {
    const exists = await Category.findOne({ name: cat.name });
    if (!exists) {
      await Category.create(cat);
      inserted++;
    }
  }

  revalidatePath('/dashboard/settings/categories');
  revalidatePath('/dashboard/products');
  return { success: true, inserted, message: `✅ تم إضافة ${inserted} تصنيف جديد بنجاح.` };
}
