import express from "express";
import { getAiInsights, getAiCompetitorAnalysis, getAiDashboardStats } from "../controllers/ai.controller.js";

const router = express.Router();

// POST /api/ai/insights - Generate comprehensive AI insights
router.post("/insights", getAiInsights);

// GET /api/ai/competitor-analysis - Get AI analysis for each competitor
router.get("/competitor-analysis", getAiCompetitorAnalysis);

// GET /api/ai/dashboard-stats - Get AI-enhanced dashboard stats with predictions
router.get("/dashboard-stats", getAiDashboardStats);

export default router;
