'use client'

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getContractById, approveContract, generateProcurementDraft, deleteContract, deliverSpecialContract } from '@/app/lib/actions/contracts';
import { convertDraftPurchaseInvoice } from '@/app/lib/actions/purchases';
import { getSuppliers } from '@/app/lib/actions/suppliers';
import { FileText, CheckCircle, Package, Factory, AlertCircle, Loader2, ArrowRight, AlertTriangle, Printer, Trash, Check } from 'lucide-react';
import { toast } from 'react-hot-toast';

function ConfirmModal({ title, message, onConfirm, onCancel }: { title: string; message: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center space-y-5">
        <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto">
          <AlertTriangle className="text-yellow-500" size={32} />
        </div>
        <h3 className="text-lg font-black text-gray-800">{title}</h3>
        <p className="text-sm font-bold text-gray-500">{message}</p>
        <div className="flex gap-3 pt-2">
          <button onClick={onCancel} className="flex-1 py-3 bg-gray-100 text-gray-600 rounded-xl font-bold hover:bg-gray-200">إلغاء</button>
          <button onClick={onConfirm} className="flex-[2] py-3 bg-[#FF9900] text-[#001F3F] rounded-xl font-black hover:bg-[#e68a00]">تأكيد</button>
        </div>
      </div>
    </div>
  );
}

