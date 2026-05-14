'use client'

import React, { useState } from 'react'
import { Plus, Shield, User, Trash2, Edit2 } from 'lucide-react'
import UserModal from './UserModal'
import { deleteUser } from '@/app/lib/actions/users'
import toast from 'react-hot-toast'

export default function UsersClient({ initialUsers }: { initialUsers: any[] }) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<any>(null)

  // In a real app we'd fetch or use SWR, but passing initialUsers and relying on revalidatePath is fine.
  const users = initialUsers

  const handleEdit = (user: any) => {
    setSelectedUser(user)
    setIsModalOpen(true)
  }

  const handleDelete = async (id: string, username: string) => {
    if (confirm(`هل أنت متأكد من حذف المستخدم ${username}؟ لا يمكن التراجع عن هذا الإجراء.`)) {
      const result = await deleteUser(id)
      if (result.success) {
        toast.success("تم حذف المستخدم بنجاح.")
      } else {
        toast.error(result.error || "حدث خطأ أثناء الحذف.")
      }
    }
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-2xl font-black text-[#001F3F]">قائمة المستخدمين</h3>
        <button 
           onClick={() => {
             setSelectedUser(null)
             setIsModalOpen(true)
           }}
           className="px-6 py-3 bg-[#001F3F] text-white rounded-2xl font-black text-sm flex items-center gap-2 hover:bg-[#003366] transition-all shadow-lg shadow-blue-900/20 active:scale-95"
        >
           <Plus size={18} />
           إضافة مستخدم جديد
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-right border-separate border-spacing-y-2">
          <thead>
            <tr className="text-gray-400 text-sm font-bold bg-gray-50/50">
              <th className="p-4 rounded-r-2xl">المستخدم</th>
              <th className="p-4">البريد الإلكتروني</th>
              <th className="p-4">الصلاحية (الدور)</th>
              <th className="p-4">تاريخ الإنشاء</th>
              <th className="p-4 rounded-l-2xl text-left">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-12 text-center text-gray-400 font-bold bg-gray-50 rounded-2xl">
                  لا يوجد مستخدمين. (كيف دخلت أنت؟ 😂)
                </td>
              </tr>
            ) : (
              users.map((u: any) => (
                <tr key={u._id} className="bg-gray-50 hover:bg-white hover:shadow-md transition-all group">
                  <td className="p-4 rounded-r-2xl font-black text-[#001F3F] flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-gray-200 flex items-center justify-center text-gray-500">
                      <User size={18} />
                    </div>
                    {u.username}
                  </td>
                  <td className="p-4 text-gray-600 font-bold">{u.email || '—'}</td>
                  <td className="p-4">
                    <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg text-xs font-black uppercase tracking-wider">
                      {u.role.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="p-4 text-gray-500 font-bold">
                    {new Date(u.createdAt).toLocaleDateString('ar-EG')}
                  </td>
                  <td className="p-4 rounded-l-2xl text-left">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => handleEdit(u)}
                        className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                        title="تعديل"
                      >
                        <Edit2 size={18} />
                      </button>
                      <button 
                        onClick={() => handleDelete(u._id, u.username)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="حذف"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <UserModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        user={selectedUser}
        onSuccess={() => {
          // Revalidation happens on server, just close modal
        }} 
      />
    </div>
  )
}
