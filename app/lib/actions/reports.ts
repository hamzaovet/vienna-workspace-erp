'use server'

import connectToDatabase from '@/lib/mongodb';
import SalesInvoice from '@/models/SalesInvoice';
import Expense from '@/models/Expense';
import WorkOrder from '@/models/WorkOrder';
import Product from '@/models/Product';
import Customer from '@/models/Customer';
import Supplier from '@/models/Supplier';
import TreasuryTransaction from '@/models/TreasuryTransaction';
import SpecialContract from '@/models/SpecialContract';

/**
 * Master aggregation for the C-Suite Financial Dashboard.
 * Includes full Balance Sheet (Assets & Liabilities) breakdown.
 */
export async function getDashboardStats() {
  await connectToDatabase();

  try {
    // 1. Net Sales & COGS (Separating Material vs Overhead)
    const salesData = await SalesInvoice.aggregate([
      { $unwind: { path: "$items", preserveNullAndEmptyArrays: true } },
      { 
        $lookup: { 
          from: "products", 
          localField: "items.product", 
          foreignField: "_id", 
          as: "productDoc" 
        } 
      },
      { $unwind: { path: "$productDoc", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          ovhPct: { $divide: [{ $ifNull: ["$productDoc.costs.overheadPercentage", 0] }, 100] }
        }
      },
      {
        $addFields: {
          // If totalManufacturingCost of the item is not available line-by-line, we estimate it:
          // Since SalesInvoice currently only stores invoice-level totalManufacturingCost,
          // we use the weighted average of the overhead across items.
          itemTotalMfgCost: { $multiply: ["$items.qtyPieces", { $ifNull: ["$productDoc.costs.manufacturing", 0] }] },
          itemBaseMfgCost: { 
            $divide: [
              { $multiply: ["$items.qtyPieces", { $ifNull: ["$productDoc.costs.manufacturing", 0] }] },
              { $add: [1, "$ovhPct"] }
            ]
          }
        }
      },
      {
        $group: {
          _id: "$_id",
          invoiceType: { $first: "$invoiceType" },
          totalAmount: { $first: "$totalAmount" },
          totalManufacturingCost: { $first: "$totalManufacturingCost" },
          aggItemTotalMfgCost: { $sum: "$itemTotalMfgCost" },
          aggItemBaseMfgCost: { $sum: "$itemBaseMfgCost" }
        }
      },
      {
        $addFields: {
          // Ratio of material cost to total manufacturing cost for this invoice
          materialRatio: {
            $cond: [
              { $gt: ["$aggItemTotalMfgCost", 0] },
              { $divide: ["$aggItemBaseMfgCost", "$aggItemTotalMfgCost"] },
              1 // default to 100% material if no overhead defined
            ]
          }
        }
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: { $cond: [{ $eq: ["$invoiceType", "invoice"] }, "$totalAmount", 0] } },
          totalReturns: { $sum: { $cond: [{ $eq: ["$invoiceType", "return"] }, "$totalAmount", 0] } },
          costInvoices: { $sum: { $cond: [{ $eq: ["$invoiceType", "invoice"] }, "$totalManufacturingCost", 0] } },
          costReturns: { $sum: { $cond: [{ $eq: ["$invoiceType", "return"] }, "$totalManufacturingCost", 0] } },
          
          materialCostInvoices: { 
            $sum: { 
              $cond: [
                { $eq: ["$invoiceType", "invoice"] }, 
                { $multiply: ["$totalManufacturingCost", "$materialRatio"] }, 
                0
              ] 
            } 
          },
          materialCostReturns: { 
            $sum: { 
              $cond: [
                { $eq: ["$invoiceType", "return"] }, 
                { $multiply: ["$totalManufacturingCost", "$materialRatio"] }, 
                0
              ] 
            } 
          }
        }
      }
    ]);
    const netSales = (salesData[0]?.totalRevenue || 0) - (salesData[0]?.totalReturns || 0);
    const cogs = (salesData[0]?.costInvoices || 0) - (salesData[0]?.costReturns || 0);
    const cogsMaterial = (salesData[0]?.materialCostInvoices || 0) - (salesData[0]?.materialCostReturns || 0);
    const cogsOverhead = cogs - cogsMaterial;

    // 2. Expenses total + breakdown by category
    const expenseByCat = await Expense.aggregate([
      { $group: { _id: "$category", total: { $sum: "$amount" } } },
      { $sort: { total: -1 } }
    ]);
    const totalExpenses = expenseByCat.reduce((s: number, e: any) => s + e.total, 0);

    // 3. Spoilage Losses
    const spoilageData = await WorkOrder.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: null, total: { $sum: "$abnormalLossValue" } } }
    ]);
    const totalAbnormalLoss = spoilageData[0]?.total || 0;

    // 4. Inventory Valuation (Assets)
    const costFallbackExpression = {
      $cond: [
        { $gt: ["$avgCost", 0] }, "$avgCost",
        { $cond: [
          { $gt: ["$openingCost", 0] }, "$openingCost",
          { $cond: [
            { $gt: ["$costs.manufacturing", 0] }, "$costs.manufacturing",
            { $cond: [
              { $gt: ["$purchaseCost", 0] }, "$purchaseCost",
              0
            ]}
          ]}
        ]}
      ]
    };

    const [rawMatValue, prodValue, prodHoldingValue] = await Promise.all([
      Product.aggregate([
        { $match: { type: 'raw_material' } },
        { $group: { _id: null, total: { $sum: { $multiply: ["$stockQty", costFallbackExpression] } } } }
      ]),
      Product.aggregate([
        { $match: { type: { $nin: ['raw_material', 'raw'] } } },
        { $group: { _id: null, total: { $sum: { $multiply: ["$stockQty", costFallbackExpression] } } } }
      ]),
      // Production holding area (custom items finished but not yet delivered)
      Product.aggregate([
        { $group: { _id: null, total: { $sum: { $multiply: ["$productionStockQty", costFallbackExpression] } } } }
      ])
    ]);
    const rawTotal = rawMatValue[0]?.total || 0;
    const prodTotal = prodValue[0]?.total || 0;
    const prodHoldingTotal = prodHoldingValue[0]?.total || 0;
    const inventoryValuation = { total: rawTotal + prodTotal + prodHoldingTotal, rawMaterials: rawTotal, finishedGoods: prodTotal + prodHoldingTotal };

    // 5. Treasury Balance (Cash Asset)
    const treasuryData = await TreasuryTransaction.aggregate([
      {
        $group: {
          _id: null,
          totalIn: { $sum: { $cond: [{ $eq: ["$type", "in"] }, "$amount", 0] } },
          totalOut: { $sum: { $cond: [{ $eq: ["$type", "out"] }, "$amount", 0] } }
        }
      }
    ]);
    const treasuryBalance = (treasuryData[0]?.totalIn || 0) - (treasuryData[0]?.totalOut || 0);

    // 6. Receivables (Asset): customers who owe us money (standard + contract remaining)
    const customerAgg = await Customer.aggregate([
      {
        $group: {
          _id: null,
          totalReceivables: {
            $sum: { $cond: [{ $gt: ["$currentBalance", 0] }, "$currentBalance", 0] }
          },
          totalUnearnedRevenue: {
            $sum: { $cond: [{ $lt: ["$currentBalance", 0] }, { $abs: "$currentBalance" }, 0] }
          }
        }
      }
    ]);
    const totalReceivables = customerAgg[0]?.totalReceivables || 0;
    const totalUnearnedRevenue = customerAgg[0]?.totalUnearnedRevenue || 0;

    const receivableCustomers = await Customer.find({ currentBalance: { $gt: 0 } })
      .sort({ currentBalance: -1 })
      .limit(15)
      .lean();

    const unearnedRevenueCustomers = await Customer.find({ currentBalance: { $lt: 0 } })
      .sort({ currentBalance: 1 }) // sort ascending to get the largest negative balances first
      .limit(15)
      .lean();

    // 6b. Contract receivables: remaining on approved/in_production contracts (not yet invoiced)
    const contractReceivables = await SpecialContract.aggregate([
      { $match: { status: { $in: ['approved', 'in_production'] } } },
      { $group: { _id: null, total: { $sum: '$financials.remainingAmount' } } }
    ]);
    const totalContractReceivables = contractReceivables[0]?.total || 0;

    // 7. Payables (Liability): suppliers we owe money to
    const supplierAgg = await Supplier.aggregate([
      {
        $group: {
          _id: null,
          totalPayables: {
            $sum: { $cond: [{ $gt: ["$currentBalance", 0] }, "$currentBalance", 0] }
          }
        }
      }
    ]);
    const totalPayables = supplierAgg[0]?.totalPayables || 0;

    const payableSuppliers = await Supplier.find({ currentBalance: { $gt: 0 } })
      .sort({ currentBalance: -1 })
      .limit(15)
      .lean();

    // 8. Counts & totals
    const [totalOrdersCount, newCustomersCount, totalStockPiecesData] = await Promise.all([
      SalesInvoice.countDocuments({ invoiceType: 'invoice' }),
      Customer.countDocuments({}),
      Product.aggregate([{ $group: { _id: null, total: { $sum: "$stockQty" } } }])
    ]);
    const totalStockPieces = totalStockPiecesData[0]?.total || 0;

    // 9. P&L
    const grossProfit = netSales - cogs;
    const netProfit = grossProfit - totalExpenses - totalAbnormalLoss;

    // ── BALANCE SHEET ─────────────────────────────────────────────────
    // ASSETS (what we own)
    const totalAssets = treasuryBalance + totalReceivables + totalContractReceivables + inventoryValuation.total;
    const assetsBreakdown = [
      {
        label: 'النقدية والسيولة (الخزينة)',
        value: treasuryBalance,
        color: '#10b981',
        icon: 'wallet',
        items: []
      },
      {
        label: 'ذمم مدينة (مديونية العملاء)',
        value: totalReceivables,
        color: '#3b82f6',
        icon: 'users',
        items: receivableCustomers.slice(0, 15).map(c => ({ name: c.name, value: c.currentBalance }))
      },
      {
        label: 'ذمم مدينة (طلبيات خاصة قيد التسليم)',
        value: totalContractReceivables,
        color: '#06b6d4',
        icon: 'file-text',
        items: []
      },
      {
        label: 'مخزون الخامات',
        value: inventoryValuation.rawMaterials,
        color: '#f59e0b',
        icon: 'package',
        items: []
      },
      {
        label: 'مخزون المنتج التام',
        value: inventoryValuation.finishedGoods,
        color: '#8b5cf6',
        icon: 'box',
        items: []
      },
    ];

    // LIABILITIES (what we owe)
    const totalLiabilities = totalPayables + totalUnearnedRevenue;
    const liabilitiesBreakdown = [
      {
        label: 'ذمم دائنة (مستحقات الموردين)',
        value: totalPayables,
        color: '#ef4444',
        icon: 'building',
        items: payableSuppliers.slice(0, 15).map(s => ({ name: s.name, value: s.currentBalance }))
      },
      {
        label: 'إيرادات مقدمة (دفعات العملاء)',
        value: totalUnearnedRevenue,
        color: '#f59e0b',
        icon: 'users',
        items: unearnedRevenueCustomers.slice(0, 15).map(c => ({ name: c.name, value: Math.abs(c.currentBalance) }))
      },
      {
        label: 'إجمالي المصروفات المتراكمة',
        value: totalExpenses,
        color: '#f97316',
        icon: 'receipt',
        items: expenseByCat.map((e: any) => ({ name: e._id || 'أخرى', value: e.total }))
      },
    ];

    // EQUITY = Assets - Liabilities
    const equity = totalAssets - totalLiabilities;

    return {
      success: true,
      data: {
        netSales, cogs, cogsMaterial, cogsOverhead, grossProfit,
        totalExpenses,
        expenseByCat: JSON.parse(JSON.stringify(expenseByCat)),
        totalAbnormalLoss,
        inventoryValuation,
        treasuryBalance,
        netProfit,
        totalOrdersCount, newCustomersCount, totalStockPieces,
        topDebtors: JSON.parse(JSON.stringify(receivableCustomers.slice(0, 5))),
        topCreditors: JSON.parse(JSON.stringify(payableSuppliers.slice(0, 5))),
        // Balance Sheet
        totalAssets,
        assetsBreakdown: JSON.parse(JSON.stringify(assetsBreakdown)),
        totalLiabilities,
        liabilitiesBreakdown: JSON.parse(JSON.stringify(liabilitiesBreakdown)),
        equity,
        totalReceivables, totalPayables, totalContractReceivables,
      }
    };
  } catch (error) {
    console.error("❌ Error generating financial reports:", error);
    return { success: false, error: "فشل في إنشاء التقارير المالية" };
  }
}
