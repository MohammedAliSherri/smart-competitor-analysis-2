// Smart Competitor Analysis Platform - Frontend JavaScript

// API Configuration
const API_BASE_URL = 'http://localhost:5000/api';

// Global state
let competitors = [];
let alerts = [];
let dashboardStats = {};

// -------- Authentication Functions --------
function setupAuth() {
    console.log('Setting up authentication...');
    const loginBtn = document.getElementById('loginBtn');
    const signupBtn = document.getElementById('signupBtn');

    console.log('Login button:', loginBtn);
    console.log('Signup button:', signupBtn);

    if (loginBtn) {
        loginBtn.addEventListener('click', (e) => { 
            console.log('Login button clicked');
            e.preventDefault(); 
            loginUser(); 
        });
        console.log('Login event listener attached');
    } else {
        console.warn('Login button not found!');
    }
    
    if (signupBtn) {
        signupBtn.addEventListener('click', (e) => { 
            console.log('Signup button clicked');
            e.preventDefault(); 
            registerUser(); 
        });
        console.log('Signup event listener attached');
    } else {
        console.warn('Signup button not found!');
    }

    // If token is present, update UI
    const token = localStorage.getItem('auth_token');
    if (token) {
        console.log('Auth token found, showing logged in state');
        showLoggedInState();
    }
}

async function registerUser() {
    console.log('Register function called');
    const name = document.getElementById('signupName')?.value?.trim();
    const email = document.getElementById('signupEmail')?.value?.trim();
    const password = document.getElementById('signupPassword')?.value;

    console.log('Form values:', { name, email, password: password ? '***' : 'empty' });

    const errEl = document.getElementById('signupError');
    if (errEl) errEl.style.display = 'none';

    // Client-side validation
    if (!name || !email || !password) {
        console.error('Validation failed: missing fields');
        if (errEl) { errEl.style.display = 'block'; errEl.textContent = 'All fields are required'; }
        return;
    }
    if (password.length < 6) {
        console.error('Validation failed: password too short');
        if (errEl) { errEl.style.display = 'block'; errEl.textContent = 'Password must be at least 6 characters'; }
        return;
    }
    if (!email.includes('@')) {
        console.error('Validation failed: invalid email');
        if (errEl) { errEl.style.display = 'block'; errEl.textContent = 'Please enter a valid email'; }
        return;
    }

    console.log('Validation passed, sending request to:', API_BASE_URL + '/auth/register');
    try {
        const resp = await axios.post(API_BASE_URL + '/auth/register', { name, email, password }, {
            headers: {
                'Content-Type': 'application/json'
            },
            timeout: 10000
        });
        console.log('Registration successful:', resp.data);
        localStorage.setItem('auth_token', resp.data.token);
        localStorage.setItem('user', JSON.stringify(resp.data.user));
        showLoggedInState();
        // New users go through company setup ("Start Monitoring") before the dashboard
        navigateToSection('company-setup');
    } catch (err) {
        console.error('Signup error:', err);
        console.error('Error response:', err.response);
        console.error('Error message:', err.message);
        if (errEl) { 
            errEl.style.display = 'block';
            if (err.message === 'Network Error') {
                errEl.textContent = 'Cannot connect to server. Please make sure the backend is running on port 5000.';
            } else {
                errEl.textContent = err.response?.data?.error || err.message || 'Signup failed. Please try again.';
            }
        }
    }
}

// Company setup ("Start Monitoring") form submission
async function handleCompanySetup(event) {
    if (event) event.preventDefault();

    const errEl = document.getElementById('setupError');
    const okEl = document.getElementById('setupSuccess');
    if (errEl) errEl.classList.add('hidden');
    if (okEl) okEl.classList.add('hidden');

    const val = id => document.getElementById(id)?.value?.trim() || '';
    const numVal = id => {
        const v = document.getElementById(id)?.value;
        return v === '' || v == null ? 0 : Number(v);
    };

    const name = val('companyName');
    const industry = getIndustryValue('companyIndustry');

    if (!name || !industry) {
        if (errEl) {
            errEl.classList.remove('hidden');
            errEl.textContent = 'Company name and industry are required.';
        }
        return;
    }

    const profile = {
        name,
        industry,
        website: val('companyWebsite'),
        description: val('companyDescription'),
        revenue: numVal('companyRevenue'),
        employees: numVal('companyEmployees'),
        marketShare: numVal('companyMarketShare'),
        metrics: {
            growthRate: numVal('companyGrowthRate'),
            webTraffic: numVal('companyWebTraffic'),
            customerSatisfaction: numVal('companySatisfaction')
        },
        socialMedia: {
            twitter: numVal('companyTwitter'),
            linkedin: numVal('companyLinkedIn'),
            facebook: numVal('companyFacebook')
        },
        savedAt: new Date().toISOString()
    };

    try {
        // Persist the real data the user entered to MongoDB via the same Competitor
        // model used everywhere else, so it immediately shows up in Total Competitors,
        // the Competitors list, Analytics charts and the Industry Comparison page.
        await axios.post(`${API_BASE_URL}/competitors`, {
            name: profile.name,
            website: profile.website,
            description: profile.description,
            industry: profile.industry,
            status: 'active',
            marketShare: profile.marketShare,
            metrics: profile.metrics,
            socialMedia: profile.socialMedia
        });

        // Keep a local copy too (used to personalize the dashboard greeting).
        localStorage.setItem('companyProfile', JSON.stringify(profile));

        if (okEl) {
            okEl.classList.remove('hidden');
            okEl.textContent = 'Company profile saved! Taking you to your dashboard...';
        }

        // Refresh everything that displays competitor data before navigating away.
        loadDashboard();
        loadCompetitors();
        loadAnalytics();
        loadComparison();

        setTimeout(() => navigateToSection('dashboard'), 800);
    } catch (err) {
        console.error('Error saving company profile:', err);
        if (errEl) {
            errEl.classList.remove('hidden');
            errEl.textContent = err.response?.data?.error || 'Failed to save company profile. Please try again.';
        }
    }
}

async function loginUser() {
    console.log('Login function called');
    const email = document.getElementById('loginEmail')?.value?.trim();
    const password = document.getElementById('loginPassword')?.value;
    
    console.log('Login form values:', { email, password: password ? '***' : 'empty' });
    
    const errEl = document.getElementById('loginError');
    if (errEl) errEl.style.display = 'none';

    // Client-side validation
    if (!email || !password) {
        console.error('Login validation failed: missing fields');
        if (errEl) { errEl.style.display = 'block'; errEl.textContent = 'Email and password are required'; }
        return;
    }

    console.log('Sending login request to:', API_BASE_URL + '/auth/login');
    try {
        const resp = await axios.post(API_BASE_URL + '/auth/login', { email, password });
        console.log('Login successful:', resp.data);
        localStorage.setItem('auth_token', resp.data.token);
        localStorage.setItem('user', JSON.stringify(resp.data.user));
        showLoggedInState();
        // go to dashboard
        navigateToSection('dashboard');
    } catch (err) {
        console.error('Login error', err);
        if (errEl) { errEl.style.display = 'block'; errEl.textContent = err.response?.data?.error || 'Login failed'; }
    }
}

function logoutUser() {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    // Redirect to login/signup page
    window.location.hash = '#login';
    window.location.reload();
}

