/**
 * generate-seed-data.js
 * -------------------------------------------------------------------------
 * Generates a REALISTIC (not random) seed dataset matching the app schema:
 *   Users, Competitors, Alerts, Watchlists
 *
 * Realism strategy:
 *   - A company "size tier" is chosen first and DRIVES every other field
 *     (employees, founded year, pricing tier, traffic, social, growth).
 *   - Metrics correlate: bigger headcount -> more web traffic & followers;
 *     younger/smaller -> higher growth; mature/large -> lower growth.
 *   - marketShare is computed WITHIN each industry from relative traffic,
 *     so shares inside an industry sum to a believable total (never >100%).
 *   - Alerts reference real competitors, with type-appropriate messages and
 *     severity, recency-weighted timestamps, and read/unread that ages out.
 *   - All cross-collection refs (ownerUserId, userId, competitorId) are
 *     intact, and watchlist (userId, competitorId) pairs are unique.
 *
 * No external dependencies. Run:  node generate-seed-data.js
 * Output: users.json, competitors.json, alerts.json, watchlists.json
 *
 * Company NAMES are plausible-but-fictional (word-pool composed) so the
 * fabricated metrics are never falsely attributed to a real firm. Flip
 * USE_PLACEHOLDER_NAMES below if you'd rather seed real names yourself.
 * -------------------------------------------------------------------------
 */

'use strict';
const fs = require('fs');
const path = require('path');

