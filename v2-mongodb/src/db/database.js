const mongoose = require('mongoose');
const env = require('../config/env');
require('../models'); // register every schema up front

async function initDb() {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000 });
  // Build the unique indexes before the first request can arrive
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

const closeDb = () => mongoose.disconnect();

module.exports = { initDb, closeDb };
