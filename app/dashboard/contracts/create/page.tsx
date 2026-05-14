import CreateContractWizard from './CreateContractWizard';

export default function CreateContractPage() {
  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <h1 className="text-2xl font-black text-gray-800 tracking-tight">تسجيل تعاقد طلبية خاصة</h1>
        <p className="text-sm font-bold text-gray-400 mt-1">إنشاء دورة تعاقد جديدة، يشمل ذلك بنود الطلبية، الروشتة المجمعة، الدفعة المقدمة.</p>
      </div>
      <CreateContractWizard />
    </div>
  );
}
