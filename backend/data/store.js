import fs from 'fs/promises';
import path from 'path';

const dataDir = path.resolve('./data');

const files = {
  competitors: path.join(dataDir, 'competitors.json'),
  alerts: path.join(dataDir, 'alerts.json'),
  users: path.join(dataDir, 'users.json')
};

const seed = {
  competitors: [
    {
      id: 1,
      name: 'TechCorp Inc',
      website: 'techcorp.com',
      status: 'active',
      industry: 'Technology',
      marketShare: 25.5,
      metrics: { webTraffic: 2500000, growthRate: 12.5, customerSatisfaction: 4.2 },
      socialMedia: { twitter: 145000, linkedin: 89000, facebook: 320000 }
    },
    {
      id: 2,
      name: 'InnovateLabs',
      website: 'innovatelabs.io',
      status: 'active',
      industry: 'Technology',
      marketShare: 18.2,
      metrics: { webTraffic: 1800000, growthRate: 8.3, customerSatisfaction: 4.5 },
      socialMedia: { twitter: 98000, linkedin: 125000, facebook: 210000 }
    },
    {
      id: 3,
      name: 'FutureSystems',
      website: 'futuresystems.com',
      status: 'inactive',
      industry: 'Technology',
      marketShare: 15.8,
      metrics: { webTraffic: 1200000, growthRate: -2.1, customerSatisfaction: 3.8 },
      socialMedia: { twitter: 67000, linkedin: 45000, facebook: 180000 }
    },
    {
      id: 4,
      name: 'DataViz Pro',
      website: 'datavizpro.net',
      status: 'active',
      industry: 'Analytics',
      marketShare: 12.5,
      metrics: { webTraffic: 950000, growthRate: 15.7, customerSatisfaction: 4.7 },
      socialMedia: { twitter: 112000, linkedin: 156000, facebook: 95000 }
    },
    {
      id: 5,
      name: 'CloudSync',
      website: 'cloudsync.com',
      status: 'active',
      industry: 'Cloud Services',
      marketShare: 10.4,
      metrics: { webTraffic: 800000, growthRate: 22.3, customerSatisfaction: 4.4 },
      socialMedia: { twitter: 78000, linkedin: 203000, facebook: 142000 }
    }
  ],
  alerts: [
    { id: 1, competitor: 'TechCorp Inc', type: 'price_change', severity: 'high', message: 'Price reduction of 15% detected on premium plans', timestamp: new Date(Date.now() - 2 * 60000).toISOString() },
    { id: 2, competitor: 'InnovateLabs', type: 'product_launch', severity: 'high', message: 'New AI-powered analytics feature launched', timestamp: new Date(Date.now() - 15 * 60000).toISOString() },
    { id: 3, competitor: 'DataViz Pro', type: 'social_spike', severity: 'medium', message: 'Twitter followers increased by 5,200 in 24 hours', timestamp: new Date(Date.now() - 45 * 60000).toISOString() }
  ],
  users: []
};

async function ensureDataDir() {
  try {
    await fs.mkdir(dataDir, { recursive: true });
  } catch (err) {
    // ignore
  }
}

async function readFileOrSeed(col) {
  const file = files[col];
  try {
    const content = await fs.readFile(file, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    // write seed
    const initial = seed[col] || [];
    await writeFile(col, initial);
    return initial;
  }
}

async function writeFile(col, data) {
  const file = files[col];
  await ensureDataDir();
  await fs.writeFile(file, JSON.stringify(data, null, 2), 'utf8');
}

export async function get(col) {
  return await readFileOrSeed(col);
}

export async function save(col, data) {
  await writeFile(col, data);
}

export async function append(col, item) {
  const arr = await get(col);
  arr.push(item);
  await save(col, arr);
}

export async function findById(col, id) {
  const arr = await get(col);
  return arr.find(a => a.id === id);
}

export async function nextId(col) {
  const arr = await get(col);
  return arr.length === 0 ? 1 : Math.max(...arr.map(i => i.id)) + 1;
}
