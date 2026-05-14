'use client'

import React, { useState, useTransition, useEffect, useMemo } from 'react'
import { X, Plus, Package, Loader2, CheckCircle2, Layers, Banknote, Pencil, TrendingUp, Trash2, Upload, Beaker, Calculator, Globe, Box, Coins, Image as ImageIcon, Sparkles } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { updateProduct, addProduct, getProducts } from '@/app/lib/actions/products'
import { getCategories } from '@/app/lib/actions/categories'
import Toast, { useToast } from '@/app/components/Toast'

interface RecipeRow { materialId: string; quantity: number }
interface ComponentItem { name: string; dimensions: string; material: string; image: string }

interface ProductModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  product?: any
  activeTabType: 'manufactured' | 'traded'
  initialProductLevel?: 'قطعة' | 'طقم'
}

export default function ProductModal({ isOpen, onClose, onSuccess, product, activeTabType, initialProductLevel }: ProductModalProps) {
  const [isPending, startTransition] = useTransition()
  const { toasts, toast, dismiss } = useToast()
  
  // Automate origin based on activeTabType
  const origin = activeTabType === 'manufactured' ? 'مُصنع' : 'جاهز'
  
  const [isUploading, setIsUploading] = useState(false)
  const [imageUrl, setImageUrl] = useState('')
  const [description, setDescription] = useState('')
  const [categories, setCategories] = useState<any[]>([])
  const [loadingCategories, setLoadingCategories] = useState(false)
  const [recipe, setRecipe] = useState<RecipeRow[]>([])
  const [components, setComponents] = useState<ComponentItem[]>(product?.components || [])
  const [allMaterials, setAllMaterials] = useState<any[]>([])
  const [allParts, setAllParts] = useState<any[]>([])
  const [productLevel, setProductLevel] = useState<'قطعة' | 'طقم'>(product?.productLevel || initialProductLevel || 'قطعة')
  
  // Custom Category Dropdown States
  const [isCategoryOpen, setIsCategoryOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('')

  // Traded products are always sellable. Manufactured can toggle.
  const [isSellable, setIsSellable] = useState(activeTabType === 'traded' ? true : (product?.isSellable || false))
  const [indirectCostPct, setIndirectCostPct] = useState(product?.costs?.overheadPercentage || 0)

  useEffect(() => {
    if (isOpen) {
      if (!product) {
        setProductLevel(initialProductLevel || 'قطعة');
        setRecipe([]);
        setComponents([]);
      }
      setImageUrl(product?.imageUrl || '')
      setDescription(product?.description || '')
      setRecipe((product?.manufacturingRecipe || []).map((r: any) => ({
        materialId: r.materialId?._id || r.materialId,
        quantity: r.quantity
      })))
      setComponents((product?.components || []).map((c: any) => ({ name: c.name || '', dimensions: c.dimensions || '', material: c.material || '', image: c.image || c.imageUrl || '' })))
      setProductLevel(product?.productLevel || initialProductLevel || 'قطعة')
      setIsSellable(activeTabType === 'traded' ? true : (product?.isSellable ?? false))
      setIndirectCostPct(product?.costs?.overheadPercentage || 0)
      setSelectedCategory(product?.category?._id || product?.category || '')
      
      setLoadingCategories(true)
      // Fetch all product categories; filter by context in UI
      getCategories('product').then(data => { 
        setCategories(data)
        setLoadingCategories(false) 
      })
      
      getProducts().then(data => {
        const materials = data.filter((p: any) => p.type === 'raw_material')
        setAllMaterials(materials)
        const parts = data.filter((p: any) => p.type === 'part' || (p.productLevel === 'قطعة' && p.origin === 'مُصنع'))
        setAllParts(parts)
      })
    }
  }, [isOpen, product, activeTabType])

  const dropdownList = productLevel === 'قطعة' ? allMaterials : allParts

  // REAL-TIME COST CALCULATION ENGINE (For Manufactured Only)
  const { totalMaterialCost, finalCost } = useMemo(() => {
    if (activeTabType !== 'manufactured') return { totalMaterialCost: 0, finalCost: 0 }
    const total = recipe.reduce((acc, row) => {
      const rowId = (row.materialId as any)?._id || row.materialId;
      const item = dropdownList.find(x => x._id === rowId)
      const cost = item?.avgCost || item?.openingCost || item?.purchaseCost || 0
      return acc + (cost * row.quantity)
    }, 0)
    const final = total * (1 + (Number(indirectCostPct) / 100))
    return { totalMaterialCost: total, finalCost: final }
  }, [recipe, dropdownList, indirectCostPct, activeTabType])

  const addRecipeRow = () => setRecipe(prev => [...prev, { materialId: '', quantity: 1 }])
  const removeRecipeRow = (idx: number) => setRecipe(prev => prev.filter((_, i) => i !== idx))
  const updateRecipeRow = (idx: number, field: keyof RecipeRow, value: any) => {
    setRecipe(prev => prev.map((r, i) => i === idx ? { ...r, [field]: value } : r))
  }

  // Component Builder Helpers
  const addComponentRow = () => setComponents(prev => [...prev, { name: '', dimensions: '', material: '', image: '' }])
  const removeComponentRow = (idx: number) => setComponents(prev => prev.filter((_, i) => i !== idx))
  const updateComponentRow = (idx: number, field: keyof ComponentItem, value: any) => {
    setComponents(prev => prev.map((c, i) => i === idx ? { ...c, [field]: value } : c))
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, callback?: (url: string) => void) => {
    const file = e.target.files?.[0]; if (!file) return
    setIsUploading(true)
    const fd = new FormData(); fd.append('image', file)
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const result = await res.json()
      if (result.success) {
        if (callback) callback(result.url)
        else setImageUrl(result.url)
      }
    } finally { setIsUploading(false) }
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isUploading) return
    
    // Validation
    if (!selectedCategory) {
      toast('يرجى اختيار التصنيف أولاً', 'warning')
      return
    }

    const form = e.currentTarget
    const formData = new FormData(form)
    formData.set('imageUrl', imageUrl)
    formData.set('productType', activeTabType)
    formData.set('origin', origin)
    formData.set('productLevel', productLevel)
    formData.set('isSellable', String(isSellable))
    formData.set('components', JSON.stringify(components))
    formData.set('description', description)
    formData.set('category', selectedCategory)
    
    if (activeTabType === 'manufactured') {
      formData.set('manufacturingRecipe', JSON.stringify(recipe))
      formData.set('overheadPercentage', String(indirectCostPct))
      formData.set('manufacturingCost', String(finalCost))
    }

    startTransition(async () => {
      const result = product?._id ? await updateProduct(product._id, formData) : await addProduct(formData)
      if (result.success) { onSuccess(); onClose() }
      else toast(`${result.error}`, 'error')
    })
  }

  if (!isOpen) return null

  const modalTitle = activeTabType === 'manufactured' 
    ? (productLevel === 'طقم' ? (product ? 'تعديل طقم' : 'تسجيل طقم جديد') : (product ? 'تعديل منتج تصنيع' : 'تسجيل منتج تصنيع'))
    : (product ? 'تعديل منتج جاهز' : 'تسجيل منتج جاهز')

  // Get selected category name for the dropdown
  const selectedCategoryName = categories.find(c => c._id === selectedCategory)?.name || 'اختر التصنيف'

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" dir="rtl">
      <Toast toasts={toasts} onDismiss={dismiss} />
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      
      <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }} className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl p-8 md:p-10 overflow-hidden flex flex-col max-h-[95vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-6 shrink-0 border-b border-gray-100 pb-4">
          <div className="flex items-center gap-4">
            <div className={`h-14 w-14 ${activeTabType === 'manufactured' ? 'bg-[#001F3F]' : 'bg-[#FF9900]'} rounded-2xl flex items-center justify-center text-white shadow-lg`}>
              {product ? <Pencil size={32} /> : <Package size={32} />}
            </div>
            <div>
              <h3 className="text-2xl font-black text-gray-800 brand-text">{modalTitle}</h3>
              <p className="text-gray-400 font-bold italic text-xs">نظام أوركا لإدارة الموارد الصناعية</p>
            </div>
          </div>
          <button onClick={onClose} className="h-10 w-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 hover:text-red-500 transition-colors"><X size={24} /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto pr-2 space-y-6 scrollbar-thin scrollbar-thumb-gray-200 relative pb-20">

            {/* Product Level (Placed prominently) */}
            <div className="bg-gray-50/50 p-5 rounded-3xl border border-gray-100 space-y-3">
              <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest block">طبيعة المنتج</label>
              <div className="flex bg-white p-1 rounded-2xl border border-gray-200">
                <button type="button" onClick={() => { setProductLevel('قطعة'); setRecipe([]); setComponents([]) }} className={`flex-1 py-2 px-3 rounded-xl font-black text-xs transition-all ${productLevel === 'قطعة' ? (activeTabType === 'manufactured' ? 'bg-[#001F3F]' : 'bg-[#FF9900]') + ' text-white shadow-md' : 'text-gray-400'}`}>قطعة منفردة</button>
                <button type="button" onClick={() => { setProductLevel('طقم'); setRecipe([]); setComponents([]) }} className={`flex-1 py-2 px-3 rounded-xl font-black text-xs transition-all ${productLevel === 'طقم' ? (activeTabType === 'manufactured' ? 'bg-[#001F3F]' : 'bg-[#FF9900]') + ' text-white shadow-md' : 'text-gray-400'}`}>طقم / غرفة كاملة</button>
              </div>
            </div>

            {/* Product Image & Display Status (Manufactured only — Traded has a dedicated section below) */}
            {activeTabType === 'manufactured' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-8">
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest block pr-2 mb-2">صورة المنتج الرئيسية</label>
                  <div className="relative group flex items-center justify-center bg-gray-50 border-2 border-dashed border-gray-200 rounded-[2rem] p-4 h-44 overflow-hidden transition-all hover:border-[#FF9900]">
                    {imageUrl ? (
                      <>
                        <img src={imageUrl} alt="Product" className="absolute inset-0 w-full h-full object-cover rounded-[2rem]" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <label className="cursor-pointer bg-white text-gray-800 px-6 py-2 rounded-xl font-black text-xs">تغيير الصورة</label>
                        </div>
                      </>
                    ) : isUploading ? (
                      <Loader2 className="animate-spin text-[#FF9900]" size={32} />
                    ) : (
                      <div className="flex flex-col items-center text-gray-300 group-hover:text-[#FF9900]">
                        <Upload size={40} /><span className="text-xs font-black mt-2">رفع صورة المنتج</span>
                      </div>
                    )}
                    <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e)} className="absolute inset-0 opacity-0 cursor-pointer" />
                  </div>
                </div>
                <div className="md:col-span-4 space-y-4">
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest block pr-2">حالة العرض</label>
                  <div className={`p-5 rounded-[2rem] border-2 transition-all flex flex-col items-center gap-3 ${isSellable ? 'bg-[#FF9900]/5 border-[#FF9900]/30' : 'bg-gray-50 border-gray-100'}`}>
                    <div className={`h-10 w-10 rounded-full flex items-center justify-center ${isSellable ? 'bg-[#FF9900] text-white shadow-lg' : 'bg-gray-200 text-gray-400'}`}>
                      <Globe size={20} />
                    </div>
                    <span className="text-[10px] font-black text-gray-800 text-center">العرض في المتجر</span>
                    <button 
                      type="button" 
                      onClick={() => setIsSellable(!isSellable)}
                      className={`relative w-12 h-6 rounded-full transition-colors ${isSellable ? 'bg-[#FF9900]' : 'bg-gray-300'}`}
                    >
                      <motion.div animate={{ x: isSellable ? -24 : 0 }} className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full shadow-sm" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Kit Hero Card: Main image + description (shown when طقم is selected, for both types) */}
            {productLevel === 'طقم' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                
                {/* Kit Main Image */}
                <div>
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest block pr-2 mb-2">
                    الصورة الرئيسية للطقم كاملاً
                  </label>
                  <div className="relative group flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 border-2 border-dashed border-gray-200 rounded-[2rem] overflow-hidden transition-all hover:border-indigo-400 h-56">
                    {imageUrl ? (
                      <>
                        <img src={imageUrl} alt="Kit" className="absolute inset-0 w-full h-full object-cover rounded-[2rem]" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent rounded-[2rem]" />
                        <div className="absolute bottom-4 right-4 flex items-center gap-2">
                          <span className="text-white text-xs font-black bg-black/40 px-3 py-1 rounded-lg backdrop-blur-sm">صورة الطقم الرئيسية ✓</span>
                        </div>
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <span className="text-white font-black text-sm bg-black/50 px-4 py-2 rounded-xl backdrop-blur-sm">تغيير الصورة</span>
                        </div>
                      </>
                    ) : isUploading ? (
                      <div className="flex flex-col items-center gap-3 text-indigo-400">
                        <Loader2 className="animate-spin" size={36} />
                        <span className="text-xs font-black">جاري رفع صورة الطقم...</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-3 text-gray-300 group-hover:text-indigo-400 transition-colors">
                        <Upload size={44} />
                        <div className="text-center">
                          <p className="text-sm font-black">ارفع صورة الغرفة / الطقم كاملاً</p>
                          <p className="text-xs mt-1 opacity-70">صورة بيئة فخمة مع إضاءة دافئة</p>
                        </div>
                      </div>
                    )}
                    <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e)} className="absolute inset-0 opacity-0 cursor-pointer" />
                  </div>
                </div>

                {/* Kit Description */}
                <div>
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest block pr-2 mb-2">
                    وصف الطقم (يظهر في المعرض الإلكتروني)
                  </label>
                  <textarea
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="مثال: هيبة وفخامة كلاسيكية حديثة. طقم غرفة نوم متكامل بتصميم راقٍ يجمع بين أناقة الخشب الطبيعي ودفء الألوان الهادئة..."
                    rows={3}
                    className="w-full bg-white border border-gray-100 rounded-2xl py-4 px-6 font-bold text-sm text-gray-700 text-right outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 resize-none transition-all"
                    dir="rtl"
                  />
                </div>

                {/* Component Builder */}
                <div className="bg-indigo-50/30 border border-indigo-200 p-6 rounded-[2rem] space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black text-indigo-900 flex items-center gap-2 pr-2">
                      <Sparkles size={18} className="text-indigo-500" /> مكونات العرض التفصيلية (فرش المعرض)
                    </h4>
                    <button type="button" onClick={addComponentRow} className="px-4 py-2 bg-indigo-500 text-white rounded-xl font-black text-xs shadow-lg shadow-indigo-200">+ إضافة قطعة</button>
                  </div>
                  <div className="space-y-3">
                    {components.map((comp, idx) => (
                      <div key={idx} className="bg-white rounded-2xl border border-indigo-100 shadow-sm overflow-hidden">
                        <div className="grid grid-cols-12 gap-0 items-stretch">
                          {/* Component Image */}
                          <div className="col-span-2 relative bg-gray-50 border-l border-indigo-100 flex items-center justify-center min-h-[72px]">
                            {comp.image ? (
                              <img src={comp.image} className="absolute inset-0 w-full h-full object-cover" />
                            ) : (
                              <div className="flex flex-col items-center gap-1 text-gray-300">
                                <ImageIcon size={20} />
                                <span className="text-[9px] font-black">صورة</span>
                              </div>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={e => handleImageUpload(e, url => updateComponentRow(idx, 'image', url))}
                              className="absolute inset-0 opacity-0 cursor-pointer z-10"
                            />
                          </div>
                          {/* Fields */}
                          <div className="col-span-9 grid grid-cols-3 gap-px bg-indigo-50">
                            <div className="relative">
                              <input
                                list={`parts-list-${idx}`}
                                placeholder="اسم القطعة (مثال: سرير كينج)"
                                value={comp.name}
                                onChange={e => updateComponentRow(idx, 'name', e.target.value)}
                                className="w-full h-full bg-white px-3 py-3 text-xs font-bold text-right outline-none focus:bg-indigo-50/50"
                              />
                              <datalist id={`parts-list-${idx}`}>
                                {allParts.map(p => (
                                  <option key={p._id} value={p.name} />
                                ))}
                              </datalist>
                            </div>
                            <input
                              placeholder="المقاسات (200x200 سم)"
                              value={comp.dimensions}
                              onChange={e => updateComponentRow(idx, 'dimensions', e.target.value)}
                              className="bg-white px-3 py-3 text-xs font-bold text-right outline-none focus:bg-indigo-50/50"
                              dir="rtl"
                            />
                            <input
                              placeholder="الخامة (خشب زان + مخمل)"
                              value={comp.material}
                              onChange={e => updateComponentRow(idx, 'material', e.target.value)}
                              className="bg-white px-3 py-3 text-xs font-bold text-right outline-none focus:bg-indigo-50/50"
                            />
                          </div>
                          {/* Delete */}
                          <div className="col-span-1 flex items-center justify-center border-r border-indigo-100">
                            <button
                              type="button"
                              onClick={() => removeComponentRow(idx)}
                              className="text-red-300 hover:text-red-500 transition-colors p-2"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                    {components.length === 0 && (
                      <div className="text-center py-6 text-indigo-300 text-xs font-bold italic border-2 border-dashed border-indigo-100 rounded-2xl">
                        لا توجد قطع مضافة — اضغط "+ إضافة قطعة" لإضافة سرير، دولاب، تسريحة...
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Manufactured Specific: BOM & Cost Engine */}
            {activeTabType === 'manufactured' && productLevel === 'قطعة' && (
              <div className="space-y-6">
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`p-6 rounded-3xl border shadow-sm space-y-4 ${productLevel === 'قطعة' ? 'bg-amber-50/30 border-amber-200' : 'bg-blue-50/30 border-blue-200'}`}>
                  <div className="flex items-center justify-between">
                    <h4 className="text-lg font-black text-gray-800 flex items-center gap-2 brand-text">
                      {productLevel === 'قطعة' ? <Beaker size={18} className="text-amber-500" /> : <Layers size={18} className="text-blue-500" />}
                      {productLevel === 'قطعة' ? 'روشتة التصنيع (BOM)' : 'روشتة التجميع (Kit)'}
                    </h4>
                    <button type="button" onClick={addRecipeRow} className={`px-4 py-2 text-white rounded-xl font-black text-xs ${productLevel === 'قطعة' ? 'bg-amber-500 shadow-amber-500/20' : 'bg-blue-500 shadow-blue-500/20'}`}>+ إضافة مكون</button>
                  </div>
                  <div className="space-y-2">
                    {recipe.map((row, idx) => (
                      <div key={idx} className="flex gap-3 bg-white p-2 rounded-2xl border border-gray-100 shadow-sm items-center">
                        <select value={row.materialId} onChange={e => updateRecipeRow(idx, 'materialId', e.target.value)} className="flex-1 bg-transparent border-none font-bold text-sm text-right focus:ring-0">
                          <option value="">اختر الصنف...</option>
                          {dropdownList.map(m => <option key={m._id} value={m._id}>{m.name} (التكلفة: {m.avgCost || m.purchaseCost || 0})</option>)}
                        </select>
                        <input type="number" step="0.01" value={row.quantity} onChange={e => updateRecipeRow(idx, 'quantity', parseFloat(e.target.value))} className="w-16 bg-gray-50 border-none rounded-xl py-1 text-center font-black" />
                        <button type="button" onClick={() => removeRecipeRow(idx)} className="text-red-400 p-1"><Trash2 size={16} /></button>
                      </div>
                    ))}
                  </div>
                </motion.div>

                <div className="bg-[#001F3F] p-6 rounded-[2rem] text-white shadow-xl flex flex-col md:flex-row gap-6 items-center">
                  <div className="flex-1 space-y-4">
                    <div className="flex items-center gap-3"><Calculator className="text-[#FF9900]" /> <span className="font-black brand-text">تقدير تكلفة التصنيع</span></div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white/5 p-4 rounded-2xl border border-white/5">
                        <div className="text-[10px] text-gray-400 mb-1">تكلفة الخامات</div>
                        <div className="text-xl font-black">{totalMaterialCost.toLocaleString()} <span className="text-[10px]">ج.م</span></div>
                      </div>
                      <div className="bg-white/5 p-4 rounded-2xl border border-white/5 space-y-2">
                        <div className="text-[10px] text-gray-400 flex items-center gap-1">المصاريف % <TrendingUp size={12} /></div>
                        <input type="number" value={indirectCostPct} onChange={e => setIndirectCostPct(parseFloat(e.target.value || '0'))} className="w-full bg-white/10 border-none rounded-lg text-center font-black py-1 focus:ring-1 focus:ring-[#FF9900]" />
                      </div>
                    </div>
                  </div>
                  <div className="w-full md:w-auto bg-[#FF9900] p-6 rounded-[2rem] text-[#001F3F] text-center min-w-[180px]">
                    <div className="text-[10px] font-black uppercase mb-1">التكلفة النهائية</div>
                    <div className="text-3xl font-black">{finalCost.toLocaleString()}</div>
                    <div className="text-[10px] font-bold italic">جنيه مصري</div>
                  </div>
                </div>
              </div>
            )}

            {/* Basic Info (Common) */}
            <div className="space-y-4 bg-gray-50/50 p-6 rounded-3xl border border-gray-100 relative z-40">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-500 pr-2">اسم الصنف</label>
                <input name="name" required defaultValue={product?.name || ''} className="w-full bg-white border border-gray-100 rounded-2xl py-4 px-6 font-black text-gray-800 focus:border-[#FF9900] outline-none transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-500 pr-2">كود SKU</label>
                  <input name="sku" required defaultValue={product?.sku || ''} className="w-full bg-white border border-gray-100 rounded-2xl py-4 px-6 text-center font-black outline-none focus:border-[#FF9900]" />
                </div>
                
                {/* 🌟 CUSTOM CATEGORY DROPDOWN 🌟 */}
                <div className="space-y-2 relative">
                  <label className="text-[10px] font-black text-gray-500 pr-2">التصنيف</label>
                  <input type="hidden" name="category" value={selectedCategory} />
                  
                  <button
                    type="button"
                    onClick={() => setIsCategoryOpen(!isCategoryOpen)}
                    className={`w-full bg-white border rounded-2xl py-4 px-6 text-right font-black transition-all flex items-center justify-between outline-none ${isCategoryOpen ? 'border-[#FF9900] ring-2 ring-[#FF9900]/20' : 'border-gray-100'}`}
                  >
                    <span className={selectedCategory ? 'text-gray-800' : 'text-gray-400'}>{selectedCategoryName}</span>
                    <Layers className="text-gray-300" size={18} />
                  </button>

                  <AnimatePresence>
                    {isCategoryOpen && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setIsCategoryOpen(false)} />
                        <motion.div
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          className="absolute top-[calc(100%+8px)] left-0 right-0 bg-white border border-gray-100 rounded-2xl shadow-2xl z-50 max-h-48 overflow-y-auto py-2 custom-scrollbar"
                        >
                          {categories.length === 0 ? (
                            <div className="text-center py-4 text-gray-400 text-xs font-bold">جاري تحميل التصنيفات...</div>
                          ) : (
                            categories.map((cat: any) => (
                              <button
                                type="button"
                                key={cat._id}
                                onClick={() => {
                                  setSelectedCategory(cat._id)
                                  setIsCategoryOpen(false)
                                }}
                                className={`w-full text-right px-6 py-3 font-black text-sm transition-colors ${selectedCategory === cat._id ? 'text-[#FF9900] bg-[#FF9900]/5' : 'text-gray-600 hover:bg-gray-50'}`}
                              >
                                {cat.name}
                              </button>
                            ))
                          )}
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>
                {/* 🌟 END CUSTOM DROPDOWN 🌟 */}

              </div>
            </div>

            {/* Opening Balances (New Section) */}
            <div className="bg-blue-50/20 p-6 rounded-[2rem] border border-blue-100/50 space-y-4">
              <h4 className="text-sm font-black text-blue-900 flex items-center gap-2 pr-2">
                <Box size={16} className="text-blue-500" /> أرصدة أول المدة
              </h4>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-blue-100 shadow-sm space-y-2">
                  <label className="text-[10px] font-black text-blue-600 flex items-center gap-1">رصيد أول المدة (كمية)</label>
                  <input name="openingStockQty" type="number" step="0.01" defaultValue={product?.openingStockQty || 0} className="w-full bg-transparent border-none text-center font-black text-xl text-gray-800 outline-none focus:ring-0" />
                </div>
                <div className="bg-white p-4 rounded-2xl border border-blue-100 shadow-sm space-y-2">
                  <label className="text-[10px] font-black text-blue-600 flex items-center gap-1"><Coins size={12} /> تكلفة الوحدة</label>
                  <input name="openingCost" type="number" step="0.01" defaultValue={product?.openingCost || 0} className="w-full bg-transparent border-none text-center font-black text-xl text-gray-800 outline-none focus:ring-0" />
                </div>
              </div>
            </div>

            {/* Pricing Matrix */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-emerald-50/30 p-5 rounded-3xl border border-emerald-100 space-y-2">
                <label className="text-[10px] font-black text-emerald-600 flex items-center gap-1"><Banknote size={12} /> سعر الجملة</label>
                <input name="wholesale" type="number" required defaultValue={Number(product?.prices?.wholesale || 0)} className="w-full bg-white border border-emerald-100 rounded-2xl py-3 outline-none focus:ring-2 focus:ring-emerald-200 text-center font-black text-xl text-gray-800" />
              </div>
              <div className="bg-purple-50/30 p-5 rounded-3xl border border-purple-100 space-y-2">
                <label className="text-[10px] font-black text-purple-600 flex items-center gap-1"><Plus size={12} /> سعر التجزئة</label>
                <input name="retail" type="number" required defaultValue={Number(product?.prices?.retail || 0)} className="w-full bg-white border border-purple-100 rounded-2xl py-3 outline-none focus:ring-2 focus:ring-purple-200 text-center font-black text-xl text-gray-800" />
              </div>
            </div>

          </div>

          <div className="mt-8 pt-6 border-t border-gray-100 shrink-0 relative z-10 bg-white">
            <button type="submit" disabled={isPending} className={`w-full ${activeTabType === 'manufactured' ? 'bg-[#001F3F] text-white hover:bg-[#00152b]' : 'bg-[#FF9900] text-[#001F3F] hover:bg-[#e68a00]'} py-5 rounded-2xl text-xl font-black shadow-xl active:scale-95 transition-all flex items-center justify-center gap-3`}>
              {isPending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              {product ? 'تحديث البيانات' : 'حفظ المنتج بالمخزن'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}