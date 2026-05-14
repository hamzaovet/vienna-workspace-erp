'use client'

import React, { useState, useEffect, useTransition, useCallback } from 'react'
import { 
  X, 
  ShoppingCart, 
  Building2, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Loader2, 
  Package, 
  Banknote,
  Calculator
} from 'lucide-react'
import { motion } from 'framer-motion'
import { addPurchaseInvoice } from '@/app/lib/actions/purchases'
import { getSuppliers } from '@/app/lib/actions/suppliers'
import { getProducts } from '@/app/lib/actions/products'
import { useSession } from 'next-auth/react'
import { toast } from 'react-hot-toast'

interface PurchaseInvoiceModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export default function PurchaseInvoiceModal({ isOpen, onClose, onSuccess }: PurchaseInvoiceModalProps) {
  const { data: session } = useSession()
  const moduleManufacturing = (session?.user as any)?.moduleManufacturing ?? false
  const isSuperAdmin = (session?.user as any)?.role === 'Super_Admin'
  const showMfg = isSuperAdmin || moduleManufacturing

  const [isPending, startTransition] = useTransition()
  const [suppliers, setSuppliers] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  
  const [selectedSupplierId, setSelectedSupplierId] = useState('')
  
  const [items, setItems] = useState<any[]>([{ 
    itemId: '', 
    qty: 0, 
    price: 0, 
    lineTotal: 0 
  }])
  
  const [amountPaid, setAmountPaid] = useState(0)
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Check' | 'Transfer' | 'Credit'>('Cash')
  const [dueDate, setDueDate] = useState('')

  useEffect(() => {
    const fetchData = async () => {
      const supData = await getSuppliers()
      const prodData = await getProducts()
      setSuppliers(supData)
      
      // Filter out raw materials if manufacturing is disabled
      const availableProducts = showMfg 
        ? prodData 
        : prodData.filter((p: any) => p.type !== 'raw_material')
        
      setProducts(availableProducts)
    }
    if (isOpen) {
      fetchData()
      setSelectedSupplierId('')
      setItems([{ itemId: '', qty: 0, price: 0, lineTotal: 0 }])
      setAmountPaid(0)
      setPaymentMethod('Cash')
      setDueDate('')
    }
  }, [isOpen, showMfg])

  const handleAddItem = () => {
    setItems([...items, { itemId: '', qty: 0, price: 0, lineTotal: 0 }])
  }

  const handleRemoveItem = (index: number) => {
    const newItems = items.filter((_, i) => i !== index)
    setItems(newItems)
  }

  const handleProductChange = (index: number, itemId: string) => {
    const product = products.find(p => p._id === itemId)
    if (!product) return

    const newItems = [...items]
    newItems[index].itemId = itemId
    // Default to last purchase cost or 0
    const defaultCost = product.purchaseCost || product.avgCost || 0
    newItems[index].price = defaultCost
    updateLineTotal(index, newItems)
    setItems(newItems)
  }

  const updateLineTotal = useCallback((index: number, currentItems: any[]) => {
    const item = currentItems[index]
    item.lineTotal = Number(item.qty) * Number(item.price)
  }, []);

  const handleQtyChange = useCallback((index: number, value: number) => {
    setItems(prev => {
      const newItems = [...prev]
      newItems[index].qty = value
      updateLineTotal(index, newItems)
      return newItems
    })
  }, [updateLineTotal]);

  const handlePriceChange = useCallback((index: number, value: number) => {
    setItems(prev => {
      const newItems = [...prev]
      newItems[index].price = value
      updateLineTotal(index, newItems)
      return newItems
    })
  }, [updateLineTotal]);

