'use server'
import connectToDatabase from '@/lib/mongodb';
import CompanySettings from '@/models/CompanySettings';
import LicenseVault from '@/models/LicenseVault';
import { revalidatePath } from 'next/cache';

/**
 * Validates and activates the license key.
 */
export async function activateSystem(key: string) {
  try {
    await connectToDatabase();
    
    // 1. Validation Logic
    const license = await LicenseVault.findOne({ key, isUsed: false });
    if (!license) {
      return { success: false, error: "Invalid or already used license key. 🔍" };
    }

    // 2. Activation Action
    const settings = await CompanySettings.findOne({});
    if (!settings) {
      return { success: false, error: "Critical: Company settings not found." };
    }

    settings.isLicensed = true;
    settings.licenseKey = key;
    settings.activatedAt = new Date();
    await settings.save();

    // 3. Mark key as used
    license.isUsed = true;
    license.usedAt = new Date();
    license.usedBy = settings.companyName;
    await license.save();

    revalidatePath('/dashboard');
    revalidatePath('/activate');
    return { success: true };
  } catch (error: any) {
    console.error("❌ Activation Error:", error);
    return { success: false, error: "Internal Server Error: " + error.message };
  }
}

/**
 * One-time seed for generating the 50 lifetime keys.
 * This is meant to be called only once by the developer/system.
 */
export async function seedLicenseVault(keys: string[]) {
  try {
    await connectToDatabase();
    
    // Check if we already have keys to avoid duplication
    const count = await LicenseVault.countDocuments({});
    if (count > 0) {
      return { success: false, error: "License Vault is already seeded." };
    }

    const docs = keys.map(k => ({ key: k, isUsed: false, batch: "LIFETIME-50-2026" }));
    await LicenseVault.insertMany(docs);
    
    return { success: true, count: docs.length };
  } catch (error: any) {
    console.error("❌ Seeding Error:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Quick check for license status to protect API actions.
 */
export async function checkLicenseStatus() {
  await connectToDatabase();
  const settings = await CompanySettings.findOne({});
  if (!settings) return { isLicensed: false, trialExpired: false };

  const installationDate = settings.installationDate || settings.createdAt;
  const isLicensed = settings.isLicensed;
  
  const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000;
  const trialExpired = !isLicensed && (Date.now() - new Date(installationDate).getTime() > sevenDaysInMs);

  return { isLicensed, trialExpired };
}
