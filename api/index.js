require('dotenv').config();
const { connectDB } = require('../config/db');
const { createApp } = require('../app');
const { getOrCreateSettings } = require('../services/settingsService');

const app = createApp();
let initPromise = null;

module.exports = async (req, res) => {
  // Always let CORS preflight (OPTIONS), root, health, and static uploads pass through Express
  if (
    req.method === 'OPTIONS' ||
    req.url === '/' ||
    req.url.startsWith('/uploads/') ||
    req.url === '/api/v1/health'
  ) {
    return app(req, res);
  }

  if (process.env.VERCEL && !process.env.MONGO_URI) {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    return res.status(503).json({
      success: false,
      message: 'Database not configured. Add a MongoDB Atlas MONGO_URI in Vercel Project Environment Variables.',
    });
  }

  try {
    if (!initPromise) {
      initPromise = connectDB()
        .then(() => getOrCreateSettings())
        .catch((err) => {
          initPromise = null;
          throw err;
        });
    }
    await initPromise;
  } catch (err) {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    return res.status(503).json({
      success: false,
      message: `Database connection failed: ${err.message}`,
    });
  }

  return app(req, res);
};
