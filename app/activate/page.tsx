'use client'

import React, { useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ShieldCheck, Key, AlertCircle, Loader2, ArrowRight, Lock } from 'lucide-react'
import { activateSystem } from '@/app/lib/actions/license'

const BRAND_NAVY = "#001F3F"
const BRAND_ORANGE = "#FF9900"

export default function ActivatePage() {
  const [licenseKey, setLicenseKey] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const router = useRouter()

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    
    if (!licenseKey.trim()) {
      setError('يرجى إدخال مفتاح الترخيص الخاص بك.')
      setIsLoading(false)
      return
    }

    const result = await activateSystem(licenseKey.trim())
    if (result.success) {
      setSuccess(true)
      setTimeout(() => {
        router.push('/dashboard')
      }, 2000)
    } else {
      setError(result.error || 'فشل في تفعيل النظام. يرجى التحقق من المفتاح.')
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#001F3F] flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans" dir="rtl">
      {/* Background Decor */}
      <div className="absolute top-[-10%] right-[-5%] w-96 h-96 bg-[#FF9900]/10 rounded-full blur-3xl"></div>
      <div className="absolute bottom-[-10%] left-[-5%] w-96 h-96 bg-blue-500/10 rounded-full blur-3xl"></div>

      <div className="max-w-md w-full bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-10 shadow-2xl relative z-10 transition-all duration-500">
        
        {/* Logo Section */}
        <div className="flex flex-col items-center gap-6 mb-10">
          <div className="relative h-20 w-20 bg-white rounded-2xl p-2 shadow-xl shadow-black/20 group hover:rotate-3 transition-transform">
            <Image 
              src="/assets/orcalflow_logo.png" 
              alt="ORCA FLOW Logo" 
              fill
              className="object-contain p-2" 
            />
          </div>
          <div className="text-center group">
             <h1 className="text-4xl font-black text-white tracking-tighter mb-1">
               ORCA FLOW <span className="text-[#FF9900]">ERP</span>
             </h1>
             <p className="text-gray-400 text-xs uppercase tracking-[0.2em] font-bold">System Activation Hub</p>
          </div>
        </div>

        {success ? (
          <div className="text-center py-10 animate-in fade-in zoom-in duration-500">
            <div className="h-20 w-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-green-500/30">
              <ShieldCheck size={40} className="text-green-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">تم التفعيل بنجاح!</h2>
            <p className="text-gray-400">جاري توجيهك إلى لوحة التحكم الرئيسية...</p>
          </div>
        ) : (
          <form onSubmit={handleActivate} className="space-y-6">
            <div className="bg-[#FF9900]/10 border border-[#FF9900]/20 rounded-2xl p-6 mb-8 text-center">
               <div className="flex justify-center mb-3 text-[#FF9900]">
                  <Lock size={28} />
               </div>
               <p className="text-sm text-gray-200 font-bold leading-relaxed mb-1">انتهت الفترة التجريبية للنظام.</p>
               <p className="text-[11px] text-gray-400">يرجى إدخال مفتاح الترخيص المعتمد لمتابعة العمل وحماية بياناتك المؤسسية.</p>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] text-gray-500 uppercase tracking-widest font-black pr-2">ليسنز كي (License Key)</label>
              <div className="relative group">
                <input 
                  type="text" 
                  value={licenseKey}
                  onChange={(e) => setLicenseKey(e.target.value.toUpperCase())}
                  placeholder="NX-XXXX-XXXX-XXXX"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-5 px-14 text-white font-mono text-xl tracking-[0.2em] focus:ring-4 focus:ring-[#FF9900]/20 focus:border-[#FF9900] outline-none transition-all placeholder:text-gray-700 placeholder:tracking-normal placeholder:font-sans placeholder:text-sm"
                />
                <Key className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-[#FF9900] transition-colors" size={22} />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-3 bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm font-bold animate-shake">
                <AlertCircle size={18} shrink-0 />
                <span>{error}</span>
              </div>
            )}

            <button 
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#FF9900] hover:bg-[#FF8800] disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-black py-5 rounded-2xl shadow-xl shadow-[#FF9900]/10 transition-all flex items-center justify-center gap-3 text-lg group"
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin" size={24} />
                  <span>جاري التحقق...</span>
                </>
              ) : (
                <>
                  <span>تنشيط النظام الآن</span>
                  <ArrowRight size={24} className="group-hover:translate-x-[-4px] transition-transform" />
                </>
              )}
            </button>

            <div className="pt-8 border-t border-white/5 space-y-4">
               <p className="text-[10px] text-center text-gray-500 uppercase font-black tracking-widest opacity-50">Authorized License Activation Required</p>
               
               <div className="bg-white/5 rounded-2xl p-6 text-center border border-white/5 transition-all hover:bg-white/[0.07]">
                  <p className="text-xs text-gray-400 font-bold mb-3">لشراء ترخيص جديد أو للدعم الفني، تواصل معنا:</p>
                  <a 
                    href="https://wa.me/201551190990" 
                    target="_blank" 
                    className="inline-flex items-center gap-2 bg-[#25D366]/10 text-[#25D366] px-6 py-2 rounded-full text-sm font-black border border-[#25D366]/20 hover:bg-[#25D366]/20 transition-all"
                  >
                    <Image src="https://upload.wikimedia.org/wikipedia/commons/6/6b/WhatsApp.svg" width={18} height={18} alt="WA" className="inline" />
                    <span>تواصل عبر واتساب: 201551190990+</span>
                  </a>
                  <p className="mt-4 text-[10px] text-gray-600 font-bold uppercase tracking-tighter">Nexara FMW Technical Support Division</p>
               </div>
            </div>
          </form>
        )}
      </div>

      <footer className="mt-12 text-gray-500 text-[10px] uppercase tracking-widest font-bold">
        ORCA FLOW SaaS Infrastructure &copy; {new Date().getFullYear()} - Secure Protocol V2.1
      </footer>

      <style jsx global>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(5px); }
          75% { transform: translateX(-5px); }
        }
        .animate-shake { animation: shake 0.2s ease-in-out 0s 2; }
      `}</style>
    </div>
  )
}
