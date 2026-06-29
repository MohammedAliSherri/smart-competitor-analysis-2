import express from 'express';
import jwt from 'jsonwebtoken';
import Watchlist from '../models/Watchlist.js';

const router = express.Router();

// Optional auth: if a valid token is present, scope to that user; otherwise
// allow an explicit ?userId= filter (handy for demos / the seeded dataset).
function getUserId(req) {
  const token = req.headers.authorization?.split(' ')[1];
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
      return decoded.id;
    } catch { /* ignore invalid token */ }
  }
  return req.query.userId || null;
}

// GET /api/watchlists  -> list watchlist entries (with competitor details)
router.get('/', async (req, res) => {
  try {
    const userId = getUserId(req);
    const filter = userId ? { userId } : {};
    const items = await Watchlist.find(filter)
      .populate('competitorId')
      .sort({ addedAt: -1 })
      .lean();
    res.json({ watchlists: items, total: items.length });
  } catch (err) {
    console.error('Watchlist list error:', err);
    res.status(500).json({ error: 'Failed to load watchlists' });
  }
});

// POST /api/watchlists  -> add a competitor to the user's watchlist
router.post('/', async (req, res) => {
  try {
    const userId = getUserId(req) || req.body.userId;
    const { competitorId, alertsEnabled, notes } = req.body;
    if (!userId || !competitorId) {
      return res.status(400).json({ error: 'userId and competitorId are required' });
    }
    const entry = await Watchlist.findOneAndUpdate(
      { userId, competitorId },
      { $set: { alertsEnabled: alertsEnabled ?? true, notes: notes || '' },
        $setOnInsert: { addedAt: new Date() } },
      { upsert: true, new: true }
    );
    res.status(201).json(entry);
  } catch (err) {
    console.error('Watchlist add error:', err);
    res.status(500).json({ error: 'Failed to add to watchlist' });
  }
});

// DELETE /api/watchlists/:id -> remove an entry
router.delete('/:id', async (req, res) => {
  try {
    await Watchlist.deleteOne({ _id: req.params.id });
    res.json({ message: 'Removed from watchlist' });
  } catch (err) {
    console.error('Watchlist delete error:', err);
    res.status(500).json({ error: 'Failed to remove from watchlist' });
  }
});

export default router;
