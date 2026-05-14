'use client'

import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, ExternalLink, Sparkles } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { getCompanySettings } from '@/app/lib/actions/settings'

export default function GlobalPopupAd() {
  const pathname = usePathname()
  const [activeAds, setActiveAds] = useState<any[]>([])
  const [currentIdx, setCurrentIdx] = useState(0)
  const [isVisible, setIsVisible] = useState(false)
  const [loading, setLoading] = useState(true)
  
  // Timer refs to prevent memory leaks and ensure precise timing
  const showTimerRef = useRef<NodeJS.Timeout | null>(null)
  const waitTimerRef = useRef<NodeJS.Timeout | null>(null)

  // 🛡️ Routing Guard: The ad MUST ONLY appear on the public landing page.
  // We return null if the user is inside the dashboard.
  const isDashboard = pathname?.startsWith('/dashboard')

  useEffect(() => {
    if (isDashboard) return;

    async function initAds() {
      console.log("🔍 [ORCA FLOW-Ads] Initializing Ad Engine...");
      try {
        const settings = await getCompanySettings();
        const adsArray = settings?.popupAds || [];
        
        if (Array.isArray(adsArray)) {
          const filtered = adsArray.filter((ad: any) => ad.isActive);
          console.log(`📊 [ORCA FLOW-Ads] Active Ads Found: ${filtered.length}`);
          
          if (filtered.length > 0) {
            setActiveAds(filtered);
            setLoading(false); // Enable rendering before starting cycle
            
            // 🕒 Initial Delay: Wait 2 seconds before popping up the first ad
            showTimerRef.current = setTimeout(() => {
              console.log("🚀 [ORCA FLOW-Ads] Launching first ad...");
              startRotationCycle(0, filtered);
            }, 2000);
          } else {
            console.log("ℹ️ [ORCA FLOW-Ads] No active campaigns to display.");
            setLoading(false);
          }
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error("❌ [ORCA FLOW-Ads] Initialization Error:", err);
        setLoading(false);
      }
    }

    initAds();

    return () => {
      if (showTimerRef.current) clearTimeout(showTimerRef.current);
      if (waitTimerRef.current) clearTimeout(waitTimerRef.current);
    };
  }, [isDashboard]);

  const startRotationCycle = (index: number, ads: any[]) => {
    if (ads.length === 0) return;

    // Show current ad
    setCurrentIdx(index);
    setIsVisible(true);

    // 🕒 RULE: Show for 5 seconds
    showTimerRef.current = setTimeout(() => {
      setIsVisible(false);
      console.log(`⏲️ [ORCA FLOW-Ads] Ad ${index + 1} finished. Entering 60s cooldown...`);
      
      // 🕒 RULE: Wait for 60 seconds before showing the NEXT ad
      waitTimerRef.current = setTimeout(() => {
        const nextIndex = (index + 1) % ads.length;
        console.log(`🔄 [ORCA FLOW-Ads] Cooldown finished. Rotating to Ad ${nextIndex + 1}.`);
        startRotationCycle(nextIndex, ads);
      }, 60000);

    }, 5000);
  }

  const handleClose = () => {
    console.log("🎯 [ORCA FLOW-Ads] User dismissed ad prematurely.");
    setIsVisible(false);
  }

  if (loading || isDashboard || activeAds.length === 0) return null;

  const ad = activeAds[currentIdx]

  return (
    <AnimatePresence>
      {isVisible && (
        <div className="fixed bottom-6 left-6 z-[9999] w-full max-w-[320px] pointer-events-none p-4">
          <motion.div
            initial={{ x: -100, opacity: 0, scale: 0.9 }}
            animate={{ x: 0, opacity: 1, scale: 1 }}
            exit={{ x: -100, opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", damping: 20, stiffness: 200 }}
            className="group relative bg-[#001F3F] rounded-[2rem] overflow-hidden shadow-2xl shadow-blue-900/40 pointer-events-auto border border-white/10 backdrop-blur-xl"
          >
            {/* Close Trigger */}
            <button 
              onClick={handleClose}
              className="absolute top-4 right-4 z-20 h-7 w-7 bg-white/10 hover:bg-white/20 text-white rounded-full flex items-center justify-center transition-all backdrop-blur-md"
            >
              <X size={14} />
            </button>

            {/* Content Logic: ABSOLUTE FLEXIBILITY Mod */}
            <div className="flex flex-col">
               {/* 1. Image Block (Conditional) */}
               {ad.imageUrl && (
                 <div className="relative h-40 w-full overflow-hidden">
                    <img 
                      src={ad.imageUrl} 
                      alt="Marketing Hub" 
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#001F3F] to-transparent opacity-60" />
                 </div>
               )}

               {/* 2. Text Block (Conditional) */}
               {(ad.title || ad.message) && (
                 <div className={`p-6 space-y-2 ${ad.imageUrl ? '-mt-4 relative z-10' : ''}`}>
                    <div className="flex items-center gap-2 mb-2">
                       <div className="h-1.5 w-1.5 rounded-full bg-[#FF9900] animate-pulse" />
                       <span className="text-[10px] font-black text-[#FF9900] uppercase tracking-widest">Sponsored</span>
                    </div>

                    {ad.title && (
                      <h3 className="text-lg font-black text-white leading-tight uppercase brand-text">
                        {ad.title}
                      </h3>
                    )}

                    {ad.message && (
                      <p className="text-[11px] font-bold italic text-gray-300 leading-relaxed">
                        {ad.message}
                      </p>
                    )}
                 </div>
               )}

               {/* Standard Action CTA */}
               <div className="px-6 pb-6">
                  <button 
                    onClick={handleClose}
                    className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 group/btn"
                  >
                    <span>Exploit Offer</span>
                    <Sparkles size={14} className="text-[#FF9900] group-hover/btn:rotate-12 transition-transform" />
                  </button>
               </div>
            </div>

            {/* Nexara Signature */}
            <div className="bg-black/20 py-2 text-center border-t border-white/5">
               <p className="text-[7px] font-black text-gray-500 uppercase tracking-tighter">
                  Powered by ORCA FLOW Intelligent Marketing Engine
               </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
