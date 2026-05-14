const mongoose = require('mongoose');

async function checkCats() {
  await mongoose.connect('mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0');
  const Category = mongoose.models.Category || mongoose.model('Category', new mongoose.Schema({}, { strict: false }));
  
  const cats = await Category.find({}).lean();
  cats.forEach(c => {
    console.log(`${c.name} -> ${c._id}`);
  });
  process.exit(0);
}
checkCats();
