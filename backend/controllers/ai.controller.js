import OpenAI from "openai";
import Competitor from "../models/Competitor.js";
import Alert from "../models/Alert.js";
import { get } from "../data/store.js";

// Initialize OpenAI client only if API key is available
function getClient() {
  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'YOUR_OPENAI_KEY_HERE') {
    return null;
  }

  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });
}

// Helper function to fetch data from MongoDB or JSON store
async function fetchData() {
  let competitors = [];
  let alerts = [];

  try {
    competitors = await Competitor.find().lean();
    alerts = await Alert.find().lean();
    
    // If MongoDB is empty, fallback to JSON store
    if (competitors.length === 0) {
      competitors = await get('competitors');
    }
    if (alerts.length === 0) {
      alerts = await get('alerts');
    }
  } catch (err) {
    // If MongoDB fails, use JSON store
    competitors = await get('competitors');
    alerts = await get('alerts');
  }

  return { competitors, alerts };
}

export async function getAiInsights(req, res) {
  try {
    // Check if OpenAI client is initialized
    const client = getClient();
    if (!client) {
      return res.status(503).json({
        error: "OpenAI API not configured",
        hint: "Please add your OPENAI_API_KEY to backend/.env file",
        details: "The OPENAI_API_KEY environment variable is missing or set to placeholder value"
      });
    }

    const { windowDays = 14 } = req.body || {};

    // Get real data from MongoDB or fallback to JSON store
    const { competitors, alerts } = await fetchData();

    // Calculate basic stats
    const stats = {
      totalCompetitors: competitors.length,
      activeMonitoring: competitors.filter(c => c.status === 'active').length,
      totalAlerts: alerts.length,
      avgMarketShare: (competitors.reduce((sum, c) => sum + (c.marketShare || 0), 0) / Math.max(1, competitors.length)).toFixed(1)
    };

    // Recent alerts (within windowDays) are flagged separately, but the full
    // alert history is always sent so the AI analyzes ALL the data, not just
    // a recent slice of it.
    const windowDate = new Date();
    windowDate.setDate(windowDate.getDate() - windowDays);
    const recentAlertIds = new Set(
      alerts
        .filter(alert => new Date(alert.timestamp || alert.createdAt) >= windowDate)
        .map(a => String(a._id || a.id))
    );

    // Prepare data for AI — every competitor with full metrics/socialMedia, and the
    // complete alert history (flagged as recent/older), not a trimmed subset.
    const payload = {
      windowDays,
      stats,
      competitors: competitors.map(c => ({
        name: c.name,
        industry: c.industry,
        website: c.website,
        status: c.status,
        marketShare: c.marketShare,
        employees: c.employees,
        metrics: c.metrics,
        socialMedia: c.socialMedia
      })),
      totalAlertCount: alerts.length,
      alerts: alerts.map(a => ({
        type: a.type,
        severity: a.severity,
        competitor: a.competitor || a.competitorName,
        message: a.message,
        timestamp: a.timestamp || a.createdAt,
        recent: recentAlertIds.has(String(a._id || a.id))
      }))
    };

    const prompt = `
You are a competitor analysis assistant for small businesses.
Analyze ALL of the following competitor and alert data (every competitor and every
alert listed below, not just a sample) and provide strategic insights.

DATA:
${JSON.stringify(payload, null, 2)}

Please provide:
1) **Summary** (3-5 lines overview of the competitive landscape)
2) **5 Key Insights** (bullet points about trends, patterns, and important observations)
3) **Top 3 Risks** (potential threats or concerns)
4) **Top 3 Opportunities** (areas for competitive advantage or growth)
5) **3 Recommended Actions** (specific, actionable steps to take)

Format your response clearly with headers and bullet points for easy reading.
`;

    const resp = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        { role: "system", content: "You are a business intelligence expert specializing in competitive analysis. Be concise, actionable, and data-driven in your insights." },
        { role: "user", content: prompt }
      ],
      temperature: 0.3,
      max_tokens: 2000
    });

    const text = resp.choices?.[0]?.message?.content ?? "";
    res.json({ text, dataSnapshot: { stats, competitorCount: competitors.length, alertCount: alerts.length } });
  } catch (e) {
    console.error("AI Insights Error:", e);
    res.status(500).json({ 
      error: "AI analysis failed", 
      details: String(e?.message || e),
      hint: e?.message?.includes('API key') ? "Please check your OPENAI_API_KEY in backend/.env" : undefined
    });
  }
}

