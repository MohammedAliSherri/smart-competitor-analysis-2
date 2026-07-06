import express from 'express';
import Competitor from '../models/Competitor.js';
import Alert from '../models/Alert.js';
import { get } from '../data/store.js';

const router = express.Router();

// GET /api/dashboard/stats
router.get('/stats', async (req, res) => {
    try {
        let competitors = [];
        let alerts = [];
        const year = req.query.year || '';

        try {
            competitors = await Competitor.find().lean();
            alerts = await Alert.find().lean();
            if (alerts.length === 0) alerts = await get('alerts');
        } catch (err) {
            competitors = await get('competitors');
            alerts = await get('alerts');
        }

        const getShare = (c) => {
            if (year && ['2022', '2023', '2024'].includes(year) && c.yearData?.[year]?.marketShare != null) {
                return c.yearData[year].marketShare;
            }
            return c.marketShare || 0;
        };

        const stats = {
            totalCompetitors: competitors.length,
            activeMonitoring: competitors.filter(c => c.status === 'active').length,
            totalAlerts: alerts.length,
            unreadAlerts: alerts.filter(a => !a.isRead).length,
            avgMarketShare: (competitors.reduce((sum, c) => sum + getShare(c), 0) / Math.max(1, competitors.length)).toFixed(1)
        };

        res.json(stats);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to load stats' });
    }
});

// GET /api/dashboard/analysis
router.get('/analysis', async (req, res) => {
    try {
        let competitors = [];

        try {
            competitors = await Competitor.find().lean();
            if (competitors.length === 0) {
                competitors = await get('competitors');
            }
        } catch (err) {
            competitors = await get('competitors');
        }

        if (competitors.length === 0) {
            return res.json({ analysis: [] });
        }

        const analysis = competitors.map(competitor => {
            const { metrics, marketShare, name } = competitor;

            // Calculate analysis metrics — webTraffic stored in M/mo; normalize to 0-1 range (~max 3800 for Microsoft)
            const trafficScore = Math.min(1, (metrics.webTraffic || 0) / 3800);
            const growthScore = Math.max(0, (metrics.growthRate || 0) + 10) / 20; // Normalize growth rate
            const satisfactionScore = (metrics.customerSatisfaction || 0) / 100;
            const socialScore = ((metrics.socialMedia?.twitter || 0) + (metrics.socialMedia?.linkedin || 0) + (metrics.socialMedia?.facebook || 0)) / 10000;

            const overallScore = (trafficScore * 0.3 + growthScore * 0.3 + satisfactionScore * 0.2 + socialScore * 0.2) * 100;

            return {
                id: competitor.id || competitor._id,
                name,
                overallScore: Math.round(overallScore),
                riskLevel: overallScore > 80 ? 'High' : overallScore > 60 ? 'Medium' : 'Low',
                opportunityLevel: (metrics.growthRate || 0) > 5 ? 'High' : (metrics.growthRate || 0) > 0 ? 'Medium' : 'Low',
                metrics: {
                    webTraffic: metrics.webTraffic,
                    growthRate: metrics.growthRate,
                    customerSatisfaction: metrics.customerSatisfaction,
                    socialFollowers: (metrics.socialMedia?.twitter || 0) + (metrics.socialMedia?.linkedin || 0) + (metrics.socialMedia?.facebook || 0)
                },
                lastScraped: competitor.lastScraped
            };
        });

        res.json({ analysis });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to load analysis' });
    }
});

export default router;
