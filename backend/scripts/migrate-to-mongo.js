import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import Competitor from '../models/Competitor.js';
import Alert from '../models/Alert.js';
import User from '../models/User.js';
import { get } from '../data/store.js';

async function main() {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI not set in .env');
    process.exit(1);
  }

  try {
    console.log('Connecting to MongoDB Atlas...');
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000
    });
    console.log('✓ Connected to MongoDB');

    // Clear existing collections
    await Competitor.deleteMany({});
    await Alert.deleteMany({});
    await User.deleteMany({});
    console.log('✓ Cleared existing collections');

    // Load from JSON store
    const competitors = await get('competitors');
    const alerts = await get('alerts');
    const users = await get('users');

    // Migrate competitors
    if (competitors.length > 0) {
      await Competitor.insertMany(competitors);
      console.log(`✓ Migrated ${competitors.length} competitors`);
    }

    // Migrate alerts
    if (alerts.length > 0) {
      const normalizedAlerts = alerts.map(a => ({
        ...a,
        timestamp: a.timestamp ? new Date(a.timestamp) : new Date()
      }));
      await Alert.insertMany(normalizedAlerts);
      console.log(`✓ Migrated ${alerts.length} alerts`);
    }

    // Migrate users
    if (users.length > 0) {
      await User.insertMany(users);
      console.log(`✓ Migrated ${users.length} users`);
    }

    console.log('✓ Migration completed successfully!');
    await mongoose.disconnect();
  } catch (err) {
    console.error('✗ Migration error:', err.message);
    console.log('\nTroubleshooting:');
    console.log('1. Check that MongoDB Atlas cluster is running');
    console.log('2. Verify network connection and firewall settings');
    console.log('3. Ensure username/password in MONGO_URI are correct');
    console.log('4. Check that your IP is whitelisted in MongoDB Atlas');
    process.exit(1);
  }
}

main();
