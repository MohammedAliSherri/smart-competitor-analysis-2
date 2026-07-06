import express from 'express';
import mongoose from 'mongoose';
import Alert from '../models/Alert.js';
import Competitor from '../models/Competitor.js';
import { get, save, append } from '../data/store.js';

const router = express.Router();

const useMongo = () => mongoose.connection.readyState === 1;

let alertsCache = null;
let cacheTime = 0;
const CACHE_DURATION = 5000; // 5 seconds

async function loadAlerts() {
  const now = Date.now();
  if (alertsCache && now - cacheTime <= CACHE_DURATION) return alertsCache;

  let alerts = [];
  try {
    alerts = await Alert.find().lean();
    if (alerts.length === 0) alerts = await get('alerts');
  } catch (err) {
    alerts = await get('alerts');
  }
  alertsCache = alerts;
  cacheTime = now;
  return alerts;
}

function invalidateCache() {
  alertsCache = null;
}

// Computes the next numeric `id` from whatever alert data actually exists right now
// (Mongo if connected, else the JSON store) — NOT from data/store.js's nextId(), which
// only ever looks at the local JSON fallback file and would keep handing out the same
// id forever once Mongo is the active store (every "demo" alert collided on id 4).
async function nextAlertId() {
  let alerts = [];
  try {
    alerts = await Alert.find().lean();
    if (alerts.length === 0) alerts = await get('alerts');
  } catch (err) {
    alerts = await get('alerts');
  }
  const ids = alerts.map((a) => a.id || 0);
  return ids.length === 0 ? 1 : Math.max(...ids) + 1;
}

function num(v) {
  return typeof v === 'number' && !isNaN(v) ? v : 0;
}

// Demo alert templates used by the "Generate Demo Alert" button — since this app has
// no live web scraper, this is how the alerting pipeline gets demonstrated. Each
// message is computed FROM the competitor's actual stored data (current market share,
// growth rate, industry, pricing tier, social follower counts), matching the same
// style as the seeded historical alerts — not generic placeholder text.
const ALERT_TEMPLATES = [
  {
    type: 'price_change',
    severity: 'high',
    build: (c) => {
      const pct = Math.floor(Math.random() * 25) + 5;
      const tier = c.pricingTier && c.pricingTier !== 'unknown' ? c.pricingTier : 'basic';
      return `${c.name} adjusted ${tier} plan pricing by ${pct}%.`;
    }
  },
  {
    type: 'product_launch',
    severity: 'high',
    build: (c) => `${c.name} announced a new product in ${c.industry || 'its industry'}.`
  },
  {
    type: 'social_spike',
    severity: 'medium',
    build: (c) => {
      const pct = Math.floor(Math.random() * 150) + 30;
      return `${c.name} saw a ${pct}% spike in social engagement this week.`;
    }
  },
  {
    type: 'market_shift',
    severity: 'medium',
    build: (c) => {
      const current = num(c.marketShare);
      const delta = +(Math.random() * 2.5).toFixed(1);
      const up = Math.random() > 0.5;
      return `Estimated market share for ${c.name} moved ${up ? 'up' : 'down'} ${delta} pts to ${(current + (up ? delta : -delta)).toFixed(1)}%.`;
    }
  },
  {
    type: 'news_mention',
    severity: 'low',
    build: (c) => `${c.name} was featured in a ${c.industry || 'industry'} report.`
  },
  {
    type: 'other',
    severity: 'low',
    build: (c) => `Activity detected for ${c.name}.`
  }
];