function showAboutModal() {
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
        modal.innerHTML = `
            <div class="bg-white rounded-lg shadow-2xl max-w-2xl w-full mx-4 p-8 relative">
                <button class="absolute top-4 right-4 text-gray-400 hover:text-gray-600" onclick="this.closest('.fixed').remove()">
                    <i class="fas fa-times text-2xl"></i>
                </button>
                <h2 class="text-3xl font-bold text-blue-600 mb-4">About Rivanta</h2>
                <div class="space-y-4 text-gray-700">
                    <p class="text-lg">
                        <strong>Rivanta</strong> is a cutting-edge competitor analysis and monitoring platform designed to give businesses 
                        the intelligence they need to stay ahead in their market.
                    </p>
                    <h3 class="text-xl font-semibold text-gray-800 mt-6">Our Mission</h3>
                    <p>
                        We empower businesses with real-time competitive intelligence, helping them make data-driven decisions 
                        and identify market opportunities before their competitors do.
                    </p>
                    <h3 class="text-xl font-semibold text-gray-800 mt-6">Key Features</h3>
                    <ul class="list-disc list-inside space-y-2 ml-4">
                        <li>Real-time competitor monitoring and tracking</li>
                        <li>AI-powered market analysis and insights</li>
                        <li>Automated alerts for competitor activities</li>
                        <li>Comprehensive analytics and reporting</li>
                        <li>Industry-specific intelligence across 15+ sectors</li>
                        <li>Social media and web traffic monitoring</li>
                    </ul>
                    <h3 class="text-xl font-semibold text-gray-800 mt-6">Technology</h3>
                    <p>
                        Built as a Bachelor Thesis project, Rivanta leverages modern web technologies and machine learning 
                        to provide accurate, actionable competitive intelligence.
                    </p>
                    <div class="mt-8 pt-6 border-t border-gray-200 text-center">
                        <p class="text-sm text-gray-600">© 2024 Rivanta - Bachelor Thesis Project</p>
                        <p class="text-sm text-gray-500 mt-1">Competitive Intelligence System</p>
                    </div>
                </div>
            </div>
        `;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
}

function showLoggedInState() {
        const user = JSON.parse(localStorage.getItem('user') || 'null');
        // Replace login nav link with username + logout
        const navContainer = document.getElementById('mainNavLinks');
        if (!navContainer) return;
        // hide login and signup links
        const authLinks = navContainer.querySelectorAll('.auth-link');
        authLinks.forEach(link => link.style.display = 'none');
        // remove existing auth items
        const existing = navContainer.querySelectorAll('.auth-item');
        existing.forEach(e => e.remove());

        const profileEl = document.createElement('a');
        profileEl.className = 'nav-link auth-item';
        profileEl.href = '#profile';
        profileEl.innerHTML = '<i class="fas fa-user-circle mr-2"></i>' + (user?.name || 'Account');
        profileEl.addEventListener('click', (e) => { 
            e.preventDefault(); 
            navigateToSection('profile');
            loadProfileData();
        });

    navContainer.appendChild(profileEl);

    // Update home page buttons
    const homeSignInBtn = document.getElementById('homeSignInBtn');
    const homeSignUpBtn = document.getElementById('homeSignUpBtn');
    const homeDashboardBtn = document.getElementById('homeDashboardBtn');

    if (homeSignInBtn) homeSignInBtn.classList.add('hidden');
    if (homeSignUpBtn) homeSignUpBtn.classList.add('hidden');
    if (homeDashboardBtn) homeDashboardBtn.classList.remove('hidden');
    
    // Ensure About Us icon is visible
    const aboutLink = navContainer.querySelector('a[title="About Us"]');
    if (aboutLink) aboutLink.style.display = 'inline-block';
}

// Helper function to navigate to a section
function navigateToSection(sectionId) {
    console.log('=== NAVIGATE TO SECTION:', sectionId, '===');
    
    // Update URL hash without triggering hashchange event
    if (window.location.hash !== '#' + sectionId) {
        history.replaceState(null, null, '#' + sectionId);
    }
    
    // Update active nav link
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const targetLink = document.querySelector(`.nav-link[href="#${sectionId}"]`);
    if (targetLink) {
        targetLink.classList.add('active');
        console.log('✓ Activated nav link for:', sectionId);
    } else {
        console.warn('✗ Nav link not found for:', sectionId);
    }
    
    // Show target section
    const allSections = document.querySelectorAll('.page-section');
    console.log('Total page sections found:', allSections.length);
    
    allSections.forEach(s => {
        const wasActive = s.classList.contains('active');
        s.classList.remove('active');
        if (wasActive) {
            console.log('✓ Deactivated section:', s.id);
        }
    });
    
    const targetSection = document.getElementById(sectionId);
    if (targetSection) {
        targetSection.classList.add('active');
        const display = window.getComputedStyle(targetSection).display;
        const hasAuthClass = targetSection.classList.contains('auth-page');
        console.log('✓ Activated section:', sectionId);
        console.log('  - Display:', display);
        console.log('  - Has auth-page class:', hasAuthClass);
        console.log('  - Classes:', targetSection.className);
        
        // Scroll to top
        if (hasAuthClass) {
            targetSection.scrollTop = 0;
        } else {
            window.scrollTo(0, 0);
        }
        
        // Load data for non-auth sections
        if (sectionId === 'dashboard') {
            loadDashboard();
        } else if (sectionId === 'competitors') {
            loadCompetitors();
        } else if (sectionId === 'alerts') {
            loadAlerts();
        } else if (sectionId === 'analytics') {
            loadAnalytics();
        } else if (sectionId === 'comparison') {
            loadComparison();
        }
    } else {
        console.error('✗ Section element not found:', sectionId);
        console.log('Available sections:', Array.from(allSections).map(s => s.id));
    }
    
    console.log('=== NAVIGATION COMPLETE ===');
}

// Initialize application
document.addEventListener('DOMContentLoaded', () => {
    console.log('Rivanta Platform Initialized');
    console.log('Current URL hash:', window.location.hash);
    
    // Setup navigation FIRST
    setupNavigation();
    
    // Setup authentication handlers
    setupAuth();
    
    // Setup auth page internal links (Sign up / Sign in links)
    setupAuthPageLinks();
    
    // Setup search and filters
    setupFilters();

    // Pre-warm the industry dropdown/datalist so Add Competitor and Company Setup
    // have real suggestions even before the user visits the Competitors page.
    refreshIndustryOptions(competitors);
    axios.get(API_BASE_URL + '/competitors').then(r => refreshIndustryOptions(r.data.competitors || [])).catch(() => {});

    // Add global test functions
    window.testSignup = () => {
        console.log('TEST: Navigating to signup');
        navigateToSection('signup');
    };
    
    window.testLogin = () => {
        console.log('TEST: Navigating to login');
        navigateToSection('login');
    };
    
    console.log('You can test navigation with: testSignup() or testLogin()');
    
    // Handle initial hash or default to home
    setTimeout(() => {
        // Show cookies popup first time
        if (!localStorage.getItem('cookieAccepted')) {
            showCookieConsent();
        }

        const token = localStorage.getItem('auth_token');
        
        if (window.location.hash) {
            const sectionId = window.location.hash.substring(1);
            console.log('Loading section from URL hash:', sectionId);
            navigateToSection(sectionId);
            
            // Only load data if on dashboard/other sections (not auth pages)
            if (sectionId !== 'login' && sectionId !== 'signup' && sectionId !== 'profile') {
                if (token) {
                    loadDashboard();
                    loadCompetitors();
                    loadAlerts();
                }
            } else if (sectionId === 'profile' && token) {
                loadProfileData();
            }
        } else {
            // No hash: signed-in users go to the dashboard, everyone else lands on Sign up
            if (token) {
                console.log('No hash, token present, defaulting to dashboard');
                navigateToSection('dashboard');
                loadDashboard();
                loadCompetitors();
                loadAlerts();
            } else {
                console.log('No hash, defaulting to signup');
                navigateToSection('signup');
            }
        }
    }, 50);
});

