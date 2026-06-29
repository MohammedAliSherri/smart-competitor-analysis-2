import express from 'express';
import mongoose from 'mongoose';
import Competitor from '../models/Competitor.js';
import { get, append, nextId } from '../data/store.js';

const router = express.Router();

// True when MongoDB is connected; writes go to Mongo, otherwise to the JSON store.
const useMongo = () => mongoose.connection.readyState === 1;

let competitorsCache = null;
let cacheTime = 0;
const CACHE_DURATION = 5000; // 5 seconds

router.get('/', async (req, res) => {
  try {
    const search = (req.query.search || '').toLowerCase().trim();
    const industry = req.query.industry || '';
    const status = req.query.status || '';

    let competitors = [];

    const now = Date.now();
    if (!competitorsCache || now - cacheTime > CACHE_DURATION) {
      try {
        competitors = await Competitor.find().lean();
        if (competitors.length === 0) {
          competitors = await get('competitors');
        }
      } catch (err) {
        competitors = await get('competitors');
      }
      competitorsCache = competitors;
      cacheTime = now;
    } else {
      competitors = competitorsCache;
    }

    let filtered = competitors.filter((c) => {
      const matchesSearch =
        !search ||
        c.name?.toLowerCase().includes(search) ||
        c.website?.toLowerCase().includes(search) ||
        c.industry?.toLowerCase().includes(search) ||
        c.status?.toLowerCase().includes(search);

      const matchesIndustry =
        !industry || c.industry === industry;

      const matchesStatus =
        !status || c.status === status;

      return matchesSearch && matchesIndustry && matchesStatus;
    });

    res.json({
      competitors: filtered,
      total: filtered.length
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load competitors' });
  }
});

// POST /api/competitors - Add a new competitor using only the data the user provided.
router.post('/', async (req, res) => {
  try {
    const { name, website, description, status, industry, marketShare, metrics, socialMedia } = req.body;

    if (!name || !website) {
      return res.status(400).json({ error: 'Name and website are required' });
    }

    const id = await nextId('competitors');

    const num = (v) => (v === undefined || v === null || v === '' || isNaN(Number(v)) ? 0 : Number(v));

    const newCompetitor = {
      id,
      name,
      website,
      description: description || '',
      status: status || 'active',
      industry: industry || 'Other',
      marketShare: num(marketShare),
      metrics: {
        webTraffic: num(metrics?.webTraffic),
        growthRate: num(metrics?.growthRate),
        customerSatisfaction: num(metrics?.customerSatisfaction)
      },
      socialMedia: {
        twitter: num(socialMedia?.twitter),
        linkedin: num(socialMedia?.linkedin),
        facebook: num(socialMedia?.facebook)
      }
    };

    if (useMongo()) {
      const doc = await Competitor.create(newCompetitor);
      competitorsCache = null; // invalidate cache
      return res.status(201).json(doc);
    }

    await append('competitors', newCompetitor);

    // Invalidate cache
    competitorsCache = null;

    res.status(201).json(newCompetitor);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add competitor' });
  }
});

export default router;