import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Load environment variables FIRST before importing other modules
dotenv.config();

import mongoose from 'mongoose';
import dashboardRoutes from './routes/dashboard.js';
import competitorsRoutes from './routes/competitors.js';
import alertsRoutes from './routes/alerts.js';
import analyticsRoutes from './routes/analytics.js';
import authRoutes from './routes/auth.js';
import scrapeRoutes from './routes/scrape.js';
import aiRoutes from './routes/ai.routes.js';
import reportsRoutes from './routes/reports.js';
import watchlistsRoutes from './routes/watchlists.js';
import adminRoutes from './routes/admin.js';

const app = express();

// Middleware - CORS with explicit configuration
app.use(cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Routes
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/competitors', competitorsRoutes);
app.use('/api/alerts', alertsRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/scrape', scrapeRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/watchlists', watchlistsRoutes);
app.use('/api/admin', adminRoutes);

// Error handling
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;

// Disable Mongoose command buffering globally: if MongoDB is unreachable, model
// queries fail fast instead of hanging ~10s, so routes fall back to the JSON
// store immediately (and the server never blocks on startup).
mongoose.set('bufferCommands', false);

// Connect to MongoDB if MONGO_URI is provided
const MONGO_URI = process.env.MONGO_URI;
if (MONGO_URI) {
    try {
        await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
        console.log('Connected to MongoDB');
    } catch (err) {
        console.error('Failed to connect to MongoDB:', err.message, '— falling back to JSON store');
    }
} else {
    console.warn('MONGO_URI not set — running without MongoDB (using JSON store)');
}

app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
});
