'use client'

import React, { useState, useEffect, useTransition } from 'react'
import { 
  Building2, 
  MapPin, 
  Phone, 
  Mail, 
  Globe, 
  Hash, 
  FileText, 
  UploadCloud, 
  CheckCircle2, 
  Loader2, 
  AlertCircle,
  X,
  Image as ImageIcon,
  Plus,
  Factory,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { getCompanySettings, updateCompanySettings } from '@/app/lib/actions/settings'
import { toggleModuleManufacturing } from '@/app/lib/actions/users'
import { toast } from 'react-hot-toast'

export default function CompanySettingsPage() {
  const { data: session } = useSession()
  const userRole = (session?.user as any)?.role
  const userId = (session?.user as any)?.userId
  const isSuperAdmin = userRole === 'Super_Admin'

  const [settings, setSettings] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [isUploading, setIsUploading] = useState(false)
  const [logoUrl, setLogoUrl] = useState('')
  const [ads, setAds] = useState<any[]>([])
  const [mfgEnabled, setMfgEnabled] = useState((session?.user as any)?.moduleManufacturing ?? false)
  const [mfgToggling, setMfgToggling] = useState(false)
  const { refresh } = useRouter()
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    fetchSettings()
  }, [])

  async function fetchSettings() {
    setLoading(true)
    const data = await getCompanySettings()
    setSettings(data)
    if (data?.companyLogoUrl) setLogoUrl(data.companyLogoUrl)
    setAds(data?.popupAds || [])
    setLoading(false)
  }

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsUploading(true)
    const uploadFormData = new FormData()
    uploadFormData.append('image', file)

    try {
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: uploadFormData
      })

      const result = await response.json()
      if (result.success) {
        setLogoUrl(result.url)
        toast.success('تم رفع الشعار بنجاح')
      } else {
        toast.error(result.error || 'فشل في رفع الشعار.')
      }
    } catch (error) {
      console.error('Upload Error:', error)
      toast.error('حدث خطأ أثناء رفع الشعار')
    } finally {
      setIsUploading(false)
    }
  }

  const handleAdArrayImageUpload = async (file: File, index: number) => {
    setIsUploading(true)
    const uploadFormData = new FormData()
    uploadFormData.append('image', file)

    try {
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: uploadFormData
      })

      const result = await response.json()
      if (result.success) {
        const updatedAds = [...ads]
        updatedAds[index].imageUrl = result.url
        setAds(updatedAds)
        toast.success('تم رفع الصورة بنجاح')
      } else {
        toast.error(result.error || 'فشل في رفع صورة الإعلان.')
      }
    } catch (error) {
      console.error('Upload Error:', error)
      toast.error('حدث خطأ أثناء رفع الصورة')
    } finally {
      setIsUploading(false)
    }
  }

  const addAd = () => {
    setAds([...ads, { isActive: true, imageUrl: '', title: '', message: '' }])
  }

  const removeAd = (index: number) => {
    setAds(ads.filter((_, i) => i !== index))
  }

  const updateAdField = (index: number, field: string, value: any) => {
    const updatedAds = [...ads]
    updatedAds[index][field] = value
    setAds(updatedAds)
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const formData = new FormData(form)
    
    // Identity & Branding
    if (logoUrl) formData.append('companyLogoUrl', logoUrl)
    
    // Multi-Ad Array Serialization Fix
    formData.append('popupAds_json', JSON.stringify(ads))

    startTransition(async () => {
      const result = await updateCompanySettings(formData)
      if (result.success) {
        toast.success("تم حفظ إعدادات الشركة بنجاح")
        refresh() // Force router refresh to propagate changes
        fetchSettings() // Refresh local form state
      } else {
        toast.error("فشل الحفظ: " + result.error)
      }
    })
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4" dir="rtl">
        <Loader2 className="animate-spin text-[#FF9900]" size={48} />
        <p className="text-[#FF9900] font-black animate-pulse text-xl uppercase tracking-widest">جاري تحميل الهوية المؤسسية...</p>
      </div>
    )
  }

  return (
    <div className="p-8 md:p-12 space-y-12" dir="rtl">
      {/* Header Section */}
      <div className="flex items-center gap-8 bg-white/80 backdrop-blur-md p-10 rounded-[3rem] border border-gray-100 shadow-xl shadow-[#001F3F]/5">
        <div className="h-20 w-20 bg-gradient-to-br from-[#001F3F] to-[#003366] rounded-[2rem] flex items-center justify-center text-[#FF9900] shadow-lg transform rotate-3">
          <Building2 size={40} className="-rotate-3" />
        </div>
        <div>
          <h1 className="text-4xl font-black text-[#001F3F] tracking-tight brand-text mb-2">إعدادات وهوية المنصة</h1>
          <p className="text-gray-500 font-bold">تخصيص البيانات الأساسية، الشعار، وإدارة الحملات الإعلانية.</p>
        </div>
      </div>

      <form 
        key={settings?._id || 'new'}
        onSubmit={handleSubmit} 
        className="grid grid-cols-1 lg:grid-cols-12 gap-8"
      >
        {/* Hidden Multi-Ad State Bridge */}
        <input type="hidden" name="popupAds_json" value={JSON.stringify(ads)} />

        {/* Right: Core Identity Data (8 columns) */}
        <div className="lg:col-span-8 space-y-8">
          <div className="bg-white rounded-[3rem] p-10 shadow-lg shadow-gray-100/50 border border-gray-100">
            <h3 className="text-2xl font-black text-[#001F3F] mb-10 flex items-center gap-3 brand-text border-b-2 border-gray-50 pb-6">
               <div className="h-3 w-3 rounded-full bg-[#FF9900] shadow-[0_0_10px_rgba(255,153,0,0.5)]" />
               البيانات القانونية والاتصال
            </h3>

            <div className="space-y-8">
              {/* Primary Name */}
              <div className="space-y-3">
                <label className="text-xs font-black text-gray-500 pr-2 uppercase tracking-widest">الاسم التجاري للشركة</label>
                <div className="relative">
                  <Building2 className="absolute right-6 top-1/2 -translate-y-1/2 text-[#FF9900]" size={24} />
                  <input 
                    name="companyName"
                    required
                    defaultValue={settings?.companyName || ''}
                    placeholder="مثال: شركة أوركا فلو للحلول الذكية"
                    className="w-full bg-gray-50 border-2 border-gray-100 rounded-[2rem] py-5 pr-16 pl-8 outline-none focus:ring-4 focus:ring-[#001F3F]/10 focus:border-[#001F3F] transition-all font-black text-gray-800 text-lg"
                  />
                </div>
              </div>

              {/* Company Description */}
              <div className="space-y-3">
                <label className="text-xs font-black text-gray-500 pr-2 uppercase tracking-widest">وصف الشركة / الشعار التسويقي</label>
                <div className="relative">
                  <FileText className="absolute right-6 top-6 text-[#FF9900]" size={24} />
                  <textarea 
                    name="companyDescription"
                    rows={3}
                    defaultValue={settings?.companyDescription || ''}
                    placeholder="اكتب وصفاً مختصراً لنشاط الشركة..."
                    className="w-full bg-gray-50 border-2 border-gray-100 rounded-[2rem] py-5 pr-16 pl-8 outline-none focus:ring-4 focus:ring-[#001F3F]/10 focus:border-[#001F3F] transition-all font-bold text-gray-800 resize-none leading-relaxed"
                  />
                </div>
              </div>

              {/* Legal Identifiers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <label className="text-xs font-black text-gray-500 pr-2 uppercase tracking-widest">الرقم الضريبي</label>
                  <div className="relative">
                    <Hash className="absolute right-6 top-1/2 -translate-y-1/2 text-[#001F3F]/40" size={20} />
                    <input 
                      name="taxNumber"
                      defaultValue={settings?.taxNumber || ''}
                      placeholder="000-000-000"
                      className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl py-4 pr-14 pl-8 outline-none focus:ring-4 focus:ring-[#001F3F]/10 focus:border-[#001F3F] transition-all font-black text-gray-800 text-left"
                      dir="ltr"
                    />
                  </div>
                </div>
                <div className="space-y-3">
                  <label className="text-xs font-black text-gray-500 pr-2 uppercase tracking-widest">السجل التجاري</label>
                  <div className="relative">
                    <FileText className="absolute right-6 top-1/2 -translate-y-1/2 text-[#001F3F]/40" size={20} />
                    <input 
                      name="commercialRegister"
                      defaultValue={settings?.commercialRegister || ''}
                      placeholder="CR-123456"
                      className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl py-4 pr-14 pl-8 outline-none focus:ring-4 focus:ring-[#001F3F]/10 focus:border-[#001F3F] transition-all font-black text-gray-800 text-left"
                      dir="ltr"
                    />
                  </div>
                </div>
              </div>

              {/* Contact Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <label className="text-xs font-black text-gray-500 pr-2 uppercase tracking-widest">رقم الهاتف / الخط الساخن</label>
                  <div className="relative">
                    <Phone className="absolute right-6 top-1/2 -translate-y-1/2 text-[#001F3F]/40" size={20} />
                    <input 
                      name="contactPhone"
                      defaultValue={settings?.contactPhone || ''}
                      placeholder="+20 123 4567 890"
                      className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl py-4 pr-14 pl-8 outline-none focus:ring-4 focus:ring-[#001F3F]/10 focus:border-[#001F3F] transition-all font-black text-gray-800 text-left"
                      dir="ltr"
                    />
                  </div>
                </div>
                <div className="space-y-3">
                  <label className="text-xs font-black text-gray-500 pr-2 uppercase tracking-widest">البريد الإلكتروني الرسمي</label>
                  <div className="relative">
                    <Mail className="absolute right-6 top-1/2 -translate-y-1/2 text-[#001F3F]/40" size={20} />
                    <input 
                      name="contactEmail"
                      defaultValue={settings?.contactEmail || ''}
                      placeholder="admin@yourcompany.com"
                      className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl py-4 pr-14 pl-8 outline-none focus:ring-4 focus:ring-[#001F3F]/10 focus:border-[#001F3F] transition-all font-black text-gray-800 text-left"
                      dir="ltr"
                    />
                  </div>
                </div>
              </div>

              {/* Physical Address */}
              <div className="space-y-3">
                <label className="text-xs font-black text-gray-500 pr-2 uppercase tracking-widest">العنوان الرئيسي</label>
                <div className="relative">
                  <MapPin className="absolute right-6 top-6 text-[#FF9900]" size={24} />
                  <textarea 
                    name="address"
                    rows={4}
                    defaultValue={settings?.address || ''}
                    placeholder="الشارع، المدينة، المنطقة الصناعية..."
                    className="w-full bg-gray-50 border-2 border-gray-100 rounded-[2rem] py-5 pr-16 pl-8 outline-none focus:ring-4 focus:ring-[#001F3F]/10 focus:border-[#001F3F] transition-all font-bold text-gray-800 resize-none leading-relaxed"
                  />
                </div>
              </div>
            </div>

            {/* Save Button Action */}
            <div className="mt-12 pt-10 border-t border-gray-100 flex flex-col items-center">
               <button 
                type="submit"
                disabled={isPending}
                className="w-full max-w-xl bg-gradient-to-l from-[#001F3F] to-[#003366] text-white py-6 rounded-[2rem] text-2xl font-black shadow-2xl shadow-blue-900/30 active:scale-95 transition-all flex items-center justify-center gap-4 border border-white/10 group"
               >
                 {isPending ? (
                   <>
                    <Loader2 className="animate-spin text-[#FF9900]" size={32} />
                    <span className="brand-text">جاري حفظ الإعدادات...</span>
                   </>
                 ) : (
                   <>
                    <CheckCircle2 size={32} className="text-[#FF9900] group-hover:scale-110 transition-transform" />
                    <span className="brand-text">تأكيد وحفظ الإعدادات</span>
                   </>
                 )}
               </button>
               <div className="mt-6 flex items-center justify-center gap-2 text-gray-400 text-xs font-black uppercase tracking-widest">
                  <Globe size={14} className="text-[#FF9900]" />
                  سيتم تطبيق التعديلات على المتجر ولوحة التحكم فوراً
               </div>
            </div>
          </div>
        </div>

        {/* Left: Branding & Visuals (4 columns) */}
        <div className="lg:col-span-4 space-y-8">
          {/* Manufacturing Module Toggle — hidden from Super_Admin */}
          {!isSuperAdmin && (
            <div className="bg-white rounded-[3rem] p-8 shadow-lg shadow-gray-100/50 border border-gray-100">
              <h3 className="text-xl font-black text-[#001F3F] mb-6 flex items-center gap-3 brand-text border-b-2 border-gray-50 pb-4">
                <div className="h-2.5 w-2.5 rounded-full bg-[#FF9900]" />
                وحدات النظام
              </h3>
              <div className="flex items-start justify-between gap-4 p-5 bg-gray-50 rounded-2xl border border-gray-100">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-xl bg-[#001F3F]/10 flex items-center justify-center">
                    <Factory size={24} className="text-[#001F3F]" />
                  </div>
                  <div>
                    <p className="font-black text-[#001F3F] text-sm">وحدة التصنيع والمقاولات</p>
                    <p className="text-xs text-gray-500 font-bold mt-0.5">التصنيع، الخامات، والطلبيات الخاصة</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={mfgToggling || !userId}
                  onClick={async () => {
                    if (!userId) return
                    setMfgToggling(true)
                    const newVal = !mfgEnabled
                    const res = await toggleModuleManufacturing(userId, newVal)
                    if (res.success) {
                      setMfgEnabled(newVal)
                      toast.success(newVal ? 'تم تفعيل وحدة التصنيع' : 'تم إيقاف وحدة التصنيع')
                      toast('أعد تسجيل الدخول لتطبيق التغيير', { icon: 'ℹ️' })
                    } else {
                      toast.error('فشل في تحديث الإعداد')
                    }
                    setMfgToggling(false)
                  }}
                  className="transition-all active:scale-95"
                >
                  {mfgToggling ? (
                    <Loader2 size={36} className="animate-spin text-gray-400" />
                  ) : mfgEnabled ? (
                    <ToggleRight size={44} className="text-[#FF9900]" />
                  ) : (
                    <ToggleLeft size={44} className="text-gray-400" />
                  )}
                </button>
              </div>
              <p className="text-xs text-gray-400 font-bold mt-4 text-center">
                بعد تغيير الإعداد، يلزم إعادة تسجيل الدخول لتطبيق التغيير
              </p>
            </div>
          )}

          {/* Visual Branding */}
          <div className="bg-white rounded-[3rem] p-8 shadow-lg shadow-gray-100/50 border border-gray-100">
            <h3 className="text-xl font-black text-[#001F3F] mb-6 flex items-center gap-3 brand-text border-b-2 border-gray-50 pb-4">
              <div className="h-2.5 w-2.5 rounded-full bg-[#FF9900]" />
              الهوية البصرية
            </h3>
            
            <div className="relative group flex items-center justify-center bg-gray-50 border-2 border-dashed border-gray-300 rounded-[2rem] p-8 transition-all hover:border-[#FF9900] hover:bg-[#FF9900]/5 h-64 overflow-hidden mb-6">
              {logoUrl ? (
                <>
                  <img src={logoUrl} alt="Logo Preview" className="absolute inset-0 w-full h-full object-contain p-4" />
                  <div className="absolute inset-0 bg-[#001F3F]/80 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-3 backdrop-blur-sm">
                    <ImageIcon size={32} className="text-white" />
                    <label className="cursor-pointer bg-[#FF9900] text-white px-6 py-2 rounded-xl font-black text-sm shadow-lg hover:scale-105 transition-transform">تغيير الشعار</label>
                  </div>
                </>
              ) : isUploading ? (
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="animate-spin text-[#FF9900]" size={40} />
                  <span className="text-sm font-black text-gray-500">جاري الرفع...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4 text-gray-400 group-hover:text-[#FF9900] transition-colors">
                  <UploadCloud size={56} />
                  <span className="text-sm font-black text-center">اضغط لرفع شعار الشركة<br/><span className="text-xs opacity-70">(يُفضل بصيغة PNG شفافة)</span></span>
                </div>
              )}
              <input 
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                disabled={isUploading}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </div>
            
            <p className="text-xs text-gray-400 font-bold leading-relaxed text-center px-4 bg-gray-50 py-3 rounded-2xl">
              هذا الشعار سيظهر في الفواتير المطبوعة، التقارير، والقائمة الجانبية للنظام.
            </p>
          </div>

          {/* Multi Pop-up Ad Manager */}
          <div className="bg-white rounded-[3rem] p-8 shadow-lg shadow-gray-100/50 border border-gray-100">
             <div className="flex items-center justify-between mb-6 border-b-2 border-gray-50 pb-4">
                <h3 className="text-xl font-black text-[#001F3F] flex items-center gap-3 brand-text">
                  <div className="h-2.5 w-2.5 rounded-full bg-[#FF9900]" />
                  إدارة الإعلانات المنبثقة
                </h3>
             </div>
             
             <button 
                type="button"
                onClick={addAd}
                className="w-full mb-6 bg-gradient-to-r from-emerald-500 to-emerald-400 text-white py-4 rounded-2xl text-sm font-black shadow-lg shadow-emerald-500/30 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                <div className="bg-white/20 p-1 rounded-lg"><Plus size={18} /></div> إضافة إعلان جديد
             </button>

             <div className="space-y-6 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                <AnimatePresence>
                  {ads.map((ad, idx) => (
                    <motion.div 
                      key={idx} 
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className="relative p-6 bg-gray-50/80 rounded-[2rem] border border-gray-200 space-y-5 group/ad"
                    >
                      <button 
                        type="button"
                        onClick={() => removeAd(idx)}
                        className="absolute -top-3 -left-3 h-8 w-8 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover/ad:opacity-100 transition-opacity shadow-lg hover:bg-red-600 z-10"
                      >
                        <X size={16} />
                      </button>

                      <div className="flex items-center justify-between">
                         <span className="text-xs font-black text-[#001F3F] bg-white px-3 py-1 rounded-lg border border-gray-200 shadow-sm">إعلان #{idx + 1}</span>
                         <div 
                          onClick={() => updateAdField(idx, 'isActive', !ad.isActive)}
                          className={`w-12 h-7 rounded-full p-1 cursor-pointer transition-colors duration-300 ease-in-out ${ad.isActive ? 'bg-[#FF9900]' : 'bg-gray-300'}`}
                        >
                          <motion.div 
                            animate={{ x: ad.isActive ? -20 : 0 }}
                            className="w-5 h-5 bg-white rounded-full shadow-sm" 
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-5">
                         {/* Image Upload for this Ad */}
                         <div className="relative group flex items-center justify-center bg-white border-2 border-dashed border-gray-300 rounded-2xl p-4 transition-all hover:border-[#FF9900] h-32 overflow-hidden">
                          {ad.imageUrl ? (
                            <>
                              <img src={ad.imageUrl} alt="Ad Preview" className="absolute inset-0 w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-[#001F3F]/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
                                <label className="cursor-pointer bg-[#FF9900] text-white px-4 py-2 rounded-xl font-black text-xs shadow-lg hover:scale-105 transition-transform">تغيير الصورة</label>
                              </div>
                            </>
                          ) : (
                            <div className="flex flex-col items-center gap-2 text-gray-400 group-hover:text-[#FF9900]">
                              <UploadCloud size={28} />
                              <span className="text-xs font-black text-center">صورة الإعلان<br/><span className="text-[10px] opacity-70">(اختياري)</span></span>
                            </div>
                          )}
                          <input 
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0]
                              if (file) handleAdArrayImageUpload(file, idx)
                            }}
                            disabled={isUploading}
                            className="absolute inset-0 opacity-0 cursor-pointer"
                          />
                        </div>

                        <div className="space-y-4">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black text-gray-500 pr-1 uppercase tracking-widest">عنوان الإعلان (اختياري)</label>
                            <input 
                              value={ad.title || ''}
                              onChange={(e) => updateAdField(idx, 'title', e.target.value)}
                              placeholder="مثال: خصم 50% بمناسبة الافتتاح!"
                              className="w-full bg-white border border-gray-200 rounded-xl py-3 px-4 outline-none focus:ring-2 focus:ring-[#FF9900]/20 focus:border-[#FF9900] transition-all font-bold text-gray-800 text-sm"
                            />
                          </div>

                          <div className="space-y-2">
                            <label className="text-[10px] font-black text-gray-500 pr-1 uppercase tracking-widest">نص الإعلان (اختياري)</label>
                            <textarea 
                              value={ad.message || ''}
                              onChange={(e) => updateAdField(idx, 'message', e.target.value)}
                              rows={2}
                              placeholder="اكتب رسالتك التسويقية هنا..."
                              className="w-full bg-white border border-gray-200 rounded-xl py-3 px-4 outline-none focus:ring-2 focus:ring-[#FF9900]/20 focus:border-[#FF9900] transition-all font-bold text-gray-800 text-sm resize-none"
                            />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {ads.length === 0 && (
                  <div className="py-12 flex flex-col items-center justify-center border-2 border-dashed border-gray-200 bg-gray-50/50 rounded-[2rem] gap-4">
                     <AlertCircle className="text-gray-300" size={48} />
                     <p className="text-gray-400 font-bold text-sm text-center">لا توجد إعلانات منبثقة مفعلة حالياً.</p>
                  </div>
                )}
             </div>

             <div className="mt-6 flex items-center justify-center gap-2 text-xs text-gray-400 font-black px-2 bg-gray-50 py-3 rounded-2xl">
                <Globe size={16} className="text-[#FF9900]" />
                تدور الإعلانات كل 60 ثانية في المتجر العام
             </div>
          </div>
        </div>
      </form>
    </div>
  )
}