// Handle hash changes for browser back/forward
window.addEventListener('hashchange', () => {
    const sectionId = window.location.hash.substring(1);
    if (sectionId) {
        console.log('Hash changed to:', sectionId);
        navigateToSection(sectionId);
    }
});

// Setup links within auth pages (signup/login links at bottom of forms)
function setupAuthPageLinks() {
    console.log('Setting up auth page internal links...');
    
    // Use event delegation on the document for dynamically added links
    document.addEventListener('click', (e) => {
        const target = e.target.closest('a[href="#signup"], a[href="#login"]');
        if (target) {
            e.preventDefault();
            const sectionId = target.getAttribute('href').substring(1);
            console.log('Auth page link clicked:', sectionId);
            navigateToSection(sectionId);
        }
    });
}

// Navigation handler
function setupNavigation() {
    console.log('Setting up navigation...');
    const navLinks = document.querySelectorAll('.nav-link');
    console.log('Found nav links:', navLinks.length);
    
    navLinks.forEach((link, index) => {
        const href = link.getAttribute('href');
        console.log(`Nav link ${index}: ${href}`);
        
        link.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const targetId = link.getAttribute('href').substring(1);
            console.log('Nav link clicked:', targetId);
            
            // Navigate to the section
            navigateToSection(targetId);
            
            // Load section data if needed
            if (targetId === 'analytics') {
                loadAnalytics();
            }
        });
    });
}

// Load dashboard data
async function loadDashboard() {
    try {
        // Try to load AI-enhanced stats first, fallback to regular stats
        let response;
        try {
            response = await axios.get(API_BASE_URL + '/ai/dashboard-stats');
        } catch (aiError) {
            console.log('AI stats unavailable, using regular stats');
            response = await axios.get(API_BASE_URL + '/dashboard/stats');
        }
        
        dashboardStats = response.data;

        // Update stats cards
        document.getElementById('statTotal').textContent = dashboardStats.totalCompetitors;
        document.getElementById('statActive').textContent = dashboardStats.activeMonitoring;
        document.getElementById('statAlerts').textContent = dashboardStats.totalAlerts;
        document.getElementById('statMarket').textContent = dashboardStats.avgMarketShare + '%';

        // Display AI prediction if available
        if (dashboardStats.aiPrediction && dashboardStats.aiEnhanced) {
            displayAiPrediction(dashboardStats.aiPrediction);
        }

        // Load charts
        loadMarketShareChart();
        loadTrendsChart();
        loadRecentAlerts();
        loadAnalysisResults();

    } catch (error) {
        console.error('Error loading dashboard:', error);
        showError('Failed to load dashboard data');
    }
}

// Display AI prediction banner
function displayAiPrediction(prediction) {
    const statsCards = document.getElementById('statsCards');
    if (!statsCards) return;

    // Remove existing prediction if any
    const existingPrediction = document.getElementById('aiPredictionBanner');
    if (existingPrediction) {
        existingPrediction.remove();
    }

    // Create prediction banner
    const banner = document.createElement('div');
    banner.id = 'aiPredictionBanner';
    banner.className = 'col-span-full mb-4';
    banner.innerHTML = `
        <div class="bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-lg shadow-lg p-4">
            <div class="flex items-start">
                <div class="flex-shrink-0">
                    <i class="fas fa-brain text-2xl mr-3"></i>
                </div>
                <div class="flex-1">
                    <h3 class="font-bold text-lg mb-1">AI Market Prediction</h3>
                    <p class="text-blue-50">${prediction}</p>
                </div>
                <div class="flex-shrink-0">
                    <span class="bg-white/20 px-3 py-1 rounded-full text-xs font-medium">AI-Powered</span>
                </div>
            </div>
        </div>
    `;
    
    statsCards.parentNode.insertBefore(banner, statsCards);
}

