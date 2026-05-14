'use client'

import React, { useState, useEffect, useTransition } from 'react'
import { 
  Package, 
  AlertTriangle, 
  TrendingUp, 
  Search, 
  Plus, 
  Pencil, 
  Trash2,
  Filter,
  FlaskConical,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Beaker,
  AlertCircle,
  Sparkles,
  ShoppingBag,
  Warehouse,
  ArrowRightLeft
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  getProducts, 
  deleteProduct, 
  seedInitialProducts, 
  adjustStock,
  fixProductCategories
} from '@/app/lib/actions/products'
import { useSession } from 'next-auth/react'
import { seedDefaultCategories } from '@/app/lib/actions/categories'
import FormulaModal from './FormulaModal'
import ProductModal from './ProductModal'
import ConfirmModal from '@/app/components/ConfirmModal'
import Toast, { useToast } from '@/app/components/Toast'

export default function ProductsPage() {
  const { data: session } = useSession()
  const moduleManufacturing = (session?.user as any)?.moduleManufacturing ?? false
  const isSuperAdmin = (session?.user as any)?.role === 'Super_Admin'
  const showMfg = isSuperAdmin || moduleManufacturing

  const [activeTab, setActiveTab] = useState<'manufactured' | 'traded'>('traded')
  const [products, setProducts] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [isFormulaModalOpen, setIsFormulaModalOpen] = useState(false)
  const [isProductModalOpen, setIsProductModalOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<any>(null)
  const [isPending, startTransition] = useTransition()
  const [stockModal, setStockModal] = useState<{ product: any; qty: string; mode: 'set'|'add'|'subtract' } | null>(null)
  const [transferModal, setTransferModal] = useState<{ product: any; qty: string } | null>(null)
  const [isAdjusting, setIsAdjusting] = useState(false)
  const [levelFilter, setLevelFilter] = useState<'all' | 'قطعة' | 'طقم'>('all')
  const [storefrontFilter, setStorefrontFilter] = useState<'all' | 'sellable' | 'internal'>('all')
  const { toasts, toast, dismiss } = useToast()

  // Custom Confirm Dialogs State
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'danger' | 'warning' | 'info';
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'info',
    onConfirm: () => {}
  })

  // Factory Reset Password Modal State
  const [seedPasswordModal, setSeedPasswordModal] = useState(false)
  const [seedPasswordInput, setSeedPasswordInput] = useState('')


  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const limit = 50

  const fetchProducts = async (page = 1) => {
    setIsLoading(true)
    const res = await getProducts(page, limit)
    if (res && res.data) {
      setProducts(res.data)
      setTotalPages(res.totalPages)
      setCurrentPage(res.currentPage)
    } else {
      setProducts(Array.isArray(res) ? res : [])
      setTotalPages(1)
      setCurrentPage(1)
    }
    setIsLoading(false)
  }

  useEffect(() => {
    fetchProducts(currentPage)
  }, [currentPage])

  useEffect(() => {
    if (showMfg && activeTab === 'traded') {
      setActiveTab('manufactured')
    }
  }, [showMfg])

  const handleDelete = (id: string) => {
    setConfirmDialog({
      isOpen: true,
      title: 'حذف المنتج',
      message: 'هل أنت متأكد من حذف هذا المنتج نهائياً؟ لا يمكن التراجع عن هذه الخطوة.',
      type: 'danger',
      onConfirm: () => {
        startTransition(async () => {
          const result = await deleteProduct(id)
          if (result.success) fetchProducts()
          else toast(result.error || 'حدث خطأ أثناء الحذف', 'error')
          setConfirmDialog(prev => ({ ...prev, isOpen: false }))
        })
      }
    })
  }

  const handleSeed = () => {
    setConfirmDialog({
      isOpen: true,
      title: 'إعادة ضبط المصنع (Nuclear Reset)',
      message: '⚠️ تحذير: أنت على وشك إجراء "إعادة ضبط المصنع". سيتم مسح كافة المنتجات، الخامات، الفواتير، والعملاء نهائياً. هل أنت متأكد؟',
      type: 'danger',
      onConfirm: () => {
        setConfirmDialog({
          isOpen: true,
          title: 'تنبيه أخير ونهائي 🚨',
          message: 'لا يمكن التراجع عن هذه الخطوة. هل تريد المتابعة وتجهيز النظام بنموذج ORCA FLOW SaaS الموحد؟',
          type: 'danger',
          onConfirm: () => {
            setConfirmDialog(prev => ({ ...prev, isOpen: false }))
            setSeedPasswordInput('')
            setSeedPasswordModal(true)
          }
        })
      }
    })
  }

  const filteredProducts = products.filter((p: any) => {
    const pType = p.productType || 'manufactured';
    const categoryName = typeof p.category === 'object' ? p.category?.name : p.category;
    const matchType = pType === activeTab;
    const isNotRawMaterial = p.type !== 'raw_material'; // EXCLUDE RAW MATERIALS
    const matchLevel = levelFilter === 'all' || (p.productLevel || 'قطعة') === levelFilter;
    const matchStorefront = storefrontFilter === 'all' 
      ? true 
      : storefrontFilter === 'sellable' ? p.isSellable === true : p.isSellable === false;
    const matchSearch = (p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                       (categoryName || '').toLowerCase().includes(searchTerm.toLowerCase()));
    
    return matchType && isNotRawMaterial && matchLevel && matchStorefront && matchSearch;
  })

  const totalValue = filteredProducts.reduce((sum: number, p: any) => sum + (p.stockQty * (p.avgCost || p.openingCost || p.costs?.manufacturing || p.purchaseCost || 0)), 0)

  const formatStock = (totalPieces: number, packagingSize: number, unitName: string) => {
    if (!packagingSize || packagingSize <= 1) return `${totalPieces} ${unitName}`;
    const cartons = Math.floor(totalPieces / packagingSize);
    const pieces = totalPieces % packagingSize;
    
    if (cartons === 0) return `${pieces} ${unitName}`;
    if (pieces === 0) return `${cartons} كرتونة`;
    return `${cartons} كرتونة و ${pieces} ${unitName}`;
  };

  return (
    <div className="flex flex-col gap-8 p-1 sm:p-2 md:p-4 lg:p-6" dir="rtl">
      <Toast toasts={toasts} onDismiss={dismiss} />
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-black text-gray-800">إدارة المنتجات والمخزون</h1>
          <p className="text-gray-500 font-bold italic">تابع حالة منتجاتك وحركة المخازن بكل دقة.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={handleSeed}
            className="flex items-center gap-2 bg-red-600 text-white px-8 py-3 rounded-2xl font-black shadow-lg shadow-red-600/20 hover:bg-red-700 hover:scale-[1.02] active:scale-95 transition-all print:hidden"
          >
            <AlertTriangle size={20} />
            <span>إعادة ضبط المصنع (Nuclear Reset)</span>
          </button>
          
          <button 
            onClick={() => {
              setStockModal(null)
              setSelectedProduct(null)
              setIsProductModalOpen(true)
            }}
            className="flex items-center gap-2 bg-[#FF9900] text-white px-6 py-3 rounded-2xl font-black shadow-lg shadow-[#FF9900]/20 hover:bg-[#FF9900]/90 hover:scale-[1.02] active:scale-95 transition-all"
          >
            <Plus size={18} strokeWidth={3} />
            <span>تسجيل منتج</span>
          </button>
        </div>
      </div>

      {/* Tabs Switcher */}
      {showMfg && (
        <div className="flex items-center gap-4 bg-gray-100/50 p-1.5 rounded-[2rem] w-fit border border-gray-200">
          <button
            onClick={() => setActiveTab('manufactured')}
            className={`flex items-center gap-3 px-8 py-4 rounded-3xl font-black transition-all ${activeTab === 'manufactured' ? 'bg-[#D4AF37] text-white shadow-lg shadow-[#D4AF37]/20 scale-105' : 'text-gray-400 hover:text-gray-600'}`}
          >
            <TrendingUp size={20} />
            <span>منتجات التصنيع</span>
          </button>
          <button
            onClick={() => setActiveTab('traded')}
            className={`flex items-center gap-3 px-8 py-4 rounded-3xl font-black transition-all ${activeTab === 'traded' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20 scale-105' : 'text-gray-400 hover:text-gray-600'}`}
          >
            <ShoppingBag size={20} />
            <span>المنتجات الجاهزة (تداول)</span>
          </button>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: activeTab === 'manufactured' ? "منتجات التصنيع" : "المنتجات الجاهزة", value: products.filter(p => p.productType === activeTab).length.toString(), icon: Package, color: activeTab === 'manufactured' ? "text-[#D4AF37]" : "text-blue-600", bg: activeTab === 'manufactured' ? "bg-[#D4AF37]/5" : "bg-blue-50" },
          { label: "نواقص المخزن", value: products.filter(p => p.productType === activeTab && p.stockQty < 50).length.toString(), icon: AlertTriangle, color: "text-red-500", bg: "bg-red-50" },
          { label: "إجمالي قيمة المخزون", value: `${totalValue.toLocaleString('en-US')} ج.م`, icon: TrendingUp, color: "text-[#D4AF37]", bg: "bg-[#D4AF37]/5" }
        ].map((stat, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-white p-6 rounded-[2rem] shadow-sm border border-gray-100 hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between mb-4">
              <div className={`p-4 rounded-2xl ${stat.bg} ${stat.color} group-hover:scale-110 transition-transform`}>
                <stat.icon size={28} />
              </div>
              <div className="text-gray-300">
                <TrendingUp size={20} />
              </div>
            </div>
            <div>
              <p className="text-gray-500 font-bold text-sm mb-1">{stat.label}</p>
              <p 
                suppressHydrationWarning
                className={`text-2xl font-black ${stat.color === 'text-red-500' ? 'text-red-600' : 'text-gray-800'}`}
              >
                {stat.value}
              </p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Action Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-white p-4 rounded-3xl shadow-sm border border-gray-100">
        <div className="relative w-full md:w-96 group">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#D4AF37] transition-colors" size={20} />
          <input
            type="text"
            placeholder={`ابحث في ${activeTab === 'manufactured' ? 'منتجات التصنيع' : 'المنتجات الجاهزة'}...`}
            className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-3 pr-12 pl-4 outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] transition-all font-bold text-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="flex items-center gap-1 bg-gray-50 p-1 rounded-2xl border border-gray-100">
              <button 
                onClick={() => setStorefrontFilter('all')}
                className={`px-4 py-2 rounded-xl text-[10px] font-black transition-all ${storefrontFilter === 'all' ? 'bg-[#001F3F] text-white shadow-md' : 'text-gray-400 hover:text-gray-600'}`}
              >
                الكل
              </button>
              <button 
                onClick={() => setStorefrontFilter('sellable')}
                className={`px-4 py-2 rounded-xl text-[10px] font-black transition-all ${storefrontFilter === 'sellable' ? 'bg-[#FF9900] text-white shadow-md' : 'text-gray-400 hover:text-gray-600'}`}
              >
                منتجات المتجر
              </button>
              <button 
                onClick={() => setStorefrontFilter('internal')}
                className={`px-4 py-2 rounded-xl text-[10px] font-black transition-all ${storefrontFilter === 'internal' ? 'bg-gray-800 text-white shadow-md' : 'text-gray-400 hover:text-gray-600'}`}
              >
                أصناف داخلية
              </button>
            </div>

            {activeTab === 'manufactured' && (
            <div className="flex items-center gap-1 bg-gray-50 p-1 rounded-2xl border border-gray-100">
              <button 
                onClick={() => setLevelFilter('all')}
                className={`px-4 py-2 rounded-xl text-[10px] font-black transition-all ${levelFilter === 'all' ? 'bg-[#001F3F] text-white shadow-md' : 'text-gray-400 hover:text-gray-600'}`}
              >
                الكل
              </button>
              <button 
                onClick={() => setLevelFilter('قطعة')}
                className={`px-4 py-2 rounded-xl text-[10px] font-black transition-all ${levelFilter === 'قطعة' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-400 hover:text-gray-600'}`}
              >
                قطع منفردة
              </button>
              <button 
                onClick={() => setLevelFilter('طقم')}
                className={`px-4 py-2 rounded-xl text-[10px] font-black transition-all ${levelFilter === 'طقم' ? 'bg-amber-500 text-white shadow-lg' : 'text-gray-400 hover:text-gray-600'}`}
              >
                أطقم / غرف
              </button>
            </div>
          )}
          <button 
            onClick={() => setIsProductModalOpen(true)}
            className={`flex flex-1 md:flex-none items-center justify-center gap-2 ${activeTab === 'manufactured' ? 'bg-[#D4AF37] shadow-[#D4AF37]/20' : 'bg-blue-600 shadow-blue-600/20'} text-white px-8 py-3 rounded-2xl font-black shadow-lg hover:scale-[1.02] active:scale-95 transition-all`}
          >
            <Plus size={24} />
            <span>إضافة {activeTab === 'manufactured' ? 'منتج تصنيع' : 'منتج جاهز'}</span>
          </button>
        </div>
      </div>

      {/* Data Table */}
      {isLoading ? (
        <div className="bg-white rounded-[2.5rem] py-20 flex flex-col items-center justify-center gap-4 shadow-sm border border-gray-100">
          <Loader2 className="animate-spin text-[#D4AF37]" size={48} />
          <p className="text-gray-400 font-bold italic">جاري تحميل قائمة المنتجات...</p>
        </div>
      ) : (
        <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-gray-50/50 border-b border-gray-100">
                  <th className="px-8 py-6 text-sm font-black text-gray-400 uppercase tracking-wider">اسم المنتج</th>
                  <th className="px-8 py-6 text-sm font-black text-gray-400 uppercase tracking-wider">الفئة</th>
                  <th className="px-8 py-6 text-sm font-black text-gray-400 uppercase tracking-wider text-center">{activeTab === 'manufactured' ? 'خامات الروشتة' : 'الحالة'}</th>
                  <th className="px-8 py-6 text-sm font-black text-gray-400 uppercase tracking-wider text-center">{activeTab === 'manufactured' ? 'تكلفة التصنيع' : 'متوسط التكلفة'}</th>
                  <th className="px-8 py-6 text-sm font-black text-gray-400 uppercase tracking-wider">سعر الجملة</th>
                  <th className="px-8 py-6 text-sm font-black text-gray-400 uppercase tracking-wider">الكمية</th>
                  <th className="px-8 py-6 text-sm font-black text-gray-400 uppercase tracking-wider text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredProducts.map((product) => {
                  const hasFormula = product.manufacturingRecipe && product.manufacturingRecipe.length > 0;
                  const prodCost = product.costs?.manufacturing || 0;
                  const retailPrice = product.prices?.retail || 0;
                  const isHighRisk = prodCost >= retailPrice && hasFormula;
                  const isLowMargin = hasFormula && !isHighRisk && (retailPrice - prodCost) < (retailPrice * 0.15);

                  return (
                    <tr key={product._id} className="hover:bg-gray-50/50 transition-colors group">
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-12 rounded-2xl bg-gray-100 flex items-center justify-center text-[#D4AF37]">
                            <Package size={24} />
                          </div>
                          <div>
                            <p className="font-black text-gray-800">{product.name}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[10px] font-bold text-gray-400">{product.sku}</span>
                              <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-tighter ${
                                product.productLevel === 'طقم' 
                                  ? 'bg-amber-100 text-amber-700 border border-amber-200' 
                                  : 'bg-blue-50 text-blue-600 border border-blue-100'
                              }`}>
                                {product.productLevel || 'قطعة'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <span className="text-gray-500 font-bold">{product.category?.name || 'Uncategorized'}</span>
                      </td>
                      <td className="px-8 py-6 text-center">
                        {product.productType === 'traded' ? (
                          <div className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-black w-fit mx-auto border border-blue-100">
                             <ShoppingBag size={12} />
                             <span>منتج جاهز</span>
                          </div>
                        ) : hasFormula ? (
                          <div className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-black w-fit mx-auto">
                             <Beaker size={12} />
                             <span>{product.manufacturingRecipe.length} خامات</span>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-red-50 text-red-600 text-[10px] font-black w-fit mx-auto border border-red-100">
                             <AlertCircle size={12} />
                             <span>نقص تركيبة</span>
                          </div>
                        )}
                      </td>
                      <td className="px-8 py-6 text-center">
                        <div className="flex flex-col items-center">
                          <span className={`font-black text-sm ${isHighRisk ? 'text-red-600' : isLowMargin ? 'text-amber-600' : 'text-gray-800'}`}>
                            {product.productType === 'traded' ? (product.purchaseCost || 0).toLocaleString('en-US') : prodCost.toLocaleString('en-US')} ج.م
                          </span>
                          {isHighRisk && <span className="text-[8px] font-black text-red-500 uppercase animate-pulse">خسارة محققة!</span>}
                          {isLowMargin && <span className="text-[8px] font-black text-amber-500 uppercase">هامش ربح ضعيف</span>}
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <span className="text-gray-800 font-black">{product.prices?.wholesale || 0} ج.م</span>
                      </td>
                      <td className="px-8 py-6">
                        {product.type === 'part' && product.productType === 'manufactured' ? (
                          <div className="flex flex-col gap-1">
                            {product.productionStockQty > 0 && (
                              <div className="flex items-center gap-1.5">
                                <span className="text-[9px] font-black text-amber-600 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded-lg">إنتاج</span>
                                <span className="font-black text-amber-700">{product.productionStockQty}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-1.5">
                              <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-lg">جاهز</span>
                              <span className={`font-black ${product.stockQty < 5 ? 'text-red-500' : 'text-gray-800'}`}>
                                {product.stockQty}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <span className={`font-black ${product.stockQty < 50 ? 'text-red-500' : 'text-gray-800'}`}>
                            {formatStock(product.stockQty, product.packagingSize, product.baseUnitName || 'قطعة')}
                          </span>
                        )}
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => setStockModal({ product, qty: String(product.stockQty), mode: 'set' })}
                            className="p-2.5 text-emerald-500 hover:bg-emerald-50 rounded-xl transition-all border border-transparent hover:border-emerald-100"
                            title="تعديل الكمية"
                          >
                            <Warehouse size={18} />
                          </button>
                          {product.productionStockQty > 0 && (
                            <button
                              onClick={() => setTransferModal({ product, qty: "1" })}
                              className="p-2.5 text-amber-500 hover:bg-amber-50 rounded-xl transition-all border border-transparent hover:border-amber-100"
                              title="نقل للمعرض (جاهز للبيع)"
                            >
                              <ArrowRightLeft size={18} />
                            </button>
                          )}
                          {product.productType === 'manufactured' && (
                            <button 
                              onClick={() => { setSelectedProduct(product); setIsFormulaModalOpen(true); }}
                              className="p-2.5 text-blue-500 hover:bg-blue-50 rounded-xl transition-all border border-transparent hover:border-blue-100" 
                              title="تعديل الروشتة"
                            >
                              <FlaskConical size={18} />
                            </button>
                          )}
                          <button 
                            onClick={() => { setSelectedProduct(product); setIsProductModalOpen(true); }}
                            className="p-2.5 text-gray-400 hover:text-[#D4AF37] hover:bg-[#D4AF37]/5 rounded-xl transition-all border border-transparent" 
                            title="تعديل"
                          >
                            <Pencil size={18} />
                          </button>
                          <button 
                            onClick={() => handleDelete(product._id)}
                            className="p-2.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all border border-transparent" 
                            title="حذف"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {filteredProducts.length === 0 && (
            <div className="py-20 text-center text-gray-400 font-bold italic bg-gray-50/20">
               لا توجد منتجات مطابقة لعملية البحث.
            </div>
          )}
          
          {totalPages > 1 && (
            <div className="py-4 flex items-center justify-center gap-2 mt-4 bg-white rounded-2xl shadow-sm border border-gray-100">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="p-2 rounded-xl text-gray-500 hover:bg-gray-100 disabled:opacity-50 transition-all"
              >
                <ChevronRight size={20} />
              </button>
              
              <div className="flex gap-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    onClick={() => handlePageChange(page)}
                    className={`w-8 h-8 rounded-lg font-bold text-sm transition-all ${
                      currentPage === page 
                        ? 'bg-[#001F3F] text-white' 
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {page}
                  </button>
                ))}
              </div>

              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="p-2 rounded-xl text-gray-500 hover:bg-gray-100 disabled:opacity-50 transition-all"
              >
                <ChevronLeft size={20} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <ProductModal 
        isOpen={isProductModalOpen}
        onClose={() => {
          setIsProductModalOpen(false);
          setSelectedProduct(null);
        }}
        onSuccess={() => fetchProducts(currentPage)}
        product={selectedProduct}
        activeTabType={activeTab}
      />
      <FormulaModal 
        isOpen={isFormulaModalOpen}
        onClose={() => { setIsFormulaModalOpen(false); setSelectedProduct(null); }}
        product={selectedProduct}
        onSuccess={() => fetchProducts(currentPage)}
      />

      {/* Stock Adjustment Modal */}
      {stockModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setStockModal(null)} />
          <div className="relative bg-white rounded-[2rem] shadow-2xl p-8 w-full max-w-md z-10">
            <h3 className="text-xl font-black text-gray-800 mb-2">تعديل كمية المخزون</h3>
            <p className="text-sm font-bold text-gray-400 mb-6">{stockModal.product.name}</p>

            {/* Mode Switcher */}
            <div className="grid grid-cols-3 gap-2 mb-6">
              {([['set','ضبط مباشر'],['add','إضافة'],['subtract','خصم']] as const).map(([m, label]) => (
                <button key={m} type="button"
                  onClick={() => setStockModal(s => s ? { ...s, mode: m } : null)}
                  className={`py-2 rounded-xl font-black text-xs transition-all ${
                    stockModal.mode === m
                      ? m === 'add' ? 'bg-emerald-500 text-white' : m === 'subtract' ? 'bg-red-500 text-white' : 'bg-[#001F3F] text-white'
                      : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                  }`}>
                  {label}
                </button>
              ))}
            </div>

            <div className="mb-6">
              <label className="text-[10px] font-black text-gray-400 uppercase mb-2 block">
                {stockModal.mode === 'set' ? 'الكمية الجديدة' : stockModal.mode === 'add' ? 'الكمية المضافة' : 'الكمية المخصومة'}
              </label>
              <input
                type="number" min="0"
                value={stockModal.qty}
                onChange={e => setStockModal(s => s ? { ...s, qty: e.target.value } : null)}
                className="w-full border border-gray-200 rounded-2xl py-4 px-6 text-2xl font-black text-center outline-none focus:border-[#FF9900] focus:ring-2 focus:ring-[#FF9900]/20"
              />
              <p className="text-xs text-gray-400 font-bold mt-2 text-center">
                الكمية الحالية: <span className="text-gray-700 font-black">{stockModal.product.stockQty} {stockModal.product.baseUnitName}</span>
              </p>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setStockModal(null)} className="flex-1 py-4 rounded-2xl bg-gray-100 font-black text-gray-500 hover:bg-gray-200 transition-all">إلغاء</button>
              <button
                disabled={isAdjusting}
                onClick={async () => {
                  setIsAdjusting(true)
                  const result = await adjustStock(stockModal.product._id, Number(stockModal.qty), stockModal.mode)
                  setIsAdjusting(false)
                  if (result.success) { setStockModal(null); fetchProducts() }
                  else toast('خطأ: ' + result.error, 'error')
                }}
                className="flex-2 flex-1 py-4 rounded-2xl bg-[#FF9900] text-white font-black shadow-lg shadow-[#FF9900]/20 hover:bg-[#FF9900]/90 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                {isAdjusting ? <><Loader2 size={18} className="animate-spin" /> جاري الحفظ...</> : <><Warehouse size={18} /> تأكيد التعديل</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer to Showroom Modal */}
      {transferModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setTransferModal(null)} />
          <div className="relative bg-white rounded-[2rem] shadow-2xl p-8 w-full max-w-md z-10">
            <h3 className="text-xl font-black text-gray-800 mb-2">نقل المخزون للمعرض</h3>
            <p className="text-sm font-bold text-gray-400 mb-6">{transferModal.product.name}</p>
            <div className="mb-6">
              <label className="text-[10px] font-black text-gray-400 uppercase mb-2 block">الكمية المراد نقلها (للبيع كقطعة منفردة)</label>
              <input
                type="number" min="1" max={transferModal.product.productionStockQty}
                value={transferModal.qty}
                onChange={e => setTransferModal({ ...transferModal, qty: e.target.value })}
                className="w-full border border-gray-200 rounded-2xl py-4 px-6 text-2xl font-black text-center outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
              />
              <p className="text-xs text-amber-600 font-bold mt-2 text-center">
                متاح في الإنتاج: <span className="font-black">{transferModal.product.productionStockQty} {transferModal.product.baseUnitName}</span>
              </p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setTransferModal(null)} className="flex-1 py-4 rounded-2xl bg-gray-100 font-black text-gray-500 hover:bg-gray-200 transition-all">إلغاء</button>
              <button
                disabled={isAdjusting || Number(transferModal.qty) <= 0 || Number(transferModal.qty) > transferModal.product.productionStockQty}
                onClick={async () => {
                  setIsAdjusting(true)
                  const { transferToShowroom } = await import('@/app/lib/actions/production')
                  const result = await transferToShowroom(transferModal.product._id, Number(transferModal.qty))
                  setIsAdjusting(false)
                  if (result.success) { 
                    setTransferModal(null); 
                    toast('تم النقل لمعرض المبيعات بنجاح!', 'success')
                    fetchProducts(); 
                  }
                  else toast('خطأ: ' + result.error, 'error')
                }}
                className="flex-2 flex-1 py-4 rounded-2xl bg-amber-500 text-white font-black shadow-lg shadow-amber-500/20 hover:bg-amber-600 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isAdjusting ? <><Loader2 size={18} className="animate-spin" /> جاري النقل...</> : <><ArrowRightLeft size={18} /> تأكيد النقل</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        type={confirmDialog.type}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
        confirmText="نعم، متأكد"
        cancelText="إلغاء"
      />

      {/* Factory Reset Password Modal */}
      {seedPasswordModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={() => setSeedPasswordModal(false)} />
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative bg-white rounded-[2rem] shadow-2xl p-8 w-full max-w-md z-10"
          >
            <div className="flex flex-col items-center mb-6 text-center">
              <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4">
                <AlertTriangle size={32} />
              </div>
              <h3 className="text-2xl font-black text-gray-800">تأكيد المسؤول الفائق</h3>
              <p className="text-sm font-bold text-gray-500 mt-2">يرجى إدخال كلمة مرور المسؤول لإجراء عملية مسح الداتا</p>
            </div>

            <div className="mb-6 space-y-2">
              <input
                type="password"
                placeholder="كلمة المرور..."
                value={seedPasswordInput}
                onChange={e => setSeedPasswordInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') document.getElementById('btn-confirm-reset')?.click()
                }}
                className="w-full bg-gray-50 border border-gray-200 rounded-2xl py-4 px-6 text-xl font-black text-center text-gray-800 outline-none focus:border-red-500 focus:ring-4 focus:ring-red-500/20 transition-all tracking-widest"
                autoFocus
              />
            </div>

            <div className="flex gap-3">
              <button 
                onClick={() => setSeedPasswordModal(false)} 
                className="flex-1 py-4 rounded-2xl bg-gray-100 font-black text-gray-600 hover:bg-gray-200 transition-all"
              >
                إلغاء
              </button>
              <button
                id="btn-confirm-reset"
                disabled={!seedPasswordInput || isLoading}
                onClick={async () => {
                  if (seedPasswordInput !== 'Godfather2026') {
                    toast('كلمة المرور غير صحيحة. تم حظر العملية.', 'error');
                    setSeedPasswordInput('');
                    return;
                  }
                  
                  setSeedPasswordModal(false);
                  setIsLoading(true);
                  const result = await seedInitialProducts();
                  if (result.success) {
                    toast(result.message || 'تم إعادة الضبط بنجاح', 'success');
                    await fetchProducts();
                  } else {
                    toast(result.error || 'حدث خطأ أثناء إعادة الضبط', 'error');
                    setIsLoading(false);
                  }
                }}
                className="flex-2 flex-1 py-4 rounded-2xl bg-red-600 text-white font-black shadow-lg shadow-red-600/30 hover:bg-red-700 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isLoading ? <><Loader2 size={20} className="animate-spin" /> جاري المسح...</> : <><Trash2 size={20} /> مسح الداتا نهائياً</>}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
