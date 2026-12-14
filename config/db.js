const mongoose = require('mongoose');

let cachedPromise = null;

async function connectDB(uri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (!cachedPromise) {
    const mongoUri = uri || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/two_leaves';
    mongoose.set('strictQuery', true);
    cachedPromise = mongoose.connect(mongoUri).catch((err) => {
      cachedPromise = null;
      throw err;
    });
  }
  return cachedPromise;
}

module.exports = { connectDB };