// Load market share chart
async function loadMarketShareChart() {
    try {
        const response = await axios.get(API_BASE_URL + '/competitors');
        const data = response.data.competitors;
        
        const ctx = document.getElementById('marketShareChart');
        new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: data.map(c => c.name),
                datasets: [{
                    data: data.map(c => c.marketShare),
                    backgroundColor: [
                        '#3b82f6',
                        '#10b981',
                        '#f59e0b',
                        '#8b5cf6',
                        '#ec4899'
                    ],
                    borderWidth: 2,
                    borderColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 15,
                            font: {
                                size: 12
                            }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return context.label + ': ' + context.parsed.toFixed(1) + '%';
                            }
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Error loading market share chart:', error);
    }
}

// Load trends chart
async function loadTrendsChart() {
    try {
        const response = await axios.get(API_BASE_URL + '/analytics/trends');
        const data = response.data;
        
        const ctx = document.getElementById('trendsChart');
        new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.labels,
                datasets: data.datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 15,
                            usePointStyle: true
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Performance Score'
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Error loading trends chart:', error);
    }
}

// Load recent alerts for dashboard
async function loadRecentAlerts() {
    try {
        const response = await axios.get(API_BASE_URL + '/alerts');
        const recentAlerts = response.data.alerts.slice(0, 3);
        
        const container = document.getElementById('recentAlertsList');
        container.innerHTML = recentAlerts.map(alert => `
            <div class="p-3 bg-${getSeverityColor(alert.severity)}-50 border-l-4 border-${getSeverityColor(alert.severity)}-500 rounded">
                <div class="flex items-center justify-between">
                    <div>
                        <p class="font-semibold text-gray-800">${alert.competitor}</p>
                        <p class="text-sm text-gray-600">${alert.message}</p>
                    </div>
                    <span class="text-xs text-gray-500">${formatTime(alert.timestamp)}</span>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading recent alerts:', error);
    }
}

// Load competitors list
async function loadCompetitors() {
    try {
        const response = await axios.get(API_BASE_URL + '/competitors');
        competitors = response.data.competitors;

        renderCompetitors(competitors);
        refreshIndustryOptions(competitors);
    } catch (error) {
        console.error('Error loading competitors:', error);
        showError('Failed to load competitors');
    }
}

// Keep the Industry filter dropdown and the Add-Competitor/Company-Setup industry
// pickers in sync with the industries that actually exist in the data, instead of a
// hardcoded list that never matched real values (which is why the filter looked broken).
function refreshIndustryOptions(list) {
    const industries = [...new Set((list || []).map(c => c.industry).filter(Boolean))].sort();

    const industryFilter = document.getElementById('industryFilter');
    if (industryFilter) {
        const current = industryFilter.value;
        industryFilter.innerHTML = '<option value="">All Industries</option>' +
            industries.map(i => `<option value="${i}">${i}</option>`).join('');
        industryFilter.value = industries.includes(current) ? current : '';
    }

    // Pickers for adding new entries: real industries first, "Other" always last so
    // the user can still type a brand-new one if theirs isn't in the list yet.
    [
        { id: 'competitorIndustry', placeholder: 'Select Industry' },
        { id: 'companyIndustry', placeholder: 'Select an industry' }
    ].forEach(({ id, placeholder }) => {
        const select = document.getElementById(id);
        if (!select) return;
        const current = select.value;
        select.innerHTML = `<option value="">${placeholder}</option>` +
            industries.map(i => `<option value="${i}">${i}</option>`).join('') +
            '<option value="__other__">Other (type your own)</option>';
        select.value = (current && (industries.includes(current) || current === '__other__')) ? current : '';
        toggleCustomIndustryInput(id);
    });
}

// Shows/hides the free-text "Other" input next to an industry <select>, and keeps
// it in sync whenever the dropdown's options are refreshed.
function toggleCustomIndustryInput(baseId) {
    const select = document.getElementById(baseId);
    const otherInput = document.getElementById(baseId + 'Other');
    if (!select || !otherInput) return;
    if (select.value === '__other__') {
        otherInput.classList.remove('hidden');
    } else {
        otherInput.classList.add('hidden');
        otherInput.value = '';
    }
}

// Resolves the actual industry string from an industry <select> + its "Other" text input.
function getIndustryValue(baseId) {
    const select = document.getElementById(baseId);
    if (!select) return '';
    if (select.value === '__other__') {
        return document.getElementById(baseId + 'Other')?.value?.trim() || '';
    }
    return select.value;
}

// Render competitors list
function renderCompetitors(data) {
    const container = document.getElementById('competitorsList');
    
    if (data.length === 0) {
        container.innerHTML = '<p class="text-center text-gray-500 py-8">No competitors found</p>';
        return;
    }
    
    container.innerHTML = data.map(comp => `
        <div class="competitor-card">
            <div class="flex items-start justify-between mb-4">
                <div>
                    <h3 class="competitor-name">${comp.name}</h3>
                    <p class="competitor-website">
                        <i class="fas fa-globe"></i>
                        ${comp.website}
                    </p>
                </div>
                <span class="status-badge status-${comp.status}">${comp.status}</span>
            </div>
            
            <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                <div class="metric-item">
                    <p class="metric-label">Market Share</p>
                    <p class="metric-value">${comp.marketShare}%</p>
                </div>
                <div class="metric-item">
                    <p class="metric-label">Web Traffic</p>
                    <p class="metric-value">${formatNumber(comp.metrics?.webTraffic || 0)}</p>
                </div>
                <div class="metric-item">
                    <p class="metric-label">Growth Rate</p>
                    <p class="metric-value text-green-600">+${(comp.metrics?.growthRate || 0).toFixed(1)}%</p>
                </div>
                <div class="metric-item">
                    <p class="metric-label">Satisfaction</p>
                    <p class="metric-value">${(comp.metrics?.customerSatisfaction || 0).toFixed(1)}/5</p>
                </div>
            </div>
            
            <div class="flex items-center justify-between text-sm">
                <div class="flex items-center gap-4 text-gray-600">
                    <span><i class="fab fa-twitter text-blue-400"></i> ${formatNumber(comp.socialMedia?.twitter || 0)}</span>
                    <span><i class="fab fa-linkedin text-blue-600"></i> ${formatNumber(comp.socialMedia?.linkedin || 0)}</span>
                    <span><i class="fab fa-facebook text-blue-700"></i> ${formatNumber(comp.socialMedia?.facebook || 0)}</span>
                </div>
                <button class="text-blue-600 hover:text-blue-800 font-semibold" onclick="viewCompetitorDetails(${comp.id})">
                    View Details <i class="fas fa-arrow-right ml-1"></i>
                </button>
            </div>
        </div>
    `).join('');
}

// Load alerts
async function loadAlerts() {
    try {
        const response = await axios.get(API_BASE_URL + '/alerts');
        alerts = response.data.alerts;
        
        renderAlerts(alerts);
    } catch (error) {
        console.error('Error loading alerts:', error);
    }
}

// Render alerts
function renderAlerts(data) {
    const container = document.getElementById('alertsList');
    
    if (data.length === 0) {
        container.innerHTML = '<p class="text-center text-gray-500 py-8">No alerts available</p>';
        return;
    }
    
    container.innerHTML = data.map(alert => `
        <div class="alert-card alert-${alert.severity}">
            <div class="alert-icon ${alert.severity}">
                <i class="fas ${getAlertIcon(alert.type)}"></i>
            </div>
            <div class="alert-content">
                <p class="alert-competitor">${alert.competitor}</p>
                <p class="alert-message">${alert.message}</p>
                <p class="alert-time">${formatTime(alert.timestamp)}</p>
            </div>
            <button class="text-gray-400 hover:text-gray-600">
                <i class="fas fa-times"></i>
            </button>
        </div>
    `).join('');
}

// Load analytics
async function loadAnalytics() {
    try {
        const response = await axios.get(API_BASE_URL + '/competitors');
        const data = response.data.competitors;
        
        // Growth Rate Chart
        const growthCtx = document.getElementById('growthChart');
        new Chart(growthCtx, {
            type: 'bar',
            data: {
                labels: data.map(c => c.name),
                datasets: [{
                    label: 'Growth Rate (%)',
                    data: data.map(c => c.metrics.growthRate),
                    backgroundColor: '#10b981',
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Growth Rate (%)'
                        }
                    }
                }
            }
        });
        
        // Satisfaction Chart
        const satisfactionCtx = document.getElementById('satisfactionChart');
        new Chart(satisfactionCtx, {
            type: 'radar',
            data: {
                labels: data.map(c => c.name),
                datasets: [{
                    label: 'Customer Satisfaction',
                    data: data.map(c => c.metrics.customerSatisfaction),
                    backgroundColor: 'rgba(59, 130, 246, 0.2)',
                    borderColor: '#3b82f6',
                    pointBackgroundColor: '#3b82f6',
                    pointBorderColor: '#fff',
                    pointHoverBackgroundColor: '#fff',
                    pointHoverBorderColor: '#3b82f6'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    r: {
                        beginAtZero: true,
                        max: 5
                    }
                }
            }
        });
        
        // Traffic Chart
        const trafficCtx = document.getElementById('trafficChart');
        new Chart(trafficCtx, {
            type: 'bar',
            data: {
                labels: data.map(c => c.name),
                datasets: [{
                    label: 'Web Traffic',
                    data: data.map(c => c.metrics.webTraffic),
                    backgroundColor: '#f59e0b',
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Monthly Visitors'
                        }
                    }
                }
            }
        });
        
        // Social Media Chart
        const socialCtx = document.getElementById('socialChart');
        new Chart(socialCtx, {
            type: 'bar',
            data: {
                labels: data.map(c => c.name),
                datasets: [
                    {
                        label: 'Twitter',
                        data: data.map(c => c.socialMedia.twitter),
                        backgroundColor: '#1da1f2'
                    },
                    {
                        label: 'LinkedIn',
                        data: data.map(c => c.socialMedia.linkedin),
                        backgroundColor: '#0077b5'
                    },
                    {
                        label: 'Facebook',
                        data: data.map(c => c.socialMedia.facebook),
                        backgroundColor: '#4267B2'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Followers'
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading analytics:', error);
    }
}

// ===== Industry Comparison =====
// Keep references so we can destroy charts before re-rendering (Chart.js throws
// "Canvas is already in use" otherwise when the page is re-navigated).
let comparisonCharts = {};

const COMPARISON_METRICS = {
    marketShare:          { label: 'Market Share',         get: c => c.marketShare,                     fmt: v => v.toFixed(1) + '%',          color: '#3b82f6' },
    webTraffic:           { label: 'Web Traffic',          get: c => c.metrics?.webTraffic,             fmt: v => Math.round(v).toLocaleString(), color: '#f59e0b' },
    growthRate:           { label: 'Growth Rate',          get: c => c.metrics?.growthRate,             fmt: v => v.toFixed(1) + '%',          color: '#10b981' },
    customerSatisfaction: { label: 'Customer Satisfaction', get: c => c.metrics?.customerSatisfaction,   fmt: v => v.toFixed(0),                color: '#8b5cf6' }
};

const INDUSTRY_PALETTE = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899', '#84cc16', '#6366f1', '#f97316'];

function num(v) { return typeof v === 'number' && !isNaN(v) ? v : 0; }
function avg(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; }

async function loadComparison() {
    try {
        const response = await axios.get(API_BASE_URL + '/competitors');
        const all = (response.data.competitors || []).filter(c => c && c.metrics);

        // Populate the industry dropdown (preserving the current selection).
        const industryFilter = document.getElementById('comparisonIndustryFilter');
        const metricSelect = document.getElementById('comparisonMetricSelect');
        if (!industryFilter || !metricSelect) return;

        const industries = [...new Set(all.map(c => c.industry).filter(Boolean))].sort();
        const selectedIndustry = industryFilter.value || 'all';
        industryFilter.innerHTML = '<option value="all">All Industries</option>' +
            industries.map(i => `<option value="${i}">${i}</option>`).join('');
        industryFilter.value = industries.includes(selectedIndustry) ? selectedIndustry : 'all';

        const metricKey = metricSelect.value in COMPARISON_METRICS ? metricSelect.value : 'marketShare';
        const metric = COMPARISON_METRICS[metricKey];
        const byIndustry = industryFilter.value === 'all';

        const companies = byIndustry ? all : all.filter(c => c.industry === industryFilter.value);

        // Update the dynamic metric label in the chart title.
        const metricLabelEl = document.getElementById('comparisonMetricLabel');
        if (metricLabelEl) metricLabelEl.textContent = metric.label;

        // ----- KPI cards -----
        const totalShare = companies.reduce((s, c) => s + num(c.marketShare), 0);
        let topIndustry = '—';
        if (byIndustry && industries.length) {
            topIndustry = industries
                .map(i => ({ i, share: all.filter(c => c.industry === i).reduce((s, c) => s + num(c.marketShare), 0) }))
                .sort((a, b) => b.share - a.share)[0].i;
        } else if (!byIndustry) {
            topIndustry = industryFilter.value;
        }
        const avgMetric = avg(companies.map(c => num(metric.get(c))));

        const cards = [
            { label: byIndustry ? 'Industries' : 'Industry', value: byIndustry ? industries.length : industryFilter.value, icon: 'fa-layer-group', color: 'text-blue-600' },
            { label: 'Companies', value: companies.length, icon: 'fa-building', color: 'text-purple-600' },
            { label: 'Combined Market Share', value: totalShare.toFixed(1) + '%', icon: 'fa-chart-pie', color: 'text-green-600' },
            { label: 'Avg ' + metric.label, value: companies.length ? metric.fmt(avgMetric) : '—', icon: 'fa-gauge-high', color: 'text-amber-600' }
        ];
        const statsEl = document.getElementById('comparisonStatsCards');
        if (statsEl) {
            statsEl.innerHTML = cards.map(c => `
                <div class="stat-card">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="stat-label">${c.label}</p>
                            <p class="stat-value ${c.color}">${c.value}</p>
                        </div>
                        <i class="fas ${c.icon} text-3xl ${c.color} opacity-30"></i>
                    </div>
                </div>`).join('');
        }

        // ----- Build chart data (grouped by industry, or per-company within one industry) -----
        let shareLabels, shareData, metricLabels, metricData;
        if (byIndustry) {
            shareLabels = industries;
            shareData = industries.map(i => all.filter(c => c.industry === i).reduce((s, c) => s + num(c.marketShare), 0));
            metricLabels = industries;
            metricData = industries.map(i => avg(all.filter(c => c.industry === i).map(c => num(metric.get(c)))));
        } else {
            shareLabels = companies.map(c => c.name);
            shareData = companies.map(c => num(c.marketShare));
            metricLabels = companies.map(c => c.name);
            metricData = companies.map(c => num(metric.get(c)));
        }

        // Destroy any existing charts before re-creating.
        Object.values(comparisonCharts).forEach(ch => { try { ch.destroy(); } catch (e) {} });
        comparisonCharts = {};

        const shareCtx = document.getElementById('industryShareChart');
        if (shareCtx) {
            comparisonCharts.share = new Chart(shareCtx, {
                type: 'doughnut',
                data: {
                    labels: shareLabels,
                    datasets: [{ data: shareData, backgroundColor: shareLabels.map((_, i) => INDUSTRY_PALETTE[i % INDUSTRY_PALETTE.length]) }]
                },
                options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { position: 'bottom' } } }
            });
        }

        const metricCtx = document.getElementById('industryMetricChart');
        if (metricCtx) {
            comparisonCharts.metric = new Chart(metricCtx, {
                type: 'bar',
                data: {
                    labels: metricLabels,
                    datasets: [{ label: metric.label, data: metricData, backgroundColor: metric.color, borderRadius: 6 }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: { legend: { display: false } },
                    scales: { y: { beginAtZero: true, title: { display: true, text: metric.label } } }
                }
            });
        }

        // ----- Comparison table (sorted by the selected metric, desc) -----
        const tbody = document.getElementById('comparisonTableBody');
        if (tbody) {
            const rows = [...companies].sort((a, b) => num(metric.get(b)) - num(metric.get(a)));
            tbody.innerHTML = rows.length ? rows.map(c => `
                <tr class="border-b border-gray-100 hover:bg-gray-50">
                    <td class="py-3 pr-4 font-medium text-gray-800">${c.name}</td>
                    <td class="py-3 pr-4 text-gray-600">${c.industry || '—'}</td>
                    <td class="py-3 pr-4 text-right">${num(c.marketShare).toFixed(1)}%</td>
                    <td class="py-3 pr-4 text-right">${num(c.metrics?.webTraffic).toLocaleString()}</td>
                    <td class="py-3 pr-4 text-right ${num(c.metrics?.growthRate) < 0 ? 'text-red-500' : 'text-green-600'}">${num(c.metrics?.growthRate).toFixed(1)}%</td>
                    <td class="py-3 pr-4 text-right">${num(c.metrics?.customerSatisfaction).toFixed(0)}</td>
                </tr>`).join('') : '<tr><td colspan="6" class="py-6 text-center text-gray-400">No companies to compare.</td></tr>';
        }
    } catch (error) {
        console.error('Error loading comparison:', error);
    }
}

// Setup filters
function setupFilters() {
    const searchInput = document.getElementById('searchInput');
    const industryFilter = document.getElementById('industryFilter');
    const statusFilter = document.getElementById('statusFilter');
    
    if (searchInput) {
        searchInput.addEventListener('input', debounce(applyFilters, 300));
    }
    
    if (industryFilter) {
        industryFilter.addEventListener('change', applyFilters);
    }
    
    if (statusFilter) {
        statusFilter.addEventListener('change', applyFilters);
    }
}

// Apply filters
async function applyFilters() {
    const search = document.getElementById('searchInput')?.value || '';
    const industry = document.getElementById('industryFilter')?.value || '';
    const status = document.getElementById('statusFilter')?.value || '';
    
    try {
        // Build query parameters
        const params = new URLSearchParams();
        if (search) params.append('search', search);
        if (industry) params.append('industry', industry);
        if (status) params.append('status', status);
        
        // Fetch filtered data from backend
        const response = await axios.get(API_BASE_URL + '/competitors?' + params.toString());
        const filtered = response.data.competitors;
        
        // Update global competitors array
        competitors = filtered;
        
        renderCompetitors(filtered);
    } catch (error) {
        console.error('Error applying filters:', error);
        // Fallback to local filtering
        const search = document.getElementById('searchInput')?.value.toLowerCase() || '';
        const industry = document.getElementById('industryFilter')?.value || '';
        const status = document.getElementById('statusFilter')?.value || '';
        
        let filtered = competitors;
        
        if (search) {
            filtered = filtered.filter(c => 
                c.name.toLowerCase().includes(search) || 
                c.website.toLowerCase().includes(search)
            );
        }
        
        if (industry) {
            filtered = filtered.filter(c => c.industry === industry);
        }
        
        if (status) {
            filtered = filtered.filter(c => c.status === status);
        }
        
        renderCompetitors(filtered);
    }
}

// View competitor details
function viewCompetitorDetails(id) {
    alert(`Viewing details for competitor ID: ${id}\n\nThis would open a detailed view with:\n- Historical data\n- Competitive insights\n- Activity timeline\n- Performance metrics`);
}

// Utility functions
function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
}

function formatTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);
    
    if (diff < 60) return 'Just now';
    if (diff < 3600) return Math.floor(diff / 60) + ' minutes ago';
    if (diff < 86400) return Math.floor(diff / 3600) + ' hours ago';
    return Math.floor(diff / 86400) + ' days ago';
}

function getSeverityColor(severity) {
    const colors = {
        high: 'red',
        medium: 'orange',
        low: 'blue'
    };
    return colors[severity] || 'gray';
}

function getAlertIcon(type) {
    const icons = {
        price_change: 'fa-dollar-sign',
        product_launch: 'fa-rocket',
        social_spike: 'fa-chart-line',
        market_change: 'fa-chart-pie'
    };
    return icons[type] || 'fa-bell';
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Load analysis results with AI insights
async function loadAnalysisResults() {
    try {
        // Try to get AI-enhanced analysis first
        let aiAnalyses = [];
        try {
            const aiResponse = await axios.get(API_BASE_URL + '/ai/competitor-analysis');
            aiAnalyses = aiResponse.data.analyses || [];
        } catch (aiError) {
            console.log('AI analysis unavailable, using regular analysis');
        }

        const response = await axios.get(API_BASE_URL + '/dashboard/analysis');
        const analysis = response.data.analysis;

        const container = document.getElementById('analysisResults');
        if (!container) return;

        container.innerHTML = '';

        analysis.forEach(item => {
            // Find AI analysis for this competitor
            const aiAnalysis = aiAnalyses.find(ai => 
                ai.competitorName === item.name || 
                ai.competitorId === item.id || 
                ai.competitorId === item._id
            );

            const card = document.createElement('div');
            card.className = 'analysis-card bg-white p-4 rounded-lg shadow-md mb-4 hover:shadow-lg transition-shadow';
            card.innerHTML = `
                <div class="flex justify-between items-start mb-3">
                    <h3 class="text-lg font-semibold text-gray-800">${item.name}</h3>
                    <div class="flex items-center space-x-2">
                        <span class="px-2 py-1 text-xs rounded-full ${
                            item.riskLevel === 'High' ? 'bg-red-100 text-red-800' :
                            item.riskLevel === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-green-100 text-green-800'
                        }">${item.riskLevel} Risk</span>
                        <span class="px-2 py-1 text-xs rounded-full ${
                            item.opportunityLevel === 'High' ? 'bg-blue-100 text-blue-800' :
                            item.opportunityLevel === 'Medium' ? 'bg-purple-100 text-purple-800' :
                            'bg-gray-100 text-gray-800'
                        }">${item.opportunityLevel} Opportunity</span>
                    </div>
                </div>
                ${aiAnalysis ? `
                <div class="bg-blue-50 border-l-4 border-blue-500 p-3 mb-3 rounded">
                    <div class="flex items-start">
                        <i class="fas fa-robot text-blue-600 text-lg mr-2 mt-1"></i>
                        <div>
                            <p class="text-xs font-semibold text-blue-800 mb-1">AI Analysis</p>
                            <p class="text-sm text-gray-700 leading-relaxed">${aiAnalysis.analysis}</p>
                        </div>
                    </div>
                </div>
                ` : ''}
                <div class="grid grid-cols-2 gap-4 mb-3">
                    <div>
                        <p class="text-sm text-gray-600">Overall Score</p>
                        <p class="text-2xl font-bold text-blue-600">${item.overallScore}/100</p>
                    </div>
                    <div>
                        <p class="text-sm text-gray-600">Web Traffic</p>
                        <p class="text-lg font-semibold">${(item.metrics.webTraffic / 1000000).toFixed(1)}M</p>
                    </div>
                </div>
                <div class="grid grid-cols-3 gap-2 text-sm">
                    <div>
                        <p class="text-gray-600">Growth</p>
                        <p class="font-semibold ${item.metrics.growthRate >= 0 ? 'text-green-600' : 'text-red-600'}">
                            ${item.metrics.growthRate >= 0 ? '+' : ''}${item.metrics.growthRate.toFixed(1)}%
                        </p>
                    </div>
                    <div>
                        <p class="text-gray-600">Satisfaction</p>
                        <p class="font-semibold">${item.metrics.customerSatisfaction}/100</p>
                    </div>
                    <div>
                        <p class="text-gray-600">Social</p>
                        <p class="font-semibold">${(item.metrics.socialFollowers / 1000).toFixed(0)}K</p>
                    </div>
                </div>
                ${item.lastScraped ? `<p class="text-xs text-gray-500 mt-2">Last updated: ${new Date(item.lastScraped).toLocaleDateString()}</p>` : ''}
            `;
            container.appendChild(card);
        });
    } catch (error) {
        console.error('Error loading analysis:', error);
    }
}
// -------- AI Insights Functions --------
// Fetch AI insights from backend
async function fetchAiInsights(windowDays = 14) {
    try {
        const response = await axios.post(API_BASE_URL + '/ai/insights', {
            windowDays: windowDays
        }, {
            headers: { 'Content-Type': 'application/json' }
        });
        return response.data;
    } catch (error) {
        console.error('Error fetching AI insights:', error);
        throw error;
    }
}

// Handle AI insights button click
async function handleAiInsights() {
    const aiButton = document.getElementById('aiInsightsBtn');
    const aiContainer = document.getElementById('aiInsightsContainer');
    const aiContent = document.getElementById('aiInsightsContent');
    
    if (!aiButton || !aiContainer || !aiContent) {
        console.error('AI insights elements not found');
        return;
    }

    // Show loading state
    aiButton.disabled = true;
    aiButton.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Generating AI Insights...';
    aiContainer.style.display = 'block';
    aiContent.innerHTML = '<div class="text-center py-8"><i class="fas fa-spinner fa-spin text-4xl text-blue-600"></i><p class="mt-4 text-gray-600">Analyzing your competitive data...</p></div>';

    try {
        const data = await fetchAiInsights(14);
        
        // Display the insights
        aiContent.innerHTML = `
            <div class="prose max-w-none">
                <div class="bg-gradient-to-r from-blue-50 to-purple-50 p-4 rounded-lg mb-4">
                    <div class="flex items-center justify-between">
                        <div class="flex items-center">
                            <i class="fas fa-robot text-3xl text-blue-600 mr-3"></i>
                            <div>
                                <h3 class="text-lg font-bold text-gray-800 mb-0">AI-Generated Insights</h3>
                                <p class="text-sm text-gray-600 mb-0">Analyzed ${data.dataSnapshot?.competitorCount || 0} competitors and ${data.dataSnapshot?.alertCount || 0} recent alerts</p>
                            </div>
                        </div>
                        <span class="text-xs bg-green-100 text-green-800 px-3 py-1 rounded-full">Latest</span>
                    </div>
                </div>
                <div class="ai-insights-text whitespace-pre-wrap text-gray-700 leading-relaxed">
                    ${formatAiText(data.text)}
                </div>
            </div>
        `;
        
        // Reset button
        aiButton.disabled = false;
        aiButton.innerHTML = '<i class="fas fa-magic mr-2"></i>Regenerate AI Insights';
        
    } catch (error) {
        console.error('AI Insights Error:', error);
        aiContent.innerHTML = `
            <div class="bg-red-50 border border-red-200 rounded-lg p-6">
                <div class="flex items-start">
                    <i class="fas fa-exclamation-triangle text-red-600 text-2xl mr-3 mt-1"></i>
                    <div>
                        <h4 class="text-lg font-semibold text-red-800 mb-2">Failed to Generate Insights</h4>
                        <p class="text-red-700 mb-2">${error.response?.data?.error || error.message || 'An error occurred'}</p>
                        ${error.response?.data?.hint ? `<p class="text-sm text-red-600 mt-2"><strong>Hint:</strong> ${error.response.data.hint}</p>` : ''}
                        <p class="text-sm text-red-600 mt-3">Please ensure:</p>
                        <ul class="list-disc list-inside text-sm text-red-600 mt-1 ml-2">
                            <li>The backend server is running</li>
                            <li>OPENAI_API_KEY is set in backend/.env</li>
                            <li>You have an active OpenAI API subscription</li>
                        </ul>
                    </div>
                </div>
            </div>
        `;
        
        aiButton.disabled = false;
        aiButton.innerHTML = '<i class="fas fa-magic mr-2"></i>Try Again';
    }
}

// Format AI text for better display
function formatAiText(text) {
    if (!text) return '';
    
    // Convert markdown-style formatting to HTML
    return text
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>') // Bold
        .replace(/\*(.+?)\*/g, '<em>$1</em>') // Italic
        .replace(/^### (.+)$/gm, '<h3 class="text-xl font-bold text-gray-800 mt-6 mb-3">$1</h3>') // H3
        .replace(/^## (.+)$/gm, '<h2 class="text-2xl font-bold text-gray-800 mt-6 mb-3">$1</h2>') // H2
        .replace(/^# (.+)$/gm, '<h1 class="text-3xl font-bold text-gray-800 mt-6 mb-3">$1</h1>') // H1
        .replace(/^\d+\.\s+(.+)$/gm, '<div class="ml-4 mb-2">$1</div>') // Numbered lists
        .replace(/^[-•]\s+(.+)$/gm, '<div class="ml-4 mb-2">• $1</div>'); // Bullet points
}
// Scrape data for all competitors
async function scrapeAllCompetitors() {
    try {
        const response = await axios.get(API_BASE_URL + '/competitors');
        const competitors = response.data.competitors;

        const scrapeBtn = document.getElementById('scrapeBtn');
        if (scrapeBtn) {
            scrapeBtn.disabled = true;
            scrapeBtn.textContent = 'Scraping...';
        }

        for (const competitor of competitors) {
            try {
                await axios.post(API_BASE_URL + `/scrape/scrape/${competitor.id || competitor._id}`);
                console.log(`Scraped data for ${competitor.name}`);
            } catch (err) {
                console.error(`Failed to scrape ${competitor.name}:`, err);
            }
        }

        // Reload dashboard after scraping
        await loadDashboard();

        if (scrapeBtn) {
            scrapeBtn.disabled = false;
            scrapeBtn.textContent = 'Update Data';
        }

        alert('Data scraping completed! Dashboard updated.');
    } catch (error) {
        console.error('Error scraping data:', error);
        alert('Failed to scrape competitor data');
    }
}

function showError(message) {
    console.error(message);
    // Could implement a toast notification here
}

function showAddCompetitorModal() {
    document.getElementById('addCompetitorModal').classList.remove('hidden');
}

function closeAddCompetitorModal() {
    document.getElementById('addCompetitorModal').classList.add('hidden');
    // Clear form
    ['competitorName', 'competitorWebsite', 'competitorIndustry', 'competitorIndustryOther',
     'competitorMarketShare', 'competitorGrowthRate', 'competitorWebTraffic', 'competitorSatisfaction',
     'competitorTwitter', 'competitorLinkedIn', 'competitorFacebook'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    toggleCustomIndustryInput('competitorIndustry');
    document.getElementById('competitorStatus').value = 'active';
    document.getElementById('addCompetitorError').classList.add('hidden');
}

async function addCompetitor() {
    const name = document.getElementById('competitorName').value.trim();
    const website = document.getElementById('competitorWebsite').value.trim();
    const industry = getIndustryValue('competitorIndustry');
    const status = document.getElementById('competitorStatus').value;

    const requiredMetricFields = [
        ['competitorMarketShare', 'Market Share'],
        ['competitorGrowthRate', 'Growth Rate'],
        ['competitorWebTraffic', 'Monthly Web Traffic'],
        ['competitorSatisfaction', 'Customer Satisfaction']
    ];
    // Social followers are optional — blank means 0.
    const numVal = id => {
        const v = document.getElementById(id).value;
        return v.trim() === '' ? 0 : Number(v);
    };

    const errorEl = document.getElementById('addCompetitorError');
    errorEl.classList.add('hidden');

    if (!name || !website) {
        errorEl.textContent = 'Name and website are required';
        errorEl.classList.remove('hidden');
        return;
    }

    if (!industry) {
        errorEl.textContent = 'Industry is required';
        errorEl.classList.remove('hidden');
        return;
    }

    const missing = requiredMetricFields.filter(([id]) => document.getElementById(id).value.trim() === '');
    if (missing.length) {
        errorEl.textContent = `Please fill in all metrics: ${missing.map(([, label]) => label).join(', ')}`;
        errorEl.classList.remove('hidden');
        return;
    }

    try {
        // Only the data the user actually entered is sent — no fake/random metrics
        // are generated anywhere; every metric below is required, never defaulted.
        const response = await axios.post(`${API_BASE_URL}/competitors`, {
            name,
            website,
            industry,
            status,
            marketShare: numVal('competitorMarketShare'),
            metrics: {
                growthRate: numVal('competitorGrowthRate'),
                webTraffic: numVal('competitorWebTraffic'),
                customerSatisfaction: numVal('competitorSatisfaction')
            },
            socialMedia: {
                twitter: numVal('competitorTwitter'),
                linkedin: numVal('competitorLinkedIn'),
                facebook: numVal('competitorFacebook')
            }
        });
        console.log('Competitor added:', response.data);
        closeAddCompetitorModal();
        // Reload competitors, analytics, comparison and dashboard so the new
        // competitor immediately shows up everywhere (count, charts, comparison).
        loadCompetitors();
        loadAnalytics();
        loadComparison();
        loadDashboard();
    } catch (error) {
        console.error('Error adding competitor:', error);
        errorEl.textContent = error.response?.data?.error || 'Failed to add competitor';
        errorEl.classList.remove('hidden');
    }
}

// -------- Profile Page Functions --------
function loadProfileData() {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (!user) {
        navigateToSection('login');
        return;
    }

    // Update profile information
    document.getElementById('profileName').textContent = user.name || 'User';
    document.getElementById('profileEmail').textContent = user.email || 'N/A';
    document.getElementById('profileEditName').value = user.name || '';
    document.getElementById('profileEditEmail').value = user.email || '';

    // Load profile statistics
    const competitorCount = competitors.length || 0;
    const alertCount = alerts.length || 0;
    const memberDate = new Date(user.createdAt || Date.now()).toLocaleDateString();
    
    document.getElementById('profileCompetitorCount').textContent = competitorCount;
    document.getElementById('profileAlertCount').textContent = alertCount;
    document.getElementById('profileMemberSince').textContent = memberDate;
    document.getElementById('profileDashboardViews').textContent = '42'; // Placeholder
}

// -------- Cookies & Privacy Functions --------
function showCookieConsent() {
    const cookieConsent = document.getElementById('cookieConsent');
    if (cookieConsent) {
        cookieConsent.style.display = 'flex';
    }
}

function acceptCookies() {
    localStorage.setItem('cookieAccepted', 'true');
    localStorage.setItem('cookiesAcceptedDate', new Date().toISOString());
    const cookieConsent = document.getElementById('cookieConsent');
    if (cookieConsent) {
        cookieConsent.style.display = 'none';
    }
    console.log('Cookies accepted');
}

function declineCookies() {
    localStorage.setItem('cookieAccepted', 'false');
    const cookieConsent = document.getElementById('cookieConsent');
    if (cookieConsent) {
        cookieConsent.style.display = 'none';
    }
    console.log('Cookies declined');
}

// -------- Password Change Functions --------
function openPasswordChangeModal() {
    document.getElementById('passwordChangeModal').style.display = 'flex';
    // Clear form
    document.getElementById('currentPassword').value = '';
    document.getElementById('newPassword').value = '';
    document.getElementById('confirmPassword').value = '';
    document.getElementById('passwordChangeError').style.display = 'none';
    document.getElementById('passwordChangeSuccess').style.display = 'none';
}

function closePasswordChangeModal() {
    document.getElementById('passwordChangeModal').style.display = 'none';
}

async function saveProfileChanges() {
    try {
        const name = document.getElementById('profileEditName').value.trim();
        
        if (!name) {
            alert('Please enter your name');
            return;
        }
        
        const token = localStorage.getItem('auth_token') || localStorage.getItem('token');
        const response = await axios.put(API_BASE_URL + '/auth/profile',
            { name },
            { headers: { Authorization: `Bearer ${token}` } }
        );
        
        // Update localStorage with new name
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        user.name = name;
        localStorage.setItem('user', JSON.stringify(user));
        
        // Reload profile data to refresh the display
        loadProfileData();
        
        alert('Profile updated successfully!');
    } catch (err) {
        console.error('Profile update error:', err);
        alert('Failed to update profile: ' + (err.response?.data?.error || err.message));
    }
}

async function handlePasswordChange(event) {
    event.preventDefault();
    
    const oldPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const errorDiv = document.getElementById('passwordChangeError');
    const successDiv = document.getElementById('passwordChangeSuccess');
    
    errorDiv.style.display = 'none';
    successDiv.style.display = 'none';
    
    // Validate passwords match
    if (newPassword !== confirmPassword) {
        errorDiv.textContent = 'New passwords do not match';
        errorDiv.style.display = 'block';
        return;
    }
    
    // Validate password length
    if (newPassword.length < 6) {
        errorDiv.textContent = 'New password must be at least 6 characters long';
        errorDiv.style.display = 'block';
        return;
    }
    
    try {
        const token = localStorage.getItem('auth_token') || localStorage.getItem('token');
        const response = await axios.post(API_BASE_URL + '/auth/change-password', 
            { oldPassword, newPassword },
            { headers: { Authorization: `Bearer ${token}` } }
        );
        
        successDiv.textContent = 'Password changed successfully! You will be logged out shortly.';
        successDiv.style.display = 'block';
        
        setTimeout(() => {
            closePasswordChangeModal();
            logoutUser();
        }, 2000);
    } catch (err) {
        console.error('Password change error:', err);
        errorDiv.textContent = err.response?.data?.error || 'Failed to change password';
        errorDiv.style.display = 'block';
    }
}

// -------- PDF Export Functions --------
async function exportReportsPDF() {
    try {
        const token = localStorage.getItem('auth_token') || localStorage.getItem('token');
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        
        if (!token) {
            alert('You must be logged in to export data');
            return;
        }
        
        // Fetch report data from backend
        const response = await axios.get(API_BASE_URL + '/reports/export-data',
            { headers: { Authorization: `Bearer ${token}` } }
        );
        
        const reportData = response.data;
        
        // Generate PDF using HTML content
        generateAndDownloadPDF(reportData, user);
    } catch (err) {
        console.error('Export error:', err);
        alert('Failed to export reports: ' + (err.response?.data?.error || err.message));
    }
}

function generateAndDownloadPDF(reportData, user) {
    // Create HTML content for PDF
    const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body { font-family: Arial, sans-serif; margin: 20px; line-height: 1.6; color: #333; }
                h1 { color: #1f2937; border-bottom: 3px solid #3b82f6; padding-bottom: 10px; }
                h2 { color: #374151; margin-top: 30px; border-left: 4px solid #3b82f6; padding-left: 10px; }
                .header { background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%); color: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
                .header p { margin: 5px 0; }
                .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 20px 0; }
                .stat-box { background: #f3f4f6; padding: 15px; border-radius: 8px; border-left: 4px solid #3b82f6; }
                .stat-value { font-size: 24px; font-weight: bold; color: #3b82f6; }
                .stat-label { color: #6b7280; font-size: 14px; }
                .alert { background: #fff5f5; padding: 12px; margin: 10px 0; border-left: 4px solid #ef4444; border-radius: 4px; }
                .alert-title { font-weight: bold; color: #991b1b; }
                .alert-text { color: #7f1d1d; font-size: 14px; }
                .competitor { background: #f0f9ff; padding: 12px; margin: 10px 0; border-left: 4px solid #3b82f6; border-radius: 4px; }
                .competitor-name { font-weight: bold; color: #1e40af; }
                .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #9ca3af; text-align: center; }
                .date { color: #6b7280; font-size: 14px; }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>📊 Competitor Analysis Report</h1>
                <p><strong>User:</strong> ${user.name || 'User'}</p>
                <p><strong>Email:</strong> ${user.email}</p>
                <p class="date"><strong>Generated:</strong> ${new Date(reportData.generatedAt).toLocaleString()}</p>
            </div>
            
            <h2>📈 Summary Statistics</h2>
            <div class="stats">
                <div class="stat-box">
                    <div class="stat-label">Total Competitors</div>
                    <div class="stat-value">${reportData.totalCompetitors}</div>
                </div>
                <div class="stat-box">
                    <div class="stat-label">Total Alerts</div>
                    <div class="stat-value">${reportData.totalAlerts}</div>
                </div>
            </div>
            
            <h2>🔔 Recent Alerts</h2>
            ${reportData.alerts.length > 0 ? reportData.alerts.map(alert => `
                <div class="alert">
                    <div class="alert-title">${alert.competitor || 'Unknown'} - ${alert.type || 'Update'}</div>
                    <div class="alert-text">${alert.message || alert.description || 'Alert details'}</div>
                    <div class="date">${alert.timestamp ? new Date(alert.timestamp).toLocaleString() : new Date().toLocaleString()}</div>
                </div>
            `).join('') : '<p style="color: #6b7280;">No alerts available</p>'}
            
            <h2>🏢 Tracked Competitors</h2>
            ${reportData.competitors.length > 0 ? reportData.competitors.slice(0, 10).map(competitor => `
                <div class="competitor">
                    <div class="competitor-name">${competitor.name || 'Unknown Company'}</div>
                    <p style="margin: 5px 0; font-size: 14px;"><strong>Website:</strong> ${competitor.website || 'N/A'}</p>
                    <p style="margin: 5px 0; font-size: 14px;"><strong>Industry:</strong> ${competitor.industry || 'N/A'}</p>
                </div>
            `).join('') : '<p style="color: #6b7280;">No competitors available</p>'}
            
            <div class="footer">
                <p>This report was automatically generated by Rivanta - Smart Competitor Analysis Platform</p>
                <p>&copy; ${new Date().getFullYear()} Rivanta. All rights reserved.</p>
            </div>
        </body>
        </html>
    `;
    
    // Convert HTML to PDF using browser print functionality or create blob
    const printWindow = window.open('', '', 'height=400,width=800');
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    
    // Print to PDF
    setTimeout(() => {
        printWindow.print();
    }, 250);
    
    // Alternative: Download as HTML file
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `competitor-report-${new Date().toISOString().split('T')[0]}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
}
