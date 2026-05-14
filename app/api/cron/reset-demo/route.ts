import { NextResponse } from 'next/server';
import { seedInitialProducts } from '@/app/lib/actions/products';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import bcrypt from 'bcryptjs';

export async function GET(request: Request) {
  try {
    // Basic Security: Check secret from Authorization header or URL param
    const url = new URL(request.url);
    const secret = url.searchParams.get('secret') || request.headers.get('Authorization')?.replace('Bearer ', '');

    // 🚨 التعديل الأمني: سحبنا الكلمة السرية من متغيرات البيئة بدل ما تكون مكتوبة في الكود
    if (secret !== process.env.CRON_SECRET) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    console.log('🔄 [CRON] Starting Demo System Reset...');

    // 1. Wipe all transactional data (keeps sellable products)
    const result = await seedInitialProducts();

    if (!result.success) {
      throw new Error(result.error);
    }

    // 2. Ensure Demo User Exists
    await connectToDatabase();
    let demoUser = await User.findOne({ username: 'demo' });
    if (!demoUser) {
      const hashedPassword = await bcrypt.hash('123456', 10);
      await User.create({
        username: 'demo',
        password: hashedPassword,
        role: 'Demo'
      });
      console.log('✅ [CRON] Demo user created.');
    } else {
      // Just in case someone changed the demo password or role, reset it.
      const hashedPassword = await bcrypt.hash('123456', 10);
      demoUser.password = hashedPassword;
      demoUser.role = 'Demo';
      await demoUser.save();
      console.log('✅ [CRON] Demo user reset.');
    }

    return NextResponse.json({ 
      success: true, 
      message: 'System successfully reset for demo usage.' 
    });

  } catch (error: any) {
    console.error('❌ [CRON] Error resetting demo system:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}