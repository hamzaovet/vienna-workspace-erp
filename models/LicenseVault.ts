import { Schema, model, models } from 'mongoose';

const LicenseVaultSchema = new Schema({
  key: { type: String, required: true, unique: true },
  isUsed: { type: Boolean, default: false },
  batch: { type: String, default: "LIFETIME-50-2026" },
  usedBy: { type: String }, // Optional: store company ID or name
  usedAt: { type: Date }
}, { timestamps: true });

export default models.LicenseVault || model('LicenseVault', LicenseVaultSchema);
