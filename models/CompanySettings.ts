import { Schema, model, models } from 'mongoose';

const CompanySettingsSchema = new Schema({
  companyName: { type: String, required: true },
  companyDescription: { type: String, default: "" },
  companyLogoUrl: { type: String, default: "" },
  taxNumber: { type: String, default: "" },
  commercialRegister: { type: String, default: "" },
  contactPhone: { type: String, default: "" },
  contactEmail: { type: String, default: "" },
  address: { type: String, default: "" },
  installationDate: { type: Date, default: Date.now },
  isLicensed: { type: Boolean, default: false },
  licenseKey: { type: String, default: "" },
  activatedAt: { type: Date },
  popupAds: [{
    isActive: { type: Boolean, default: false },
    imageUrl: { type: String },
    title: { type: String },
    message: { type: String },
  }],
  // Security for Destructive Actions
  masterPin: { type: String, default: "0000" }, // For rapid admin verification
}, { timestamps: true });

export default models.CompanySettings || model('CompanySettings', CompanySettingsSchema);
