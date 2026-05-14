import mongoose from 'mongoose';
import SpecialContract from './models/SpecialContract.ts';
import WorkOrder from './models/WorkOrder.ts';

mongoose.connect('mongodb+srv://hamza_admin:To7a2015AbTo7amza@cluster0.nnrm8hu.mongodb.net/orcaflow_db?appName=Cluster0').then(async () => {
    try {
        const c = await SpecialContract.findById('69f2aea4b1ee921bf693dbad');
        console.log("Contract workOrderIds length:", c?.workOrderIds?.length);
        
        if (c && c.workOrderIds && c.workOrderIds.length > 0) {
            const res = await WorkOrder.deleteMany({
                specialContractId: c._id,
                _id: { $nin: c.workOrderIds }
            });
            console.log("Deleted orphaned work orders:", res.deletedCount);
        } else {
            console.log("No valid workOrderIds found in contract. Cannot safely delete orphans.");
        }
    } catch(e) {
        console.error("Error:", e);
    }
    process.exit(0);
});
