import mongoose from 'mongoose';

// Matches dataschema/alerts.json. Keeps the legacy `competitor` (name string) field
// for backward compatibility with the existing UI/seed; new data uses competitorId +
// competitorName. The import script populates `competitor` from competitorName.
const AlertSchema = new mongoose.Schema({
  id: Number,
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  competitorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Competitor' },
  competitorName: String,
  competitor: String, // legacy alias (= competitorName)
  type: String,
  severity: String,
  message: String,
  isRead: { type: Boolean, default: false },
  timestamp: { type: Date, default: () => new Date() }
}, { timestamps: true });

export default mongoose.models.Alert || mongoose.model('Alert', AlertSchema);