// Get AI-enhanced analysis for every competitor (not just a handful).
// All competitors are sent to the model in a single batched request — both so
// ALL of them get analyzed, and to avoid the rate-limit/cost problem that firing
// one OpenAI call per competitor would cause.
export async function getAiCompetitorAnalysis(req, res) {
  try {
    const client = getClient();
    if (!client) {
      return res.status(503).json({
        error: "OpenAI API not configured",
        hint: "Please add your OPENAI_API_KEY to backend/.env file"
      });
    }

    const { competitors, alerts } = await fetchData();

    if (competitors.length === 0) {
      return res.json({ analyses: [], total: 0 });
    }

    const competitorAlertCounts = (competitor) => {
      const matching = alerts.filter(a =>
        a.competitor === competitor.name ||
        a.competitorName === competitor.name ||
        String(a.competitorId) === String(competitor._id || competitor.id)
      );
      return {
        total: matching.length,
        highSeverity: matching.filter(a => a.severity === 'high' || a.severity === 'critical').length
      };
    };

    const input = competitors.map((c, idx) => {
      const alertStats = competitorAlertCounts(c);
      return {
        index: idx,
        name: c.name,
        industry: c.industry,
        marketShare: c.marketShare,
        webTraffic: c.metrics?.webTraffic ?? 0,
        growthRate: c.metrics?.growthRate ?? 0,
        customerSatisfaction: c.metrics?.customerSatisfaction ?? 0,
        totalAlerts: alertStats.total,
        highSeverityAlerts: alertStats.highSeverity
      };
    });

    const prompt = `Analyze EVERY competitor in the JSON array below — there are ${input.length} competitors total and every single one must appear in your response, none may be skipped or summarized away.

COMPETITORS:
${JSON.stringify(input, null, 2)}

Respond with ONLY a JSON object of this exact shape (no markdown, no extra text):
{
  "analyses": [
    { "index": 0, "analysis": "2-3 concise sentences covering: key strength, main risk, strategic recommendation.", "riskLevel": "low" | "medium" | "high" }
  ]
}
The "analyses" array must contain exactly ${input.length} entries, one per competitor, matching each "index" from the input.`;

    let parsed;
    try {
      const resp = await client.chat.completions.create({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [
          { role: "system", content: "You are a concise business analyst. You always analyze every item given to you, never skipping any, and always reply with valid JSON only." },
          { role: "user", content: prompt }
        ],
        temperature: 0.4,
        max_tokens: 4000,
        response_format: { type: "json_object" }
      });
      parsed = JSON.parse(resp.choices?.[0]?.message?.content || "{}");
    } catch (err) {
      console.error("Batched AI competitor analysis failed:", err);
      return res.status(500).json({
        error: "Failed to generate competitor analysis",
        details: String(err?.message || err)
      });
    }

    const byIndex = new Map((parsed.analyses || []).map(a => [a.index, a]));

    const analyses = competitors.map((competitor, idx) => {
      const result = byIndex.get(idx);
      const alertStats = competitorAlertCounts(competitor);
      return {
        competitorId: competitor._id || competitor.id,
        competitorName: competitor.name,
        analysis: result?.analysis || "Analysis unavailable",
        riskLevel: result?.riskLevel || (alertStats.highSeverity > 0 ? 'high' : 'medium')
      };
    });

    res.json({ analyses, total: analyses.length });
  } catch (e) {
    console.error("AI Competitor Analysis Error:", e);
    res.status(500).json({
      error: "Failed to generate competitor analysis",
      details: String(e?.message || e)
    });
  }
}

// Get AI-enhanced dashboard stats with predictions
export async function getAiDashboardStats(req, res) {
  try {
    const client = getClient();
    if (!client) {
      // Return basic stats without AI enhancement
      const { competitors, alerts } = await fetchData();
      const stats = {
        totalCompetitors: competitors.length,
        activeMonitoring: competitors.filter(c => c.status === 'active').length,
        totalAlerts: alerts.length,
        avgMarketShare: (competitors.reduce((sum, c) => sum + (c.marketShare || 0), 0) / Math.max(1, competitors.length)).toFixed(1),
        aiEnhanced: false
      };
      return res.json(stats);
    }

    const { competitors, alerts } = await fetchData();

    // Calculate basic stats
    const stats = {
      totalCompetitors: competitors.length,
      activeMonitoring: competitors.filter(c => c.status === 'active').length,
      totalAlerts: alerts.length,
      avgMarketShare: (competitors.reduce((sum, c) => sum + (c.marketShare || 0), 0) / Math.max(1, competitors.length)).toFixed(1)
    };

    // Get AI prediction for next period
    const prompt = `Based on this competitive data, provide a one-sentence prediction:

Total Competitors: ${stats.totalCompetitors}
Active Monitoring: ${stats.activeMonitoring}
Total Alerts: ${stats.totalAlerts}
Avg Market Share: ${stats.avgMarketShare}%
Recent High Alerts: ${alerts.filter(a => a.severity === 'high' || a.severity === 'critical').length}

Predict the most likely market development in the next 30 days.`;

    try {
      const resp = await client.chat.completions.create({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [
          { role: "system", content: "You are a market analyst. Provide one clear prediction sentence." },
          { role: "user", content: prompt }
        ],
        temperature: 0.5,
        max_tokens: 100
      });

      stats.aiPrediction = resp.choices?.[0]?.message?.content || null;
      stats.aiEnhanced = true;
    } catch (err) {
      console.error("AI prediction failed:", err);
      stats.aiEnhanced = false;
    }

    res.json(stats);
  } catch (e) {
    console.error("AI Dashboard Stats Error:", e);
    res.status(500).json({ error: "Failed to generate dashboard stats" });
  }
}
