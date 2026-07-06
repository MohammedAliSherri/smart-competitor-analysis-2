import mongoose from 'mongoose';

// Matches dataschema/competitors.json. Newer fields (ownerUserId, description, logoUrl,
// pricingTier, employees, founded, lastScraped) are optional so the simple
// "add competitor" POST flow (name/website/...) still validates.
const CompetitorSchema = new mongoose.Schema({
  id: Number,
  ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: { type: String, required: true },
  website: String,
  description: String,
  logoUrl: String,
  status: String,
  industry: String,
  pricingTier: String,
  employees: Number,
  founded: Date,
  marketShare: Number,
  metrics: {
    webTraffic: Number,
    growthRate: Number,
    customerSatisfaction: Number
  },
  socialMedia: {
    twitter: Number,
    linkedin: Number,
    facebook: Number
  },
  lastScraped: Date,
  yearData: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

export default mongoose.models.Competitor || mongoose.model('Competitor', CompetitorSchema);
