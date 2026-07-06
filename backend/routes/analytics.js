import express from 'express';
import Competitor from '../models/Competitor.js';
import { get } from '../data/store.js';

const router = express.Router();

const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'];

// GET /api/analytics/trends
// Returns market share progression across 2022→2023→2024 for the top 5 competitors (by 2024 market share).
// Used by the Dashboard trends chart to show real year-over-year movement.
router.get('/trends', async (req, res) => {
  try {
    let competitors = [];
    try {
      competitors = await Competitor.find().lean();
      if (competitors.length === 0) competitors = await get('competitors');
    } catch (err) {
      competitors = await get('competitors');
    }

    if (competitors.length === 0) {
      return res.json({ labels: ['2022', '2023', '2024'], datasets: [] });
    }

    // Top 5 by current (2024) market share — most representative trend lines
    const top5 = [...competitors]
      .sort((a, b) => (b.marketShare || 0) - (a.marketShare || 0))
      .slice(0, 5);

    const years = ['2022', '2023', '2024'];

    const datasets = top5.map((comp, idx) => ({
      label: comp.name,
      data: years.map((yr) => {
        if (yr === '2024') return comp.marketShare || 0;
        return comp.yearData?.[yr]?.marketShare ?? comp.marketShare ?? 0;
      }),
      borderColor: CHART_COLORS[idx % CHART_COLORS.length],
      backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] + '22',
      tension: 0.4,
      fill: false,
      pointRadius: 5,
      pointHoverRadius: 7
    }));

    res.json({ labels: years, datasets });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load trends' });
  }
});

export default router;
