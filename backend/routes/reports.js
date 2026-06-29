import express from 'express';
import jwt from 'jsonwebtoken';
import Alert from '../models/Alert.js';
import Competitor from '../models/Competitor.js';
import { get } from '../data/store.js';

const router = express.Router();

// Middleware to verify JWT token
function verifyToken(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// GET /api/reports/export-data - Get JSON data for PDF generation
router.get('/export-data', verifyToken, async (req, res) => {
  try {
    let alerts = [];
    let competitors = [];

    // Try MongoDB first
    try {
      alerts = await Alert.find().lean();
      competitors = await Competitor.find().lean();
    } catch (err) {
      // Fallback to JSON store
      alerts = await get('alerts');
      competitors = await get('competitors');
    }

    const reportData = {
      generatedAt: new Date().toISOString(),
      alerts: alerts || [],
      competitors: competitors || [],
      totalAlerts: (alerts || []).length,
      totalCompetitors: (competitors || []).length,
    };

    res.json(reportData);
  } catch (err) {
    console.error('Export data error:', err);
    res.status(500).json({ error: 'Failed to generate export data' });
  }
});

// GET /api/reports/alerts - Get alerts for export
router.get('/alerts', verifyToken, async (req, res) => {
  try {
    let alerts = [];
    
    try {
      alerts = await Alert.find().lean();
    } catch (err) {
      alerts = await get('alerts');
    }

    res.json({ alerts: alerts || [] });
  } catch (err) {
    console.error('Get alerts error:', err);
    res.status(500).json({ error: 'Failed to retrieve alerts' });
  }
});

// GET /api/reports/competitors - Get competitors for export
router.get('/competitors', verifyToken, async (req, res) => {
  try {
    let competitors = [];
    
    try {
      competitors = await Competitor.find().lean();
    } catch (err) {
      competitors = await get('competitors');
    }

    res.json({ competitors: competitors || [] });
  } catch (err) {
    console.error('Get competitors error:', err);
    res.status(500).json({ error: 'Failed to retrieve competitors' });
  }
});

export default router;
