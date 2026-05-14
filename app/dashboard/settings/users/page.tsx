import React from 'react'
import { Users, Shield } from 'lucide-react'
import { getUsers } from '@/app/lib/actions/users'
import UsersClient from './UsersClient'

export const dynamic = 'force-dynamic'

export default async function UsersSettingsPage() {
  const users = await getUsers()

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-[#001F3F] brand-text tracking-tight flex items-center gap-3">
             <div className="p-3 bg-gradient-to-br from-[#001F3F] to-[#003366] text-[#FF9900] rounded-2xl shadow-lg">
                <Users size={28} />
             </div>
             إدارة المستخدمين والصلاحيات
          </h1>
          <p className="text-gray-500 font-bold mt-2">إضافة مستخدمين جدد وتخصيص صلاحيات الوصول لكل قسم.</p>
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] p-8 border border-gray-100 shadow-xl shadow-blue-900/5">
         <UsersClient initialUsers={users} />
      </div>
    </div>
  )
}
