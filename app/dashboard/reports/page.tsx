'use client'

import React, { useState, useEffect } from 'react'
import {
  TrendingUp, TrendingDown, BarChart3, Wallet, Package,
  Users, Building2, Loader2, Calculator, ChevronDown,
  ChevronUp, ArrowUpRight, ArrowDownRight, Shield,
  Banknote, Box, Receipt, Info
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { getDashboardStats } from '@/app/lib/actions/reports'
import { useSession } from 'next-auth/react'

// ── helpers ────────────────────────────────────────────────────────────
const fmt = (v: number) => (v || 0).toLocaleString('ar-EG', { numberingSystem: 'latn' })
const pct = (part: number, total: number) =>
  total === 0 ? 0 : Math.min(100, Math.max(0, (part / total) * 100))

const ICONS: Record<string, React.ElementType> = {
  wallet: Wallet, users: Users, package: Package,
  box: Box, building: Building2, receipt: Receipt,
}

// ── Expandable Balance Sheet Row ───────────────────────────────────────
function BalanceRow({
  label, value, total, color, icon, items = [], delay = 0
}: {
  label: string; value: number; total: number; color: string;
  icon: string; items?: { name: string; value: number }[]; delay?: number;
}) {
  const [open, setOpen] = useState(false)
  const Icon = ICONS[icon] || Package
  const ratio = pct(value, total)
  const hasItems = items.length > 0

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay }}
      className="rounded-2xl border border-gray-100 overflow-hidden bg-white"
    >
      <button
        type="button"
        onClick={() => hasItems && setOpen(o => !o)}
        className={`w-full flex items-center gap-4 px-6 py-5 text-right transition-colors ${hasItems ? 'hover:bg-gray-50 cursor-pointer' : 'cursor-default'}`}
      >
        {/* Icon */}
        <div className="h-11 w-11 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: color + '18', color }}>
          <Icon size={22} />
        </div>

        {/* Label + bar */}
        <div className="flex-1 min-w-0">
          <p className="font-black text-gray-800 text-sm mb-2 flex items-center gap-2">
            {label}
            {hasItems && (
              <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                {items.length} بند
              </span>
            )}
          </p>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${ratio}%` }}
              transition={{ duration: 1, ease: 'easeOut', delay: delay + 0.2 }}
              className="h-full rounded-full"
              style={{ backgroundColor: color }}
            />
          </div>
          <p className="text-[10px] font-bold text-gray-400 mt-1">{ratio.toFixed(1)}% من الإجمالي</p>
        </div>

        {/* Value + chevron */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="text-left">
            <p suppressHydrationWarning className="text-xl font-black text-gray-800 tracking-tighter">{fmt(value)}</p>
            <p className="text-[10px] font-bold text-gray-400 text-left">ج.م</p>
          </div>
          {hasItems && (
            <div className="h-7 w-7 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400">
              {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </div>
          )}
        </div>
      </button>

      {/* Expandable Details */}
      <AnimatePresence>
        {open && hasItems && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="border-t border-gray-100 bg-gray-50/50 px-6 py-4 space-y-2">
              {items.map((item, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-dashed border-gray-100 last:border-0">
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-2 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
                    <span className="text-sm font-bold text-gray-700">{item.name}</span>
                  </div>
                  <span suppressHydrationWarning className="font-black text-sm" style={{ color }}>
                    {fmt(item.value)} <span className="text-[10px] text-gray-400 font-bold">ج.م</span>
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────
export default function ReportsPage() {
  const { data: session } = useSession()
  const moduleManufacturing = (session?.user as any)?.moduleManufacturing ?? false
  const isSuperAdmin = (session?.user as any)?.role === 'Super_Admin'
  const showMfg = isSuperAdmin || moduleManufacturing

  const [stats, setStats] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [plOpen, setPlOpen] = useState(true)

  useEffect(() => {
    getDashboardStats().then(r => {
      if (r.success) setStats(r.data)
      setIsLoading(false)
    })
  }, [])

  if (isLoading) return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] gap-4">
      <Loader2 className="animate-spin text-[#D4AF37]" size={52} />
      <p className="text-gray-400 font-bold italic">جاري تجميع التقارير المالية وتحليل البيانات...</p>
    </div>
  )

  if (!stats) return null

  const salesRatio = pct(stats.totalExpenses + stats.cogs, stats.netSales)
  const profitRatio = 100 - salesRatio

  // Filter Assets for non-manufacturing
  let displayAssets = stats.assetsBreakdown;
  if (!showMfg) {
    displayAssets = displayAssets.filter((a: any) => a.label !== 'مخزون الخامات' && a.label !== 'مخزون المنتج التام');
    displayAssets.push({
      label: 'مخزون البضائع',
      value: stats.inventoryValuation.total,
      color: '#8b5cf6',
      icon: 'box',
      items: []
    });
  }

  return (
    <div className="flex flex-col gap-10 p-2 md:p-6" dir="rtl">

      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-gray-100 pb-8">
        <div>
          <div className="flex items-center gap-2 text-[#D4AF37] mb-2">
            <BarChart3 size={18} />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] italic">Intelligence & Reports</span>
          </div>
          <h1 className="text-4xl font-black text-gray-800 tracking-tight">التقارير التحليلية والمالية</h1>
          <p className="text-gray-500 font-bold italic mt-1 flex items-center gap-2 text-sm">
            إجمالي الإحصائيات حتى تاريخه —
            <span className="text-[#D4AF37]" suppressHydrationWarning>
              {new Date().toLocaleDateString('ar-EG', { dateStyle: 'long' })}
            </span>
          </p>
        </div>
        <div className={`bg-white px-8 py-4 rounded-[2rem] border shadow-sm flex items-center gap-4 ${stats.netProfit >= 0 ? 'border-emerald-100' : 'border-red-100'}`}>
          <div className={`h-14 w-14 rounded-2xl flex items-center justify-center ${stats.netProfit >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'}`}>
            {stats.netProfit >= 0 ? <TrendingUp size={28} /> : <TrendingDown size={28} />}
          </div>
          <div>
            <p className="text-[10px] font-black text-gray-400 uppercase">صافي الربح الحقيقي</p>
            <p suppressHydrationWarning className={`text-2xl font-black ${stats.netProfit >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
              {fmt(stats.netProfit)} <span className="text-xs opacity-50">ج.م</span>
            </p>
          </div>
        </div>
      </div>

      {/* ── KPI Strip ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'صافي المبيعات', value: stats.netSales, color: 'text-blue-600', bg: 'bg-blue-50', Icon: ArrowUpRight },
          { label: 'رصيد الخزينة', value: stats.treasuryBalance, color: 'text-emerald-600', bg: 'bg-emerald-50', Icon: Wallet },
          { label: 'قيمة المخزون', value: stats.inventoryValuation.total, color: 'text-amber-600', bg: 'bg-amber-50', Icon: Package },
          { label: 'إجمالي المصروفات', value: stats.totalExpenses, color: 'text-red-500', bg: 'bg-red-50', Icon: ArrowDownRight },
        ].map((k, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm hover:shadow-md transition-all">
            <div className={`h-11 w-11 rounded-xl ${k.bg} ${k.color} flex items-center justify-center mb-4`}>
              <k.Icon size={22} />
            </div>
            <p className="text-xs font-black text-gray-400 uppercase mb-1">{k.label}</p>
            <p suppressHydrationWarning className={`text-2xl font-black ${k.color}`}>
              {fmt(k.value)} <span className="text-[10px] opacity-50">ج.م</span>
            </p>
          </motion.div>
        ))}
      </div>

      {/* ── Balance Sheet ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">

        {/* ASSETS */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                <TrendingUp size={22} />
              </div>
              <div>
                <h2 className="text-xl font-black text-gray-800">إجمالي الأصول</h2>
                <p className="text-[10px] font-bold text-gray-400 uppercase italic">Total Assets</p>
              </div>
            </div>
            <div className="text-left">
              <p suppressHydrationWarning className="text-3xl font-black text-emerald-600 tracking-tighter">{fmt(stats.totalAssets)}</p>
              <p className="text-xs font-bold text-gray-400 text-left">ج.م</p>
            </div>
          </div>

          <div className="space-y-3">
            {displayAssets.map((row: any, i: number) => (
              <BalanceRow key={i} {...row} total={stats.totalAssets} delay={i * 0.07} />
            ))}
          </div>

          {/* Assets total bar */}
          <div className="bg-emerald-50 border border-emerald-100 rounded-2xl px-6 py-4 flex items-center justify-between">
            <span className="text-xs font-black text-emerald-700 uppercase tracking-widest">مجموع الأصول</span>
            <span suppressHydrationWarning className="text-xl font-black text-emerald-700">{fmt(stats.totalAssets)} ج.م</span>
          </div>
        </div>

        {/* LIABILITIES + EQUITY */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-red-50 text-red-500 rounded-xl flex items-center justify-center">
                <TrendingDown size={22} />
              </div>
              <div>
                <h2 className="text-xl font-black text-gray-800">إجمالي الالتزامات</h2>
                <p className="text-[10px] font-bold text-gray-400 uppercase italic">Total Liabilities</p>
              </div>
            </div>
            <div className="text-left">
              <p suppressHydrationWarning className="text-3xl font-black text-red-500 tracking-tighter">{fmt(stats.totalLiabilities)}</p>
              <p className="text-xs font-bold text-gray-400 text-left">ج.م</p>
            </div>
          </div>

          <div className="space-y-3">
            {stats.liabilitiesBreakdown.map((row: any, i: number) => (
              <BalanceRow key={i} {...row} total={Math.max(stats.totalLiabilities, 1)} delay={i * 0.07} />
            ))}
          </div>

          {/* Liabilities total */}
          <div className="bg-red-50 border border-red-100 rounded-2xl px-6 py-4 flex items-center justify-between">
            <span className="text-xs font-black text-red-600 uppercase tracking-widest">مجموع الالتزامات</span>
            <span suppressHydrationWarning className="text-xl font-black text-red-600">{fmt(stats.totalLiabilities)} ج.م</span>
          </div>

          {/* Equity Banner */}
          <div className="bg-[#1D1D1F] text-white rounded-[2rem] p-8 shadow-xl relative overflow-hidden">
            <div className="absolute -top-8 -left-8 h-28 w-28 bg-white/5 rounded-full blur-2xl" />
            <div className="flex items-center gap-4 mb-4">
              <div className="h-12 w-12 bg-[#D4AF37]/20 rounded-xl flex items-center justify-center text-[#D4AF37]">
                <Shield size={24} />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-white/40 mb-0.5">حقوق الملكية الصافية</p>
                <p className="font-black text-lg text-white">Net Equity (Assets − Liabilities)</p>
              </div>
            </div>
            <p suppressHydrationWarning className={`text-4xl font-black tracking-tighter ${stats.equity >= 0 ? 'text-[#D4AF37]' : 'text-red-400'}`}>
              {fmt(stats.equity)} <span className="text-sm opacity-50">ج.م</span>
            </p>
            <div className="flex items-center gap-2 mt-3">
              <div className={`h-2 w-2 rounded-full ${stats.equity >= 0 ? 'bg-emerald-400' : 'bg-red-400'} animate-pulse`} />
              <p className="text-[10px] font-black uppercase text-white/50">
                {stats.equity >= 0 ? 'المنشأة في وضع مالي إيجابي ✓' : 'الالتزامات تتجاوز الأصول — يتطلب مراجعة'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Income Statement (P&L) ── */}
      <div className="bg-white rounded-[3rem] p-10 shadow-sm border border-gray-100">
        <button
          type="button"
          onClick={() => setPlOpen(o => !o)}
          className="w-full flex items-center justify-between mb-2"
        >
          <h2 className="text-2xl font-black text-gray-800 flex items-center gap-3">
            <Calculator className="text-emerald-600" size={26} />
            قائمة الدخل (Profit & Loss)
          </h2>
          <div className="flex items-center gap-3">
            <span className="bg-gray-100 text-gray-400 px-4 py-1.5 rounded-full text-[10px] font-black uppercase">Income Statement</span>
            {plOpen ? <ChevronUp size={20} className="text-gray-400" /> : <ChevronDown size={20} className="text-gray-400" />}
          </div>
        </button>

        <AnimatePresence>
          {plOpen && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="space-y-4 pt-8">
                {/* Revenue */}
                <div className="flex items-center justify-between p-4 rounded-2xl bg-blue-50/50 border border-blue-100">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center"><TrendingUp size={20} /></div>
                    <span className="font-bold text-gray-700">صافي إيرادات المبيعات</span>
                  </div>
                  <span suppressHydrationWarning className="text-xl font-black text-blue-600">{fmt(stats.netSales)}</span>
                </div>

                {/* COGS (Material) */}
                <div className="flex items-center justify-between p-4 rounded-2xl border border-dashed border-red-100 bg-red-50/30">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-red-50 text-red-500 rounded-xl flex items-center justify-center"><TrendingDown size={20} /></div>
                    <span className="font-bold text-gray-700">تكلفة البضاعة المباعة {showMfg && '(خامات مباشرة)'}</span>
                  </div>
                  <span suppressHydrationWarning className="text-xl font-black text-red-500">({fmt(stats.cogsMaterial)})</span>
                </div>

                {/* COGS (Overhead) */}
                {showMfg && stats.cogsOverhead > 0 && (
                  <div className="flex items-center justify-between p-4 rounded-2xl border border-dashed border-orange-100 bg-orange-50/30">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-orange-50 text-orange-500 rounded-xl flex items-center justify-center"><TrendingDown size={20} /></div>
                      <span className="font-bold text-gray-700">التكاليف الصناعية غير المباشرة (Overheads)</span>
                    </div>
                    <span suppressHydrationWarning className="text-xl font-black text-orange-500">({fmt(stats.cogsOverhead)})</span>
                  </div>
                )}

                {/* Gross Profit */}
                <div className="flex items-center justify-between px-6 py-3 rounded-2xl bg-emerald-50 border border-emerald-100">
                  <span className="text-sm font-black text-emerald-700 uppercase italic tracking-widest">إجمالي الربح التشغيلي (Gross Profit)</span>
                  <span suppressHydrationWarning className="text-2xl font-black text-emerald-700">{fmt(stats.grossProfit)}</span>
                </div>

                {/* Expenses by category */}
                <div className="border border-dashed border-amber-100 rounded-2xl overflow-hidden">
                  <div className="flex items-center justify-between p-4 bg-amber-50/50">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center"><Receipt size={20} /></div>
                      <span className="font-bold text-gray-700">إجمالي المصروفات التشغيلية</span>
                    </div>
                    <span suppressHydrationWarning className="text-xl font-black text-amber-600">({fmt(stats.totalExpenses)})</span>
                  </div>
                  {stats.expenseByCat.length > 0 && (
                    <div className="bg-white px-6 py-3 space-y-2">
                      {stats.expenseByCat.map((e: any, i: number) => (
                        <div key={i} className="flex items-center justify-between text-sm py-1.5 border-b border-dashed border-gray-100 last:border-0">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                            <span className="font-bold text-gray-600">{e._id || 'أخرى'}</span>
                          </div>
                          <span suppressHydrationWarning className="font-black text-gray-800">{fmt(e.total)} ج.م</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Spoilage */}
                {stats.totalAbnormalLoss > 0 && (
                  <div className="flex items-center justify-between p-4 rounded-2xl border border-dashed border-red-200 bg-red-50/20">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-red-50 text-red-400 rounded-xl flex items-center justify-center"><Info size={20} /></div>
                      <span className="font-bold text-gray-700">خسائر التالف (Abnormal Spoilage)</span>
                    </div>
                    <span suppressHydrationWarning className="text-xl font-black text-red-400">({fmt(stats.totalAbnormalLoss)})</span>
                  </div>
                )}

                {/* Profitability bar */}
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-2 text-xs font-black text-gray-400">
                    <span>هامش الربح الصافي</span>
                    <span suppressHydrationWarning className={profitRatio >= 0 ? 'text-emerald-600' : 'text-red-500'}>
                      {profitRatio.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${Math.max(0, profitRatio)}%` }}
                      transition={{ duration: 1.5, ease: 'easeOut' }}
                      className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-emerald-400" />
                  </div>
                </div>

                {/* Net Profit Final */}
                <div className="bg-[#1D1D1F] text-[#D4AF37] px-8 py-7 rounded-[2rem] flex items-center justify-between shadow-xl shadow-black/10 mt-4">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest opacity-40 mb-1">صافي الربح الحقيقي للهيكل المالي</p>
                    <p className="text-xl font-black">Net Profit (Final)</p>
                  </div>
                  <div className="text-left">
                    <p suppressHydrationWarning className={`text-4xl font-black tracking-tighter ${stats.netProfit >= 0 ? 'text-[#D4AF37]' : 'text-red-400'}`}>
                      {fmt(stats.netProfit)}
                    </p>
                    <p className="text-[10px] opacity-40 text-left">ج.م</p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Top Debtors & Creditors ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Top Debtors */}
        <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100">
          <h3 className="text-lg font-black text-gray-800 mb-6 flex items-center gap-2">
            <Users className="text-blue-600" size={20} /> أكبر المديونيات (لنا عليهم)
          </h3>
          <div className="space-y-3">
            {stats.topDebtors.length === 0
              ? <p className="text-center text-xs text-gray-400 font-bold italic py-6">لا توجد مديونيات عملاء حالية ✓</p>
              : stats.topDebtors.map((d: any, i: number) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-blue-50/50 hover:bg-blue-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 bg-white rounded-lg flex items-center justify-center text-blue-600 font-black text-xs shadow-sm">{i + 1}</div>
                    <span className="text-sm font-bold text-gray-700">{d.name}</span>
                  </div>
                  <span suppressHydrationWarning className="font-black text-blue-600 text-sm">{fmt(d.currentBalance)} ج.م</span>
                </div>
              ))}
          </div>
        </div>

        {/* Top Creditors */}
        <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-gray-100">
          <h3 className="text-lg font-black text-gray-800 mb-6 flex items-center gap-2">
            <Building2 className="text-red-500" size={20} /> أكبر مستحقات الموردين (علينا لهم)
          </h3>
          <div className="space-y-3">
            {stats.topCreditors.length === 0
              ? <p className="text-center text-xs text-emerald-600 font-bold italic py-6">جميع مديونيات الموردين مسددة ✓</p>
              : stats.topCreditors.map((c: any, i: number) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-red-50/50 hover:bg-red-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 bg-white rounded-lg flex items-center justify-center text-red-500 font-black text-xs shadow-sm">{i + 1}</div>
                    <span className="text-sm font-bold text-gray-700">{c.name}</span>
                  </div>
                  <span suppressHydrationWarning className="font-black text-red-500 text-sm">{fmt(c.currentBalance)} ج.م</span>
                </div>
              ))}
          </div>
        </div>
      </div>

    </div>
  )
}
