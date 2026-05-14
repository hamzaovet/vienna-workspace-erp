'use client'

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getCustomers } from '@/app/lib/actions/customers';
import { getProducts } from '@/app/lib/actions/products';
import { getRawMaterials } from '@/app/lib/actions/purchases';
import { createContract } from '@/app/lib/actions/contracts';
import { Plus, Trash, Check, ArrowRight, Loader2, Save } from 'lucide-react';
import { toast } from 'react-hot-toast';

export default function CreateContractWizard() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [isPending, setIsPending] = useState(false);

  // Data
  const [customers, setCustomers] = useState<any[]>([]);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [rawMaterials, setRawMaterials] = useState<any[]>([]);

  // Form State
  const [customerId, setCustomerId] = useState('');
  const [title, setTitle] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [totalAmount, setTotalAmount] = useState<number>(0);
  const [totalCost, setTotalCost] = useState<number>(0);
  const [downPayment, setDownPayment] = useState<number>(0);

  const [items, setItems] = useState<any[]>([]);
  
  // Current Item Form
  const [currentItem, setCurrentItem] = useState({
    productId: '',
    productName: '',
    quantity: 1,
    unitPrice: 0,
    indirectCostPct: 0,
    recipe: [] as { materialId: string; quantityPerUnit: number; plannedWastePct: number; materialName?: string; unitCost?: number }[]
  });

  useEffect(() => {
    getCustomers().then(setCustomers);
    getProducts().then(setAllProducts);
    getRawMaterials().then(setRawMaterials);
  }, []);

  const handleProductSelect = (pid: string) => {
    if (!pid) return;
    const prod = allProducts.find(p => p._id === pid);
    if (prod) {
      setCurrentItem(prev => ({
        ...prev,
        productId: prod._id,
        productName: prod.name,
        recipe: prod.manufacturingRecipe?.map((r:any) => {
          const matId = r.materialId._id || r.materialId;
          const mat = rawMaterials.find(m => m._id === matId);
          return {
            materialId: matId,
            quantityPerUnit: r.quantity,
            plannedWastePct: 0, // Default 0
            materialName: mat?.name || 'مادة خام',
            unitCost: mat?.avgCost || mat?.purchaseCost || 0
          };
        }) || []
      }));
    }
  };

  const addRecipeRow = () => {
    setCurrentItem(prev => ({
      ...prev,
      recipe: [...prev.recipe, { materialId: '', quantityPerUnit: 1, plannedWastePct: 5, materialName: '' }]
    }));
  };

  const updateRecipeRow = (idx: number, field: string, value: any) => {
    setCurrentItem(prev => {
      const newRecipe = [...prev.recipe];
      if (field === 'materialId') {
         newRecipe[idx][field] = value;
         const mat = rawMaterials.find(m => m._id === value);
         newRecipe[idx].materialName = mat?.name || '';
         newRecipe[idx].unitCost = mat?.avgCost || mat?.purchaseCost || 0;
      } else {
         (newRecipe[idx] as any)[field] = value;
      }
      return { ...prev, recipe: newRecipe };
    });
  };

  const removeRecipeRow = (idx: number) => {
    setCurrentItem(prev => ({
      ...prev,
      recipe: prev.recipe.filter((_, i) => i !== idx)
    }));
  };

  // Calculate cost of current item recipe
  const rawMaterialCostPerUnit = currentItem.recipe.reduce((acc, r) => {
    const gross = r.quantityPerUnit * (1 + (r.plannedWastePct || 0) / 100);
    return acc + (gross * (r.unitCost || 0));
  }, 0);
  const indirectCostPerUnit = rawMaterialCostPerUnit * ((currentItem.indirectCostPct || 0) / 100);
  const currentItemCostPerUnit = rawMaterialCostPerUnit + indirectCostPerUnit;
  const currentItemTotalCost = currentItemCostPerUnit * currentItem.quantity;

  const saveItem = () => {
    if (!currentItem.productName) {
      toast.error('يجب إدخال اسم المنتج');
      return;
    }
    if (currentItem.recipe.length === 0) {
      toast.error('يجب إضافة روشتة خامات للمنتج');
      return;
    }
    const itemWithCost = { ...currentItem, totalCostCalc: currentItemTotalCost };
    setItems([...items, itemWithCost]);
    setTotalAmount(prev => prev + (currentItem.quantity * currentItem.unitPrice));
    setTotalCost(prev => prev + currentItemTotalCost);
    // Reset
    setCurrentItem({
      productId: '',
      productName: '',
      quantity: 1,
      unitPrice: 0,
      indirectCostPct: 0,
      recipe: []
    });
  };

  const removeItem = (idx: number) => {
    const item = items[idx];
    setTotalAmount(prev => prev - (item.quantity * item.unitPrice));
    setTotalCost(prev => prev - (item.totalCostCalc || 0));
    setItems(items.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    if (!customerId) return toast.error('يجب اختيار العميل');
    if (items.length === 0) return toast.error('يجب إضافة بند واحد على الأقل للتعاقد');
    if (totalAmount <= 0) return toast.error('إجمالي التعاقد يجب أن يكون أكبر من صفر');

    setIsPending(true);
    const payload = {
      customerId,
      title,
      deliveryDate: deliveryDate ? new Date(deliveryDate) : undefined,
      financials: {
        totalAmount,
        downPayment,
        remainingAmount: totalAmount - downPayment
      },
      items: items.map(item => ({
        productId: item.productId || null,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        recipe: item.recipe.map((r:any) => ({
          materialId: r.materialId,
          quantityPerUnit: r.quantityPerUnit,
          plannedWastePct: r.plannedWastePct
        }))
      }))
    };

    const res = await createContract(payload);
    setIsPending(false);

    if (res.success) {
      toast.success('تم تسجيل التعاقد كمسودة بنجاح');
      router.push(`/dashboard/contracts/${res.id}`);
    } else {
      toast.error(res.error || 'حدث خطأ أثناء الحفظ');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6" dir="rtl">
      <div className="flex items-center gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
        <div className={`w-8 h-8 flex items-center justify-center rounded-full font-black ${step >= 1 ? 'bg-[#001F3F] text-white' : 'bg-gray-100 text-gray-400'}`}>1</div>
        <div className="flex-1 h-1 bg-gray-100 rounded-full"><div className="h-full bg-[#001F3F] transition-all" style={{ width: step >= 2 ? '100%' : '0%' }}></div></div>
        <div className={`w-8 h-8 flex items-center justify-center rounded-full font-black ${step >= 2 ? 'bg-[#001F3F] text-white' : 'bg-gray-100 text-gray-400'}`}>2</div>
        <div className="flex-1 h-1 bg-gray-100 rounded-full"><div className="h-full bg-[#001F3F] transition-all" style={{ width: step >= 3 ? '100%' : '0%' }}></div></div>
        <div className={`w-8 h-8 flex items-center justify-center rounded-full font-black ${step >= 3 ? 'bg-[#001F3F] text-white' : 'bg-gray-100 text-gray-400'}`}>3</div>
      </div>

      <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm">
        
        {step === 1 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
            <h2 className="text-xl font-black text-[#001F3F] border-b pb-4">بيانات التعاقد الأساسية</h2>
            
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-black text-gray-600">العميل</label>
                <select value={customerId} onChange={e=>setCustomerId(e.target.value)} className="w-full bg-gray-50 border-none rounded-xl p-3 font-bold outline-none focus:ring-2 focus:ring-[#FF9900]">
                  <option value="">اختر العميل...</option>
                  {customers.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-black text-gray-600">وصف/اسم المشروع (اختياري)</label>
                <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="مثال: فرش فندق الماسة" className="w-full bg-gray-50 border-none rounded-xl p-3 font-bold outline-none focus:ring-2 focus:ring-[#FF9900]" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-black text-gray-600">تاريخ التسليم المتوقع</label>
                <input type="date" value={deliveryDate} onChange={e=>setDeliveryDate(e.target.value)} className="w-full bg-gray-50 border-none rounded-xl p-3 font-bold outline-none focus:ring-2 focus:ring-[#FF9900]" />
              </div>
            </div>

            <div className="flex justify-end pt-6">
              <button onClick={() => setStep(2)} disabled={!customerId} className="bg-[#001F3F] text-white px-8 py-3 rounded-xl font-black flex items-center gap-2 hover:bg-[#00152b] disabled:opacity-50">
                التالي <ArrowRight size={18} className="rotate-180" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
            <h2 className="text-xl font-black text-[#001F3F] border-b pb-4">بنود التعاقد والروشتات</h2>
            
            {/* Added Items List */}
            {items.length > 0 && (
              <div className="bg-gray-50 p-4 rounded-2xl space-y-3">
                <h3 className="font-black text-gray-600 text-sm">البنود المضافة ({items.length})</h3>
                {items.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between bg-white p-3 rounded-xl border border-gray-100">
                    <div className="flex flex-col">
                      <span className="font-bold text-[#001F3F]">{item.productName}</span>
                      <span className="text-xs text-gray-400 font-bold">الكمية: {item.quantity} | الروشتة: {item.recipe.length} خامات</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-black text-emerald-600">{(item.quantity * item.unitPrice).toLocaleString()} ج.م</span>
                      <button onClick={() => removeItem(idx)} className="text-red-400 hover:text-red-600 p-2 bg-red-50 rounded-lg"><Trash size={16}/></button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add New Item Form */}
            <div className="border-2 border-dashed border-indigo-100 bg-indigo-50/30 p-6 rounded-2xl space-y-4">
              <h3 className="font-black text-indigo-800 text-sm">إضافة بند جديد</h3>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500">استدعاء روشتة منتج موجود (اختياري)</label>
                  <select onChange={e => handleProductSelect(e.target.value)} className="w-full bg-white border border-indigo-100 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-300">
                    <option value="">-- منتج تفصيل جديد (روشتة فارغة) --</option>
                    {allProducts.filter(p=>p.type==='kit' || p.type==='part').map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500">اسم البند (يمكن تعديله بحرية)</label>
                  <input value={currentItem.productName} onChange={e=>setCurrentItem({...currentItem, productName: e.target.value})} placeholder="مثال: غرفة نوم فاخرة - تفصيل" className="w-full bg-white border border-indigo-100 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-300" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500">الكمية المطلوبة</label>
                  <input type="number" min="1" value={currentItem.quantity} onChange={e=>setCurrentItem({...currentItem, quantity: Number(e.target.value)})} className="w-full bg-white border border-indigo-100 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-300" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-500">سعر بيع الوحدة للعميل (ج.م)</label>
                  <input type="number" value={currentItem.unitPrice} onChange={e=>setCurrentItem({...currentItem, unitPrice: Number(e.target.value)})} className="w-full bg-white border border-indigo-100 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-300" />
                </div>
                <div className="space-y-2 col-span-2 md:col-span-1">
                  <label className="text-xs font-bold text-gray-500">م. غير مباشرة (صناعية) %</label>
                  <div className="relative">
                    <input type="number" min="0" value={currentItem.indirectCostPct} onChange={e=>setCurrentItem({...currentItem, indirectCostPct: Number(e.target.value)})} className="w-full bg-blue-50 border border-blue-200 text-blue-900 rounded-xl p-2.5 text-sm font-black outline-none focus:ring-2 focus:ring-blue-400" />
                    <span className="absolute left-3 top-3 text-xs text-blue-500 font-bold">%</span>
                  </div>
                </div>
              </div>
              {/* Live cost preview */}
              {currentItem.recipe.length > 0 && (
                <div className="grid grid-cols-3 gap-3 bg-white rounded-xl p-4 border border-indigo-100">
                  <div className="text-center"><div className="text-xs text-gray-400 font-bold">تكلفة الوحدة</div><div className="text-lg font-black text-indigo-700">{currentItemCostPerUnit.toFixed(0)} ج.م</div></div>
                  <div className="text-center"><div className="text-xs text-gray-400 font-bold">التكلفة الإجمالية</div><div className="text-lg font-black text-red-600">{currentItemTotalCost.toFixed(0)} ج.م</div></div>
                  <div className="text-center"><div className="text-xs text-gray-400 font-bold">هامش الربح</div><div className={`text-lg font-black ${(currentItem.quantity * currentItem.unitPrice - currentItemTotalCost) >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{((currentItem.quantity * currentItem.unitPrice) - currentItemTotalCost).toFixed(0)} ج.م</div></div>
                </div>
              )}

              {/* Recipe Builder */}
              <div className="pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-gray-700">روشتة الخامات (للوحدة الواحدة)</label>
                  <button onClick={addRecipeRow} className="text-[10px] font-black bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full hover:bg-indigo-200">+ خامة</button>
                </div>
                
                {currentItem.recipe.map((r, idx) => {
                  const grossQty = r.quantityPerUnit * (1 + (r.plannedWastePct || 0) / 100);
                  const lineCost = grossQty * (r.unitCost || 0);
                  return (
                  <div key={idx} className="bg-white border border-indigo-100 rounded-xl p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <select value={r.materialId} onChange={e=>updateRecipeRow(idx, 'materialId', e.target.value)} className="flex-1 bg-gray-50 border border-indigo-100 rounded-lg p-2 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-300">
                        <option value="">اختر الخامة...</option>
                        {rawMaterials.map(m => <option key={m._id} value={m._id}>{m.name} — {(m.avgCost||m.purchaseCost||0).toLocaleString()} ج.م/{m.unit}</option>)}
                      </select>
                      <button onClick={() => removeRecipeRow(idx)} className="p-2 text-red-400 hover:text-red-600 bg-red-50 border border-red-100 rounded-lg shrink-0"><Trash size={14}/></button>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <label className="text-[10px] text-gray-400 font-bold">الكمية / وحدة</label>
                        <input type="number" step="0.01" min="0" value={r.quantityPerUnit} onChange={e=>updateRecipeRow(idx, 'quantityPerUnit', Number(e.target.value))} className="w-full bg-gray-50 border border-indigo-100 rounded-lg p-2 text-xs font-bold outline-none" />
                      </div>
                      <div className="w-28">
                        <label className="text-[10px] text-orange-500 font-bold">هالك مخطط %</label>
                        <input type="number" min="0" max="100" value={r.plannedWastePct} onChange={e=>updateRecipeRow(idx, 'plannedWastePct', Number(e.target.value))} className="w-full bg-orange-50 border border-orange-200 text-orange-800 rounded-lg p-2 text-xs font-black outline-none" />
                      </div>
                      <div className="w-28 text-center">
                        <div className="text-[10px] text-gray-400 font-bold">تكلفة السطر/وحدة</div>
                        <div className="text-sm font-black text-indigo-700 bg-indigo-50 rounded-lg p-2">{lineCost.toFixed(1)} ج.م</div>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>

              <button onClick={saveItem} className="w-full bg-indigo-600 text-white py-3 rounded-xl font-black text-sm hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2">
                <Check size={16} /> اعتماد البند في التعاقد
              </button>
            </div>

            <div className="flex justify-between pt-6">
              <button onClick={() => setStep(1)} className="text-gray-500 font-bold hover:text-gray-800 px-4 py-2">رجوع</button>
              <button onClick={() => setStep(3)} disabled={items.length === 0} className="bg-[#001F3F] text-white px-8 py-3 rounded-xl font-black flex items-center gap-2 hover:bg-[#00152b] disabled:opacity-50">
                التالي <ArrowRight size={18} className="rotate-180" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
            <h2 className="text-xl font-black text-[#001F3F] border-b pb-4">الماليات والاعتماد النهائي</h2>
            
            <div className="bg-[#001F3F] text-white p-6 rounded-2xl space-y-4">
              <div className="grid grid-cols-3 gap-4 border-b border-white/10 pb-4">
                <div className="text-center">
                  <div className="text-xs text-gray-400 font-bold mb-1">إجمالي التكلفة</div>
                  <div className="text-xl font-black text-red-400">{totalCost.toLocaleString()} ج.م</div>
                </div>
                <div className="text-center">
                  <div className="text-xs text-gray-400 font-bold mb-1">قيمة التعاقد</div>
                  <div className="text-xl font-black text-[#FF9900]">{totalAmount.toLocaleString()} ج.م</div>
                </div>
                <div className="text-center">
                  <div className="text-xs text-gray-400 font-bold mb-1">هامش الربح الإجمالي</div>
                  <div className={`text-xl font-black ${(totalAmount - totalCost) >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {(totalAmount - totalCost).toLocaleString()} ج.م
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-6 pt-2">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400">الدفعة المقدمة (Down Payment)</label>
                  <div className="relative">
                    <input type="number" value={downPayment} onChange={e=>setDownPayment(Number(e.target.value))} className="w-full bg-white/10 border border-white/20 text-white rounded-xl p-3 font-black outline-none focus:ring-2 focus:ring-[#FF9900]" />
                    <span className="absolute left-3 top-3 text-xs text-gray-400 font-bold">ج.م</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400">المبلغ المتبقي عند التسليم</label>
                  <div className="w-full bg-black/20 border border-black/10 text-gray-300 rounded-xl p-3 font-black">
                    {(totalAmount - downPayment).toLocaleString()} ج.م
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-xl flex items-start gap-3">
              <div className="text-yellow-600 mt-0.5"><Check size={20} /></div>
              <div>
                <h4 className="font-black text-yellow-800 text-sm">تأكيد حفظ المسودة</h4>
                <p className="text-xs font-bold text-yellow-700 mt-1">بمجرد الحفظ، سيتم تسجيل التعاقد كمسودة (Draft) ولن يتم إنشاء فواتير مشتريات أو أوامر تشغيل حتى تقوم باعتماده رسمياً.</p>
              </div>
            </div>

            <div className="flex justify-between pt-6">
              <button onClick={() => setStep(2)} className="text-gray-500 font-bold hover:text-gray-800 px-4 py-2">رجوع</button>
              <button onClick={handleSubmit} disabled={isPending} className="bg-[#FF9900] text-[#001F3F] px-8 py-3 rounded-xl font-black flex items-center gap-2 hover:bg-[#e68a00] disabled:opacity-50 shadow-lg shadow-[#FF9900]/20">
                {isPending ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                حفظ مسودة التعاقد
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
