// Creates the first service manager (self-registration only creates customers)
const bcrypt = require('bcrypt');
require('../src/config/env');
const { initDb, getDb, closeDb } = require('../src/db/database');

async function seed() {
  const { SEED_MANAGER_NAME = 'Service Manager', SEED_MANAGER_EMAIL, SEED_MANAGER_PASSWORD } = process.env;
  if (!SEED_MANAGER_EMAIL || !SEED_MANAGER_PASSWORD) {
    throw new Error('Set SEED_MANAGER_EMAIL and SEED_MANAGER_PASSWORD in .env');
  }
  await initDb();
  const email = SEED_MANAGER_EMAIL.toLowerCase();
  if (await getDb().get('SELECT 1 FROM users WHERE email = ?', email)) {
    console.log(`Manager ${email} already exists`);
  } else {
    await getDb().run(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'manager')",
      [SEED_MANAGER_NAME, email, await bcrypt.hash(SEED_MANAGER_PASSWORD, 10)],
    );
    console.log(`Manager created: ${email}`);
  }
  await closeDb();
}

seed().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
