'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { AlertCircle, ArrowRight, X } from 'lucide-react'

interface GlobalTrialBannerProps {
  isLicensed: boolean;
  installationDate: string | Date;
}

export default function GlobalTrialBanner({ isLicensed, installationDate }: GlobalTrialBannerProps) {
  const [mounted, setMounted] = useState(false)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    setMounted(true)
  }, [])

  // DEBUG FORCE-SHOW: Commenting out checks to verify physical rendering
  // if (!mounted || isLicensed || !visible) return null
  if (!mounted) return null;

  const safeDate = installationDate ? new Date(installationDate) : new Date();
  const daysRemaining = Math.max(0, 7 - Math.floor((Date.now() - safeDate.getTime()) / (1000 * 60 * 60 * 24)))

  return (
    <div 
      className="fixed top-0 left-0 right-0 w-full h-16 bg-red-600 text-white flex items-center justify-center z-[99999] shadow-2xl font-sans"
      dir="rtl"
    >
      <div className="flex items-center gap-4">
        <div className="h-10 w-10 bg-white rounded-full flex items-center justify-center text-red-600 shadow-inner animate-pulse">
          <AlertCircle size={24} />
        </div>
        <div className="flex flex-col">
          <span className="text-white font-black text-lg leading-none tracking-tighter">🚨 DEBUG MODE: TRIAL ACTIVE</span>
          <span className="text-white/80 text-xs font-bold uppercase tracking-widest leading-none mt-1">
            Remaining: {daysRemaining} Days | Date: {safeDate.toLocaleDateString()}
          </span>
        </div>
      </div>

      <Link 
        href="/activate" 
        className="bg-amber-600 hover:bg-amber-700 text-white px-8 py-3 rounded-2xl font-black text-sm shadow-xl shadow-amber-900/20 transition-all flex items-center gap-3 group active:scale-95"
      >
        <span>تفعيل الترخيص الدائم الآن</span>
        <ArrowRight size={20} className="group-hover:translate-x-[-4px] transition-transform" />
      </Link>

      <button 
        onClick={() => setVisible(false)}
        className="absolute left-6 p-2 hover:bg-amber-200 rounded-xl text-amber-600 transition-colors"
        title="إغلاق"
      >
         <X size={20} />
      </button>
    </div>
  )
}
