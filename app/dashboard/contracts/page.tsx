import { connectToDatabase } from '@/app/lib/mongodb';
import SpecialContract from '@/models/SpecialContract';
import Link from 'next/link';
import { Plus, CheckCircle, FileText, Factory, Clock, Trash } from 'lucide-react';
import { getContracts } from '@/app/lib/actions/contracts';

export default async function ContractsPage() {
  const contracts = await getContracts();

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft': return <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-xs font-bold">تسعير (مسودة)</span>;
      case 'approved': return <span className="px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs font-bold">معتمد (جاري التوريد)</span>;
      case 'in_production': return <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-bold">جاري التصنيع</span>;
      case 'completed': return <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold">جاهز للتسليم</span>;
      case 'delivered': return <span className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold">تم التسليم</span>;
      case 'cancelled': return <span className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold">ملغي</span>;
      default: return <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-xs font-bold">{status}</span>;
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex justify-between items-center bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
        <div>
          <h1 className="text-2xl font-black text-gray-800 tracking-tight flex items-center gap-3">
            <Factory className="text-[#FF9900]" /> الطلبيات الخاصة والتعاقدات
          </h1>
          <p className="text-sm font-bold text-gray-400 mt-1">إدارة تعاقدات العملاء للطلبيات التي تتطلب تصنيع خاص</p>
        </div>
        <Link href="/dashboard/contracts/create" className="bg-[#001F3F] text-white px-6 py-3 rounded-2xl font-black text-sm hover:bg-[#00152b] transition-all flex items-center gap-2 shadow-lg hover:shadow-xl hover:-translate-y-0.5">
          <Plus size={18} />
          تسجيل تعاقد جديد
        </Link>
      </div>

      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <table className="w-full text-right">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="p-4 text-xs font-black text-gray-500 uppercase tracking-wider">رقم العقد</th>
              <th className="p-4 text-xs font-black text-gray-500 uppercase tracking-wider">العميل / الوصف</th>
              <th className="p-4 text-xs font-black text-gray-500 uppercase tracking-wider">تاريخ التسليم</th>
              <th className="p-4 text-xs font-black text-gray-500 uppercase tracking-wider">الماليات</th>
              <th className="p-4 text-xs font-black text-gray-500 uppercase tracking-wider text-center">الحالة</th>
              <th className="p-4 text-xs font-black text-gray-500 uppercase tracking-wider text-center">الإجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {contracts.map((contract: any) => (
              <tr key={contract._id} className="hover:bg-gray-50/50 transition-colors group">
                <td className="p-4">
                  <div className="font-black text-sm text-[#001F3F]">{contract.contractNumber}</div>
                  <div className="text-[10px] text-gray-400 font-bold">{new Date(contract.createdAt).toLocaleDateString('en-GB')}</div>
                </td>
                <td className="p-4">
                  <div className="font-black text-sm text-gray-800">{contract.customerId?.name || 'عميل محذوف'}</div>
                  <div className="text-[11px] text-gray-500 font-bold max-w-[200px] truncate">{contract.title || contract.items?.map((i:any)=>i.productName).join(' + ')}</div>
                </td>
                <td className="p-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-gray-600">
                    <Clock size={14} className={new Date(contract.deliveryDate) < new Date() ? 'text-red-500' : 'text-gray-400'} />
                    {contract.deliveryDate ? new Date(contract.deliveryDate).toLocaleDateString('ar-EG') : 'غير محدد'}
                  </div>
                </td>
                <td className="p-4">
                  <div className="font-black text-sm text-emerald-600">{contract.financials.totalAmount.toLocaleString()} ج.م</div>
                  <div className="text-[10px] text-gray-500 font-bold">الدفعة المقدمة: {contract.financials.downPayment.toLocaleString()} ج.م</div>
                </td>
                <td className="p-4 text-center">
                  {getStatusBadge(contract.status)}
                </td>
                <td className="p-4 text-center">
                  <Link href={`/dashboard/contracts/${contract._id}`} className="text-xs font-black text-blue-600 hover:text-blue-800 underline underline-offset-4">
                    عرض التفاصيل
                  </Link>
                </td>
              </tr>
            ))}
            {contracts.length === 0 && (
              <tr>
                <td colSpan={6} className="p-12 text-center text-gray-400 font-bold">لا توجد تعاقدات مسجلة</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
