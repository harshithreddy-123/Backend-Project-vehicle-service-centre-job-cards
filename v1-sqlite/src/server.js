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
