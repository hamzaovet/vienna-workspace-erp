'use server'

import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { z } from 'zod';

const userSchema = z.object({
  username: z.string().min(3, "اسم المستخدم يجب أن يكون 3 أحرف على الأقل").max(50),
  password: z.string().min(6, "كلمة المرور يجب أن تكون 6 أحرف على الأقل").optional(),
  email: z.string().email("البريد الإلكتروني غير صالح").optional().or(z.literal('')),
  role: z.enum(['admin', 'Super_Admin', 'user']).default('admin')
});

async function requireSuperAdmin() {
  const session = await getServerSession(authOptions);
  if (!session || (session.user as any).role !== 'Super_Admin') {
    throw new Error("غير مصرح لك بإجراء هذه العملية. الصلاحية المطلوبة: مدير نظام (Super Admin).");
  }
  return session;
}

async function requireAdminOrSuper() {
  const session = await getServerSession(authOptions);
  if (!session || !['Super_Admin', 'admin'].includes((session.user as any).role)) {
    throw new Error("غير مصرح لك بإجراء هذه العملية.");
  }
  return session;
}

export async function getUsers() {
  await connectToDatabase();
  const session = await requireAdminOrSuper();
  const callerRole = (session.user as any).role;
  
  // Super_Admin accounts are invisible to everyone except other Super_Admins
  const filter = callerRole === 'Super_Admin' ? {} : { role: { $ne: 'Super_Admin' } };
  const users = await User.find(filter).sort({ createdAt: -1 }).lean();
  return JSON.parse(JSON.stringify(users));
}

export async function createUser(formData: FormData) {
  await connectToDatabase();
  
  try {
    await requireSuperAdmin();

    const rawData = {
      username: formData.get('username') as string,
      password: formData.get('password') as string,
      email: formData.get('email') as string,
      role: formData.get('role') as string,
    };

    const validatedData = userSchema.parse(rawData);

    if (!validatedData.password) {
      throw new Error("كلمة المرور مطلوبة عند إنشاء مستخدم جديد.");
    }

    const existingUser = await User.findOne({ username: validatedData.username.toLowerCase() });
    if (existingUser) {
      throw new Error("اسم المستخدم محجوز بالفعل.");
    }

    // Hash the password securely
    const hashedPassword = await bcrypt.hash(validatedData.password, 10);

    const newUser = new User({
      username: validatedData.username,
      password: hashedPassword,
      email: validatedData.email,
      role: validatedData.role
    });

    await newUser.save();
    revalidatePath('/dashboard/settings/users');
    return { success: true };
  } catch (error: any) {
    console.error("❌ Error creating user:", error);
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors.map(e => e.message).join(', ') };
    }
    return { success: false, error: error.message };
  }
}

export async function updateUser(formData: FormData) {
  await connectToDatabase();
  
  try {
    await requireSuperAdmin();

    const id = formData.get('id') as string;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      throw new Error("معرف المستخدم غير صالح.");
    }

    const rawData = {
      username: formData.get('username') as string,
      password: formData.get('password') as string,
      email: formData.get('email') as string,
      role: formData.get('role') as string,
    };

    const validatedData = userSchema.parse(rawData);

    const user = await User.findById(id);
    if (!user) {
      throw new Error("المستخدم غير موجود.");
    }

    // Check if username changed and exists
    if (user.username !== validatedData.username.toLowerCase()) {
      const existingUser = await User.findOne({ username: validatedData.username.toLowerCase() });
      if (existingUser) {
        throw new Error("اسم المستخدم محجوز بالفعل.");
      }
    }

    user.username = validatedData.username;
    user.email = validatedData.email;
    user.role = validatedData.role;

    if (validatedData.password) {
      user.password = await bcrypt.hash(validatedData.password, 10);
    }

    await user.save();
    revalidatePath('/dashboard/settings/users');
    return { success: true };
  } catch (error: any) {
    console.error("❌ Error updating user:", error);
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors.map(e => e.message).join(', ') };
    }
    return { success: false, error: error.message };
  }
}

export async function deleteUser(id: string) {
  await connectToDatabase();
  
  try {
    await requireSuperAdmin();

    const user = await User.findById(id);
    if (!user) throw new Error("المستخدم غير موجود.");
    // Prevent deleting Super_Admin accounts via UI
    if (user.role === 'Super_Admin') throw new Error("لا يمكن حذف حساب المدير الرئيسي.");
    await User.findByIdAndDelete(id);
    revalidatePath('/dashboard/settings/users');
    return { success: true };
  } catch (error: any) {
    console.error("❌ Error deleting user:", error);
    return { success: false, error: error.message };
  }
}

// Toggle manufacturing module on/off for an Admin user
export async function toggleModuleManufacturing(userId: string, enabled: boolean) {
  await connectToDatabase();
  try {
    await requireSuperAdmin();

    await User.findByIdAndUpdate(userId, { moduleManufacturing: enabled });
    revalidatePath('/dashboard');
    return { success: true, moduleManufacturing: enabled };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
