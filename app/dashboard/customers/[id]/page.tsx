'use client'

import React, { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ArrowRight, Users, TrendingDown, TrendingUp, Calendar, FileText, Download, Loader2 } from 'lucide-react'
import { getCustomerLedger } from '@/app/lib/actions/ledgers'

const fmt = (v: number) => (v || 0).toLocaleString('ar-EG', { minimumFractionDigits: 0 })

export default function CustomerLedgerPage() {
  const params = useParams()
  const router = useRouter()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (params.id) {
      getCustomerLedger(params.id as string).then(res => {
        if (res.success) {
          setData(res.data)
        }
        setLoading(false)
      })
    }
  }, [params.id])

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="animate-spin text-[#D4AF37]" size={48} />
        <p className="text-gray-400 font-bold italic">جاري جلب كشف الحساب...</p>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-gray-500">
        <Users size={64} className="opacity-20 mb-4" />
        <h2 className="text-2xl font-black">العميل غير موجود</h2>
        <button onClick={() => router.back()} className="text-blue-600 underline font-bold mt-2">العودة للقائمة</button>
      </div>
    )
  }

  const { customer, entries } = data
  const isDebit = customer.currentBalance > 0
  const isCredit = customer.currentBalance < 0

  return (
    <div className="max-w-7xl mx-auto space-y-6" dir="rtl">
      {/* ── Header ── */}
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <button 
            onClick={() => router.back()}
            className="h-12 w-12 rounded-2xl bg-gray-50 text-gray-400 flex items-center justify-center hover:bg-gray-100 hover:text-gray-800 transition-colors"
          >
            <ArrowRight size={24} />
          </button>
          
          <div>
            <div className="flex items-center gap-2 text-gray-400 mb-1">
              <Users size={16} />
              <span className="text-[10px] font-black uppercase tracking-widest">كشف حساب عميل</span>
            </div>
            <h1 className="text-3xl font-black text-gray-800">{customer.name}</h1>
            <p className="text-gray-500 text-sm mt-1">{customer.phone || 'بدون هاتف'} — {customer.pricingTier}</p>
          </div>
        </div>

        <div className={`px-8 py-5 rounded-[2rem] border flex items-center gap-6 shadow-sm
          ${isDebit ? 'bg-blue-50 border-blue-100' : isCredit ? 'bg-amber-50 border-amber-100' : 'bg-gray-50 border-gray-100'}
        `}>
          <div className={`h-14 w-14 rounded-2xl flex items-center justify-center 
            ${isDebit ? 'bg-blue-100 text-blue-600' : isCredit ? 'bg-amber-100 text-amber-600' : 'bg-gray-200 text-gray-600'}
          `}>
            {isDebit ? <TrendingUp size={28} /> : isCredit ? <TrendingDown size={28} /> : <FileText size={28} />}
          </div>
          <div>
            <p className="text-[10px] font-black uppercase opacity-50 mb-1">
              {isDebit ? 'الرصيد المدين (لنا عليه)' : isCredit ? 'الرصيد الدائن (له علينا / دفعة مقدمة)' : 'رصيد الحساب الحالي'}
            </p>
            <p suppressHydrationWarning className={`text-3xl font-black tracking-tighter 
              ${isDebit ? 'text-blue-600' : isCredit ? 'text-amber-600' : 'text-gray-600'}
            `}>
              {fmt(Math.abs(customer.currentBalance))} <span className="text-sm opacity-50">ج.م</span>
            </p>
          </div>
        </div>
      </div>

      {/* ── Ledger Table ── */}
      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
          <h2 className="text-lg font-black text-gray-800 flex items-center gap-2">
            <FileText size={20} className="text-gray-400" />
            حركة الحساب التفصيلية
          </h2>
          <button className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-600 rounded-xl text-sm font-bold hover:bg-gray-50 transition-colors">
            <Download size={16} /> طباعة الكشف
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="bg-gray-50 text-gray-500 text-xs font-black uppercase tracking-wider">
                <th className="px-6 py-4">التاريخ</th>
                <th className="px-6 py-4">البيان</th>
                <th className="px-6 py-4">رقم المرجع</th>
                <th className="px-6 py-4 text-blue-600">مدين (مبيعاتنا له)</th>
                <th className="px-6 py-4 text-amber-500">دائن (ما دفعه لنا)</th>
                <th className="px-6 py-4 bg-gray-100">الرصيد (التراكمي)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {entries.map((entry: any, i: number) => (
                <tr key={i} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 text-gray-500">
                      <Calendar size={14} className="opacity-50" />
                      <span className="font-bold">{entry.dateStr}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-bold text-gray-800">{entry.type}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{entry.description}</p>
                  </td>
                  <td className="px-6 py-4 font-mono text-gray-500 text-xs bg-gray-50/50 rounded-lg">{entry.reference}</td>
                  <td className="px-6 py-4 font-black text-blue-600">
                    {entry.debit > 0 ? fmt(entry.debit) : '-'}
                  </td>
                  <td className="px-6 py-4 font-black text-amber-500">
                    {entry.credit > 0 ? fmt(entry.credit) : '-'}
                  </td>
                  <td className="px-6 py-4 font-black bg-gray-50/50">
                    <span suppressHydrationWarning className={entry.balance > 0 ? 'text-blue-600' : entry.balance < 0 ? 'text-amber-500' : 'text-gray-500'}>
                      {fmt(Math.abs(entry.balance))} {entry.balance > 0 ? '(مدين لنا)' : entry.balance < 0 ? '(دائن له)' : ''}
                    </span>
                  </td>
                </tr>
              ))}
              
              {entries.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400 font-bold italic">
                    لا توجد حركات مالية مسجلة لهذا العميل حتى الآن
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
