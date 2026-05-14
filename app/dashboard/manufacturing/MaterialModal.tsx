'use client'

import React, { useState, useTransition } from 'react'
import { 
  X, 
  Plus, 
  Beaker, 
  Layers,
  Loader2, 
  CheckCircle2,
  Hash,
  Scale
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { getCategories } from '@/app/lib/actions/categories'
import { addRawMaterial } from '@/app/lib/actions/materials'
import toast from 'react-hot-toast'

interface MaterialModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export default function MaterialModal({ isOpen, onClose, onSuccess }: MaterialModalProps) {
  const [isPending, startTransition] = useTransition()
  const [categories, setCategories] = useState<any[]>([])
  const [loadingCategories, setLoadingCategories] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('')

  React.useEffect(() => {
    if (isOpen) {
      setLoadingCategories(true)
      getCategories('material').then(data => {
        setCategories(data)
        setLoadingCategories(false)
      })
    }
  }, [isOpen])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    
    startTransition(async () => {
      const result = await addRawMaterial(formData)
      if (result.success) {
        toast.success('تمت إضافة الخامة بنجاح!')
        onSuccess()
        onClose()
      } else {
        toast.error(result.error || 'حدث خطأ أثناء إضافة الخامة')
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
        className="relative w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl p-8 md:p-12 overflow-hidden"
      >
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 bg-[#001F3F] rounded-2xl flex items-center justify-center text-[#FF9900] shadow-lg shadow-blue-900/10">
              <Beaker size={30} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-gray-800 brand-text">إضافة مادة خام جديدة</h3>
              <p className="text-gray-400 font-bold italic">تسجيل بيانات خامة جديدة في المخزن</p>
            </div>
          </div>
          <button onClick={onClose} className="h-10 w-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 hover:text-red-500 transition-colors">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-gray-400 pr-2 uppercase tracking-widest">اسم المادة الخام</label>
            <div className="relative">
              <Beaker className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
              <input 
                name="name"
                required
                placeholder="مثال: خشب زان، قماش قطيفة"
                className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black text-gray-800"
              />
            </div>
          </div>

          {/* Row 2: SKU & Category */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 pr-2 uppercase tracking-widest">كود الخامة (SKU)</label>
              <div className="relative">
                <Hash className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <input 
                  name="code"
                  required
                  placeholder="RM-XXXX"
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black text-gray-800"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 pr-2 uppercase tracking-widest">التصنيف</label>
              <div className="relative">
                <Layers className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={18} />
                <select 
                  name="category"
                  required
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black text-gray-800 appearance-none text-right"
                >
                  <option value="" disabled>{loadingCategories ? "جاري التحميل..." : "اختر التصنيف"}</option>
                  {categories.map((cat: any) => (
                    <option key={cat._id} value={cat._id}>{cat.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Row 3: Unit & Safety Stock */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 pr-2 uppercase tracking-widest">وحدة القياس</label>
              <div className="relative">
                <Scale className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 pointer-events-none z-10" size={18} />
                <select
                  name="unit"
                  required
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 pl-12 pr-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black text-gray-800 appearance-none text-right"
                >
                  <option value="" disabled>اختر وحدة القياس...</option>

                  {/* ── WOOD ── */}
                  <optgroup label="🪵 أخشاب طبيعية (تكعيب)">
                    <option value="م³">متر مكعب — م³ (أخشاب جملة: زان، سويد، موسكي)</option>
                    <option value="م²">متر مربع — م² (قشرة خشبية / ألواح ثابتة السُّمك)</option>
                    <option value="لوح">لوح / قطعة (كونتر مضغوط، أبلاكاج 122×244)</option>
                  </optgroup>

                  {/* ── FABRIC ── */}
                  <optgroup label="🧵 أقمشة وتنجيد">
                    <option value="متر طولي">متر طولي — خط (قص من التوب/اللفة)</option>
                    <option value="توب">توب / لفة (Bolt) — شراء من المصنع</option>
                    <option value="م²">متر مربع — م² (وزن وكثافة القماش GSM)</option>
                  </optgroup>

                  {/* ── WEIGHT ── */}
                  <optgroup label="⚖️ بالوزن (مسامير، دهانات، مواد لزقة)">
                    <option value="كيلو">كيلو جرام — kg</option>
                    <option value="جرام">جرام — g</option>
                    <option value="طن">طن — ton</option>
                    <option value="لتر">لتر — L (دهانات، لاكيه، غراء)</option>
                  </optgroup>

                  {/* ── COUNT ── */}
                  <optgroup label="📦 بالعدد (إكسسوارات، زجاج، مرايا)">
                    <option value="قطعة">قطعة — Piece</option>
                    <option value="طقم">طقم — Set</option>
                    <option value="حزمة">حزمة — Bundle</option>
                    <option value="كرتونة">كرتونة — Carton</option>
                    <option value="علبة">علبة — Box</option>
                    <option value="لفة">لفة — Roll (شريط لاصق، خيط)</option>
                  </optgroup>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-2">
                <div className="bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 text-center">
                  <p className="text-[9px] font-black text-amber-600">🪵 خشب طبيعي</p>
                  <p className="text-[8px] text-amber-500 font-bold">متر مكعب م³</p>
                </div>
                <div className="bg-blue-50 border border-blue-100 rounded-xl px-3 py-2 text-center">
                  <p className="text-[9px] font-black text-blue-600">🧵 قماش</p>
                  <p className="text-[8px] text-blue-500 font-bold">متر طولي / توب</p>
                </div>
                <div className="bg-gray-50 border border-gray-100 rounded-xl px-3 py-2 text-center">
                  <p className="text-[9px] font-black text-gray-600">🔩 مسامير</p>
                  <p className="text-[8px] text-gray-500 font-bold">كيلو جرام</p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 pr-2 uppercase tracking-widest">حد الطلب (تنبيه النواقص)</label>
              <input 
                name="minLevel"
                type="number"
                required
                placeholder="0.00"
                className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black text-gray-800 text-center"
              />
            </div>
          </div>

          {/* Row 4: Opening Balances */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100/50">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-emerald-700 pr-2 uppercase tracking-widest">رصيد أول المدة (الكمية الافتتاحية)</label>
              <input 
                name="openingStockQty"
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                className="w-full bg-white border border-emerald-200 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-black text-gray-800 text-center"
              />
              <p className="text-[9px] font-bold text-emerald-600 mt-1">يُستخدم فقط لتسجيل الرصيد عند جرد البداية</p>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-emerald-700 pr-2 uppercase tracking-widest">تكلفة الرصيد الافتتاحي (للوحدة)</label>
              <input 
                name="openingCost"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                className="w-full bg-white border border-emerald-200 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-black text-gray-800 text-center"
              />
            </div>
          </div>
          <div className="pt-4">
            <button 
              type="submit"
              disabled={isPending || !selectedCategory}
              className="w-full bg-[#001F3F] text-white py-5 rounded-2xl text-xl font-black shadow-xl shadow-blue-900/20 active:scale-95 transition-all flex items-center justify-center gap-2 border border-white/5 hover:border-[#FF9900]/50 disabled:opacity-50 disabled:grayscale"
            >
              {isPending ? (
                <>
                  <Loader2 className="animate-spin" size={24} />
                  <span>جاري الحفظ...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={24} />
                  <span>حفظ المادة الخام</span>
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}
