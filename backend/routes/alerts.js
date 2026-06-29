import express from 'express';
import Alert from '../models/Alert.js';
import { get } from '../data/store.js';

const router = express.Router();

// GET /api/alerts
router.get('/', async (req, res) => {
  try {
    let alerts = [];
    try {
      alerts = await Alert.find().lean();
    } catch (err) {
      alerts = await get('alerts');
    }
    res.json({ alerts, total: alerts.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load alerts' });
  }
});

export default router;
