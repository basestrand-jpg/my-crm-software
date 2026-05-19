const mongoose = require('mongoose');

// Organization Configuration Meta Schema
const CompanyKeySchema = new mongoose.Schema({
  name: { type: String, unique: true, required: true },
  secretPhraseHash: { type: String, required: true },
  currency: { type: String, default: 'USD' },
  timezone: { type: String, default: 'Africa/Johannesburg' },
  fiscalYearStart: { type: String, default: 'January' },
  dealStages: { type: [String], default: ['Lead', 'Contact', 'Negotiation', 'Closed Deal'] }, // Pipeline Settings
  customFieldDefinitions: { type: [String], default: [] }, // Dynamic data objects
  isPremium: { type: Boolean, default: false }
});
const CompanyKey = mongoose.models.CompanyKey || mongoose.model('CompanyKey', CompanyKeySchema);

// Security Credentials & Profiles Schema
const UserSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, unique: true, required: true },
  password: { type: String, required: true },
  companyGroup: { type: String, default: 'individual' },
  role: { type: String, enum: ['Admin', 'Manager', 'Standard Agent'], default: 'Admin' }, // RBAC Tiers
  resetPasswordToken: String,
  resetPasswordExpires: Date
});
const User = mongoose.models.User || mongoose.model('User', UserSchema);

module.exports = { User, CompanyKey };
