import express from 'express';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import mongoose from 'mongoose';
import Competitor from '../models/Competitor.js';
import { clearCompetitorsCache } from './competitors.js';

const router = express.Router();
const __dirname = dirname(fileURLToPath(import.meta.url));

// GET /api/admin/reset-seed
// Wipes the competitors collection and re-inserts the 18 real PDF companies.
// Call this once from the browser: http://localhost:5000/api/admin/reset-seed
router.get('/reset-seed', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'MongoDB not connected — cannot reset data' });
    }

    const seedPath = join(__dirname, '../data/competitors-seed.json');
    const seedData = JSON.parse(readFileSync(seedPath, 'utf-8'));

    await Competitor.deleteMany({});
    await Competitor.insertMany(seedData);
    clearCompetitorsCache();

    res.json({
      success: true,
      message: `Database reset complete — ${seedData.length} companies imported`,
      companies: seedData.map(c => ({ id: c.id, name: c.name, industry: c.industry }))
    });
  } catch (err) {
    console.error('Admin reset error:', err);
    res.status(500).json({ error: 'Reset failed: ' + err.message });
  }
});

export default router;
