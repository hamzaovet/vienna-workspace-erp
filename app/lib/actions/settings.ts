'use server'

import connectToDatabase from '@/lib/mongodb';
import CompanySettings from '@/models/CompanySettings';
import { revalidatePath } from 'next/cache';

export async function getCompanySettings() {
  await connectToDatabase();
  try {
    const settings = await CompanySettings.findOne({}).lean();
    if (!settings) {
      // Return a default/placeholder if none exists yet
      return {
        companyName: "مجموعة الفخامة للأثاث",
        companyLogoUrl: "",
        taxNumber: "",
        commercialRegister: "",
        contactPhone: "",
        contactEmail: "",
        address: "",
        installationDate: new Date(),
        isLicensed: false,
        licenseKey: "",
        popupAds: []
      };
    }
    return JSON.parse(JSON.stringify(settings));
  } catch (error) {
    console.error("❌ Error fetching company settings:", error);
    return null;
  }
}

export async function updateCompanySettings(formData: FormData) {
  await connectToDatabase();
  const companyName = formData.get('companyName') as string;
  const companyDescription = formData.get('companyDescription') as string;
  const companyLogoUrl = formData.get('companyLogoUrl') as string;
  const taxNumber = formData.get('taxNumber') as string;
  const commercialRegister = formData.get('commercialRegister') as string;
  const contactPhone = formData.get('contactPhone') as string;
  const contactEmail = formData.get('contactEmail') as string;
  const address = formData.get('address') as string;

  // Hard-Wired Multi-Ad State Sync (Hidden Input)
  const popupAdsRaw = formData.get('popupAds_json') as string;
  let popupAdsArray = [];
  try {
    popupAdsArray = popupAdsRaw ? JSON.parse(popupAdsRaw) : [];
  } catch (e) {
    console.error("❌ Failed to parse popupAds_json state:", e);
    popupAdsArray = [];
  }

  const updateData = {
    companyName,
    companyDescription,
    companyLogoUrl,
    taxNumber,
    commercialRegister,
    contactPhone,
    contactEmail,
    address,
    popupAds: popupAdsArray
  };

  try {
    // Atomic Upsert Logic: Guarantees full CRUD integrity for the singleton document
    const updated = await CompanySettings.findOneAndUpdate(
      {}, 
      { $set: updateData }, 
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    
    console.log("✅ [ORCA FLOW-Settings] Company data persisted to MongoDB:", updated?._id);
    
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/settings/company');
    return { success: true };
  } catch (error: any) {
    console.error("❌ Error updating company settings:", error);
    return { success: false, error: error.message };
  }
}
