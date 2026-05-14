'use client'

import React, { useState, useEffect } from 'react';
import { ShoppingCart, Package, ArrowRight, Eye, CheckCircle, FileText, Plus } from 'lucide-react';
import { getPurchaseInvoices } from '@/app/lib/actions/purchases';
import Link from 'next/link';
import PurchaseInvoiceModal from './PurchaseInvoiceModal';

export default function PurchasesCommandCenter() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchInvoices = () => {
    setLoading(true);
    getPurchaseInvoices().then(data => {
      setInvoices(data);
      setLoading(false);
    });
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  return (
    <div className="space-y-8 pb-20" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-[#001F3F] tracking-tight flex items-center gap-3">
             <div className="p-3 bg-[#FF9900]/10 text-[#FF9900] rounded-2xl">
                <ShoppingCart size={28} />
             </div>
             مركز المشتريات (Purchases)
          </h1>
          <p className="text-gray-500 font-bold mt-2">إدارة أوامر الشراء، الفواتير، وحركة البضائع من الموردين.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-[#FF9900] text-white px-8 py-3 rounded-2xl font-black shadow-lg shadow-[#FF9900]/20 hover:scale-[1.02] active:scale-95 transition-all w-fit"
        >
          <Plus size={20} />
          فاتورة مشتريات جديدة
        </button>
      </div>

      <div className="bg-white rounded-3xl p-8 border border-gray-100 shadow-sm">
        {loading ? (
          <div className="text-center py-12 text-gray-400 font-bold">جاري تحميل الفواتير...</div>
        ) : invoices.length === 0 ? (
          <div className="text-center py-12 text-gray-400 font-bold">لا توجد فواتير مشتريات حالياً</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b-2 border-gray-100 text-gray-400 text-xs uppercase tracking-wider">
                  <th className="p-4 font-black">رقم الفاتورة</th>
                  <th className="p-4 font-black">المورد</th>
                  <th className="p-4 font-black">القيمة</th>
                  <th className="p-4 font-black">المدفوع</th>
                  <th className="p-4 font-black">الحالة</th>
                  <th className="p-4 font-black">التاريخ</th>
                </tr>
              </thead>
              <tbody className="text-sm font-bold text-gray-700">
                {invoices.map(inv => {
                  // Legacy support: if status is undefined or completed, it's completed. Only explicit 'draft' is draft.
                  const isDraft = inv.status === 'draft';
                  return (
                  <tr key={inv._id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="p-4 text-indigo-700 font-black">{inv.invoiceNumber}</td>
                    <td className="p-4">{inv.supplier?.name || 'غير محدد'}</td>
                    <td className="p-4 text-red-600 font-black">{inv.totalAmount?.toLocaleString()} ج.م</td>
                    <td className="p-4 text-emerald-600">{inv.amountPaid?.toLocaleString() || 0} ج.م</td>
                    <td className="p-4">
                       <span className={`px-2 py-1 rounded-md text-xs whitespace-nowrap ${!isDraft ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                         {!isDraft ? 'مكتملة وموردة' : 'مسودة'}
                       </span>
                    </td>
                    <td className="p-4 text-gray-500 whitespace-nowrap">{new Date(inv.createdAt).toLocaleDateString('ar-EG')}</td>
                  </tr>
                )})}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PurchaseInvoiceModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchInvoices}
      />
    </div>
  );
}
