import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Product from '@/models/Product';

// POST /api/recalculate-costs
// One-time / on-demand: recalculates costs.manufacturing for every manufactured product
export async function POST() {
  await connectToDatabase();
  try {
    const products = await Product.find({ origin: 'مُصنع' }).lean();
    let updated = 0;
    let errors = 0;

    for (const prod of products) {
      try {
        const pkg = Number((prod as any).costs?.packagingCost) || 0;
        const ovh = Number((prod as any).costs?.overheadPercentage) || 0;
        const recipe: any[] = (prod as any).manufacturingRecipe || [];

        let baseMaterialCost = 0;
        for (const item of recipe) {
          const mat = await Product.findById(item.materialId).lean() as any;
          if (mat) {
            const matCost = Number(mat.avgCost) || Number(mat.openingCost) || Number(mat.purchaseCost) || 0;
            baseMaterialCost += item.quantity * matCost;
          }
        }

        const trueManufacturingCost = (baseMaterialCost + pkg) * (1 + (ovh / 100));
        await Product.findByIdAndUpdate((prod as any)._id, { 'costs.manufacturing': trueManufacturingCost });
        updated++;
      } catch (e) {
        errors++;
      }
    }

    return NextResponse.json({ success: true, updated, errors });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
