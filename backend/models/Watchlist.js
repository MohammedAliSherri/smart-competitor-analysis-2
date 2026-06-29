import mongoose from 'mongoose';

// Matches dataschema/watchlists.json. A (userId, competitorId) pair a user is tracking.
const WatchlistSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  competitorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Competitor', required: true },
  alertsEnabled: { type: Boolean, default: true },
  notes: { type: String, default: '' },
  addedAt: { type: Date, default: () => new Date() }
}, { timestamps: true });

// A user shouldn't watch the same competitor twice.
WatchlistSchema.index({ userId: 1, competitorId: 1 }, { unique: true });

export default mongoose.models.Watchlist || mongoose.model('Watchlist', WatchlistSchema);
