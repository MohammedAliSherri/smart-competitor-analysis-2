import mongoose from 'mongoose';

// Matches dataschema/users.json. Extra fields (role, company, settings, lastLogin)
// are optional so the lightweight auth register flow (name/email/passwordHash) still works.
const UserSchema = new mongoose.Schema({
  name: String,
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  role: { type: String, default: 'member' },
  company: {
    name: String,
    website: String,
    industry: String,
    employees: Number,
    setupComplete: { type: Boolean, default: false }
  },
  lastLogin: Date,
  settings: {
    emailAlerts: { type: Boolean, default: true },
    weeklyDigest: { type: Boolean, default: true },
    theme: { type: String, default: 'light' }
  }
}, { timestamps: true });

export default mongoose.models.User || mongoose.model('User', UserSchema);