// ----- reproducible RNG (mulberry32) so reruns are deterministic -----------
let _seed = 0x9e3779b9;
function rng() {
  _seed |= 0; _seed = (_seed + 0x6d2b79f5) | 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rand = (min, max) => min + (max - min) * rng();
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const pickW = (pairs) => {            // weighted pick: [[value, weight], ...]
  const total = pairs.reduce((s, p) => s + p[1], 0);
  let r = rng() * total;
  for (const [v, w] of pairs) { if ((r -= w) <= 0) return v; }
  return pairs[pairs.length - 1][0];
};
const chance = (p) => rng() < p;
// lognormal-ish multiplier for spreading magnitudes naturally
const noise = (spread = 0.35) => Math.exp((rng() * 2 - 1) * spread);

// ----- ObjectId-like 24-hex string (Mongoose casts these on insert) --------
function oid() {
  const ts = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  let tail = '';
  for (let i = 0; i < 16; i++) tail += Math.floor(rng() * 16).toString(16);
  return ts + tail;
}

// ===========================================================================
//  Reference data
// ===========================================================================
const INDUSTRIES = [
  // name,                consumerFacing(0-1), trafficFactor
  ['SaaS',                0.25, 1.0],
  ['Fintech',             0.55, 1.3],
  ['E-commerce',          0.90, 2.4],
  ['Healthtech',          0.45, 0.9],
  ['Cybersecurity',       0.15, 0.7],
  ['Marketing Tech',      0.35, 1.1],
  ['EdTech',              0.70, 1.2],
  ['Cloud Infrastructure',0.20, 1.0],
  ['AI / ML',             0.40, 1.4],
  ['Logistics Tech',      0.30, 0.8],
  ['HR Tech',             0.30, 0.9],
  ['Real Estate Tech',    0.60, 1.0],
];

// size tiers drive everything downstream
const TIERS = [
  // key,        weight, empMin, empMax,  fMin, fMax, pricing weights,                        growthMin,growthMax
  ['startup',     0.30,    5,    60,     2018, 2024, [['free',5],['basic',4],['pro',1],['unknown',2]],            12, 75],
  ['growth',      0.34,   60,   600,     2011, 2021, [['basic',4],['pro',5],['free',1],['enterprise',1]],          6, 42],
  ['mid',         0.24,  600,  6000,     2002, 2017, [['pro',5],['enterprise',4],['basic',1]],                     2, 22],
  ['enterprise',  0.12, 6000, 85000,     1982, 2014, [['enterprise',8],['pro',2]],                                -6, 14],
];

const NAME_PREFIX = ['Nimbus','Vertex','Quantum','Lumen','Cobalt','Apex','Northstar','Brightwave','Forge','Meridian',
  'Cedar','Halcyon','Stratus','Ironclad','Aster','Veritas','Pulse','Helix','Summit','Beacon','Cardinal','Onyx',
  'Driftwood','Kestrel','Lattice','Greystone','Tideline','Slate','Aurora','Vantage'];
const NAME_SUFFIX = {
  'SaaS': ['Labs','Systems','Works','Cloud','HQ'],
  'Fintech': ['Pay','Capital','Financial','Ledger','Money'],
  'E-commerce': ['Market','Commerce','Goods','Shop','Retail'],
  'Healthtech': ['Health','Care','Bio','Medix','Wellness'],
  'Cybersecurity': ['Security','Shield','Defense','Guard','Sec'],
  'Marketing Tech': ['Media','Reach','Engage','Loop','Funnel'],
  'EdTech': ['Learn','Academy','Ed','Scholar','Campus'],
  'Cloud Infrastructure': ['Cloud','Compute','Grid','Infra','Stack'],
  'AI / ML': ['AI','Intelligence','Neural','Cognition','Mind'],
  'Logistics Tech': ['Logistics','Freight','Route','Cargo','Shift'],
  'HR Tech': ['People','HR','Talent','Workforce','Hire'],
  'Real Estate Tech': ['Realty','Properties','Spaces','Estate','Dwell'],
};
const TLDS = ['.com','.com','.com','.io','.ai','.co'];

const USE_PLACEHOLDER_NAMES = false; // true -> "Competitor 1" style instead

const FIRST = ['Aisha','Marcus','Priya','Diego','Hana','Liam','Noor','Sofia','Ethan','Yuki','Omar','Clara','Raj','Mei','Tomas','Zoe'];
const LAST  = ['Khan','Reyes','Patel','Nguyen','Okafor','Andersson','Costa','Bauer','Tanaka','Silva','Haddad','Romano','Walsh','Cohen'];

// ===========================================================================
//  Builders
// ===========================================================================
function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function buildUsers(n) {
  const users = [];
  const usedCompany = new Set();
  for (let i = 0; i < n; i++) {
    const first = pick(FIRST), last = pick(LAST);
    const ind = pick(INDUSTRIES)[0];
    let cName;
    do { cName = `${pick(NAME_PREFIX)} ${pick(NAME_SUFFIX[ind])}`; } while (usedCompany.has(cName));
    usedCompany.add(cName);
    const domain = slug(cName) + pick(TLDS);
    const _id = oid();
    users.push({
      _id,
      name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}@${domain}`,
      passwordHash: '$2b$10$PLACEHOLDERhashDoNotUseReplaceOnImport0000000000000', // not a real credential
      role: i === 0 ? 'admin' : 'user',
      company: {
        name: cName,
        website: `https://${domain}`,
        industry: ind,
        employees: randInt(8, 400),
        setupComplete: chance(0.8),
      },
      lastLogin: isoDaysAgo(rand(0, 9)),
      settings: { emailAlerts: chance(0.7), weeklyDigest: chance(0.5), theme: pick(['light','dark','system']) },
      createdAt: isoDaysAgo(rand(120, 400)),
      updatedAt: isoDaysAgo(rand(0, 30)),
    });
  }
  return users;
}

