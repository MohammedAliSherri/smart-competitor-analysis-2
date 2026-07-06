import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'

const app = new Hono()

// Backend API configuration
const BACKEND_API = 'http://localhost:5000/api'

// Enable CORS for API routes
app.use('/api/*', cors())

// Serve static files from public directory
app.use('/static/*', serveStatic({ root: './public' }))

// Helper function to fetch from backend with error handling
async function fetchFromBackend(endpoint: string, options?: RequestInit) {
  try {
    const response = await fetch(`${BACKEND_API}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    })
    
    if (!response.ok) {
      throw new Error(`Backend API error: ${response.status}`)
    }
    
    return await response.json()
  } catch (error) {
    console.error(`Error fetching ${endpoint}:`, error)
    throw error
  }
}

// API Routes - Proxy to real backend with MongoDB and AI
app.get('/api/competitors', async (c) => {
  try {
    const data = await fetchFromBackend('/competitors')
    return c.json(data)
  } catch (error) {
    return c.json({ error: 'Failed to fetch competitors', competitors: [], total: 0 }, 500)
  }
})

app.get('/api/competitors/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const data = await fetchFromBackend(`/competitors/${id}`)
    return c.json(data)
  } catch (error) {
    return c.json({ error: 'Competitor not found' }, 404)
  }
})

app.post('/api/competitors', async (c) => {
  try {
    const body = await c.req.json()
    const data = await fetchFromBackend('/competitors', {
      method: 'POST',
      body: JSON.stringify(body)
    })
    return c.json(data)
  } catch (error) {
    return c.json({ error: 'Failed to add competitor' }, 500)
  }
})


app.get('/api/alerts', async (c) => {
  try {
    const data = await fetchFromBackend('/alerts')
    return c.json(data)
  } catch (error) {
    return c.json({ error: 'Failed to fetch alerts', alerts: [], total: 0 }, 500)
  }
})

app.get('/api/dashboard/stats', async (c) => {
  try {
    const data = await fetchFromBackend('/dashboard/stats')
    return c.json(data)
  } catch (error) {
    return c.json({
      error: 'Failed to fetch stats',
      totalCompetitors: 0,
      activeMonitoring: 0,
      totalAlerts: 0,
      avgMarketShare: 0
    }, 500)
  }
})

app.get('/api/analytics/trends', async (c) => {
  try {
    const data = await fetchFromBackend('/analytics/trends')
    return c.json(data)
  } catch (error) {
    return c.json({ 
      error: 'Failed to fetch trends',
      labels: [],
      datasets: []
    }, 500)
  }
})

// AI Insights endpoint - Proxy to backend AI controller
app.post('/api/ai/insights', async (c) => {
  try {
    const body = await c.req.json()
    const data = await fetchFromBackend('/ai/insights', {
      method: 'POST',
      body: JSON.stringify(body)
    })
    return c.json(data)
  } catch (error) {
    return c.json({ 
      error: 'Failed to generate AI insights',
      details: 'Please ensure OpenAI API key is configured in backend/.env'
    }, 500)
  }
})

// AI Competitor Analysis endpoint - Get AI analysis for each competitor
app.get('/api/ai/competitor-analysis', async (c) => {
  try {
    const data = await fetchFromBackend('/ai/competitor-analysis')
    return c.json(data)
  } catch (error) {
    return c.json({ 
      error: 'Failed to generate competitor analysis',
      analyses: []
    }, 500)
  }
})

// AI-Enhanced Dashboard Stats endpoint
app.get('/api/ai/dashboard-stats', async (c) => {
  try {
    const data = await fetchFromBackend('/ai/dashboard-stats')
    return c.json(data)
  } catch (error) {
    return c.json({ 
      error: 'Failed to fetch AI-enhanced stats',
      totalCompetitors: 0,
      activeMonitoring: 0,
      avgMarketShare: 0,
      aiEnhanced: false
    }, 500)
  }
})

// Main page
app.get('/', (c) => {
  return c.html(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Rivanta - Smart Competitor Analysis & Monitoring Platform</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
        <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
        <link href="/static/styles.css" rel="stylesheet">
        <style>
            body {
                background-image: url('https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=2000&q=80');
                background-size: cover;
                background-attachment: fixed;
                background-position: center;
            }
            body::before {
                content: '';
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(249, 250, 251, 0.95);
                z-index: -1;
            }
        </style>
    </head>
    <body class="bg-gray-50">
        <!-- Navigation -->
        <nav class="bg-gradient-to-r from-blue-600 to-blue-800 text-white shadow-lg">
            <div class="container mx-auto px-6 py-4">
                <div class="flex items-center justify-between">
                    <a href="#home" class="flex items-center space-x-3">
                        <i class="fas fa-chart-line text-3xl"></i>
                        <div>
                            <h1 class="text-2xl font-bold">Rivanta</h1>
                            <p class="text-sm text-blue-100">Smart Analysis & Monitoring</p>
                        </div>
                    </a>
                    <div id="mainNavLinks" class="hidden md:flex space-x-6">
                        <a href="#home" class="nav-link">
                            <i class="fas fa-home mr-2"></i>Home
                        </a>
                        <a href="#dashboard" class="nav-link">
                            <i class="fas fa-chart-line mr-2"></i>Dashboard
                        </a>
                        <a href="#competitors" class="nav-link">
                            <i class="fas fa-users mr-2"></i>Competitors
                        </a>
                        <a href="#analytics" class="nav-link">
                            <i class="fas fa-chart-bar mr-2"></i>Analytics
                        </a>
                        <a href="#comparison" class="nav-link">
                            <i class="fas fa-layer-group mr-2"></i>Compare
                        </a>
                        <a href="#alerts" class="nav-link relative">
                            <i class="fas fa-bell mr-2"></i>Alerts
                            <span id="navAlertBadge" class="hidden absolute -top-1 -right-2 bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5 leading-none">0</span>
                        </a>
                        <a href="#login" class="nav-link auth-link">
                            <i class="fas fa-sign-in-alt mr-2"></i>Login
                        </a>
                        <a href="#signup" class="nav-link auth-link">
                            <i class="fas fa-user-plus mr-2"></i>Sign Up
                        </a>
                    </div>
                    <button class="md:hidden text-white">
                        <i class="fas fa-bars text-2xl"></i>
                    </button>
                </div>
            </div>
        </nav>

        <!-- Main Content -->
        <div class="container mx-auto px-6 py-8">
            <!-- Home Section -->
            <section id="home" class="page-section active bg-white rounded-3xl shadow-lg p-10 mb-12">
                <div class="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] items-center">
                    <div>
                        <span class="inline-flex items-center px-4 py-2 rounded-full bg-blue-100 text-blue-700 text-sm font-semibold mb-4">
                            <i class="fas fa-star mr-2"></i>Trusted by 1000+ Businesses</span>
                        <h2 class="text-5xl font-bold text-gray-900 mb-6">Turn competitor data into strategic advantage.</h2>
                        <p class="text-gray-700 leading-9 text-lg mb-8">Rivanta gives you real-time visibility into your competitive landscape with AI-powered insights and comprehensive market analysis that drives smarter business decisions.</p>
                        <div class="flex flex-col sm:flex-row gap-4">
                            <a href="#company-setup" onclick="navigateToSection('company-setup'); return false;" class="btn-primary inline-flex items-center justify-center">Start Monitoring</a>
                            <button type="button" onclick="showAboutModal()" class="btn-secondary inline-flex items-center justify-center">See how it works</button>
                        </div>
                        <div id="homeAuthButtons" class="flex flex-col sm:flex-row gap-4 mt-6">
                            <button id="homeSignInBtn" type="button" onclick="navigateToSection('login')" class="btn-secondary">Sign In</button>
                            <button id="homeSignUpBtn" type="button" onclick="navigateToSection('signup')" class="btn-primary">Get Started Free</button>
                            <button id="homeDashboardBtn" type="button" onclick="navigateToSection('dashboard')" class="btn-primary hidden">Go to Dashboard</button>
                        </div>

                        <div class="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div class="home-feature-card">
                                <strong><i class="fas fa-layer-group text-blue-600 mr-2"></i>Industry Comparison</strong>
                                <p class="mt-2 text-sm text-gray-600">Compare competitors side-by-side within and across industries.</p>
                            </div>
                            <div class="home-feature-card">
                                <strong><i class="fas fa-brain text-purple-600 mr-2"></i>AI Insights</strong>
                                <p class="mt-2 text-sm text-gray-600">Leverage machine learning for predictive analysis and strategic recommendations.</p>
                            </div>
                            <div class="home-feature-card">
                                <strong><i class="fas fa-chart-line text-green-600 mr-2"></i>Visual Analytics</strong>
                                <p class="mt-2 text-sm text-gray-600">Compare performance metrics, market share, and trends at a glance.</p>
                            </div>
                        </div>
                    </div>
                    <div class="space-y-6">
                        <div class="home-hero-card bg-gradient-to-br from-blue-600 to-purple-600 text-white p-8 shadow-xl rounded-3xl">
                            <div class="flex items-center gap-3 mb-4">
                                <span class="text-sm uppercase tracking-[0.25em] text-blue-100">Top rated</span>
                                <span class="text-2xl">★★★★★</span>
                            </div>
                            <p class="text-slate-100 leading-8">"We discovered three emerging competitors we didn't know about. Rivanta's insights shaped our entire product strategy for the next year."</p>
                            <div class="mt-6 flex items-center gap-3 text-sm text-blue-100">
                                <img class="w-12 h-12 rounded-full border border-white/20" src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&q=80" alt="User avatar">
                                <div>
                                    <p class="font-semibold">Sarah Mitchell</p>
                                    <p class="text-slate-200">VP Product, TechCorp</p>
                                </div>
                            </div>
                        </div>
                        <div class="home-hero-card bg-slate-50 text-slate-900 p-8 shadow-xl rounded-3xl">
                            <span class="inline-flex items-center px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs uppercase tracking-[0.18em] font-semibold">
                                <i class="fas fa-check-circle mr-2"></i>Industry-Proven</span>
                            <h3 class="mt-5 text-2xl font-bold">Used by leading brands</h3>
                            <p class="mt-4 text-gray-600 leading-7">From Fortune 500s to fast-growing startups, companies trust Rivanta for competitive intelligence.</p>
                        </div>
                    </div>
                </div>

                <div class="mt-14">
                    <div class="flex items-center justify-between mb-6 gap-4">
                        <div>
                            <p class="text-sm uppercase tracking-[0.24em] text-blue-600 font-semibold">Industry Recognition</p>
                            <h3 class="text-3xl font-bold text-gray-900 mt-3">What business leaders are saying</h3>
                        </div>
                        <button class="btn-secondary" onclick="navigateToSection('analytics')">View more insights</button>
                    </div>
                    <div class="grid gap-6 md:grid-cols-3">
                        <div class="testimonial-card">
                            <div class="flex items-center mb-3">
                                <span class="text-yellow-400">★★★★★</span>
                            </div>
                            <p class="text-gray-700 leading-7">"We cut our market research time in half. The AI analysis saves our team hours every single week."</p>
                            <div class="testimonial-author">
                                <strong>James Peterson</strong>
                                <span>CEO, Growth Analytics Inc.</span>
                            </div>
                        </div>
                        <div class="testimonial-card">
                            <div class="flex items-center mb-3">
                                <span class="text-yellow-400">★★★★★</span>
                            </div>
                            <p class="text-gray-700 leading-7">"Rivanta helped us identify pricing opportunities we were missing. ROI positive within the first month."</p>
                            <div class="testimonial-author">
                                <strong>Maria Chen</strong>
                                <span>Director of Strategy, E-Commerce Solutions</span>
                            </div>
                        </div>
                        <div class="testimonial-card">
                            <div class="flex items-center mb-3">
                                <span class="text-yellow-400">★★★★★</span>
                            </div>
                            <p class="text-gray-700 leading-7">"The dashboard is incredibly intuitive. Our entire leadership team uses it daily for decision-making."</p>
                            <div class="testimonial-author">
                                <strong>David Rodriguez</strong>
                                <span>COO, Digital Ventures</span>
                            </div>
                        </div>
                        <div class="testimonial-card">
                            <div class="flex items-center mb-3">
                                <span class="text-yellow-400">★★★★★</span>
                            </div>
                            <p class="text-gray-700 leading-7">"The industry comparison view kept us ahead of a major competitor launch. Invaluable for staying competitive."</p>
                            <div class="testimonial-author">
                                <strong>Amanda Foster</strong>
                                <span>Product Lead, SaaS Innovations</span>
                            </div>
                        </div>
                        <div class="testimonial-card">
                            <div class="flex items-center mb-3">
                                <span class="text-yellow-400">★★★★★</span>
                            </div>
                            <p class="text-gray-700 leading-7">"Best investment we made for our sales team. They now have insights no other sales platform provides."</p>
                            <div class="testimonial-author">
                                <strong>Michael Torres</strong>
                                <span>VP Sales, Enterprise Software</span>
                            </div>
                        </div>
                        <div class="testimonial-card">
                            <div class="flex items-center mb-3">
                                <span class="text-yellow-400">★★★★★</span>
                            </div>
                            <p class="text-gray-700 leading-7">"The competitive intelligence here is unmatched. It's like having a team of analysts working 24/7."</p>
                            <div class="testimonial-author">
                                <strong>Lisa Thompson</strong>
                                <span>Strategic Planner, Tech Consulting</span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- Dashboard Section -->
            <section id="dashboard" class="page-section">
                <div class="mb-8">
                    <h2 class="text-3xl font-bold text-gray-800 mb-2">Dashboard Overview</h2>
                    <p class="text-gray-600">Real-time competitor monitoring and insights</p>
                </div>

                <!-- Stats Cards -->
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8" id="statsCards">
                    <div class="stat-card">
                        <div class="stat-icon bg-blue-100 text-blue-600">
                            <i class="fas fa-users"></i>
                        </div>
                        <div>
                            <p class="stat-label">Total Competitors</p>
                            <p class="stat-value" id="statTotal">-</p>
                        </div>
                    </div>
                    
                    <div class="stat-card">
                        <div class="stat-icon bg-green-100 text-green-600">
                            <i class="fas fa-signal"></i>
                        </div>
                        <div>
                            <p class="stat-label">Active Monitoring</p>
                            <p class="stat-value" id="statActive">-</p>
                        </div>
                    </div>
                    
                    <div class="stat-card">
                        <div class="stat-icon bg-orange-100 text-orange-600">
                            <i class="fas fa-bell"></i>
                        </div>
                        <div>
                            <p class="stat-label">Total Alerts</p>
                            <p class="stat-value" id="statAlerts">-</p>
                        </div>
                    </div>

                    <div class="stat-card">
                        <div class="stat-icon bg-purple-100 text-purple-600">
                            <i class="fas fa-chart-pie"></i>
                        </div>
                        <div>
                            <p class="stat-label">Avg Market Share</p>
                            <p class="stat-value" id="statMarket">-</p>
                        </div>
                    </div>
                </div>

                <!-- Charts Row -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                    <div class="chart-card">
                        <h3 class="chart-title">Market Share Distribution</h3>
                        <canvas id="marketShareChart"></canvas>
                    </div>

                    <div class="chart-card">
                        <div class="flex items-center justify-between mb-2">
                            <h3 class="chart-title mb-0">Recent Alerts</h3>
                            <a href="#alerts" onclick="navigateToSection('alerts'); return false;" class="text-sm text-blue-600 hover:underline">View all</a>
                        </div>
                        <div id="recentAlertsList" class="space-y-3"></div>
                    </div>
                </div>

                <!-- Trends Chart -->
                <div class="chart-card">
                    <h3 class="chart-title">Performance Trends (Last 6 Months)</h3>
                    <canvas id="trendsChart"></canvas>
                </div>

                <!-- AI Insights Section -->
                <div class="mt-8">
                    <div class="flex justify-between items-center mb-6">
                        <div>
                            <h3 class="text-2xl font-bold text-gray-800 mb-2">
                                <i class="fas fa-robot text-blue-600 mr-2"></i>AI-Powered Insights
                            </h3>
                            <p class="text-gray-600">Get intelligent analysis and strategic recommendations from AI</p>
                        </div>
                        <button id="aiInsightsBtn" onclick="handleAiInsights()" class="btn-primary bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700">
                            <i class="fas fa-magic mr-2"></i>Generate AI Insights
                        </button>
                    </div>
                    <div id="aiInsightsContainer" class="chart-card" style="display: none;">
                        <div id="aiInsightsContent" class="min-h-[200px]">
                            <!-- AI insights will be populated here -->
                        </div>
                    </div>
                </div>

                <!-- Analysis Section -->
                <div class="mt-8">
                    <div class="flex justify-between items-center mb-6">
                        <div>
                            <h3 class="text-2xl font-bold text-gray-800 mb-2">Competitor Analysis</h3>
                            <p class="text-gray-600">AI-powered insights and risk assessment</p>
                        </div>
                        <button id="scrapeBtn" onclick="scrapeAllCompetitors()" class="btn-primary">
                            <i class="fas fa-sync-alt mr-2"></i>Update Data
                        </button>
                    </div>
                    <div id="analysisResults" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <!-- Analysis cards will be populated here -->
                    </div>
                </div>
            </section>

            <!-- Competitors Section -->
            <section id="competitors" class="page-section">
                <div class="mb-8 flex justify-between items-center">
                    <div>
                        <h2 class="text-3xl font-bold text-gray-800 mb-2">Competitor Database</h2>
                        <p class="text-gray-600">Monitor and analyze your competition</p>
                    </div>
                    <button id="addCompetitorBtn" onclick="showAddCompetitorModal()" class="btn-primary">
                        <i class="fas fa-plus mr-2"></i>Add Competitor
                    </button>
                </div>

                <!-- Filters -->
                <div class="bg-white rounded-lg shadow-md p-6 mb-6">
                    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-2">Search</label>
                            <input type="text" id="searchInput" placeholder="Search competitors..." class="form-input">
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-2">Industry</label>
                            <select class="form-input" id="industryFilter">
                                <option value="">All Industries</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-2">Status</label>
                            <select class="form-input" id="statusFilter">
                                <option value="">All Status</option>
                                <option value="active">Active</option>
                                <option value="monitoring">Monitoring</option>
                            </select>
                        </div>
                        <div class="flex items-end">
                            <button class="btn-secondary w-full" onclick="applyFilters()">
                                <i class="fas fa-filter mr-2"></i>Apply Filters
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Competitors List -->
                <div id="competitorsList" class="space-y-4"></div>
            </section>

            <!-- Add Competitor Modal -->
            <div id="addCompetitorModal" class="fixed inset-0 bg-black bg-opacity-50 hidden z-50 overflow-y-auto">
                <div class="flex items-center justify-center min-h-screen p-4">
                    <div class="bg-white rounded-lg shadow-xl max-w-md w-full">
                        <div class="p-6">
                            <h3 class="text-lg font-bold mb-4">Add New Competitor</h3>
                            <div id="addCompetitorError" class="text-red-500 text-sm mb-4 hidden"></div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Name</label>
                            <input id="competitorName" type="text" class="form-input mb-3" placeholder="Competitor name" required>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Website</label>
                            <input id="competitorWebsite" type="url" class="form-input mb-3" placeholder="https://example.com" required>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Industry</label>
                            <select id="competitorIndustry" class="form-input mb-3">
                                <option value="">Select Industry</option>
                                <option value="Technology">Technology</option>
                                <option value="EdTech">EdTech</option>
                                <option value="Real Estate Tech">Real Estate Tech</option>
                                <option value="HealthTech">HealthTech</option>
                                <option value="Logistics Tech">Logistics Tech</option>
                                <option value="E-Commerce">E-Commerce</option>
                                <option value="FinTech">FinTech</option>
                            </select>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
                            <select id="competitorStatus" class="form-input mb-3">
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Data Year</label>
                            <select id="competitorYear" class="form-input mb-4">
                                <option value="2024" selected>2024</option>
                                <option value="2023">2023</option>
                                <option value="2022">2022</option>
                            </select>

                            <div class="border-t pt-4 mt-2">
                                <p class="text-sm font-semibold text-gray-700 mb-3">Metrics *</p>
                                <div class="grid grid-cols-2 gap-3 mb-3">
                                    <div>
                                        <label class="block text-xs font-medium text-gray-600 mb-1">Market Share (%) *</label>
                                        <input id="competitorMarketShare" type="number" step="0.1" class="form-input" required>
                                    </div>
                                    <div>
                                        <label class="block text-xs font-medium text-gray-600 mb-1">Growth Rate (%) *</label>
                                        <input id="competitorGrowthRate" type="number" step="0.1" class="form-input" required>
                                    </div>
                                    <div>
                                        <label class="block text-xs font-medium text-gray-600 mb-1">Monthly Web Traffic *</label>
                                        <input id="competitorWebTraffic" type="number" class="form-input" required>
                                    </div>
                                    <div>
                                        <label class="block text-xs font-medium text-gray-600 mb-1">Customer Satisfaction (0-100) *</label>
                                        <input id="competitorSatisfaction" type="number" step="0.1" min="0" max="100" class="form-input" required>
                                    </div>
                                </div>
                                <p class="text-sm font-semibold text-gray-700 mb-3">Social Followers (optional — leave blank for 0)</p>
                                <div class="grid grid-cols-3 gap-3">
                                    <div>
                                        <label class="block text-xs font-medium text-gray-600 mb-1">Twitter</label>
                                        <input id="competitorTwitter" type="number" class="form-input">
                                    </div>
                                    <div>
                                        <label class="block text-xs font-medium text-gray-600 mb-1">LinkedIn</label>
                                        <input id="competitorLinkedIn" type="number" class="form-input">
                                    </div>
                                    <div>
                                        <label class="block text-xs font-medium text-gray-600 mb-1">Facebook</label>
                                        <input id="competitorFacebook" type="number" class="form-input">
                                    </div>
                                </div>
                            </div>

                            <div class="flex justify-end space-x-3 mt-6">
                                <button onclick="closeAddCompetitorModal()" class="btn-secondary">Cancel</button>
                                <button onclick="addCompetitor()" class="btn-primary">Add Competitor</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Analytics Section -->
            <section id="analytics" class="page-section">
                <div class="mb-8 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h2 class="text-3xl font-bold text-gray-800 mb-2">Analytics & Insights</h2>
                        <p class="text-gray-600">Deep dive into competitive intelligence</p>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-600 mb-1">Data Year</label>
                        <select id="analyticsYearSelect" class="form-input" onchange="setYear(this.value)">
                            <option value="2024" selected>2024</option>
                            <option value="2023">2023</option>
                            <option value="2022">2022</option>
                        </select>
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div class="chart-card">
                        <h3 class="chart-title">Growth Rate Comparison</h3>
                        <canvas id="growthChart"></canvas>
                    </div>
                    
                    <div class="chart-card">
                        <h3 class="chart-title">Customer Satisfaction Scores</h3>
                        <canvas id="satisfactionChart"></canvas>
                    </div>
                    
                    <div class="chart-card">
                        <h3 class="chart-title">Web Traffic Analysis</h3>
                        <canvas id="trafficChart"></canvas>
                    </div>
                    
                    <div class="chart-card">
                        <h3 class="chart-title">Social Media Presence</h3>
                        <canvas id="socialChart"></canvas>
                    </div>
                </div>
            </section>

            <!-- Comparison Section -->
            <section id="comparison" class="page-section">
                <div class="mb-8 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h2 class="text-3xl font-bold text-gray-800 mb-2">Industry Comparison</h2>
                        <p class="text-gray-600">Compare companies and their performance across industries</p>
                    </div>
                    <div class="flex flex-wrap gap-3">
                        <div>
                            <label class="block text-sm font-medium text-gray-600 mb-1">Industry</label>
                            <select id="comparisonIndustryFilter" class="form-input" onchange="loadComparison()">
                                <option value="all">All Industries</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-600 mb-1">Metric</label>
                            <select id="comparisonMetricSelect" class="form-input" onchange="loadComparison()">
                                <option value="marketShare">Market Share (%)</option>
                                <option value="webTraffic">Web Traffic</option>
                                <option value="growthRate">Growth Rate (%)</option>
                                <option value="customerSatisfaction">Customer Satisfaction</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-600 mb-1">Year</label>
                            <select id="comparisonYearSelect" class="form-input" onchange="setYear(this.value)">
                                <option value="2024" selected>2024</option>
                                <option value="2023">2023</option>
                                <option value="2022">2022</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8" id="comparisonStatsCards"></div>

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                    <div class="chart-card">
                        <h3 class="chart-title">Market Share by Industry</h3>
                        <canvas id="industryShareChart"></canvas>
                    </div>
                    <div class="chart-card">
                        <h3 class="chart-title">Average <span id="comparisonMetricLabel">Market Share</span> by Industry</h3>
                        <canvas id="industryMetricChart"></canvas>
                    </div>
                </div>

                <div class="chart-card">
                    <h3 class="chart-title">Company Comparison</h3>
                    <div class="overflow-x-auto">
                        <table class="min-w-full text-sm" id="comparisonTable">
                            <thead>
                                <tr class="text-left text-gray-500 border-b border-gray-200">
                                    <th class="py-3 pr-4 font-semibold">Company</th>
                                    <th class="py-3 pr-4 font-semibold">Industry</th>
                                    <th class="py-3 pr-4 font-semibold text-right">Market Share</th>
                                    <th class="py-3 pr-4 font-semibold text-right">Web Traffic</th>
                                    <th class="py-3 pr-4 font-semibold text-right">Growth</th>
                                    <th class="py-3 pr-4 font-semibold text-right">Satisfaction</th>
                                </tr>
                            </thead>
                            <tbody id="comparisonTableBody"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <!-- Alerts Section -->
            <section id="alerts" class="page-section">
                <div class="mb-8 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h2 class="text-3xl font-bold text-gray-800 mb-2">Alert Center</h2>
                        <p class="text-gray-600">Stay updated with competitor activities</p>
                    </div>
                    <div class="flex flex-wrap gap-3">
                        <button onclick="generateDemoAlert()" class="btn-primary">
                            <i class="fas fa-bolt mr-2"></i>Generate Demo Alert
                        </button>
                        <button onclick="markAllAlertsRead()" class="btn-secondary">
                            <i class="fas fa-check-double mr-2"></i>Mark All Read
                        </button>
                    </div>
                </div>

                <div id="alertGenerateError" class="text-red-500 text-sm mb-4 hidden"></div>

                <!-- Filters -->
                <div class="bg-white rounded-lg shadow-md p-6 mb-6">
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-2">Severity</label>
                            <select class="form-input" id="alertSeverityFilter" onchange="loadAlerts()">
                                <option value="">All Severities</option>
                                <option value="high">High</option>
                                <option value="medium">Medium</option>
                                <option value="low">Low</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-2">Type</label>
                            <select class="form-input" id="alertTypeFilter" onchange="loadAlerts()">
                                <option value="">All Types</option>
                                <option value="price_change">Price Change</option>
                                <option value="product_launch">Product Launch</option>
                                <option value="social_spike">Social Spike</option>
                                <option value="market_shift">Market Shift</option>
                                <option value="news_mention">News Mention</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-2">Status</label>
                            <select class="form-input" id="alertReadFilter" onchange="loadAlerts()">
                                <option value="">All</option>
                                <option value="false">Unread</option>
                                <option value="true">Read</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div id="alertsList" class="space-y-4"></div>
            </section>

            <!-- Profile Section -->
            <section id="profile" class="page-section">
                <div class="mb-8">
                    <div>
                        <h2 class="text-3xl font-bold text-gray-800 mb-2">My Account</h2>
                        <p class="text-gray-600">Manage your profile and preferences</p>
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <!-- Profile Card -->
                    <div class="lg:col-span-2">
                        <div class="bg-white rounded-lg shadow-lg p-8">
                            <div class="flex items-center mb-8">
                                <div class="w-24 h-24 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white">
                                    <i class="fas fa-user text-4xl"></i>
                                </div>
                                <div class="ml-8">
                                    <h3 id="profileName" class="text-3xl font-bold text-gray-900">User Name</h3>
                                    <p id="profileEmail" class="text-gray-600 mt-2">user@email.com</p>
                                    <p class="text-sm text-gray-500 mt-1">Active member</p>
                                </div>
                            </div>

                            <div class="border-t border-gray-200 pt-8">
                                <h4 class="text-xl font-bold text-gray-800 mb-6">Account Information</h4>
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
                                        <input id="profileEditName" type="text" class="form-input" placeholder="Full Name">
                                    </div>
                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                                        <input id="profileEditEmail" type="email" class="form-input" placeholder="Email" disabled>
                                    </div>
                                </div>
                            </div>

                            <div class="border-t border-gray-200 mt-8 pt-8">
                                <h4 class="text-xl font-bold text-gray-800 mb-4">Preferences</h4>
                                <div class="space-y-4">
                                    <label class="flex items-center space-x-3 cursor-pointer">
                                        <input type="checkbox" checked class="form-checkbox">
                                        <span class="text-gray-700">Receive email alerts for competitor updates</span>
                                    </label>
                                    <label class="flex items-center space-x-3 cursor-pointer">
                                        <input type="checkbox" checked class="form-checkbox">
                                        <span class="text-gray-700">Receive weekly analytics summary</span>
                                    </label>
                                    <label class="flex items-center space-x-3 cursor-pointer">
                                        <input type="checkbox" class="form-checkbox">
                                        <span class="text-gray-700">Receive marketing emails and product updates</span>
                                    </label>
                                </div>
                            </div>

                            <div class="mt-8 flex gap-4">
                                <button onclick="saveProfileChanges()" class="btn-primary">
                                    <i class="fas fa-save mr-2"></i>Save Changes
                                </button>
                                <button onclick="loadProfileData()" class="btn-secondary">
                                    <i class="fas fa-times mr-2"></i>Cancel
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- Stats Card -->
                    <div>
                        <div class="bg-white rounded-lg shadow-lg p-6">
                            <h4 class="text-lg font-bold text-gray-800 mb-6">Your Activity</h4>
                            <div class="space-y-4">
                                <div class="p-4 bg-blue-50 rounded-lg">
                                    <p class="text-sm text-gray-600">Competitors Tracked</p>
                                    <p id="profileCompetitorCount" class="text-3xl font-bold text-blue-600">-</p>
                                </div>
                                <div class="p-4 bg-green-50 rounded-lg">
                                    <p class="text-sm text-gray-600">Alerts Received</p>
                                    <p id="profileAlertCount" class="text-3xl font-bold text-green-600">-</p>
                                </div>
                                <div class="p-4 bg-purple-50 rounded-lg">
                                    <p class="text-sm text-gray-600">Account Member Since</p>
                                    <p id="profileMemberSince" class="text-lg font-bold text-purple-600">-</p>
                                </div>
                                <div class="p-4 bg-orange-50 rounded-lg">
                                    <p class="text-sm text-gray-600">Dashboard Views</p>
                                    <p id="profileDashboardViews" class="text-3xl font-bold text-orange-600">-</p>
                                </div>
                            </div>
                        </div>

                        <div class="bg-white rounded-lg shadow-lg p-6 mt-6">
                            <h4 class="text-lg font-bold text-gray-800 mb-4">Account Actions</h4>
                            <button onclick="openPasswordChangeModal()" class="btn-secondary w-full mb-2">
                                <i class="fas fa-key mr-2"></i>Change Password
                            </button>
                            <button onclick="exportReportsPDF()" class="btn-secondary w-full mb-2">
                                <i class="fas fa-download mr-2"></i>Download Data
                            </button>
                            <button onclick="logoutUser()" class="btn-danger w-full">
                                <i class="fas fa-sign-out-alt mr-2"></i>Sign Out
                            </button>
                        </div>
                    </div>
                </div>
            </section>
        </div>

        <!-- Password Change Modal -->
        <div id="passwordChangeModal" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" style="display: none;">
            <div class="bg-white rounded-lg shadow-2xl p-8 max-w-md w-full mx-4">
                <h2 class="text-2xl font-bold text-gray-800 mb-6">Change Password</h2>
                <div id="passwordChangeError" class="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4" style="display: none;"></div>
                <div id="passwordChangeSuccess" class="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4" style="display: none;"></div>
                
                <form onsubmit="handlePasswordChange(event)">
                    <div class="mb-4">
                        <label class="block text-sm font-medium text-gray-700 mb-2">Current Password</label>
                        <input id="currentPassword" type="password" class="form-input w-full" placeholder="Enter current password" required>
                    </div>
                    <div class="mb-4">
                        <label class="block text-sm font-medium text-gray-700 mb-2">New Password</label>
                        <input id="newPassword" type="password" class="form-input w-full" placeholder="Enter new password" required>
                    </div>
                    <div class="mb-6">
                        <label class="block text-sm font-medium text-gray-700 mb-2">Confirm New Password</label>
                        <input id="confirmPassword" type="password" class="form-input w-full" placeholder="Confirm new password" required>
                    </div>
                    
                    <div class="flex gap-4">
                        <button type="submit" class="btn-primary flex-1">
                            <i class="fas fa-check mr-2"></i>Change Password
                        </button>
                        <button type="button" onclick="closePasswordChangeModal()" class="btn-secondary flex-1">
                            <i class="fas fa-times mr-2"></i>Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Floating About Button -->
        <button onclick="showAboutModal()" class="fixed bottom-6 right-6 bg-blue-600 hover:bg-blue-700 text-white rounded-full p-4 shadow-lg hover:shadow-xl transition-all z-30">
            <i class="fas fa-question text-xl"></i>
        </button>

        <!-- Cookies & Privacy Popup -->
        <div id="cookieConsent" class="fixed bottom-0 left-0 right-0 bg-gray-900 text-white p-6 shadow-2xl z-40" style="display: none;">
            <div class="container mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
                <div class="flex-1">
                    <h3 class="font-bold text-lg mb-2">We care about your privacy</h3>
                    <p class="text-sm text-gray-300">We use cookies and analytics to enhance your experience and improve our services. By continuing to use Rivanta, you agree to our 
                    <a href="#" class="text-blue-400 hover:underline">Privacy Policy</a> and 
                    <a href="#" class="text-blue-400 hover:underline">Terms of Service</a>.</p>
                </div>
                <div class="flex gap-3 flex-shrink-0">
                    <button onclick="acceptCookies()" class="btn-primary px-6 py-2 whitespace-nowrap">
                        Accept All
                    </button>
                    <button onclick="declineCookies()" class="btn-secondary px-6 py-2 whitespace-nowrap">
                        Decline
                    </button>
                </div>
            </div>
        </div>

        <!-- Company Setup Section -->
        <section id="company-setup" class="page-section">
            <div class="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 py-12 px-4">
                <div class="container mx-auto max-w-2xl">
                    <div class="mb-8">
                        <h1 class="text-4xl font-bold text-gray-900 mb-3">Let's Set Up Your Company Profile</h1>
                        <p class="text-lg text-gray-600">Tell us about your company so we can provide tailored competitive insights</p>
                    </div>

                    <div class="bg-white rounded-2xl shadow-lg p-8">
                        <form id="companySetupForm" onsubmit="handleCompanySetup(event)">
                            <div id="setupError" class="mb-4 p-4 bg-red-50 text-red-700 rounded-lg hidden"></div>
                            <div id="setupSuccess" class="mb-4 p-4 bg-green-50 text-green-700 rounded-lg hidden"></div>

                            <!-- Company Name -->
                            <div class="mb-6">
                                <label class="block text-sm font-medium text-gray-700 mb-2">Company Name *</label>
                                <input id="companyName" type="text" class="form-input w-full" placeholder="Enter your company name" required>
                            </div>

                            <!-- Industry -->
                            <div class="mb-6">
                                <label class="block text-sm font-medium text-gray-700 mb-2">Industry *</label>
                                <select id="companyIndustry" class="form-input w-full" required>
                                    <option value="">Select an industry</option>
                                    <option value="Technology">Technology</option>
                                    <option value="EdTech">EdTech</option>
                                    <option value="Real Estate Tech">Real Estate Tech</option>
                                    <option value="HealthTech">HealthTech</option>
                                    <option value="Logistics Tech">Logistics Tech</option>
                                    <option value="E-Commerce">E-Commerce</option>
                                    <option value="FinTech">FinTech</option>
                                </select>
                            </div>

                            <!-- Website -->
                            <div class="mb-6">
                                <label class="block text-sm font-medium text-gray-700 mb-2">Website URL</label>
                                <input id="companyWebsite" type="url" class="form-input w-full" placeholder="https://example.com">
                            </div>

                            <!-- Description -->
                            <div class="mb-6">
                                <label class="block text-sm font-medium text-gray-700 mb-2">Company Description</label>
                                <textarea id="companyDescription" class="form-input w-full h-24" placeholder="Brief description of your business..."></textarea>
                            </div>

                            <!-- Business Metrics Section -->
                            <div class="border-t pt-6 mt-6">
                                <h3 class="text-lg font-semibold text-gray-900 mb-4">Business Metrics</h3>
                                <p class="text-sm text-gray-600 mb-4">Help us understand your company better (optional)</p>

                                <div class="mb-4">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Data Year</label>
                                    <select id="companyYear" class="form-input w-full">
                                        <option value="2024" selected>2024</option>
                                        <option value="2023">2023</option>
                                        <option value="2022">2022</option>
                                    </select>
                                    <p class="text-xs text-gray-500 mt-1">Select the year this data belongs to</p>
                                </div>

                                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <!-- Revenue -->
                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">Annual Revenue ($M)</label>
                                        <input id="companyRevenue" type="number" step="0.1" class="form-input w-full" placeholder="e.g., 5.2">
                                    </div>

                                    <!-- Employees -->
                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">Employee Count</label>
                                        <input id="companyEmployees" type="number" class="form-input w-full" placeholder="e.g., 50">
                                    </div>

                                    <!-- Market Share -->
                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">Market Share (%)</label>
                                        <input id="companyMarketShare" type="number" step="0.1" class="form-input w-full" placeholder="e.g., 12.5">
                                    </div>

                                    <!-- Growth Rate -->
                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">YoY Growth Rate (%)</label>
                                        <input id="companyGrowthRate" type="number" step="0.1" class="form-input w-full" placeholder="e.g., 25">
                                    </div>

                                    <!-- Web Traffic -->
                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">Monthly Web Traffic</label>
                                        <input id="companyWebTraffic" type="number" class="form-input w-full" placeholder="e.g., 50000">
                                    </div>

                                    <!-- Customer Satisfaction -->
                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">Customer Satisfaction (0-100)</label>
                                        <input id="companySatisfaction" type="number" step="0.1" min="0" max="100" class="form-input w-full" placeholder="e.g., 85">
                                    </div>
                                </div>
                            </div>

                            <!-- Social Media Section -->
                            <div class="border-t pt-6 mt-6">
                                <h3 class="text-lg font-semibold text-gray-900 mb-4">Social Media Presence</h3>

                                <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">
                                            <i class="fab fa-twitter text-blue-400 mr-2"></i>Twitter Followers
                                        </label>
                                        <input id="companyTwitter" type="number" class="form-input w-full" placeholder="e.g., 10000">
                                    </div>

                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">
                                            <i class="fab fa-linkedin text-blue-700 mr-2"></i>LinkedIn Followers
                                        </label>
                                        <input id="companyLinkedIn" type="number" class="form-input w-full" placeholder="e.g., 50000">
                                    </div>

                                    <div>
                                        <label class="block text-sm font-medium text-gray-700 mb-2">
                                            <i class="fab fa-facebook text-blue-600 mr-2"></i>Facebook Followers
                                        </label>
                                        <input id="companyFacebook" type="number" class="form-input w-full" placeholder="e.g., 30000">
                                    </div>
                                </div>
                            </div>

                            <!-- Form Actions -->
                            <div class="flex gap-4 mt-8">
                                <button type="submit" class="btn-primary flex-1 py-3">
                                    <i class="fas fa-arrow-right mr-2"></i>Continue to Dashboard
                                </button>
                                <button type="button" onclick="navigateToSection('home')" class="btn-secondary flex-1 py-3">
                                    <i class="fas fa-times mr-2"></i>Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </section>

        <!-- Auth Sections -->
        <section id="login" class="page-section auth-page">
            <div class="absolute inset-0 z-0">
                <img src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=2400&q=80" 
                     alt="Business Analytics Dashboard" 
                     class="w-full h-full object-cover">
                <div class="absolute inset-0 bg-gradient-to-br from-blue-900/80 via-blue-800/70 to-purple-900/80"></div>
            </div>
            <div class="relative z-10 h-full flex items-center justify-center py-12 px-4">
                <div class="max-w-md w-full">
                    <div class="text-center mb-8">
                        <div class="inline-block p-4 bg-white/10 rounded-full backdrop-blur-sm mb-4">
                            <i class="fas fa-chart-line text-6xl text-white"></i>
                        </div>
                        <h1 class="text-6xl font-bold text-white mb-3 drop-shadow-lg">Rivanta</h1>
                        <p class="text-2xl text-blue-100 font-medium">Smart Competitor Analysis</p>
                        <p class="text-blue-200 mt-2 text-lg">Gain insights, track competitors, stay ahead</p>
                    </div>
                    <div class="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl p-8">
                        <h2 class="text-3xl font-bold mb-6 text-center text-gray-800">Welcome Back</h2>
                <div id="loginError" class="text-red-500 text-sm mb-2" style="display:none"></div>
                <label class="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input id="loginEmail" type="email" class="form-input mb-3" placeholder="Enter your email" required />
                <label class="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <input id="loginPassword" type="password" class="form-input mb-4" placeholder="Enter your password" required />
                <button type="button" class="btn-primary w-full" id="loginBtn">Sign In</button>
                <p class="text-sm text-gray-600 mt-4 text-center">Don't have an account? <a href="#signup" class="text-blue-600 hover:underline font-medium">Sign up</a></p>
                    </div>
                </div>
            </div>
        </section>

        <section id="signup" class="page-section auth-page">
            <div class="absolute inset-0 z-0">
                <img src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=2400&q=80" 
                     alt="Business Analytics Dashboard" 
                     class="w-full h-full object-cover">
                <div class="absolute inset-0 bg-gradient-to-br from-purple-900/80 via-blue-800/70 to-blue-900/80"></div>
            </div>
            <div class="relative z-10 h-full flex items-center justify-center py-12 px-4">
                <div class="max-w-md w-full">
                    <div class="text-center mb-8">
                        <div class="inline-block p-4 bg-white/10 rounded-full backdrop-blur-sm mb-4">
                            <i class="fas fa-chart-line text-6xl text-white"></i>
                        </div>
                        <h1 class="text-6xl font-bold text-white mb-3 drop-shadow-lg">Rivanta</h1>
                        <p class="text-2xl text-purple-100 font-medium">Smart Competitor Analysis</p>
                        <p class="text-purple-200 mt-2 text-lg">Join us and start tracking your competition</p>
                    </div>
                    <div class="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl p-8">
                        <h2 class="text-3xl font-bold mb-6 text-center text-gray-800">Create Your Account</h2>
                <div id="signupError" class="text-red-500 text-sm mb-2" style="display:none"></div>
                <label class="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input id="signupName" type="text" class="form-input mb-3" placeholder="Enter your full name" required />
                <label class="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input id="signupEmail" type="email" class="form-input mb-3" placeholder="Enter your email" required />
                <label class="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <input id="signupPassword" type="password" class="form-input mb-4" placeholder="Create a password" required />
                <button type="button" class="btn-primary w-full" id="signupBtn">Sign Up</button>
                <p class="text-sm text-gray-600 mt-4 text-center">Already have an account? <a href="#login" class="text-blue-600 hover:underline font-medium">Sign in</a></p>
                    </div>
                </div>
            </div>
        </section>

        <!-- Footer -->
        <footer class="bg-gray-800 text-white mt-16 py-8">
            <div class="container mx-auto px-6 text-center">
                <p class="mb-2">© 2024 Rivanta - Smart Competitor Analysis Platform</p>
                <p class="text-gray-400 text-sm">Bachelor Thesis Project - Competitive Intelligence System</p>
            </div>
        </footer>

        <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
        <script src="/static/app.js"></script>
    </body>
    </html>
  `)
})

export default app
