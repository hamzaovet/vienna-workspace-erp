import mongoose from 'mongoose';

const InventoryTicketSchema = new mongoose.Schema({
  ticketNumber: { type: String, required: true, unique: true },
  ticketType: { type: String, enum: ['Inbound', 'Outbound'], required: true }, // Inbound (Addition), Outbound (Dispatch)
  referenceOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' }, // Optional for opening balances
  notes: { type: String }, // Add a notes field
  
  items: [{
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    qtyMoved: { type: Number, required: true },
    costAtTime: { type: Number } // For historical valuation
  }],
  
  status: { type: String, enum: ['draft', 'executed', 'reversed'], default: 'executed' },
  executedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' } // Must be Inventory_Manager
}, { timestamps: true });

export default mongoose.models.InventoryTicket || mongoose.model('InventoryTicket', InventoryTicketSchema);