export default function ContractDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const [contract, setContract] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionPending, setActionPending] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);
  
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [showPOModal, setShowPOModal] = useState(false);
  const [poForm, setPoForm] = useState({ supplierId: '', amountPaid: 0, paymentMethod: 'Cash' as any, dueDate: '' });

  const fetchData = () => {
    getContractById(params.id as string).then(data => {
      setContract(data);
      setLoading(false);
    });
  }

  useEffect(() => {
    fetchData();
    getSuppliers().then(setSuppliers);
  }, [params.id]);

  const handleDeliver = async () => {
    if (!confirm('تأكيد تسليم الطلبية للعميل؟ سيتم سحب المنتجات من رصيد الإنتاج وتسجيل فاتورة مبيعات وتحديث حساب العميل.')) return;
    setActionPending(true);
    const result = await deliverSpecialContract(contract._id);
    setActionPending(false);
    if (result.success) {
      toast.success(`✅ تم التسليم بنجاح! رقم فاتورة المبيعات: ${(result as any).invoiceNumber}`);
      fetchData();
    } else {
      toast.error(result.error || 'حدث خطأ أثناء التسليم');
    }
  };

  if (loading) return <div className="p-12 text-center text-gray-500 font-bold"><Loader2 className="animate-spin inline-block mr-2" /> جاري تحميل تفاصيل العقد...</div>;
  if (!contract) return <div className="p-12 text-center text-red-500 font-bold">العقد غير موجود</div>;

  const handleApprove = () => {
    setConfirmModal({
      title: 'اعتماد العقد',
      message: `سيتم تسجيل دفعة مقدمة ${contract.financials.downPayment.toLocaleString()} ج.م في الخزينة وحساب العميل. تأكيد؟`,
      onConfirm: async () => {
        setConfirmModal(null);
        setActionPending(true);
        const res = await approveContract(contract._id);
        if (res.success) {
          toast.success('تم الاعتماد وتحصيل الدفعة بنجاح');
          router.refresh();
          getContractById(params.id as string).then(setContract);
        } else {
          toast.error(res.error || 'حدث خطأ');
        }
        setActionPending(false);
      }
    });
  };

  const handleProcurement = () => {
    setConfirmModal({
      title: 'إصدار أمر توريد',
      message: 'سيتم تحليل الروشتة ومقارنتها بالمخزون وإصدار أمر توريد مسودة بالنواقص فقط. تأكيد؟',
      onConfirm: async () => {
        setConfirmModal(null);
        setActionPending(true);
        const res = await generateProcurementDraft(contract._id);
        if (res.success) {
          toast.success(res.message);
          router.refresh();
          getContractById(params.id as string).then(setContract);
        } else {
          toast.error(res.error || 'حدث خطأ');
        }
        setActionPending(false);
      }
    });
  };

  const handleConvertPO = async () => {
    if (!poForm.supplierId) return toast.error('يجب اختيار المورد');
    setActionPending(true);
    const poId = contract.purchaseOrderId?._id || contract.purchaseOrderId;
    const res = await convertDraftPurchaseInvoice(poId, poForm);
    if (res.success) {
      toast.success('تم تحويل أمر التوريد لفاتورة فعلية وتم توليد أوامر التشغيل!');
      setShowPOModal(false);
      router.refresh();
      getContractById(params.id as string).then(setContract);
    } else {
      toast.error(res.error || 'حدث خطأ');
    }
    setActionPending(false);
  };

  const handleDelete = () => {
    setConfirmModal({
      title: 'حذف التعاقد',
      message: 'هل أنت متأكد من حذف هذه المسودة نهائياً؟ لا يمكن التراجع عن هذا الإجراء.',
      onConfirm: async () => {
        setConfirmModal(null);
        setActionPending(true);
        const res = await deleteContract(contract._id);
        if (res.success) {
          toast.success('تم حذف التعاقد بنجاح');
          router.push('/dashboard/contracts');
        } else {
          toast.error(res.error || 'حدث خطأ');
        }
        setActionPending(false);
      }
    });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6" dir="rtl">

      {/* Print Styles */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          body * { visibility: hidden; }
          #print-area, #print-area * { visibility: visible; }
          #print-area { position: absolute; left: 0; top: 0; width: 100%; }
          .print-hidden { display: none !important; }
        }
      `}} />

      {/* Confirm Modal */}
      {confirmModal && (
        <ConfirmModal
          title={confirmModal.title}
          message={confirmModal.message}
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal(null)}
        />
      )}
      
      {/* Draft PO Conversion Modal */}
      {showPOModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-6">
            <h3 className="text-xl font-black text-[#001F3F]">تحويل أمر التوريد لفاتورة مشتريات</h3>
            <p className="text-sm font-bold text-gray-500">إتمام المعاملة المالية مع المورد لضمان توفير خامات الطلبية.</p>
            
            {contract.purchaseOrderId && typeof contract.purchaseOrderId === 'object' && (
              <div className="bg-blue-50/50 border border-blue-100 p-4 rounded-xl text-sm">
                <div className="font-black text-[#001F3F] mb-3 flex justify-between items-center border-b border-blue-100 pb-2">
                  <span>إجمالي تكلفة النواقص المطلوبة:</span>
                  <span className="text-xl text-[#FF9900]">{contract.purchaseOrderId.totalAmount?.toLocaleString()} ج.م</span>
                </div>
                <div className="text-xs text-gray-600 max-h-32 overflow-y-auto space-y-2 pr-1">
                   {contract.purchaseOrderId.items?.map((it:any, i:number) => (
                     <div key={i} className="flex justify-between items-center bg-white p-2 rounded-lg border border-gray-100 shadow-sm">
                       <span className="font-bold text-gray-800">{it.itemId?.name || 'مادة خام'}</span>
                       <span className="font-bold text-blue-700 dir-ltr">
                         {Number(it.qty).toFixed(2)} {it.itemId?.unit || 'وحدة'} <span className="text-gray-400 mx-1">×</span> {Number(it.price).toLocaleString()} ج.م
                       </span>
                     </div>
                   ))}
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-gray-500">المورد</label>
                <select value={poForm.supplierId} onChange={e=>setPoForm({...poForm, supplierId: e.target.value})} className="w-full bg-gray-50 border-none rounded-xl p-3 font-bold outline-none focus:ring-2 focus:ring-[#FF9900]">
                  <option value="">اختر المورد...</option>
                  {suppliers.map(s => <option key={s._id} value={s._id}>{s.name} (الرصيد: {s.currentBalance})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500">المبلغ المدفوع (مقدم)</label>
                  <input type="number" value={poForm.amountPaid} onChange={e=>setPoForm({...poForm, amountPaid: Number(e.target.value)})} className="w-full bg-gray-50 border-none rounded-xl p-3 font-bold outline-none focus:ring-2 focus:ring-[#FF9900]" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500">طريقة الدفع</label>
                  <select value={poForm.paymentMethod} onChange={e=>setPoForm({...poForm, paymentMethod: e.target.value as any})} className="w-full bg-gray-50 border-none rounded-xl p-3 font-bold outline-none focus:ring-2 focus:ring-[#FF9900]">
                    <option value="Cash">نقدي (خزينة)</option>
                    <option value="Transfer">تحويل بنكي</option>
                    <option value="Credit">آجل</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <button onClick={()=>setShowPOModal(false)} className="flex-1 px-4 py-3 bg-gray-100 text-gray-600 rounded-xl font-bold hover:bg-gray-200">إلغاء</button>
              <button onClick={handleConvertPO} disabled={actionPending} className="flex-[2] px-4 py-3 bg-[#FF9900] text-[#001F3F] rounded-xl font-black hover:bg-[#e68a00] flex justify-center items-center">
                {actionPending ? <Loader2 className="animate-spin" size={18}/> : 'اعتماد الفاتورة وبدء التشغيل'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div id="print-area" className="space-y-6">
        
      {/* Document Header for Print */}
      <div className="hidden print:block text-center mb-8 border-b-2 border-gray-800 pb-4">
        <h1 className="text-3xl font-black text-gray-900">مصنع أوركا للأثاث</h1>
        <h2 className="text-xl font-bold text-gray-800 mt-2">تعاقد طلبية خاصة (تصنيع وتوريد)</h2>
        <div className="flex justify-between items-center mt-6 text-sm font-bold text-gray-600">
           <p>رقم العقد: {contract.contractNumber}</p>
           <p>تاريخ التعاقد: {new Date(contract.createdAt).toLocaleDateString('ar-EG')}</p>
           {contract.deliveryDate && <p>تاريخ التسليم المتوقع: {new Date(contract.deliveryDate).toLocaleDateString('ar-EG')}</p>}
        </div>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex justify-between items-start">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-black text-[#001F3F] tracking-tight print:text-xl print:text-gray-900">{contract.contractNumber}</h1>
            <span className={`print-hidden px-3 py-1 rounded-full text-xs font-bold ${
              contract.status === 'draft' ? 'bg-gray-100 text-gray-700' :
              contract.status === 'approved' ? 'bg-yellow-100 text-yellow-700' :
              contract.status === 'in_production' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
            }`}>
              {contract.status === 'draft' ? 'مسودة - انتظار اعتماد' : 
               contract.status === 'approved' ? 'معتمد - جاري التوريد' : 
               contract.status === 'in_production' ? 'جاري التصنيع' : contract.status}
            </span>
          </div>
          <h2 className="text-lg font-bold text-gray-800">السيد/ {contract.customerId?.name}</h2>
          {contract.title && <p className="text-sm font-bold text-gray-400 mt-1">{contract.title}</p>}
        </div>
        <div className="flex flex-col items-end gap-2">
          {/* Action Buttons */}
          <div className="flex gap-2 print-hidden">
             <button onClick={()=>window.print()} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 flex items-center gap-2">
               <Printer size={16} /> طباعة
             </button>
             {contract.status === 'draft' && (
               <button onClick={handleDelete} className="px-4 py-2 bg-red-50 text-red-600 rounded-xl font-bold hover:bg-red-100 flex items-center gap-2">
                 <Trash size={16} /> حذف
               </button>
             )}
          </div>
          
          <div className="text-left bg-gray-50 p-4 rounded-2xl border border-gray-100 print:bg-transparent print:border-none print:p-0 mt-2">
            <div className="text-xs font-bold text-gray-400">قيمة التعاقد الإجمالية</div>
            <div className="text-2xl font-black text-[#001F3F]">{contract.financials.totalAmount.toLocaleString()} ج.م</div>
            <div className="text-[10px] font-bold text-gray-500 mt-1 flex justify-between print-hidden">
              <span>مُقدم: {contract.financials.downPayment.toLocaleString()}</span>
              <span>متبقي: {contract.financials.remainingAmount.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Control Panel Workflow - Hidden in Print */}
      <div className="bg-[#001F3F] p-8 rounded-3xl text-white shadow-xl relative overflow-hidden print-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#FF9900] to-transparent"></div>
        <h3 className="text-lg font-black text-[#FF9900] mb-6 flex items-center gap-2">
          <AlertCircle size={20} /> مسار العمل (Workflow Controls)
        </h3>

        <div className="grid grid-cols-3 gap-6">
          {/* Step 1: Approval */}
          <div className={`p-6 rounded-2xl border ${contract.status === 'draft' ? 'bg-white/10 border-[#FF9900]' : 'bg-white/5 border-white/10'} transition-all`}>
            <CheckCircle className={`mb-3 ${contract.status !== 'draft' ? 'text-green-400' : 'text-[#FF9900]'}`} size={28} />
            <h4 className="font-bold text-lg mb-2">1. الاعتماد والماليات</h4>
            <p className="text-xs text-gray-300 font-bold mb-4">اعتماد التعاقد وتسجيل الدفعة المقدمة في الخزنة كإيراد.</p>
            {contract.status === 'draft' ? (
              <button onClick={handleApprove} disabled={actionPending} className="w-full py-2 bg-[#FF9900] text-[#001F3F] font-black rounded-xl hover:bg-[#e68a00] flex items-center justify-center gap-2">
                {actionPending ? <Loader2 size={16} className="animate-spin" /> : 'اعتماد العقد'}
              </button>
            ) : (
              <div className="text-green-400 font-bold text-sm flex items-center gap-1"><CheckCircle size={16}/> تم الاعتماد</div>
            )}
          </div>

          {/* Step 2: Procurement */}
          <div className={`p-6 rounded-2xl border ${contract.status === 'approved' ? 'bg-white/10 border-[#FF9900]' : 'bg-white/5 border-white/10'} transition-all`}>
            <Package className={`mb-3 ${contract.status === 'in_production' || contract.status === 'completed' ? 'text-green-400' : contract.status === 'approved' ? 'text-[#FF9900]' : 'text-gray-500'}`} size={28} />
            <h4 className="font-bold text-lg mb-2">2. حصر النواقص والتوريد</h4>
            <p className="text-xs text-gray-300 font-bold mb-4">تحليل الروشتة وإصدار أمر توريد مسودة في المشتريات.</p>
            {contract.status === 'approved' && !contract.purchaseOrderId ? (
              <button onClick={handleProcurement} disabled={actionPending} className="w-full py-2 bg-[#FF9900] text-[#001F3F] font-black rounded-xl hover:bg-[#e68a00] flex items-center justify-center gap-2">
                {actionPending ? <Loader2 size={16} className="animate-spin" /> : 'إصدار أمر توريد للنواقص'}
              </button>
            ) : contract.status === 'approved' && contract.purchaseOrderId ? (
              <div className="space-y-2">
                 <div className="text-yellow-400 font-bold text-xs">تم إصدار أمر توريد مسودة</div>
                 <button onClick={()=>setShowPOModal(true)} className="w-full text-center text-xs font-black bg-white text-[#001F3F] p-2 rounded-xl hover:bg-gray-100 flex items-center justify-center gap-2">
                    تحويل الفاتورة للمورد <ArrowRight size={14} className="rotate-180" />
                 </button>
              </div>
            ) : contract.status === 'in_production' || contract.status === 'completed' ? (
               <div className="text-green-400 font-bold text-sm flex items-center gap-1"><CheckCircle size={16}/> الخامات مكتملة والفاتورة معتمدة</div>
            ) : (
              <div className="text-gray-500 font-bold text-sm">في انتظار الاعتماد</div>
            )}
          </div>

          {/* Step 3: Production */}
          <div className={`p-6 rounded-2xl border ${contract.status === 'in_production' ? 'bg-white/10 border-[#FF9900]' : 'bg-white/5 border-white/10'} transition-all`}>
            <Factory className={`mb-3 ${contract.status === 'completed' ? 'text-green-400' : contract.status === 'in_production' ? 'text-[#FF9900]' : 'text-gray-500'}`} size={28} />
            <h4 className="font-bold text-lg mb-2">3. التصنيع الأوتوماتيكي</h4>
            <p className="text-xs text-gray-300 font-bold mb-4">يتم توليد أوامر التشغيل تلقائياً بمجرد اكتمال توريد النواقص.</p>
            {contract.workOrderIds && contract.workOrderIds.length > 0 ? (
               <div className="space-y-2">
                 <div className="text-green-400 font-bold text-sm flex items-center gap-1"><CheckCircle size={16}/> تم توليد أوامر التشغيل</div>
                 <a href="/dashboard/manufacturing" className="block text-center text-[10px] bg-white/10 p-2 rounded hover:bg-white/20">متابعة في قسم التصنيع</a>
               </div>
            ) : contract.status === 'in_production' && (!contract.workOrderIds || contract.workOrderIds.length === 0) ? (
               <div className="text-yellow-400 font-bold text-sm">جاري التوليد...</div>
            ) : (
              <div className="text-gray-500 font-bold text-sm">في انتظار استلام الخامات</div>
            )}
          </div>
        </div>

        {/* Grand Finale: Delivery */}
        {contract.status === 'in_production' && contract.workOrderIds?.every((wo: any) => wo.status === 'completed') && (
          <div className="mt-6 p-6 rounded-2xl bg-gradient-to-l from-green-500/20 to-transparent border border-green-500/30 flex items-center justify-between">
            <div>
              <h4 className="font-black text-xl text-green-400 mb-1 flex items-center gap-2">
                <CheckCircle size={24} /> جميع أوامر التشغيل مكتملة!
              </h4>
              <p className="text-sm font-bold text-gray-300">
                المنتجات جاهزة في رصيد الإنتاج. اضغط لتسليم الطلبية وإنشاء فاتورة مبيعات للعميل.
              </p>
            </div>
            <button 
              onClick={handleDeliver} 
              disabled={actionPending} 
              className="px-8 py-4 bg-green-500 text-white font-black text-lg rounded-xl shadow-xl shadow-green-500/20 hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
            >
              {actionPending ? <Loader2 size={24} className="animate-spin" /> : 'تسليم الطلبية للعميل'}
            </button>
          </div>
        )}

        {contract.status === 'delivered' && (
          <div className="mt-6 p-6 rounded-2xl bg-gradient-to-l from-[#FF9900]/20 to-transparent border border-[#FF9900]/30 flex items-center gap-4">
            <div className="h-16 w-16 bg-[#FF9900] rounded-2xl flex items-center justify-center text-[#001F3F]">
               <CheckCircle size={32} />
            </div>
            <div>
              <h4 className="font-black text-2xl text-[#FF9900] mb-1">تم إغلاق التعاقد وتسليم العميل</h4>
              <p className="text-sm font-bold text-gray-300">
                تم إنشاء فاتورة المبيعات وتسوية الحسابات المالية وسحب المنتجات من المخازن بنجاح.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Items & Recipe Details */}
      <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm space-y-6">
        <h3 className="text-xl font-black text-[#001F3F] border-b pb-4">بنود التعاقد والروشتة المجمعة</h3>
        
        <div className="space-y-4">
          {contract.items.map((item: any, idx: number) => (
            <div key={idx} className="border border-indigo-100 rounded-2xl overflow-hidden">
              <div className="bg-indigo-50/50 p-4 flex justify-between items-center border-b border-indigo-100">
                <div className="flex items-center gap-3">
                  <div className="bg-white w-8 h-8 rounded-full flex items-center justify-center font-black text-indigo-700 shadow-sm">{idx + 1}</div>
                  <div>
                    <h4 className="font-black text-lg text-gray-800">{item.productName}</h4>
                    <span className="text-xs font-bold text-gray-500">{item.productId?.sku || 'صنف تفصيل خاص'}</span>
                  </div>
                </div>
                <div className="text-left">
                  <div className="text-xl font-black text-indigo-700">{item.quantity} وحدة</div>
                  <div className="text-xs font-bold text-gray-500">سعر الوحدة: {item.unitPrice.toLocaleString()} ج.م</div>
                </div>
              </div>
              
              <div className="p-4 bg-white print-hidden">
                <h5 className="text-xs font-black text-gray-400 uppercase tracking-wider mb-3">احتياجات الخامات (للاستخدام الداخلي)</h5>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {item.recipe.map((r: any, rIdx: number) => (
                    <div key={rIdx} className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                      <div className="font-bold text-sm text-gray-800 truncate" title={r.materialId?.name}>{r.materialId?.name}</div>
                      <div className="flex justify-between items-end mt-2">
                         <div className="text-xs font-black text-indigo-600">{r.quantityPerUnit * item.quantity} {r.materialId?.unit}</div>
                         <div className="text-[9px] font-bold bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded">هالك +{r.plannedWastePct}%</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
        
        {/* Print Terms and Financials */}
        <div className="hidden print:block mt-10 space-y-4">
           <h4 className="font-black text-lg border-b border-gray-300 pb-2">الملخص المالي وشروط الدفع</h4>
           <div className="grid grid-cols-3 gap-4 text-center p-4 bg-gray-50 border border-gray-200 rounded-xl">
             <div><div className="text-sm font-bold text-gray-500">القيمة الإجمالية</div><div className="text-lg font-black">{contract.financials.totalAmount.toLocaleString()} ج.م</div></div>
             <div><div className="text-sm font-bold text-gray-500">الدفعة المقدمة</div><div className="text-lg font-black">{contract.financials.downPayment.toLocaleString()} ج.م</div></div>
             <div><div className="text-sm font-bold text-gray-500">الباقي عند الاستلام</div><div className="text-lg font-black">{contract.financials.remainingAmount.toLocaleString()} ج.م</div></div>
           </div>
           <ul className="list-disc list-inside text-sm font-bold text-gray-700 space-y-2 mt-4">
             <li>الأسعار الموضحة أعلاه نهائية ولا تشمل أي مصاريف إضافية غير المذكورة.</li>
             <li>يتم دفع المبلغ المتبقي بالكامل عند الاستلام قبل خروج البضاعة.</li>
             <li>التسليم يتم في مقر المعرض ما لم يتم الاتفاق على غير ذلك في بند منفصل.</li>
           </ul>
        </div>

        {/* Print Signatures */}
        <div className="hidden print:flex justify-between items-end mt-20 px-10">
           <div className="text-center">
             <div className="font-bold text-gray-800 mb-8">توقيع العميل</div>
             <div className="w-48 border-b-2 border-gray-400"></div>
           </div>
           <div className="text-center">
             <div className="font-bold text-gray-800 mb-8">إدارة المبيعات / المعرض</div>
             <div className="w-48 border-b-2 border-gray-400"></div>
           </div>
        </div>

      </div>
      </div>

    </div>
  );
}
