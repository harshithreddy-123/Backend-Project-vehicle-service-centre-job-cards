// ----------------------------------------------------------------------
// FILE : src/db/database.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Connects Mongoose to MongoDB (local or Atlas) and builds the model indexes before the first request. No SQL: the models do the queries.
// USED BY : server.js, scripts/seed.js
// CALLS   : config/env.js, models/index.js, mongoose
// ----------------------------------------------------------------------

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
