'use client'

import React, { useState, useTransition, useEffect } from 'react'
import { 
  X, 
  CheckCircle2, 
  Loader2, 
  AlertCircle, 
  Calculator,
  Package,
  Percent,
  Trash2
} from 'lucide-react'
import { motion } from 'framer-motion'
import { completeWorkOrder, cancelWorkOrder } from '@/app/lib/actions/production'
import toast from 'react-hot-toast'

interface WorkOrderCompletionModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  order: any
}

export default function WorkOrderCompletionModal({ isOpen, onClose, onSuccess, order }: WorkOrderCompletionModalProps) {
  const [isPending, startTransition] = useTransition()
  const [isCancelling, startCancelTransition] = useTransition()
  const [showExceptions, setShowExceptions] = useState(false)

  // Actual waste percentages - default to the planned values from the order
  const [actualNormalWastePct, setActualNormalWastePct] = useState<number>(0)
  const [actualAbnormalWastePct, setActualAbnormalWastePct] = useState<number>(0)

  useEffect(() => {
    if (order) {
      setActualNormalWastePct(Number(order.normalWastePct || 0))
      setActualAbnormalWastePct(Number(order.abnormalWastePct || 0))
      setShowExceptions(false)
    }
  }, [order])

  if (!isOpen || !order) return null

  const targetQty = Number(order.outputProduct?.qty || 0)
  const product = order.outputProduct?.productId
  const plannedNormalWastePct = Number(order.normalWastePct || 0)
  const plannedAbnormalWastePct = Number(order.abnormalWastePct || 0)

  // Reverse engineer the base material cost (without any planned waste)
  const plannedTotalWasteFactor = 1 + ((plannedNormalWastePct + plannedAbnormalWastePct) / 100);
  const actualTotalWasteFactor = 1 + ((actualNormalWastePct + actualAbnormalWastePct) / 100);

  const materialCostSum = order.materialsUsed?.reduce((sum: number, mat: any) => {
    const cost = Number(mat.materialId?.avgCost || mat.materialId?.purchaseCost || 0);
    // mat.qty includes planned waste. We need the true actual cost based on actual waste.
    const trueActualQty = (Number(mat.qty) / plannedTotalWasteFactor) * actualTotalWasteFactor;
    return sum + (trueActualQty * cost);
  }, 0) || 0;

  const currentUnitCost = materialCostSum > 0 && targetQty > 0 
    ? (materialCostSum / targetQty) 
    : Number(product?.costs?.manufacturing || 0);
    
  const totalBatchCostEstimate = currentUnitCost * targetQty;

  const abnormalMaterialRatio = actualTotalWasteFactor > 1
    ? (actualAbnormalWastePct / 100) / actualTotalWasteFactor
    : 0;
    
  const abnormalMaterialLossEstimate = totalBatchCostEstimate * abnormalMaterialRatio;
  const goodUnitsCostPool = totalBatchCostEstimate - abnormalMaterialLossEstimate;
  const newUnitCostEstimate = targetQty > 0 ? (goodUnitsCostPool / targetQty) : 0;
  
  // Calculate variance percentage against the original planned cost
  const originalPlannedCostSum = order.materialsUsed?.reduce((sum: number, mat: any) => {
    const cost = Number(mat.materialId?.avgCost || mat.materialId?.purchaseCost || 0);
    return sum + (Number(mat.qty) * cost);
  }, 0) || 0;
  
  const originalPlannedUnitCost = originalPlannedCostSum > 0 && targetQty > 0
    ? (originalPlannedCostSum / targetQty)
    : Number(product?.costs?.manufacturing || 0);
    
  const variancePct = originalPlannedUnitCost > 0 
    ? ((newUnitCostEstimate / originalPlannedUnitCost) - 1) * 100
    : 0;

  const hasVariance = actualNormalWastePct !== plannedNormalWastePct || actualAbnormalWastePct !== plannedAbnormalWastePct

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData()
    formData.append('orderId', order._id)
    formData.append('actualNormalWastePct', actualNormalWastePct.toString())
    formData.append('actualAbnormalWastePct', actualAbnormalWastePct.toString())

    startTransition(async () => {
      const result = await completeWorkOrder(formData)
      if (result.success) {
        toast.success('تم اعتماد الدفعة وتحديث المخزون بنجاح! ✅')
        onSuccess()
        onClose()
      } else {
        toast.error(result.error || 'حدث خطأ أثناء إنهاء الأمر')
      }
    })
  }

  const handleCancel = () => {
    if (!confirm('هل أنت متأكد من إلغاء هذا الأمر؟ سيتم إعادة الخامات للمخزن.')) return
    startCancelTransition(async () => {
      const result = await cancelWorkOrder(order._id)
      if (result.success) {
        toast.success('تم إلغاء الأمر وإعادة الخامات للمخزن ✅')
        onSuccess()
        onClose()
      } else {
        toast.error(result.error || 'حدث خطأ أثناء الإلغاء')
      }
    })
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 overflow-y-auto">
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
        className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl p-8 md:p-12"
      >
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-600/20">
              <CheckCircle2 size={30} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-gray-800 tracking-tight brand-text">إنهاء الدفعة وتدقيق العائد</h3>
              <p className="text-gray-400 font-bold italic text-sm">مرجع أمر التشغيل: {order.orderNumber}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              type="button"
              onClick={handleCancel}
              disabled={isCancelling}
              title="إلغاء أمر التشغيل وإعادة الخامات"
              className="h-10 w-10 bg-red-50 rounded-xl flex items-center justify-center text-red-400 hover:text-red-600 hover:bg-red-100 transition-colors"
            >
              {isCancelling ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
            </button>
            <button onClick={onClose} className="h-10 w-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 hover:text-red-500 transition-colors">
              <X size={24} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* Status Banner */}
          <div className="bg-emerald-50 text-emerald-700 p-6 rounded-3xl border border-emerald-100 flex items-center justify-between">
            <div>
              <h4 className="font-black text-lg mb-1 flex items-center gap-2">
                <Package size={20} />
                العائد النهائي
              </h4>
              <p className="text-xs font-bold opacity-80">
                الهالك في الخامات المُدخلة — طبيعي {plannedNormalWastePct}% / غير طبيعي {plannedAbnormalWastePct}%
              </p>
            </div>
            <div className="text-center bg-white px-6 py-3 rounded-2xl shadow-sm">
              <span className="block text-[10px] uppercase font-black tracking-widest opacity-50 mb-1">الكمية</span>
              <span className="text-3xl font-black text-emerald-600">{targetQty}</span>
            </div>
          </div>

          {/* Exception Toggle */}
          <div className="flex justify-end">
            <button 
              type="button" 
              onClick={() => setShowExceptions(!showExceptions)}
              className="text-xs font-bold text-gray-400 hover:text-amber-600 flex items-center gap-1 transition-colors"
            >
              <AlertCircle size={14} />
              {showExceptions ? 'إخفاء تعديل النسب' : 'الهالك الفعلي اختلف عن المخطط؟'}
            </button>
          </div>

          {/* Exception Inputs: Actual Waste Percentages */}
          {showExceptions && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }} 
              animate={{ opacity: 1, height: 'auto' }} 
              className="bg-amber-50 p-6 rounded-3xl border border-amber-100 space-y-4"
            >
              <p className="text-[10px] font-black text-amber-700 uppercase tracking-widest">
                أدخل النسب الفعلية للهالك بعد انتهاء الإنتاج
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-emerald-700 flex items-center gap-1">
                    <Percent size={10} /> هالك طبيعي فعلي %
                    <span className="text-gray-400 font-normal">(مخطط: {plannedNormalWastePct}%)</span>
                  </label>
                  <input
                    type="number" min={0} max={100} step={0.1}
                    value={actualNormalWastePct}
                    onChange={(e) => setActualNormalWastePct(parseFloat(e.target.value) || 0)}
                    className="w-full bg-white border border-emerald-200 rounded-2xl py-3 px-4 outline-none focus:ring-2 focus:ring-emerald-400/20 focus:border-emerald-400 font-black text-xl text-emerald-700 text-center"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-red-700 flex items-center gap-1">
                    <Percent size={10} /> هالك غير طبيعي فعلي %
                    <span className="text-gray-400 font-normal">(مخطط: {plannedAbnormalWastePct}%)</span>
                  </label>
                  <input
                    type="number" min={0} max={100} step={0.1}
                    value={actualAbnormalWastePct}
                    onChange={(e) => setActualAbnormalWastePct(parseFloat(e.target.value) || 0)}
                    className="w-full bg-white border border-red-200 rounded-2xl py-3 px-4 outline-none focus:ring-2 focus:ring-red-400/20 focus:border-red-400 font-black text-xl text-red-700 text-center"
                  />
                </div>
              </div>
              {hasVariance && (
                <div className="flex items-center gap-2 text-amber-700 text-[10px] font-bold bg-amber-100/60 p-2 rounded-xl">
                  <AlertCircle size={12} />
                  انحراف عن الخطة — سيتم إعادة احتساب التكاليف بالنسب الفعلية
                </div>
              )}
            </motion.div>
          )}

          {/* Financial Preview */}
          <div className="bg-[#001F3F]/5 rounded-3xl p-8 border border-[#001F3F]/10 relative overflow-hidden">
            <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-[#FF9900] to-transparent" />
            <h4 className="text-[#001F3F] font-black text-xs uppercase tracking-widest mb-6 flex items-center gap-2">
              <Calculator size={14} />
              التأثير المالي المتوقع (تقديري)
            </h4>

            <div className="grid grid-cols-2 gap-8">
              <div className="space-y-1">
                <p className="text-gray-400 font-bold text-[10px] uppercase">تكلفة القطعة الواحدة (تحمل للمخزن)</p>
                <p suppressHydrationWarning className="text-3xl font-black text-[#001F3F] tracking-tighter">
                  {newUnitCostEstimate.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                  <span className="text-xs ml-2 font-bold opacity-50 uppercase">ج.م</span>
                </p>
                <p className="text-[8px] text-[#FF9900] font-medium italic">
                  Spoilage-induced variance {variancePct > 0 ? '+' : ''}{variancePct.toFixed(1)}%
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-gray-400 font-bold text-[10px] uppercase">إجمالي خسارة الهالك للدفعة كلها</p>
                <p suppressHydrationWarning className="text-3xl font-black text-red-600 tracking-tighter">
                  {abnormalMaterialLossEstimate.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                  <span className="text-xs ml-2 font-bold opacity-50 uppercase">ج.م</span>
                </p>
                <p className="text-[8px] text-red-400/60 font-medium italic uppercase">
                  يُحمل كخسارة في قائمة الدخل
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 pt-2">
            <button 
              type="submit"
              disabled={isPending}
              className="flex-1 bg-[#001F3F] text-white py-5 rounded-3xl text-xl font-black shadow-xl shadow-blue-900/20 active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:grayscale border border-white/5 hover:border-[#FF9900]/50"
            >
              {isPending ? (
                <>
                  <Loader2 className="animate-spin" size={24} />
                  <span>جاري مزامنة الدفاتر...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={24} />
                  <span className="brand-text">اعتماد إنهاء الدفعة</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}
