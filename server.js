require('dotenv').config();
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { getOrCreateSettings } = require('./services/settingsService');

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await connectDB();
    await getOrCreateSettings();
    const app = createApp();
    app.listen(PORT, () => {
      console.log(`Two Leaves API running on http://localhost:${PORT}/api/v1`);
    });
  } catch (err) {
    console.error('Failed to start backend server:', err);
    process.exit(1);
  }
}

start();
