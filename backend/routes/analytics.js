import express from 'express';
import Competitor from '../models/Competitor.js';
import { get } from '../data/store.js';

const router = express.Router();

// GET /api/analytics/trends
router.get('/trends', async (req, res) => {
  try {
    let competitors = [];
    try {
      competitors = await Competitor.find().lean();
    } catch (err) {
      competitors = await get('competitors');
    }

    const labels = ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6', 'Week 7'];

    const datasets = competitors.slice(0, 3).map((comp, idx) => ({
      label: comp.name,
      data: Array.from({ length: labels.length }, () => Math.floor(Math.random() * 100) + 50),
      borderColor: ['#3b82f6', '#10b981', '#f59e0b'][idx % 3],
      tension: 0.4
    }));

    res.json({ labels, datasets });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load trends' });
  }
});

export default router;
