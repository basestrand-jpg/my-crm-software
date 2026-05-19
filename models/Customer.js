const mongoose = require('mongoose');

const CustomerSchema = new mongoose.Schema({
  companyGroup: { type: String, required: true }, 
  name: { type: String, required: true },
  company: String,
  email: String,
  phone: String,
  value: { type: Number, default: 0 },
  status: { type: String, default: 'Lead' }, 
  summary: String,
  customFields: { type: Map, of: String, default: {} }, 
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, 
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Customer', CustomerSchema);