  const totalInvoiceAmount = items.reduce((sum, item) => sum + (item.lineTotal || 0), 0)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedSupplierId) return toast.error("يرجى اختيار المورد")
    if (items.some(i => !i.itemId)) return toast.error("يرجى تحديد الصنف في جميع البنود")
    if (items.some(i => i.qty <= 0)) return toast.error("يرجى تحديد الكمية بشكل صحيح")

    startTransition(async () => {
      const result = await addPurchaseInvoice({
        supplierId: selectedSupplierId,
        items: items.map(i => ({
          itemId: i.itemId,
          qty: Number(i.qty),
          price: Number(i.price),
          itemType: 'Product' // Backend handles both raw and product via same ID
        })),
        amountPaid,
        paymentMethod,
        dueDate: paymentMethod === 'Credit' && dueDate ? dueDate : undefined
      })

      if (result.success) {
        toast.success("تم إنشاء فاتورة المشتريات بنجاح")
        onSuccess()
        onClose()
      } else {
        toast.error(result.error || "حدث خطأ أثناء الإنشاء")
      }
    })
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4 md:p-6 lg:p-8" dir="rtl">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#0A0A0B]/80 backdrop-blur-md"
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 30 }}
        className="relative w-full max-w-6xl bg-white rounded-[3rem] shadow-2xl p-6 md:p-10 lg:p-12 overflow-hidden flex flex-col max-h-[95vh] border border-gray-100"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-8 shrink-0">
          <div className="flex gap-4 items-center">
             <div className="h-16 w-16 bg-[#FF9900] rounded-[1.5rem] flex items-center justify-center text-white shadow-xl shadow-[#FF9900]/30">
                <ShoppingCart size={32} />
             </div>
             <div>
                <h3 className="text-3xl font-black text-gray-800 tracking-tight">إضافة فاتورة مشتريات</h3>
                <p className="text-gray-400 font-bold italic">قم بإنشاء فاتورة مشتريات جديدة وتسجيل البضائع الواردة.</p>
             </div>
          </div>
          <button onClick={onClose} className="h-12 w-12 bg-gray-50 rounded-2xl flex items-center justify-center text-gray-400 hover:text-red-500 transition-all active:scale-95">
            <X size={28} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto pr-2 space-y-10 scrollbar-thin scrollbar-thumb-gray-100 pb-8">
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 p-6 bg-gray-50/50 rounded-[2.5rem] border border-gray-100">
               <div className="lg:col-span-1 space-y-3">
                  <label className="text-[10px] font-black text-gray-400 pr-2 uppercase">اختيار المورد</label>
                  <div className="relative">
                    <Building2 className="absolute right-4 top-1/2 -translate-y-1/2 text-[#FF9900]" size={20} />
                    <select 
                      required
                      value={selectedSupplierId}
                      onChange={(e) => setSelectedSupplierId(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-2xl py-4 pr-12 pl-6 outline-none focus:ring-4 focus:ring-[#FF9900]/10 focus:border-[#FF9900] transition-all font-black appearance-none"
                    >
                      <option value="">اختر المورد...</option>
                      {suppliers.map(s => (
                        <option key={s._id} value={s._id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
               </div>

               <div className="lg:col-span-1 space-y-3">
                  <label className="text-[10px] font-black text-gray-400 pr-2 uppercase">طريقة الدفع</label>
                  <div className="relative">
                    <Banknote className="absolute right-4 top-1/2 -translate-y-1/2 text-emerald-500" size={20} />
                    <select 
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as any)}
                      className="w-full bg-white border border-gray-200 rounded-2xl py-4 pr-12 pl-6 outline-none focus:ring-4 focus:ring-[#FF9900]/10 focus:border-[#FF9900] transition-all font-black appearance-none"
                    >
                      <option value="Cash">كاش (نقدي)</option>
                      <option value="Transfer">تحويل بنكي</option>
                      <option value="Check">شيك</option>
                      <option value="Credit">آجل (دين)</option>
                    </select>
                  </div>
               </div>

               {paymentMethod === 'Credit' && (
                 <div className="lg:col-span-1 space-y-3">
                    <label className="text-[10px] font-black text-gray-400 pr-2 uppercase">تاريخ الاستحقاق (اختياري)</label>
                    <input 
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-2xl py-4 px-6 outline-none focus:ring-4 focus:ring-[#FF9900]/10 focus:border-[#FF9900] transition-all font-black"
                    />
                 </div>
               )}
            </div>

            <div className="space-y-4">
               <div className="flex items-center justify-between px-4">
                  <h4 className="text-xl font-black text-gray-800 flex items-center gap-2">
                     <Package size={22} className="text-[#FF9900]" />
                     بنود الفاتورة الواردة
                  </h4>
                  <button 
                    type="button"
                    onClick={handleAddItem}
                    className="flex items-center gap-2 px-6 py-2 bg-emerald-50 text-emerald-600 rounded-full font-black text-sm hover:bg-emerald-100 transition-all active:scale-95 shadow-sm shadow-emerald-600/5"
                  >
                     <Plus size={18} />
                     <span>إضافة صنف</span>
                  </button>
               </div>

               <div className="bg-white rounded-[2.5rem] border border-gray-100 overflow-hidden shadow-sm">
                  <table className="w-full text-right border-collapse">
                     <thead>
                        <tr className="bg-gray-50/50 border-b border-gray-100">
                           <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase">الصنف</th>
                           <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase text-center w-32">الكمية</th>
                           <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase text-center w-32">سعر الوحدة</th>
                           <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase text-center w-32">الإجمالي</th>
                           <th className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase text-center w-16"></th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-gray-50">
                        {items.map((item, idx) => (
                           <tr key={idx} className="hover:bg-gray-50/30 transition-colors">
                              <td className="p-4">
                                 <select 
                                    className="w-full bg-gray-50 border-none rounded-xl py-3 px-4 outline-none focus:ring-2 focus:ring-[#FF9900]/20 font-bold"
                                    value={item.itemId}
                                    onChange={(e) => handleProductChange(idx, e.target.value)}
                                 >
                                    <option value="">اختر الصنف...</option>
                                    {products.map(p => (
                                       <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>
                                    ))}
                                 </select>
                              </td>
                              <td className="p-4">
                                 <input 
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    className="w-full bg-gray-50 border-none rounded-xl py-3 px-2 outline-none focus:ring-2 focus:ring-[#FF9900]/20 font-black text-center"
                                    value={item.qty || ''}
                                    onChange={(e) => handleQtyChange(idx, Number(e.target.value))}
                                 />
                              </td>
                              <td className="p-4">
                                 <div className="flex items-center bg-gray-50 rounded-xl px-2">
                                    <input 
                                       type="number"
                                       min="0"
                                       step="0.01"
                                       className="w-full bg-transparent border-none py-3 outline-none font-black text-center text-[#FF9900]"
                                       value={item.price || ''}
                                       onChange={(e) => handlePriceChange(idx, Number(e.target.value))}
                                    />
                                 </div>
                              </td>
                              <td className="p-4 text-center">
                                 <span className="font-black text-gray-800">{(item.lineTotal || 0).toLocaleString()}</span>
                              </td>
                              <td className="p-4">
                                 <button 
                                    type="button"
                                    onClick={() => handleRemoveItem(idx)}
                                    className="text-gray-300 hover:text-red-500 transition-colors"
                                 >
                                    <Trash2 size={18} />
                                 </button>
                              </td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
            </div>
          </div>

          {/* Footer - Calculator & Totals */}
          <div className="mt-8 pt-8 border-t border-gray-100 shrink-0">
             <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                <div className="lg:col-span-2 flex flex-col gap-4 justify-center">
                   <div className="flex items-center gap-6">
                      <div className="flex-1 space-y-2">
                         <label className="text-[10px] font-black text-gray-400 pr-2 uppercase flex items-center gap-2">
                            <Banknote size={12} className="text-emerald-500" />
                            المبلغ المدفوع حالياً
                         </label>
                         <input 
                           type="number"
                           className="w-full bg-gray-50 border-gray-100 rounded-2xl py-4 px-6 outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-black text-2xl text-emerald-600"
                           value={amountPaid || ''}
                           onChange={(e) => setAmountPaid(Number(e.target.value))}
                         />
                      </div>
                      <button 
                         type="button"
                         onClick={() => setAmountPaid(totalInvoiceAmount)}
                         className="h-14 px-4 bg-emerald-50 text-emerald-600 rounded-2xl mt-6 flex items-center justify-center font-black text-xs hover:bg-emerald-100 transition-all active:scale-95"
                      >
                         تسديد كامل القيمة
                      </button>
                   </div>
                   <div className="p-4 bg-red-50 rounded-2xl flex items-center justify-between border border-red-100">
                      <span className="text-xs font-black text-red-600">المتبقي لحساب المورد:</span>
                      <span className="text-lg font-black text-red-700">{(totalInvoiceAmount - amountPaid).toLocaleString()} ج.م</span>
                   </div>
                </div>

                <div className="lg:col-span-2 bg-[#001F3F] rounded-[2.5rem] p-8 flex flex-col justify-between shadow-2xl shadow-black/20">
                   <div className="flex items-center justify-between">
                      <span className="text-gray-400 font-bold uppercase tracking-widest text-sm">إجمالي فاتورة المشتريات</span>
                      <Calculator className="text-[#FF9900]" size={24} />
                   </div>
                   <div className="flex items-baseline justify-end gap-3 mt-4">
                      <span className="text-5xl font-black text-white">{totalInvoiceAmount.toLocaleString()}</span>
                      <span className="text-xl font-black text-[#FF9900]">ج.م</span>
                   </div>
                   
                   <button 
                      type="submit"
                      disabled={isPending}
                      className="w-full mt-8 bg-[#FF9900] text-white py-5 rounded-3xl text-2xl font-black shadow-xl shadow-[#FF9900]/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"
                   >
                     {isPending ? (
                       <>
                         <Loader2 className="animate-spin" size={32} />
                         <span>جاري تسجيل الفاتورة...</span>
                       </>
                     ) : (
                       <>
                         <CheckCircle2 size={32} />
                         <span>حفظ الفاتورة</span>
                       </>
                     )}
                   </button>
                </div>
             </div>
          </div>
        </form>
      </motion.div>
    </div>
  )
}
