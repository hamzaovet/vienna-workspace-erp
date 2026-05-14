'use client'

import React, { useState, useEffect, useTransition } from 'react'
import { 
  Plus, 
  Trash2, 
  Edit3, 
  Layers, 
  Loader2, 
  CheckCircle2, 
  X,
  AlertCircle
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { getCategories, createCategory, updateCategory, deleteCategory } from '@/app/lib/actions/categories'

export default function CategoriesPage() {
  const [categories, setCategories] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<any>(null)
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    fetchCategories()
  }, [])

  async function fetchCategories() {
    setLoading(true)
    const data = await getCategories()
    setCategories(data)
    setLoading(false)
  }

  const handleOpenModal = (category: any = null) => {
    setEditingCategory(category)
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setEditingCategory(null)
    setIsModalOpen(false)
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    
    startTransition(async () => {
      const result = editingCategory 
        ? await updateCategory(editingCategory._id, formData)
        : await createCategory(formData)
        
      if (result.success) {
        fetchCategories()
        handleCloseModal()
      } else {
        alert("Error: " + result.error)
      }
    })
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this category? All related items might become uncategorized.")) return
    
    const result = await deleteCategory(id)
    if (result.success) {
      fetchCategories()
    } else {
      alert("Error: " + result.error)
    }
  }

  return (
    <div className="p-8 md:p-12 space-y-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white/50 backdrop-blur-md p-8 rounded-[2.5rem] border border-white shadow-xl shadow-gray-100">
        <div className="flex items-center gap-6">
          <div className="h-16 w-16 bg-[#001F3F] rounded-2xl flex items-center justify-center text-[#FF9900] shadow-lg">
            <Layers size={36} />
          </div>
          <div>
            <h1 className="text-4xl font-black text-gray-800 tracking-tight brand-text">محرك التصنيفات العام</h1>
            <p className="text-gray-400 font-bold italic">إدارة الهياكل التنظيمية لجميع أقسام المؤسسة بشكل ديناميكي.</p>
          </div>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="h-14 px-8 bg-[#FF9900] text-white rounded-2xl flex items-center justify-center gap-3 font-black shadow-lg shadow-[#FF9900]/20 hover:scale-[1.05] active:scale-95 transition-all"
        >
          <Plus size={24} />
          <span>إضافة تصنيف جديد</span>
        </button>
      </div>

      {/* Data Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-32 gap-4">
          <Loader2 className="animate-spin text-[#FF9900]" size={48} />
          <p className="text-[#FF9900] font-black animate-pulse text-xl">جاري الوصول للمستودع...</p>
        </div>
      ) : (
        <div className="bg-white rounded-[2.5rem] shadow-xl shadow-gray-100 border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-gray-50/50 border-b border-gray-100">
                  <th className="px-8 py-6 text-sm font-black text-gray-400 uppercase tracking-wider">التصنيف</th>
                  <th className="px-8 py-6 text-sm font-black text-gray-400 uppercase tracking-wider">نوع الموديل</th>
                  <th className="px-8 py-6 text-sm font-black text-gray-400 uppercase tracking-wider">الوصف</th>
                  <th className="px-8 py-6 text-sm font-black text-gray-400 uppercase tracking-wider text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {categories.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-20 text-center text-gray-400 font-bold italic">
                       لا توجد تصنيفات مسجلة في قاعدة البيانات حالياً.
                    </td>
                  </tr>
                ) : (
                  categories.map((cat) => (
                    <tr key={cat._id} className="hover:bg-gray-50/50 transition-colors group">
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-gray-100 flex items-center justify-center text-[#FF9900]">
                            <Layers size={20} />
                          </div>
                          <span className="font-black text-gray-800">{cat.name}</span>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${cat.type === 'product' ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>
                          {cat.type === 'product' ? 'منتج نهائي' : 'مادة خام'}
                        </span>
                      </td>
                      <td className="px-8 py-6">
                        <span className="text-gray-400 text-sm font-medium italic line-clamp-1">{cat.description || "بدون وصف"}</span>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center justify-center gap-3">
                          <button 
                            onClick={() => handleOpenModal(cat)} 
                            className="p-2.5 text-gray-400 hover:text-[#001F3F] hover:bg-gray-100 rounded-xl transition-all"
                            title="تعديل"
                          >
                            <Edit3 size={18} />
                          </button>
                          <button 
                            onClick={() => handleDelete(cat._id)} 
                            className="p-2.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                            title="حذف"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleCloseModal}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl p-10 overflow-hidden"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                   <div className="h-12 w-12 bg-[#001F3F] rounded-xl flex items-center justify-center text-[#FF9900]">
                      <Layers size={28} />
                   </div>
                   <h3 className="text-2xl font-black text-gray-800 brand-text">{editingCategory ? 'تحديث التصنيف' : 'تصنيف جديد'}</h3>
                </div>
                <button onClick={handleCloseModal} className="text-gray-400 hover:text-red-500">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 pl-2 uppercase">اسم التصنيف (الهوية)</label>
                  <input 
                    name="name"
                    required
                    defaultValue={editingCategory?.name || ''}
                    placeholder="مثال: منتجات تامة، خامات أساسية..."
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black text-gray-800"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 pl-2 uppercase">نوع الاستخدام</label>
                  <select 
                    name="type"
                    required
                    defaultValue={editingCategory?.type || 'product'}
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black appearance-none text-gray-800"
                  >
                    <option value="product">منتجات (مبيعات ومخزون)</option>
                    <option value="material">مواد خام (تصنيع)</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 pl-2 uppercase">ملاحظات تشغيلية (وصف)</label>
                  <textarea 
                    name="description"
                    rows={3}
                    defaultValue={editingCategory?.description || ''}
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-[#001F3F]/20 focus:border-[#001F3F] transition-all font-black text-gray-800 resize-none"
                  />
                </div>

                <button 
                  type="submit"
                  disabled={isPending}
                  className="w-full bg-[#001F3F] text-white py-5 rounded-2xl text-xl font-black shadow-xl shadow-blue-900/20 active:scale-95 transition-all flex items-center justify-center gap-3"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="animate-spin" size={24} />
                      <span>جاري الحفظ...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={24} />
                      <span className="brand-text">{editingCategory ? 'تحديث الهيكل' : 'حفظ التصنيف'}</span>
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
