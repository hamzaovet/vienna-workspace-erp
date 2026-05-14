'use client'

import React, { useState, useEffect, useTransition } from 'react'
import { 
  X, 
  Plus, 
  Settings, 
  Loader2, 
  CheckCircle2,
  Package,
  AlertCircle,
  FlaskConical,
  TrendingUp,
  ArrowRightLeft
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { getActiveProducts, createManufacturingOrder, getAvailableMaterials } from '@/app/lib/actions/production'
import { getRawMaterials } from '@/app/lib/actions/purchases'
import toast from 'react-hot-toast'

interface WorkOrderModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  mode: 'manufacturing' | 'assembly'
}

export default function WorkOrderModal({ isOpen, onClose, onSuccess, mode }: WorkOrderModalProps) {
  const [products, setProducts] = useState<any[]>([])
  const [materials, setMaterials] = useState<any[]>([])
  const [selectedProduct, setSelectedProduct] = useState<any>(null)
  const [qty, setQty] = useState<number>(0)
  const [batchTag, setBatchTag] = useState<string>('')
  const [normalWastePct, setNormalWastePct] = useState<number>(0)
  const [abnormalWastePct, setAbnormalWastePct] = useState<number>(0)
  const [isPending, startTransition] = useTransition()
  const [isDataLoading, setIsDataLoading] = useState(true)

  useEffect(() => {
    if (isOpen) {
      const fetchData = async () => {
        setIsDataLoading(true)
        const pData = await getActiveProducts(mode)
        const mData = await getAvailableMaterials(mode) 
        setProducts(pData)
        setMaterials(mData)
        setIsDataLoading(false)
      }
      fetchData()
    }
  }, [isOpen])

  const calculateRequiredMaterials = () => {
    if (!selectedProduct || !qty) return []
    const wasteFactor = 1 + ((normalWastePct + abnormalWastePct) / 100)
    return (selectedProduct.manufacturingRecipe || []).map((f: any) => {
      const rawMatId = f.materialId?._id || f.materialId
      const mat = materials.find(m => m._id === rawMatId)
      const totalRequired = f.quantity * qty * wasteFactor
      
      const available = mat?.stockQty || 0
      return {
        name: mat?.name || f.materialId?.name || 'مكون غير معروف',
        required: totalRequired,
        available,
        isEnough: available >= totalRequired,
        unit: mat?.unit || f.materialId?.unit || 'وحدة',
        baseRequired: f.quantity * qty,
        normalWasteAmount: (f.quantity * qty * normalWastePct) / 100,
        abnormalWasteAmount: (f.quantity * qty * abnormalWastePct) / 100
      }
    })
  }

  const requirements = calculateRequiredMaterials()
  const canProduce = requirements.length > 0 && requirements.every((r: any) => r.isEnough)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProduct || !qty) return toast.error('الرجاء اختيار المنتج وتحديد الكمية')
    if (!canProduce) return toast.error('المواد الخام غير كافية لبدء عملية الإنتاج')

    startTransition(async () => {
      let result;
      result = await createManufacturingOrder({
        productId: selectedProduct._id,
        qty,
        batchTag: batchTag.trim(),
        normalWastePct,
        abnormalWastePct
      });

      if (result.success) {
        toast.success(`تم بدء أمر التشغيل بنجاح ✅${batchTag ? ` — دفعة: ${batchTag}` : ''}`)
        onSuccess()
        onClose()
        setSelectedProduct(null)
        setQty(0)
        setBatchTag('')
      } else {
        toast.error(result.error || 'حدث خطأ غير متوقع')
      }
    })
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative w-full max-w-3xl bg-white rounded-[2.5rem] shadow-2xl p-8 md:p-12 overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-8 shrink-0">
          <div className="flex items-center gap-4">
            <div className={`h-14 w-14 rounded-2xl flex items-center justify-center shadow-lg ${mode === 'manufacturing' ? 'bg-[#001F3F] text-[#FF9900] shadow-blue-900/20' : 'bg-amber-500 text-white shadow-amber-500/20'}`}>
              <Settings size={32} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-gray-800 brand-text">
                {mode === 'manufacturing' ? 'أمر تشغيل تصنيع' : 'أمر تجميع طقم'}
              </h3>
              <p className="text-gray-400 font-bold italic">
                {mode === 'manufacturing' ? 'تحويل المواد الخام إلى أجزاء مصنعة' : 'تجميع الأجزاء المصنعة إلى أطقم جاهزة'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="h-10 w-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 hover:text-red-500 transition-colors">
            <X size={24} />
          </button>
        </div>

        {isDataLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 gap-4">
            <Loader2 className="animate-spin text-[#001F3F]" size={48} />
            <p className="text-gray-400 font-bold italic">جاري مزامنة بيانات المنتج والخامات...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto pr-2 space-y-8 scrollbar-thin scrollbar-thumb-gray-100">
              {/* Product and Quantity Selection */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-gray-50/50 p-6 rounded-3xl border border-gray-100">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 pl-2 uppercase italic tracking-widest">المنتج المستهدف</label>
                  <select 
                    required
                    value={selectedProduct?._id || ''}
                    onChange={(e) => {
                      const prod = products.find(p => p._id === e.target.value)
                      setSelectedProduct(prod)
                    }}
                    className="w-full bg-white border border-gray-100 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black text-gray-800 appearance-none text-right"
                  >
                    <option value="">اختر المنتج المراد تصنيعه...</option>
                    {products.map(p => (
                      <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 pl-2 uppercase italic tracking-widest">الكمية المستهدفة (العدد)</label>
                  <input 
                    type="number"
                    required
                    value={qty || ''}
                    onChange={(e) => setQty(parseFloat(e.target.value) || 0)}
                    placeholder="مثال: 100 قطعة"
                    className="w-full bg-white border border-gray-100 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black text-gray-800 text-center"
                  />
                </div>
              </div>

              {/* Batch Tag Field */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-amber-50/50 border border-amber-100 rounded-3xl p-6 space-y-3">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="h-6 w-6 bg-amber-100 text-amber-600 rounded-lg flex items-center justify-center text-xs font-black">#</div>
                    <label className="text-[10px] font-black text-amber-700 uppercase tracking-widest">
                      وسم الدفعة
                    </label>
                  </div>
                  <input
                    type="text"
                    value={batchTag}
                    onChange={(e) => setBatchTag(e.target.value)}
                    placeholder="مثال: دفعة A"
                    className="w-full bg-white border border-amber-100 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-amber-400/20 focus:border-amber-400 transition-all font-bold text-gray-800 text-right text-sm"
                  />
                  <p className="text-[9px] text-amber-600 font-bold italic">💡 لتجميع طلبية واحدة</p>
                </div>
                
                <div className="bg-emerald-50/50 border border-emerald-100 rounded-3xl p-6 space-y-3">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="h-6 w-6 bg-emerald-100 text-emerald-600 rounded-lg flex items-center justify-center text-xs font-black">%</div>
                    <label className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">
                      هالك طبيعي
                    </label>
                  </div>
                  <input
                    type="number"
                    value={normalWastePct || ''}
                    onChange={(e) => setNormalWastePct(parseFloat(e.target.value) || 0)}
                    placeholder="مثال: 10"
                    className="w-full bg-white border border-emerald-100 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-emerald-400/20 focus:border-emerald-400 transition-all font-bold text-gray-800 text-center text-sm"
                  />
                  <p className="text-[9px] text-emerald-600 font-bold italic">💡 يُحمل على تكلفة السراير</p>
                </div>

                <div className="bg-red-50/50 border border-red-100 rounded-3xl p-6 space-y-3">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="h-6 w-6 bg-red-100 text-red-600 rounded-lg flex items-center justify-center text-xs font-black">%</div>
                    <label className="text-[10px] font-black text-red-700 uppercase tracking-widest">
                      هالك غير طبيعي
                    </label>
                  </div>
                  <input
                    type="number"
                    value={abnormalWastePct || ''}
                    onChange={(e) => setAbnormalWastePct(parseFloat(e.target.value) || 0)}
                    placeholder="مثال: 5"
                    className="w-full bg-white border border-red-100 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-red-400/20 focus:border-red-400 transition-all font-bold text-gray-800 text-center text-sm"
                  />
                  <p className="text-[9px] text-red-600 font-bold italic">💡 يُحمل خسارة فورية</p>
                </div>
              </div>

              {/* Recipe Verification / Real-time availability check */}
              {selectedProduct && qty > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between px-2">
                     <h4 className="text-lg font-black text-gray-800 flex items-center gap-2 brand-text">
                        <FlaskConical size={20} className="text-[#FF9900]" />
                        فحص الخامات — التحقق من التركيبة ({qty} قطعة)
                     </h4>
                     <span className="text-[10px] font-black text-gray-400 uppercase bg-gray-100 px-3 py-1 rounded-full">
                       {requirements.filter((r: any) => r.isEnough).length}/{requirements.length} متوفر
                     </span>
                  </div>

                  <div className="space-y-3">
                    {requirements.map((req: any, idx: number) => {
                      const pct = req.available > 0 ? Math.min(100, (req.available / req.required) * 100) : 0
                      return (
                        <div key={idx} className={`p-4 rounded-2xl border ${req.isEnough ? 'bg-emerald-50 border-emerald-100' : 'bg-red-50 border-red-100'}`}>
                          {/* Material name + status */}
                          <div className="flex items-center justify-between mb-3">
                            <span className="font-black text-gray-800 text-sm">{req.name}</span>
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${req.isEnough ? 'bg-emerald-200 text-emerald-800' : 'bg-red-200 text-red-800'}`}>
                              {req.isEnough ? '✓ كافي' : '✗ نقص'}
                            </span>
                          </div>

                          {/* Calculation row: per-piece × qty = total */}
                          <div className="flex items-center gap-2 mb-3 text-xs font-black flex-wrap">
                            <div className="bg-white px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600">
                              {req.baseRequired / qty} {req.unit}
                              <span className="text-gray-400 font-bold"> / قطعة</span>
                            </div>
                            <span className="text-gray-400 font-bold">×</span>
                            <div className="bg-[#001F3F] text-[#FF9900] px-3 py-1.5 rounded-lg">
                              {qty} قطعة
                            </div>
                            {normalWastePct > 0 && (
                              <>
                                <span className="text-gray-400 font-bold">+</span>
                                <div className="bg-emerald-50 text-emerald-600 px-3 py-1.5 rounded-lg border border-emerald-100" title="هالك طبيعي">
                                  {req.normalWasteAmount.toFixed(2)}
                                </div>
                              </>
                            )}
                            {abnormalWastePct > 0 && (
                              <>
                                <span className="text-gray-400 font-bold">+</span>
                                <div className="bg-red-50 text-red-600 px-3 py-1.5 rounded-lg border border-red-100" title="هالك غير طبيعي">
                                  {req.abnormalWasteAmount.toFixed(2)}
                                </div>
                              </>
                            )}
                            <span className="text-gray-400 font-bold">=</span>
                            <div className={`px-3 py-1.5 rounded-lg font-black border-2 ${req.isEnough ? 'bg-emerald-100 border-emerald-300 text-emerald-800' : 'bg-red-100 border-red-300 text-red-800'}`}>
                              {req.required.toFixed(3)} {req.unit} مطلوب
                            </div>
                          </div>

                          {/* Progress bar: available vs required */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-black">
                              <span className="text-gray-400">متوفر: <span className={req.isEnough ? 'text-emerald-700' : 'text-red-600'}>{req.available} {req.unit}</span></span>
                              <span className={req.isEnough ? 'text-emerald-600' : 'text-red-500'}>{pct.toFixed(0)}%</span>
                            </div>
                            <div className="h-2 bg-white/60 rounded-full overflow-hidden border border-gray-200">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.min(100, pct)}%` }}
                                transition={{ duration: 0.6 }}
                                className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : 'bg-red-400'}`}
                              />
                            </div>
                            {!req.isEnough && (
                              <p className="text-[9px] font-black text-red-500 italic">
                                ⚠️ تحتاج {(req.required - req.available).toFixed(3)} {req.unit} إضافية
                              </p>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {!canProduce && (
                    <div className="bg-red-500 text-white p-4 rounded-2xl flex items-center gap-3 animate-pulse">
                        <AlertCircle size={24} />
                        <span className="font-black text-sm uppercase">المواد الخام غير كافية لدعم هذا الحجم من الإنتاج.</span>
                    </div>
                  )}
                </motion.div>
              )}

            </div>

            {/* Footer Summary */}
            <div className="mt-8 pt-6 border-t border-gray-100 shrink-0">
              <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex-1 flex items-center gap-4 bg-gray-50 px-8 py-4 rounded-2xl border border-gray-100">
                   <div className="p-2 bg-white rounded-lg text-blue-600 shadow-sm border border-blue-50">
                      <TrendingUp size={20} />
                   </div>
                   <div>
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">تأثير المخزون</p>
                      <p className="text-sm font-bold text-gray-600 italic">سيتم سحب الخامات المطلوبة من المخزن فور البدء.</p>
                   </div>
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto">
                   <button 
                      type="button"
                      onClick={onClose}
                      className="flex-1 md:flex-none px-8 py-4 rounded-2xl font-black text-gray-400 hover:bg-gray-50 transition-all uppercase text-xs"
                   >
                      إلغاء
                   </button>
                   <button 
                      type="submit"
                      disabled={isPending || !canProduce}
                    className={`flex-1 md:flex-none px-12 py-4 rounded-2xl text-white font-black shadow-xl active:scale-95 transition-all flex items-center justify-center gap-2 min-w-[220px] disabled:opacity-50 disabled:grayscale border border-white/5 hover:border-[#FF9900]/50 ${mode === 'manufacturing' ? 'bg-[#001F3F] shadow-blue-900/20' : 'bg-amber-500 shadow-amber-500/20'}`}
                   >
                      {isPending ? (
                        <>
                          <Loader2 className="animate-spin" size={24} />
                          <span>جاري البدء...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={24} />
                          <span>{mode === 'manufacturing' ? 'بدء التصنيع' : 'بدء التجميع'}</span>
                        </>
                      )}
                   </button>
                </div>
              </div>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  )
}
