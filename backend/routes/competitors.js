import express from 'express';
import mongoose from 'mongoose';
import Competitor from '../models/Competitor.js';
import { get, append, nextId } from '../data/store.js';

const router = express.Router();

// Maps any industry string → one of the 7 fixed industries.
// Handles old data, user-typed values, and partial matches.
const INDUSTRY_ALIASES = {
  // Technology
  technology: 'Technology', tech: 'Technology', it: 'Technology', software: 'Technology',
  saas: 'Technology', ai: 'Technology', ml: 'Technology', 'machine learning': 'Technology',
  'artificial intelligence': 'Technology', cloud: 'Technology', 'cloud infrastructure': 'Technology',
  cybersecurity: 'Technology', telecommunications: 'Technology', hardware: 'Technology',
  internet: 'Technology', 'data analytics': 'Technology', 'big data': 'Technology',
  // EdTech
  edtech: 'EdTech', education: 'EdTech', 'e-learning': 'EdTech', elearning: 'EdTech',
  'online education': 'EdTech', learning: 'EdTech', training: 'EdTech',
  // Real Estate Tech
  'real estate tech': 'Real Estate Tech', 'real estate': 'Real Estate Tech',
  proptech: 'Real Estate Tech', property: 'Real Estate Tech', realestate: 'Real Estate Tech',
  'real estate technology': 'Real Estate Tech',
  // HealthTech
  healthtech: 'HealthTech', healthcare: 'HealthTech', health: 'HealthTech',
  medtech: 'HealthTech', medical: 'HealthTech', telemedicine: 'HealthTech',
  pharma: 'HealthTech', pharmaceutical: 'HealthTech', biotech: 'HealthTech',
  'health technology': 'HealthTech',
  // Logistics Tech
  'logistics tech': 'Logistics Tech', logistics: 'Logistics Tech', 'supply chain': 'Logistics Tech',
  transportation: 'Logistics Tech', freight: 'Logistics Tech', shipping: 'Logistics Tech',
  delivery: 'Logistics Tech', 'logistics technology': 'Logistics Tech',
  // E-Commerce
  'e-commerce': 'E-Commerce', ecommerce: 'E-Commerce', retail: 'E-Commerce',
  'online retail': 'E-Commerce', marketplace: 'E-Commerce', shopping: 'E-Commerce',
  'online shopping': 'E-Commerce',
  // FinTech
  fintech: 'FinTech', finance: 'FinTech', 'financial services': 'FinTech',
  financial: 'FinTech', payments: 'FinTech', banking: 'FinTech', insurance: 'FinTech',
  investment: 'FinTech', 'financial technology': 'FinTech', crypto: 'FinTech',
  cryptocurrency: 'FinTech',
};

const VALID_INDUSTRIES = new Set(['Technology', 'EdTech', 'Real Estate Tech', 'HealthTech', 'Logistics Tech', 'E-Commerce', 'FinTech']);

function mapIndustry(industry) {
  if (!industry) return 'Technology';
  if (VALID_INDUSTRIES.has(industry)) return industry;
  return INDUSTRY_ALIASES[industry.toLowerCase().trim()] || 'Technology';
}

// True when MongoDB is connected; writes go to Mongo, otherwise to the JSON store.
const useMongo = () => mongoose.connection.readyState === 1;

let competitorsCache = null;
let cacheTime = 0;
const CACHE_DURATION = 5000; // 5 seconds

export function clearCompetitorsCache() {
  competitorsCache = null;
  cacheTime = 0;
}

router.get('/', async (req, res) => {
  try {
    const search = (req.query.search || '').toLowerCase().trim();
    const industry = req.query.industry || '';
    const status = req.query.status || '';
    const year = req.query.year || '';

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

    // Normalize all industries to the 7 fixed values before filtering.
    const normalized = competitors.map((c) => ({
      ...c,
      industry: mapIndustry(c.industry)
    }));

    let filtered = normalized.filter((c) => {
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

    // When a year is requested:
    //   - Companies with yearData that includes this year → show (with overlay)
    //   - Companies with yearData that does NOT include this year → hide
    //   - Companies with empty/no yearData → always show (legacy compatibility)
    if (year && ['2022', '2023', '2024'].includes(year)) {
      filtered = filtered.filter((c) => {
        const yd = c.yearData;
        if (!yd || Object.keys(yd).length === 0) return true;
        return yd[year] != null;
      });

      filtered = filtered.map((c) => {
        const yd = c.yearData?.[year];
        if (!yd) return c;
        return {
          ...c,
          marketShare: yd.marketShare ?? c.marketShare,
          metrics: { ...c.metrics, ...yd.metrics },
          socialMedia: { ...c.socialMedia, ...yd.socialMedia }
        };
      });
    }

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
    const { name, website, description, status, industry, marketShare, metrics, socialMedia, year } = req.body;

    if (!name || !website) {
      return res.status(400).json({ error: 'Name and website are required' });
    }

    const id = await nextId('competitors');

    const num = (v) => (v === undefined || v === null || v === '' || isNaN(Number(v)) ? 0 : Number(v));

    const metricsObj = {
      webTraffic: num(metrics?.webTraffic),
      growthRate: num(metrics?.growthRate),
      customerSatisfaction: num(metrics?.customerSatisfaction)
    };
    const socialObj = {
      twitter: num(socialMedia?.twitter),
      linkedin: num(socialMedia?.linkedin),
      facebook: num(socialMedia?.facebook)
    };

    // Build yearData: store entered data under the specified year so year-filter queries work.
    const yearData = {};
    if (year && ['2022', '2023', '2024'].includes(year)) {
      yearData[year] = {
        marketShare: num(marketShare),
        metrics: metricsObj,
        socialMedia: socialObj
      };
    }

    const newCompetitor = {
      id,
      name,
      website,
      description: description || '',
      status: status || 'active',
      industry: mapIndustry(industry),
      marketShare: num(marketShare),
      metrics: metricsObj,
      socialMedia: socialObj,
      yearData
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