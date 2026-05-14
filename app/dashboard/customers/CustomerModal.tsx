'use client'

import React, { useState, useTransition, useEffect } from 'react'
import { 
  X, 
  User, 
  Phone, 
  MapPin, 
  Loader2, 
  CheckCircle2, 
  ShieldCheck,
  TrendingUp,
  Store,
  Users
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { addCustomer, updateCustomer } from '@/app/lib/actions/customers'
import toast from 'react-hot-toast'

interface CustomerModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  customer?: any
}

export default function CustomerModal({ isOpen, onClose, onSuccess, customer }: CustomerModalProps) {
  const [isPending, startTransition] = useTransition()
  const [customerType, setCustomerType] = useState(customer?.customerType || 'external')
  const [tier, setTier] = useState(customer?.pricingTier || 'قطاعي')

  useEffect(() => {
    if (customer) {
      setCustomerType(customer.customerType)
      setTier(customer.pricingTier || 'قطاعي')
    } else {
      setCustomerType('external')
      setTier('قطاعي')
    }
  }, [customer])

  // Reset tier for internal branches
  useEffect(() => {
    if (customerType === 'internal_node') {
       setTier('قطاعي')
    }
  }, [customerType])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    
    startTransition(async () => {
      const result = customer?._id 
        ? await updateCustomer(customer._id, formData)
        : await addCustomer(formData)

      if (result.success) {
        toast.success(customer ? 'تم تحديث بيانات العميل بنجاح ✅' : 'تم حفظ بيانات العميل بنجاح ✅')
        onSuccess()
        onClose()
      } else {
        toast.error('خطأ: ' + result.error)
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
        className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl p-8 md:p-12 overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="flex items-center justify-between mb-8 shrink-0">
          <div className="flex items-center gap-4">
            <div className={`h-14 w-14 ${customer ? 'bg-[#001F3F] shadow-blue-900/20' : 'bg-[#FF9900] shadow-[#FF9900]/20'} rounded-2xl flex items-center justify-center text-white shadow-lg`}>
              {customer ? <ShieldCheck size={32} /> : <User size={32} />}
            </div>
            <div>
              <h3 className="text-2xl font-black text-gray-800 brand-text">{customer ? 'تعديل بيانات العميل' : 'إضافة عميل جديد'}</h3>
              <p className="text-gray-400 font-bold italic">{customer ? `مرجع: ${customer.name}` : 'تسجيل بيانات عميل جديد في النظام'}</p>
            </div>
          </div>
          <button onClick={onClose} className="h-10 w-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 hover:text-red-500 transition-colors">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto pr-2 space-y-8 scrollbar-thin scrollbar-thumb-gray-100">
            
            {/* Customer Type Toggle */}
            <div className="bg-gray-50 p-2 rounded-2xl flex items-center gap-2">
               <button 
                  type="button"
                  onClick={() => setCustomerType('external')}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-black transition-all ${customerType === 'external' ? 'bg-white shadow-sm text-[#001F3F]' : 'text-gray-400 hover:text-gray-600'}`}
               >
                  <Users size={18} />
                  <span>عميل خارجي</span>
               </button>
               <button 
                  type="button"
                  onClick={() => setCustomerType('internal_node')}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-black transition-all ${customerType === 'internal_node' ? 'bg-[#001F3F] text-white shadow-md shadow-blue-900/20' : 'text-gray-400 hover:text-gray-600'}`}
               >
                  <Store size={18} />
                  <span>فرع داخلي</span>
               </button>
               <input type="hidden" name="customerType" value={customerType} />
            </div>

            {/* Basic Info */}
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 pl-2 uppercase">الاسم بالكامل / اسم الشركة</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                  <input 
                    name="name"
                    required
                    defaultValue={customer?.name || ''}
                    placeholder="مثال: شركة التوحيد للتجارة"
                    className="w-full bg-white border border-gray-100 rounded-2xl py-4 pl-12 pr-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black text-gray-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 pl-2 uppercase">رقم الهاتف</label>
                  <div className="relative">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                    <input 
                      name="phone"
                      required
                      defaultValue={customer?.phone || ''}
                      placeholder="+20 (XXX) XXX-XXXX"
                      className="w-full bg-white border border-gray-100 rounded-2xl py-4 pl-12 pr-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-bold text-gray-800"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 pl-2 uppercase">العنوان</label>
                  <div className="relative">
                    <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                    <input 
                      name="address"
                      defaultValue={customer?.address || ''}
                      placeholder="الشارع، المدينة، المحافظة"
                      className="w-full bg-white border border-gray-100 rounded-2xl py-4 pl-12 pr-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-bold text-gray-800"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Financial Config */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
               <div className="space-y-2">
                  <label className="text-[10px] font-black text-[#FF9900] pl-2 uppercase">شريحة الأسعار</label>
                  <div className="relative">
                    <TrendingUp className="absolute left-4 top-1/2 -translate-y-1/2 text-[#FF9900]" size={18} />
                    <select 
                      name="pricingTier"
                      required
                      value={tier}
                      onChange={(e) => setTier(e.target.value)}
                      className="w-full bg-white border border-gray-100 rounded-2xl py-4 pl-12 pr-6 outline-none focus:ring-2 focus:ring-[#FF9900]/20 focus:border-[#FF9900] transition-all font-black appearance-none disabled:bg-gray-50 text-gray-800"
                      disabled={customerType === 'internal_node'}
                    >
                      <option value="قطاعي">سعر التجزئة</option>
                      <option value="جملة">سعر الجملة</option>
                      <option value="موزع">سعر الموزع</option>
                      <option value="مندوب">سعر المندوب</option>
                    </select>
                  </div>
                  {customerType === 'internal_node' && (
                    <p className="text-[8px] text-[#FF9900] font-bold mt-1 uppercase">* الفروع الداخلية تعامل بسعر التجزئة افتراضياً</p>
                  )}
               </div>
               {customer ? (
                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 pl-2 uppercase">رصيد أول المدة الافتتاحي (ج.م)</label>
                    <input 
                      name="openingBalance"
                      type="number"
                      defaultValue={customer?.openingBalance ?? 0}
                      className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black text-center text-gray-800"
                    />
                    <p className="text-[8px] text-gray-400 font-bold mt-1 text-center uppercase">رصيد مرحل من نظام سابق — موجب: لنا عنده | سالب: علينا له</p>
                 </div>
               ) : (
                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 pl-2 uppercase">الرصيد الافتتاحي (ج.م)</label>
                    <input 
                      name="currentBalance"
                      type="number"
                      defaultValue={0}
                      className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black text-center text-gray-800"
                    />
                    <p className="text-[8px] text-gray-400 font-bold mt-1 text-center uppercase">موجب: علينا له | سالـب: لنا عنده</p>
                 </div>
               )}
            </div>
          </div>

          {/* Footer */}
          <div className="mt-10 pt-8 border-t border-gray-100 shrink-0">
            <button 
              type="submit"
              disabled={isPending}
              className={`w-full ${customer ? 'bg-[#001F3F] shadow-blue-900/20' : 'bg-[#FF9900] shadow-[#FF9900]/20'} text-white py-5 rounded-3xl text-xl font-black shadow-xl active:scale-95 transition-all flex items-center justify-center gap-3 border border-white/5 hover:border-[#FF9900]/50`}
            >
              {isPending ? (
                <>
                  <Loader2 className="animate-spin" size={28} />
                  <span>جاري مزامنة البيانات...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={28} />
                  <span className="brand-text">{customer ? 'تحديث بيانات العميل' : 'حفظ بيانات العميل'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}
