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

// Helper function to fetch competitors from MongoDB or JSON store
async function fetchData() {
  let competitors = [];

  try {
    competitors = await Competitor.find().lean();
    if (competitors.length === 0) {
      competitors = await get('competitors');
    }
  } catch (err) {
    competitors = await get('competitors');
  }

  return { competitors };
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

    const { competitors } = await fetchData();

    const stats = {
      totalCompetitors: competitors.length,
      activeMonitoring: competitors.filter(c => c.status === 'active').length,
      avgMarketShare: (competitors.reduce((sum, c) => sum + (c.marketShare || 0), 0) / Math.max(1, competitors.length)).toFixed(1)
    };

    const payload = {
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
      }))
    };

    const prompt = `
You are a competitor analysis assistant for small businesses.
Analyze ALL of the following competitor data (every competitor listed below, not just a sample) and provide strategic insights.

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
    res.json({ text, dataSnapshot: { stats, competitorCount: competitors.length } });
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

    const { competitors } = await fetchData();

    if (competitors.length === 0) {
      return res.json({ analyses: [], total: 0 });
    }

    const input = competitors.map((c, idx) => ({
      index: idx,
      name: c.name,
      industry: c.industry,
      marketShare: c.marketShare,
      webTraffic: c.metrics?.webTraffic ?? 0,
      growthRate: c.metrics?.growthRate ?? 0,
      customerSatisfaction: c.metrics?.customerSatisfaction ?? 0
    }));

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
      return {
        competitorId: competitor._id || competitor.id,
        competitorName: competitor.name,
        analysis: result?.analysis || "Analysis unavailable",
        riskLevel: result?.riskLevel || 'medium'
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

async function fetchAlertCounts() {
  let alerts = [];
  try {
    alerts = await Alert.find().lean();
    if (alerts.length === 0) alerts = await get('alerts');
  } catch (err) {
    alerts = await get('alerts');
  }
  return { totalAlerts: alerts.length, unreadAlerts: alerts.filter(a => !a.isRead).length };
}

// Get AI-enhanced dashboard stats with predictions
export async function getAiDashboardStats(req, res) {
  try {
    const client = getClient();
    const alertCounts = await fetchAlertCounts();

    if (!client) {
      // Return basic stats without AI enhancement
      const { competitors } = await fetchData();
      const stats = {
        totalCompetitors: competitors.length,
        activeMonitoring: competitors.filter(c => c.status === 'active').length,
        ...alertCounts,
        avgMarketShare: (competitors.reduce((sum, c) => sum + (c.marketShare || 0), 0) / Math.max(1, competitors.length)).toFixed(1),
        aiEnhanced: false
      };
      return res.json(stats);
    }

    const { competitors } = await fetchData();

    const stats = {
      totalCompetitors: competitors.length,
      activeMonitoring: competitors.filter(c => c.status === 'active').length,
      ...alertCounts,
      avgMarketShare: (competitors.reduce((sum, c) => sum + (c.marketShare || 0), 0) / Math.max(1, competitors.length)).toFixed(1)
    };

    const prompt = `Based on this competitive data, provide a one-sentence prediction:

Total Competitors: ${stats.totalCompetitors}
Active Monitoring: ${stats.activeMonitoring}
Avg Market Share: ${stats.avgMarketShare}%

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
