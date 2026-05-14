import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Product from '@/models/Product';
import Category from '@/models/Category';

export async function GET() {
  await connectToDatabase();

  try {
    console.log("🏙️ MISSION: OPERATION SHOWROOM RESURRECTION INITIATED");

    // 1. Wipe current Catalog
    await Product.deleteMany({});
    await Category.deleteMany({});

    // 2. Create Categories
    const homeCat = await Category.create({ 
      name: "أثاث منزلي", 
      description: "تصميمات عصرية لراحتك المنزلية", 
      type: 'منزلي' 
    });

    const officeCat = await Category.create({ 
      name: "أثاث مكتبي", 
      description: "حلول مكتبية متكاملة للشركات والمديرين", 
      type: 'مكتبي' 
    });

    // 3. Seed Premium Products
    const products = [
      {
        name: "غرفة نوم ماستر - الأوركيد",
        sku: "HOME-ORCHID-001",
        category: homeCat._id,
        isSellable: true,
        productType: 'manufactured',
        imageUrl: "https://images.unsplash.com/photo-1505693314120-0d443867891c?auto=format&fit=crop&w=800&q=80",
        mainImage: "https://images.unsplash.com/photo-1505693314120-0d443867891c?auto=format&fit=crop&w=800&q=80",
        description: "غرفة نوم كلاسيكية بتصميم الأوركيد الساحر، تجمع بين الفخامة والراحة.",
        components: [
          { name: 'سرير كينج', dimensions: '200x200 سم', material: 'خشب زان روماني + تنجيد' },
          { name: 'دولاب 6 درفة', dimensions: '240x220 سم', material: 'MDF إسباني' }
        ],
        prices: { retail: 45000, wholesale: 38000, distributor: 35000, representative: 36000 },
        costs: { manufacturing: 0, purchase: 0, packagingCost: 0, overheadPercentage: 0 },
        stockQty: 5,
        baseUnitName: "طقم",
        productLevel: "طقم"
      },
      {
        name: "مكتب مدير تنفيذي - الألفا",
        sku: "OFFICE-ALPHA-001",
        category: officeCat._id,
        isSellable: true,
        productType: 'manufactured',
        imageUrl: "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=800&q=80",
        mainImage: "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=800&q=80",
        description: "مكتب مخصص للقيادة، يمنحك الهيبة والكفاءة في العمل.",
        components: [
          { name: 'مكتب مدير', dimensions: '220x100 سم', material: 'MDF مغطى بـ HPL' },
          { name: 'كرسي هيدروليك', dimensions: '75x70 سم', material: 'جلد طبيعي فاخر' }
        ],
        prices: { retail: 12500, wholesale: 10500, distributor: 9500, representative: 9800 },
        costs: { manufacturing: 0, purchase: 0, packagingCost: 0, overheadPercentage: 0 },
        stockQty: 10,
        baseUnitName: "قطعة",
        productLevel: "قطعة"
      }
    ];

    for (const p of products) {
      await Product.create(p);
    }

    return NextResponse.json({ 
      success: true, 
      message: "🚀 Showroom Resurrected! Catalog Seeded Successfully.",
      seeded: products.length
    });

  } catch (error: any) {
    console.error("❌ Seeding Failed:", error);
    return NextResponse.json({ 
      success: false, 
      error: error.message 
    }, { status: 500 });
  }
}
