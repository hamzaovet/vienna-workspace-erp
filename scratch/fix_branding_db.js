const mongoose = require('mongoose');

async function fixBranding() {
  const uri = "mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0";
  console.log("Connecting to MongoDB...");
  await mongoose.connect(uri);
  console.log("Connected.");

  const CompanySettings = mongoose.models.CompanySettings || mongoose.model('CompanySettings', new mongoose.Schema({
    companyName: String,
    companyDescription: String
  }));

  const result = await CompanySettings.findOneAndUpdate({}, {
    companyName: "مجموعة الفخامة للأثاث",
    companyDescription: "نصنع الفخامة بأعلى معايير الجودة لتناسب ذوقك الرفيع."
  }, { upsert: true, new: true });

  console.log("Updated Company Settings:", result);
  await mongoose.disconnect();
}

fixBranding().catch(console.error);
