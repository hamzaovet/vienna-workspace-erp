'use client'

import React, { useState, useEffect } from 'react'
import { Package, Beaker, ShoppingBag, Layers, TrendingUp, AlertTriangle, Download, Search, Warehouse } from 'lucide-react'
import { getProducts } from '@/app/lib/actions/products'
import { motion, AnimatePresence } from 'framer-motion'
import { useSession } from 'next-auth/react'

export default function InventoryCommandCenter() {
  const { data: session } = useSession()
  const moduleManufacturing = (session?.user as any)?.moduleManufacturing ?? false
  const isSuperAdmin = (session?.user as any)?.role === 'Super_Admin'
  const showMfg = isSuperAdmin || moduleManufacturing

  const [products, setProducts] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'raw' | 'manufactured' | 'traded'>('traded')
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    fetchInventory()
  }, [])

  useEffect(() => {
    if (showMfg && activeTab === 'traded') {
      setActiveTab('raw')
    }
  }, [showMfg])

  const fetchInventory = async () => {
    setIsLoading(true)
    const data = await getProducts()
    setProducts(data)
    setIsLoading(false)
  }

  // Filter logic
  const rawMaterials = products.filter(p => p.type === 'raw_material')
  const manufacturedProducts = products.filter(p => p.productType === 'manufactured' && p.type !== 'raw_material')
  const tradedProducts = products.filter(p => p.productType === 'traded')

  const activeData = activeTab === 'raw' ? rawMaterials : activeTab === 'manufactured' ? manufacturedProducts : tradedProducts
  
  const filteredData = activeData.filter(p => {
    const term = searchTerm.toLowerCase()
    return p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term) || (p.category?.name || '').toLowerCase().includes(term)
  })

  const totalValue = filteredData.reduce((sum, p) => sum + (p.stockQty * (p.avgCost || p.purchaseCost || p.costs?.manufacturing || p.openingCost || 0)), 0)
  const lowStockCount = filteredData.filter(p => p.stockQty < (p.minLevel || 10)).length

  const getUnitName = (p: any) => p.unit || p.baseUnitName || 'وحدة'

  return (
    <div className="space-y-8 pb-20" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 print:hidden">
        <div>
          <h1 className="text-4xl font-black text-[#001F3F] brand-text tracking-tight flex items-center gap-3">
             <div className="p-3 bg-gradient-to-br from-[#001F3F] to-[#003366] text-[#FF9900] rounded-2xl shadow-lg">
                <Warehouse size={28} />
             </div>
             مركز عمليات المخازن (Inventory)
          </h1>
          <p className="text-gray-500 font-bold mt-2">مراقبة الجرد، وتقييم الأرصدة للمخازن الثلاثة الرئيسية.</p>
        </div>
        <button 
          onClick={() => window.print()}
          className="flex items-center gap-2 bg-white text-gray-800 border border-gray-200 px-6 py-3 rounded-2xl font-black shadow-sm hover:border-[#FF9900] transition-colors"
        >
          <Download size={20} className="text-[#FF9900]" />
          <span>تصدير تقرير الجرد (PDF)</span>
        </button>
      </div>

      {/* Tabs */}
      {showMfg && (
        <div className="flex items-center gap-2 bg-white p-2 rounded-3xl shadow-sm border border-gray-100 w-fit overflow-x-auto print:hidden">
          <button
            onClick={() => setActiveTab('raw')}
            className={`flex items-center gap-2 px-8 py-3.5 rounded-[1.5rem] font-black transition-all whitespace-nowrap ${
              activeTab === 'raw' ? 'bg-[#001F3F] text-[#FF9900] shadow-lg shadow-blue-900/10' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Beaker size={20} /> مخزن الخامات الأولية
          </button>
          <button
            onClick={() => setActiveTab('manufactured')}
            className={`flex items-center gap-2 px-8 py-3.5 rounded-[1.5rem] font-black transition-all whitespace-nowrap ${
              activeTab === 'manufactured' ? 'bg-[#D4AF37] text-white shadow-lg shadow-[#D4AF37]/20' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Layers size={20} /> مخزن منتجات التصنيع
          </button>
          <button
            onClick={() => setActiveTab('traded')}
            className={`flex items-center gap-2 px-8 py-3.5 rounded-[1.5rem] font-black transition-all whitespace-nowrap ${
              activeTab === 'traded' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
            }`}
          >
            <ShoppingBag size={20} /> مخزن المنتجات الجاهزة
          </button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 print:hidden">
        <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-gray-100">
          <div className="flex items-center gap-4 mb-4">
            <div className={`p-3 rounded-2xl ${activeTab === 'raw' ? 'bg-emerald-50 text-emerald-600' : activeTab === 'manufactured' ? 'bg-[#D4AF37]/10 text-[#D4AF37]' : 'bg-blue-50 text-blue-600'}`}>
              <TrendingUp size={24} />
            </div>
            <p className="text-gray-500 font-bold text-sm">إجمالي قيمة المخزن</p>
          </div>
          <p className="text-3xl font-black text-gray-800">{totalValue.toLocaleString('en-US')} ج.م</p>
        </div>
        
        <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-gray-100">
          <div className="flex items-center gap-4 mb-4">
            <div className="p-3 rounded-2xl bg-gray-50 text-gray-600">
              <Package size={24} />
            </div>
            <p className="text-gray-500 font-bold text-sm">عدد الأصناف المسجلة</p>
          </div>
          <p className="text-3xl font-black text-gray-800">{filteredData.length} صنف</p>
        </div>

        <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-gray-100">
          <div className="flex items-center gap-4 mb-4">
            <div className="p-3 rounded-2xl bg-red-50 text-red-600">
              <AlertTriangle size={24} />
            </div>
            <p className="text-gray-500 font-bold text-sm">نواقص تحتاج لإعادة طلب</p>
          </div>
          <p className="text-3xl font-black text-red-600">{lowStockCount} تنبيه</p>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100 print:hidden">
        <div className="relative">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="البحث برقم الصنف، الاسم أو التصنيف..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-gray-50 rounded-2xl py-3 pr-12 pl-4 outline-none focus:ring-2 focus:ring-[#001F3F]/20 font-bold text-gray-800 text-right"
            dir="rtl"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden">
        <div className="hidden print:block p-8 border-b-2 border-gray-900 text-center">
          <h2 className="text-2xl font-black mb-2">تقرير جرد {activeTab === 'raw' ? 'الخامات الأولية' : activeTab === 'manufactured' ? 'منتجات التصنيع' : 'المنتجات الجاهزة'}</h2>
          <p className="text-sm font-bold text-gray-600">تاريخ الجرد: {new Date().toLocaleDateString('ar-EG')}</p>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100 print:border-gray-800 print:bg-gray-200">
                <th className="px-6 py-5 text-sm font-black text-gray-500 uppercase">كود (SKU)</th>
                <th className="px-6 py-5 text-sm font-black text-gray-500 uppercase">الاسم والتصنيف</th>
                <th className="px-6 py-5 text-sm font-black text-gray-500 uppercase text-center">الرصيد الفعلي</th>
                <th className="px-6 py-5 text-sm font-black text-gray-500 uppercase text-center">متوسط التكلفة</th>
                <th className="px-6 py-5 text-sm font-black text-gray-500 uppercase text-center">إجمالي القيمة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 print:divide-gray-300">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-20 text-center">
                     <div className="flex flex-col items-center gap-2">
                       <Warehouse className="animate-pulse text-[#FF9900]" size={40} />
                       <span className="font-bold text-gray-400">جاري تحميل المخزون...</span>
                     </div>
                  </td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-20 text-center text-gray-400 font-bold italic">لا توجد أصناف في هذا المخزن</td>
                </tr>
              ) : (
                filteredData.map(product => {
                  const unitCost = product.avgCost || product.openingCost || product.costs?.manufacturing || product.purchaseCost || 0;
                  return (
                    <tr key={product._id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-6 py-5">
                        <span className="bg-gray-100 text-gray-600 px-3 py-1 rounded-lg font-bold text-xs">{product.sku}</span>
                      </td>
                      <td className="px-6 py-5">
                        <p className="font-black text-gray-800">{product.name}</p>
                        <p className="text-[10px] font-bold text-gray-400">{product.category?.name || 'غير مصنف'}</p>
                      </td>
                      <td className="px-6 py-5 text-center">
                        {product.type === 'part' && product.productType === 'manufactured' ? (
                          <div className="flex flex-col items-center gap-1">
                            {product.productionStockQty > 0 && (
                              <div className="flex items-center gap-1.5 w-fit">
                                <span className="text-[9px] font-black text-amber-600 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded-lg whitespace-nowrap">إنتاج</span>
                                <span className="font-black text-amber-700">{product.productionStockQty}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-1.5 w-fit">
                              <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-lg whitespace-nowrap">جاهز</span>
                              <span className={`font-black ${product.stockQty < (product.minLevel || 10) ? 'text-red-500' : 'text-gray-800'}`}>
                                {product.stockQty}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <span className={`font-black ${product.stockQty < (product.minLevel || 10) ? 'text-red-500' : 'text-gray-800'}`}>
                            {product.stockQty} <span className="text-[10px] text-gray-400">{getUnitName(product)}</span>
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-5 text-center">
                        <span className="font-black text-gray-600">{unitCost.toLocaleString('en-US')} ج.م</span>
                      </td>
                      <td className="px-6 py-5 text-center">
                        <span className="bg-emerald-50 text-emerald-700 px-4 py-2 rounded-xl font-black print:bg-transparent print:p-0 print:text-black">
                          {(unitCost * product.stockQty).toLocaleString('en-US')} ج.م
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
            {/* Print Total Row */}
            <tfoot className="hidden print:table-footer-group">
              <tr className="border-t-2 border-gray-900 font-black text-lg">
                <td colSpan={4} className="px-6 py-4 text-left">إجمالي قيمة الجرد المفتوح:</td>
                <td className="px-6 py-4 text-center text-gray-900">{totalValue.toLocaleString('en-US')} ج.م</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  )
}
