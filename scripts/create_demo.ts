import mongoose from 'mongoose';
import User from '../models/User';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error('Please define the MONGODB_URI environment variable inside .env');
}

async function createDemoUser() {
  try {
    await mongoose.connect(MONGODB_URI as string);
    console.log('✅ Connected to MongoDB');

    const hashedPassword = await bcrypt.hash('123456', 10);
    
    // Upsert demo user
    await User.findOneAndUpdate(
      { username: 'demo' },
      {
        username: 'demo',
        password: hashedPassword,
        role: 'Demo'
      },
      { upsert: true, new: true }
    );

    console.log('✅ Demo user created/updated successfully! (demo / 123456)');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error creating demo user:', error);
    process.exit(1);
  }
}

createDemoUser();