function buildCompetitors(n, users) {
  const owners = users; // any user can own/track competitors
  const comps = [];
  const usedNames = new Set();
  for (let i = 0; i < n; i++) {
    const [iname, consumerFacing, trafficFactor] = pick(INDUSTRIES);
    const tier = pickW(TIERS.map(t => [t, t[1]]));
    const [tierKey, , empMin, empMax, fMin, fMax, pricingW, gMin, gMax] = tier;

    const employees = Math.round(randInt(empMin, empMax) * noise(0.15));
    const foundedYear = randInt(fMin, fMax);

    let name;
    if (USE_PLACEHOLDER_NAMES) name = `Competitor ${i + 1}`;
    else do { name = `${pick(NAME_PREFIX)} ${pick(NAME_SUFFIX[iname])}`; } while (usedNames.has(name));
    usedNames.add(name);
    const domain = slug(name) + pick(TLDS);

    // web traffic correlates with headcount, industry, and reach; with spread
    const webTraffic = Math.round(employees * 95 * trafficFactor * (0.6 + consumerFacing) * noise(0.45));

    // social: a shared brand-reach split across platforms (b2b leans LinkedIn)
    const brandReach = employees * (40 + consumerFacing * 220) * noise(0.5);
    const linkedin = Math.round(brandReach * (1.1 - consumerFacing * 0.5) * noise(0.25));
    const twitter  = Math.round(brandReach * (0.35 + consumerFacing * 0.9) * noise(0.4));
    const facebook = Math.round(brandReach * (0.2 + consumerFacing * 1.4) * noise(0.5));

    const growthRate = +(rand(gMin, gMax) * noise(0.12)).toFixed(1);
    const customerSatisfaction = +Math.min(97, Math.max(58,
      82 - (tierKey === 'enterprise' ? 6 : 0) + rand(-9, 11))).toFixed(1);

    comps.push({
      _id: oid(),
      id: 1001 + i,
      ownerUserId: pick(owners)._id,
      name,
      website: `https://${domain}`,
      description: industryBlurb(name, iname, tierKey),
      logoUrl: `https://logo.clearbit.com/${domain}`,
      status: pickW([['active', 8], ['inactive', 1.5], ['archived', 0.7]]),
      industry: iname,
      pricingTier: pickW(pricingW),
      employees,
      founded: new Date(Date.UTC(foundedYear, randInt(0, 11), randInt(1, 28))).toISOString(),
      marketShare: 0, // filled in after, per-industry normalization
      metrics: { webTraffic, growthRate, customerSatisfaction },
      socialMedia: { twitter, linkedin, facebook },
      lastScraped: isoDaysAgo(rand(0, 14)),
      createdAt: isoDaysAgo(rand(30, 300)),
      updatedAt: isoDaysAgo(rand(0, 20)),
      _tier: tierKey, // internal helper, stripped before write
    });
  }

  // ---- per-industry market share from relative web traffic ----------------
  const byIndustry = {};
  comps.forEach(c => (byIndustry[c.industry] ||= []).push(c));
  Object.values(byIndustry).forEach(group => {
    const totalTraffic = group.reduce((s, c) => s + c.metrics.webTraffic, 0) || 1;
    // assume our seeded set represents ~55-80% of a real industry -> scale down
    const coverage = rand(0.55, 0.8);
    group.forEach(c => {
      c.marketShare = +((c.metrics.webTraffic / totalTraffic) * 100 * coverage).toFixed(2);
    });
  });

  comps.forEach(c => delete c._tier);
  return comps;
}

function buildAlerts(n, competitors) {
  const active = competitors.filter(c => c.status !== 'archived');
  const alerts = [];
  for (let i = 0; i < n; i++) {
    const c = pick(active);
    const type = pickW([
      ['price_change', 3], ['product_launch', 2.5], ['social_spike', 2],
      ['news_mention', 3], ['market_shift', 1.5], ['other', 1],
    ]);
    const severity = severityFor(type);
    const daysAgo = Math.pow(rng(), 2) * 90; // recency-weighted (more recent)
    alerts.push({
      _id: oid(),
      id: 5001 + i,
      userId: c.ownerUserId,
      competitorId: c._id,
      competitorName: c.name,
      type,
      severity,
      message: alertMessage(type, c),
      isRead: daysAgo > 7 ? chance(0.85) : chance(0.3), // older alerts mostly read
      timestamp: isoDaysAgo(daysAgo),
      createdAt: isoDaysAgo(daysAgo),
      updatedAt: isoDaysAgo(Math.max(0, daysAgo - rand(0, 2))),
    });
  }
  alerts.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  return alerts;
}