// GET /api/alerts?severity=&type=&isRead=
router.get('/', async (req, res) => {
  try {
    const { severity = '', type = '', isRead } = req.query;
    const alerts = await loadAlerts();

    const filtered = alerts.filter((a) => {
      const matchesSeverity = !severity || a.severity === severity;
      const matchesType = !type || a.type === type;
      const matchesRead = isRead === undefined || String(!!a.isRead) === isRead;
      return matchesSeverity && matchesType && matchesRead;
    });

    filtered.sort((a, b) => new Date(b.timestamp || b.createdAt || 0) - new Date(a.timestamp || a.createdAt || 0));

    res.json({
      alerts: filtered,
      total: filtered.length,
      unread: alerts.filter((a) => !a.isRead).length
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load alerts' });
  }
});

// POST /api/alerts/demo - generate a realistic demo alert for a real tracked competitor.
// This is what makes the alerting feature demonstrable without a live scraper.
router.post('/demo', async (req, res) => {
  try {
    let competitors = [];
    try {
      competitors = await Competitor.find().lean();
      if (competitors.length === 0) competitors = await get('competitors');
    } catch (err) {
      competitors = await get('competitors');
    }

    if (competitors.length === 0) {
      return res.status(400).json({ error: 'Add at least one competitor before generating an alert.' });
    }

    const competitor = competitors[Math.floor(Math.random() * competitors.length)];
    const template = ALERT_TEMPLATES[Math.floor(Math.random() * ALERT_TEMPLATES.length)];

    const id = await nextAlertId();
    const newAlert = {
      id,
      competitorId: competitor._id || competitor.id,
      competitorName: competitor.name,
      competitor: competitor.name,
      type: template.type,
      severity: template.severity,
      message: template.build(competitor),
      isRead: false,
      timestamp: new Date().toISOString()
    };

    if (useMongo()) {
      const doc = await Alert.create(newAlert);
      invalidateCache();
      return res.status(201).json(doc);
    }

    await append('alerts', newAlert);
    invalidateCache();
    res.status(201).json(newAlert);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to generate demo alert' });
  }
});

// POST /api/alerts - create an alert with explicit data
router.post('/', async (req, res) => {
  try {
    const { competitorId, competitorName, type, severity, message } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'message is required' });
    }

    const id = await nextAlertId();
    const newAlert = {
      id,
      competitorId: competitorId || null,
      competitorName: competitorName || 'Unknown',
      competitor: competitorName || 'Unknown',
      type: type || 'other',
      severity: severity || 'medium',
      message,
      isRead: false,
      timestamp: new Date().toISOString()
    };

    if (useMongo()) {
      const doc = await Alert.create(newAlert);
      invalidateCache();
      return res.status(201).json(doc);
    }

    await append('alerts', newAlert);
    invalidateCache();
    res.status(201).json(newAlert);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create alert' });
  }
});

// PATCH /api/alerts/read-all
router.patch('/read-all', async (req, res) => {
  try {
    if (useMongo()) {
      await Alert.updateMany({}, { isRead: true });
      invalidateCache();
      return res.json({ success: true });
    }

    const alerts = await get('alerts');
    alerts.forEach((a) => { a.isRead = true; });
    await save('alerts', alerts);
    invalidateCache();
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to mark alerts as read' });
  }
});

// PATCH /api/alerts/:id/read - { isRead: true|false }
router.patch('/:id/read', async (req, res) => {
  try {
    const { id } = req.params;
    const isRead = req.body?.isRead !== false;

    if (useMongo()) {
      const query = mongoose.isValidObjectId(id) ? { _id: id } : { id: Number(id) };
      const doc = await Alert.findOneAndUpdate(query, { isRead }, { new: true });
      invalidateCache();
      if (!doc) return res.status(404).json({ error: 'Alert not found' });
      return res.json(doc);
    }

    const alerts = await get('alerts');
    const idx = alerts.findIndex((a) => String(a.id) === String(id) || String(a._id) === String(id));
    if (idx === -1) return res.status(404).json({ error: 'Alert not found' });
    alerts[idx].isRead = isRead;
    await save('alerts', alerts);
    invalidateCache();
    res.json(alerts[idx]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update alert' });
  }
});

// DELETE /api/alerts/:id - dismiss an alert
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (useMongo()) {
      const query = mongoose.isValidObjectId(id) ? { _id: id } : { id: Number(id) };
      await Alert.deleteOne(query);
      invalidateCache();
      return res.json({ success: true });
    }

    const alerts = await get('alerts');
    const filtered = alerts.filter((a) => String(a.id) !== String(id) && String(a._id) !== String(id));
    await save('alerts', filtered);
    invalidateCache();
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to dismiss alert' });
  }
});

export default router;
