'use client'

import React, { useState, useEffect, useTransition } from 'react'
import { X, Plus, Trash2, Loader2, Package, CheckCircle2, ArrowRightLeft, AlertCircle } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { getProductionPieces, createAssemblyOrder } from '@/app/lib/actions/production'
import { getProducts } from '@/app/lib/actions/products'
import toast from 'react-hot-toast'

interface AssemblyOrderModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  onOpenProductModal?: () => void
}

interface ComponentRow {
  productId: string
  qty: number
}

export default function AssemblyOrderModal({ isOpen, onClose, onSuccess, onOpenProductModal }: AssemblyOrderModalProps) {
  const [isPending, startTransition] = useTransition()
  const [productionPieces, setProductionPieces] = useState<any[]>([])
  const [targetProducts, setTargetProducts] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [targetProductId, setTargetProductId] = useState('')
  const [assemblyQty, setAssemblyQty] = useState(1)
  const [components, setComponents] = useState<ComponentRow[]>([{ productId: '', qty: 1 }])

  useEffect(() => {
    if (isOpen) {
      setIsLoading(true)
      setTargetProductId('')
      setAssemblyQty(1)
      setComponents([{ productId: '', qty: 1 }])
      Promise.all([
        getProductionPieces(),
        getProducts()
      ]).then(([pieces, allProducts]) => {
        setProductionPieces(pieces)
        // Target products = type:'kit' (assembled sets / طقم) or legacy productLevel
        const sets = allProducts.filter((p: any) => p.type === 'kit' || (p.productLevel === 'طقم' && p.origin === 'مُصنع'))
        setTargetProducts(sets)
        setIsLoading(false)
      })
    }
  }, [isOpen])

  const addComponent = () => setComponents(prev => [...prev, { productId: '', qty: 1 }])
  const removeComponent = (i: number) => setComponents(prev => prev.filter((_, idx) => idx !== i))
  const updateComponent = (i: number, field: keyof ComponentRow, value: any) =>
    setComponents(prev => prev.map((c, idx) => idx === i ? { ...c, [field]: value } : c))

  const getPiece = (id: string) => productionPieces.find(p => p._id === id)

  const componentCosts = components.map(c => {
    const piece = getPiece(c.productId)
    return (Number(piece?.avgCost) || 0) * c.qty * assemblyQty
  })
  const totalCost = componentCosts.reduce((a, b) => a + b, 0)
  const costPerSet = assemblyQty > 0 ? totalCost / assemblyQty : 0

  const stockChecks = components.map(c => {
    const piece = getPiece(c.productId)
    if (!piece) return null
    const needed = c.qty * assemblyQty
    return { name: piece.name, available: piece.productionStockQty, needed, ok: piece.productionStockQty >= needed }
  })
  const allStockOk = stockChecks.every(s => s === null || s.ok)
  const hasValidComponents = components.every(c => c.productId && c.qty > 0)
  const canSubmit = targetProductId && assemblyQty > 0 && hasValidComponents && allStockOk

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    startTransition(async () => {
      const result = await createAssemblyOrder({
        targetProductId,
        assemblyQty,
        components: components.filter(c => c.productId)
      })
      if (result.success) {
        toast.success(`✅ تم تجميع ${assemblyQty} طقم بتكلفة ${costPerSet.toLocaleString('en-US', { maximumFractionDigits: 0 })} ج.م/طقم`)
        onSuccess()
        onClose()
      } else {
        toast.error(result.error || 'حدث خطأ أثناء التجميع')
      }
    })
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl p-8 md:p-10"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 bg-amber-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-amber-500/20">
              <ArrowRightLeft size={28} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-gray-800 brand-text">أمر تجميع طقم</h3>
              <p className="text-gray-400 font-bold italic text-sm">تجميع القطع المنتجة إلى أطقم جاهزة</p>
            </div>
          </div>
          <button onClick={onClose} className="h-10 w-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 hover:text-red-500 transition-colors">
            <X size={22} />
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-amber-500" size={36} />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">

            {/* Target Product */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                  <Package size={12} /> الطقم / المنتج النهائي المراد تجميعه
                </label>
                {onOpenProductModal && (
                  <button 
                    type="button" 
                    onClick={() => {
                      onClose();
                      setTimeout(() => onOpenProductModal(), 300);
                    }}
                    className="text-[10px] font-black text-[#001F3F] bg-blue-50 px-3 py-1 rounded-lg hover:bg-blue-100 transition-colors flex items-center gap-1"
                  >
                    <Plus size={10} /> تسجيل طقم جديد
                  </button>
                )}
              </div>
              <select
                required
                value={targetProductId}
                onChange={e => setTargetProductId(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-2xl py-4 px-5 outline-none focus:ring-2 focus:ring-amber-400/20 focus:border-amber-400 transition-all font-bold text-gray-800 text-right"
              >
                <option value="">اختر الطقم المستهدف...</option>
                {targetProducts.map(p => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.sku}) — مخزون جاهز: {p.stockQty || 0}
                  </option>
                ))}
              </select>
              {targetProducts.length === 0 && (
                <p className="text-[10px] text-amber-600 font-bold italic flex items-center gap-1">
                  <AlertCircle size={10} /> لا توجد أطقم مسجلة. يرجى تسجيل المنتج أولاً من صفحة المنتجات.
                </p>
              )}
            </div>

            {/* Assembly Qty */}
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">عدد الأطقم المراد تجميعها</label>
              <input
                type="number" min={1} required
                value={assemblyQty}
                onChange={e => setAssemblyQty(Number(e.target.value))}
                className="w-full bg-gray-50 border border-gray-200 rounded-2xl py-4 px-5 outline-none focus:ring-2 focus:ring-amber-400/20 focus:border-amber-400 transition-all font-black text-2xl text-amber-600 text-center"
              />
            </div>

            {/* Components */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">مكونات الطقم (من مخزن الإنتاج)</label>
                <button type="button" onClick={addComponent} className="text-xs font-black text-amber-600 hover:text-amber-700 flex items-center gap-1">
                  <Plus size={12} /> إضافة قطعة
                </button>
              </div>

              <AnimatePresence>
                {components.map((comp, i) => {
                  const check = stockChecks[i]
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      className={`grid grid-cols-[1fr_auto_auto] gap-3 items-center p-4 rounded-2xl border ${
                        check && !check.ok ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-200'
                      }`}
                    >
                      <select
                        required
                        value={comp.productId}
                        onChange={e => updateComponent(i, 'productId', e.target.value)}
                        className="bg-white border border-gray-200 rounded-xl py-2 px-3 outline-none focus:ring-2 focus:ring-amber-400/20 font-bold text-gray-800 text-right text-sm"
                      >
                        <option value="">اختر القطعة...</option>
                        {productionPieces.map(p => (
                          <option key={p._id} value={p._id}>
                            {p.name} — متاح: {p.productionStockQty} {p.unit}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-gray-400 font-bold">عدد/طقم</span>
                        <input
                          type="number" min={1} required
                          value={comp.qty}
                          onChange={e => updateComponent(i, 'qty', Number(e.target.value))}
                          className="w-16 bg-white border border-gray-200 rounded-xl py-2 px-2 outline-none focus:ring-2 focus:ring-amber-400/20 font-black text-center"
                        />
                      </div>

                      <button type="button" onClick={() => removeComponent(i)} disabled={components.length === 1}
                        className="h-8 w-8 flex items-center justify-center text-gray-300 hover:text-red-500 transition-colors disabled:opacity-30">
                        <Trash2 size={14} />
                      </button>

                      {check && (
                        <div className={`col-span-3 text-[10px] font-bold flex items-center gap-1 ${check.ok ? 'text-emerald-600' : 'text-red-600'}`}>
                          {check.ok
                            ? `✅ متاح ${check.available} → مطلوب ${check.needed}`
                            : `❌ مخزون الإنتاج غير كافٍ! متاح ${check.available}، مطلوب ${check.needed}`
                          }
                        </div>
                      )}
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            </div>

            {/* Cost Summary */}
            {hasValidComponents && (
              <div className="bg-[#001F3F]/5 rounded-2xl p-5 border border-[#001F3F]/10 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[9px] uppercase font-black text-gray-400 tracking-widest mb-1">إجمالي تكلفة التجميع</p>
                  <p className="text-2xl font-black text-[#001F3F]">
                    {totalCost.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    <span className="text-xs font-bold opacity-40 ml-1">ج.م</span>
                  </p>
                </div>
                <div>
                  <p className="text-[9px] uppercase font-black text-gray-400 tracking-widest mb-1">تكلفة الطقم الواحد</p>
                  <p className="text-2xl font-black text-amber-600">
                    {costPerSet.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    <span className="text-xs font-bold opacity-40 ml-1">ج.م</span>
                  </p>
                </div>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={isPending || !canSubmit}
              className="w-full bg-[#001F3F] text-white py-5 rounded-3xl text-xl font-black shadow-xl shadow-blue-900/20 active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-40 disabled:grayscale"
            >
              {isPending ? (
                <><Loader2 className="animate-spin" size={22} /><span>جاري التجميع...</span></>
              ) : (
                <><CheckCircle2 size={22} /><span className="brand-text">بدء التجميع ({assemblyQty} طقم)</span></>
              )}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  )
}
