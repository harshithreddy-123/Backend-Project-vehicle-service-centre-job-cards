// ----------------------------------------------------------------------
// FILE : src/server.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Entry point. Starts the API: connect the database, then listen on PORT.
// USED BY : npm start (node src/server.js)
// CALLS   : config/env.js, app.js, db/database.js
// ----------------------------------------------------------------------

const env = require('./config/env');
const app = require('./app');
const { initDb } = require('./db/database');

async function start() {
  await initDb();
  app.listen(env.port, (error) => {
    if (error) throw error;
    console.log(`Vehicle Service API running on http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
