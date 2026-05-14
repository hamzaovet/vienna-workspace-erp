'use client'

import React, { useState } from 'react'
import { X, Shield, Lock, Mail, User as UserIcon } from 'lucide-react'
import toast from 'react-hot-toast'
import { createUser, updateUser } from '@/app/lib/actions/users'

export default function UserModal({ isOpen, onClose, onSuccess, user = null }: { isOpen: boolean, onClose: () => void, onSuccess: () => void, user?: any }) {
  const [loading, setLoading] = useState(false)

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    
    const formData = new FormData(e.currentTarget)
    if (user) {
      formData.append('id', user._id)
    }
    
    const result = user ? await updateUser(formData) : await createUser(formData)
    
    setLoading(false)
    if (result.success) {
      toast.success(user ? "تم تحديث المستخدم بنجاح!" : "تم إنشاء المستخدم بنجاح!")
      onSuccess()
      onClose()
    } else {
      toast.error(result.error || "حدث خطأ غير معروف")
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#001F3F]/40 backdrop-blur-sm p-4 print:hidden">
      <div 
        className="bg-white rounded-[2rem] shadow-2xl shadow-[#001F3F]/20 w-full max-w-lg overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#001F3F] to-[#003366] p-6 text-white flex justify-between items-center relative overflow-hidden">
          <div className="relative z-10 flex items-center gap-3">
            <div className="p-2 bg-white/10 rounded-xl backdrop-blur-md">
              <Shield size={24} className="text-[#FF9900]" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-tight">{user ? "تعديل المستخدم" : "إضافة مستخدم جديد"}</h2>
              <p className="text-sm text-blue-200 font-medium">{user ? "تعديل الصلاحيات أو البيانات" : "تحديد صلاحيات الدخول للمنصة"}</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="relative z-10 p-2 bg-white/10 hover:bg-red-500 rounded-xl transition-colors"
          >
            <X size={20} />
          </button>
          
          <div className="absolute top-0 right-0 w-32 h-32 bg-white opacity-5 rounded-full blur-3xl transform translate-x-1/2 -translate-y-1/2"></div>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto max-h-[70vh] flex flex-col gap-6">
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">اسم المستخدم</label>
              <div className="relative">
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-gray-400">
                  <UserIcon size={18} />
                </div>
                <input 
                  type="text" 
                  name="username"
                  required
                  defaultValue={user?.username || ''}
                  placeholder="مثال: ahmed_sales"
                  className="w-full pl-4 pr-10 py-3 bg-gray-50 border border-gray-200 text-gray-800 rounded-xl focus:ring-2 focus:ring-[#FF9900]/20 focus:border-[#FF9900] transition-all font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">كلمة المرور</label>
              <div className="relative">
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-gray-400">
                  <Lock size={18} />
                </div>
                <input 
                  type="password" 
                  name="password"
                  required={!user}
                  placeholder={user ? "اتركه فارغاً إذا لم ترد تغييره" : "كلمة مرور قوية"}
                  className="w-full pl-4 pr-10 py-3 bg-gray-50 border border-gray-200 text-gray-800 rounded-xl focus:ring-2 focus:ring-[#FF9900]/20 focus:border-[#FF9900] transition-all font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">البريد الإلكتروني (اختياري)</label>
              <div className="relative">
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-gray-400">
                  <Mail size={18} />
                </div>
                <input 
                  type="email" 
                  name="email"
                  defaultValue={user?.email || ''}
                  placeholder="admin@example.com"
                  className="w-full pl-4 pr-10 py-3 bg-gray-50 border border-gray-200 text-gray-800 rounded-xl focus:ring-2 focus:ring-[#FF9900]/20 focus:border-[#FF9900] transition-all font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">الدور والصلاحيات</label>
              <select 
                name="role"
                required
                defaultValue={user?.role || 'Sales_Rep'}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 text-gray-800 rounded-xl focus:ring-2 focus:ring-[#FF9900]/20 focus:border-[#FF9900] transition-all font-bold appearance-none"
              >
                <option value="Sales_Rep">مندوب مبيعات (Sales_Rep)</option>
                <option value="Purchasing_Officer">أخصائي مشتريات (Purchasing_Officer)</option>
                <option value="Inventory_Manager">أمين مخزن (Inventory_Manager)</option>
                <option value="Cashier">أمين خزينة (Cashier)</option>
                <option value="Admin">مدير نظام (Admin)</option>
              </select>
            </div>
          </div>

          <div className="flex gap-3 pt-4 border-t border-gray-100">
            <button 
              type="submit" 
              disabled={loading}
              className="flex-1 bg-[#001F3F] text-white py-3 rounded-xl font-bold hover:bg-[#003366] transition-colors disabled:bg-gray-300 flex justify-center items-center gap-2 shadow-lg shadow-blue-900/20"
            >
              {loading ? <span className="animate-pulse">جاري الحفظ...</span> : "حفظ المستخدم"}
            </button>
            <button 
              type="button" 
              onClick={onClose}
              className="px-6 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-colors"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
