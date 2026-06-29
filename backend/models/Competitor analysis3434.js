import mongoose from 'mongoose';

const CompetitorSchema = new mongoose.Schema({
  id: Number,
  name: { type: String, required: true },
  website: String,
  status: String,
  industry: String,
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
  }
}, { timestamps: true });

export default mongoose.models.Competitor || mongoose.model('Competitor', CompetitorSchema);
