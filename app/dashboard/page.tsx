'use client'

import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { 
  TrendingUp, 
  Package, 
  ShoppingCart, 
  Users, 
  Loader2,
  Clock,
  ArrowUpRight,
} from 'lucide-react'
import { getDashboardStats } from '@/app/lib/actions/reports'
import { getSalesInvoices } from '@/app/lib/actions/sales'
import { useSession } from 'next-auth/react'

const ACCENT       = "#b08955"
const ACCENT_LIGHT = "#c9a46e"
const WOOD_DEEP    = "#1a1208"
const TEXT_DARK    = "#2d1f0e"
const CARD_BG      = "#ffffff"
const BORDER_COLOR = `${ACCENT}25`

export default function DashboardPage() {
  const [statsData, setStatsData]     = useState<any>(null)
  const [recentOrders, setRecentOrders] = useState<any[]>([])
  const [loading, setLoading]         = useState(true)
  const { data: session }             = useSession()
  const role = (session?.user as any)?.role?.replace('_', ' ') || 'Admin'

  useEffect(() => {
    async function fetchData() {
      setLoading(true)
      const [statsRes, salesRes] = await Promise.all([
        getDashboardStats(),
        getSalesInvoices(),
      ])
      if (statsRes.success) setStatsData(statsRes.data)
      setRecentOrders(salesRes.slice(0, 5))
      setLoading(false)
    }
    fetchData()
  }, [])

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-48 gap-4">
        <Loader2 className="animate-spin" size={48} style={{ color: ACCENT }} />
        <p className="font-black animate-pulse text-lg" style={{ color: ACCENT, fontFamily: 'var(--font-cairo)', letterSpacing: '0.1em' }}>
          جارٍ تحميل البيانات...
        </p>
      </div>
    )
  }

  const kpis = [
    { name: 'إجمالي المبيعات',      value: `${(statsData?.netSales || 0).toLocaleString()} ج.م`, icon: TrendingUp },
    { name: 'الطلبات (الفواتير)',    value: (statsData?.totalOrdersCount || 0).toString(),          icon: ShoppingCart },
    { name: 'المخزون الكلي',        value: `${(statsData?.totalStockPieces || 0).toLocaleString()} قطعة`, icon: Package },
    { name: 'إجمالي العملاء',       value: (statsData?.newCustomersCount || 0).toString(),          icon: Users },
  ]

  return (
    <div className="space-y-8" dir="rtl">

      {/* Welcome Banner */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-[2rem] p-8 flex items-center justify-between overflow-hidden relative"
        style={{ background: `linear-gradient(135deg, ${WOOD_DEEP} 0%, #2c1a08 100%)`, border: `1px solid ${ACCENT}30` }}
      >
        {/* Decorative wood grain lines */}
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 80px, rgba(176,137,85,0.3) 80px, rgba(176,137,85,0.3) 81px)',
        }} />
        <div className="relative z-10">
          <p className="text-sm font-bold mb-1" style={{ color: ACCENT_LIGHT, fontFamily: 'var(--font-tajawal)' }}>
            مرحباً بك مجدداً
          </p>
          <h1 className="text-3xl font-black mb-2" style={{ color: '#f5ede0', fontFamily: 'var(--font-cairo)' }}>
            أهلاً بك، {session?.user?.name || 'مدير النظام'} 👋
          </h1>
          <p className="text-sm font-bold" style={{ color: '#9a8170', fontFamily: 'var(--font-tajawal)' }}>
            لوحة تحكم فيينا للأثاث المكتبي — صلاحية {role}
          </p>
        </div>
        <div className="relative z-10 hidden md:flex h-16 w-16 rounded-2xl items-center justify-center" style={{ backgroundColor: `${ACCENT}25`, border: `1px solid ${ACCENT}40` }}>
          <TrendingUp size={32} style={{ color: ACCENT_LIGHT }} />
        </div>
      </motion.div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((stat, idx) => {
          const Icon = stat.icon
          return (
            <motion.div
              key={stat.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="p-6 rounded-[2rem] flex flex-col gap-4 hover:shadow-lg transition-all duration-300 group"
              style={{ backgroundColor: CARD_BG, border: `1px solid ${BORDER_COLOR}` }}
            >
              <div className="flex items-center justify-between">
                <div className="p-3 rounded-2xl transition-transform group-hover:scale-110" style={{ backgroundColor: `${ACCENT}12` }}>
                  <Icon size={24} style={{ color: ACCENT }} />
                </div>
                <ArrowUpRight size={18} style={{ color: ACCENT_LIGHT, opacity: 0.5 }} />
              </div>
              <div>
                <p className="text-xs font-bold mb-2 uppercase tracking-widest" style={{ color: '#9a8170', fontFamily: 'var(--font-tajawal)' }}>
                  {stat.name}
                </p>
                <p className="text-2xl font-black" style={{ color: TEXT_DARK, fontFamily: 'var(--font-cairo)' }}>
                  {stat.value}
                </p>
              </div>
              {/* Wood-tone accent bar */}
              <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: `${ACCENT}15` }}>
                <div className="h-full rounded-full w-2/5" style={{ background: `linear-gradient(to left, ${ACCENT}, ${ACCENT_LIGHT})` }} />
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Sales Chart Placeholder */}
        <div className="lg:col-span-2 rounded-[2.5rem] p-8 min-h-[380px] flex flex-col"
          style={{ backgroundColor: CARD_BG, border: `1px solid ${BORDER_COLOR}` }}>
          <h3 className="text-lg font-black mb-6 flex items-center gap-3" style={{ color: TEXT_DARK, fontFamily: 'var(--font-cairo)' }}>
            <div className="h-5 w-1.5 rounded-full" style={{ backgroundColor: ACCENT }} />
            مخطط المبيعات اللحظي
          </h3>
          <div className="flex-1 flex flex-col items-center justify-center rounded-[1.5rem] border-2 border-dashed"
            style={{ borderColor: `${ACCENT}20`, backgroundColor: `${ACCENT}05` }}>
            <TrendingUp size={48} style={{ color: `${ACCENT}40` }} className="mb-3" />
            <span className="text-sm font-bold italic" style={{ color: '#9a8170', fontFamily: 'var(--font-tajawal)' }}>
              الأداء البياني يتصاعد عند تسجيل الفواتير...
            </span>
          </div>
        </div>

        {/* Recent Invoices */}
        <div className="rounded-[2.5rem] p-8 min-h-[380px] flex flex-col"
          style={{ backgroundColor: CARD_BG, border: `1px solid ${BORDER_COLOR}` }}>
          <h3 className="text-lg font-black mb-6 flex items-center gap-3" style={{ color: TEXT_DARK, fontFamily: 'var(--font-cairo)' }}>
            <div className="h-5 w-1.5 rounded-full" style={{ backgroundColor: ACCENT }} />
            آخر الفواتير
          </h3>
          <div className="space-y-3 flex-1">
            {recentOrders.length === 0 ? (
              <div className="h-full flex items-center justify-center py-16 text-sm font-bold italic" style={{ color: '#9a8170', fontFamily: 'var(--font-tajawal)' }}>
                لا توجد فواتير مسجلة حالياً.
              </div>
            ) : (
              recentOrders.map((order) => (
                <div key={order._id}
                  className="flex items-center justify-between p-4 rounded-2xl transition-colors"
                  style={{ backgroundColor: `${ACCENT}08`, border: `1px solid ${ACCENT}15` }}
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl flex items-center justify-center shadow-sm"
                      style={{ backgroundColor: `${ACCENT}18`, color: ACCENT }}>
                      <Clock size={18} />
                    </div>
                    <div>
                      <p className="text-xs font-black" style={{ color: TEXT_DARK }}>{order.customer?.name || "عميل نقدي"}</p>
                      <p className="text-[10px] font-bold uppercase" style={{ color: '#9a8170' }}>{order.invoiceNumber}</p>
                    </div>
                  </div>
                  <div className="text-sm font-black" style={{ color: ACCENT }}>
                    {order.totalAmount.toLocaleString()} ج.م
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>
    </div>
  )
}