function buildWatchlists(users, competitors) {
  const out = [];
  const seen = new Set(); // enforce unique (userId, competitorId)
  for (const u of users) {
    const k = randInt(4, Math.min(14, competitors.length));
    const shuffled = [...competitors].sort(() => rng() - 0.5).slice(0, k);
    for (const c of shuffled) {
      const key = `${u._id}|${c._id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        _id: oid(),
        userId: u._id,
        competitorId: c._id,
        alertsEnabled: chance(0.82),
        notes: chance(0.4) ? watchNote(c) : '',
        addedAt: isoDaysAgo(rand(1, 180)),
        createdAt: isoDaysAgo(rand(1, 180)),
        updatedAt: isoDaysAgo(rand(0, 30)),
      });
    }
  }
  return out;
}

// ===========================================================================
//  Text helpers (coherent, type-aware copy)
// ===========================================================================
function isoDaysAgo(days) {
  return new Date(Date.now() - days * 86400000).toISOString();
}
function industryBlurb(name, industry, tier) {
  const stage = { startup: 'an early-stage', growth: 'a fast-growing', mid: 'an established', enterprise: 'a market-leading' }[tier];
  return `${name} is ${stage} ${industry} company competing on product depth and go-to-market reach.`;
}
function severityFor(type) {
  const w = {
    price_change:   [['low', 2], ['medium', 4], ['high', 3]],
    product_launch: [['low', 1], ['medium', 3], ['high', 4]],
    social_spike:   [['low', 3], ['medium', 4], ['high', 2]],
    news_mention:   [['low', 4], ['medium', 3], ['high', 1]],
    market_shift:   [['low', 1], ['medium', 3], ['high', 4]],
    other:          [['low', 5], ['medium', 2], ['high', 1]],
  }[type];
  return pickW(w);
}
function alertMessage(type, c) {
  const pct = randInt(5, 35);
  switch (type) {
    case 'price_change':   return `${c.name} adjusted ${c.pricingTier} plan pricing by ${pct}%.`;
    case 'product_launch': return `${c.name} announced a new product in ${c.industry}.`;
    case 'social_spike':   return `${c.name} saw a ${randInt(40, 220)}% spike in social engagement this week.`;
    case 'news_mention':   return `${c.name} was featured in a ${c.industry} industry report.`;
    case 'market_shift':   return `Estimated market share for ${c.name} moved ${chance(0.5) ? 'up' : 'down'} ${rand(0.3, 2.5).toFixed(1)} pts.`;
    default:               return `Activity detected for ${c.name}.`;
  }
}
function watchNote(c) {
  return pick([
    `Closest competitor in ${c.industry} — watch pricing.`,
    `Track product cadence; aggressive on launches.`,
    `Overlap on enterprise accounts.`,
    `Monitor for hiring / expansion signals.`,
    `Strong inbound brand — study their content.`,
  ]);
}

// ===========================================================================
//  Run
// ===========================================================================
const users = buildUsers(6);
const competitors = buildCompetitors(45, users);
const alerts = buildAlerts(90, competitors);
const watchlists = buildWatchlists(users, competitors);

const outDir = process.argv[2] || '.';
const write = (file, data) =>
  fs.writeFileSync(path.join(outDir, file), JSON.stringify(data, null, 2));

write('users.json', users);
write('competitors.json', competitors);
write('alerts.json', alerts);
write('watchlists.json', watchlists);

console.log(`Generated:
  users.json        ${users.length}
  competitors.json  ${competitors.length}
  alerts.json       ${alerts.length}
  watchlists.json   ${watchlists.length}`);
