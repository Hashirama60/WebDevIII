const mongoose = require('mongoose');

/**
 * Connects to MongoDB using Mongoose and the MONGO_URI environment variable.
 * Exits the process on initial connection failure so misconfigurations fail fast.
 */
async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/secure_connect';

  try {
    const conn = await mongoose.connect(uri);
    console.log(`[db] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (err) {
    console.error(`[db] MongoDB connection error: ${err.message}`);
    process.exit(1);
  }
}

module.exports = connectDB;
