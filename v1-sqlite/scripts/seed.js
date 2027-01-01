// ----------------------------------------------------------------------
// FILE : scripts/seed.js
// Part 2 - Gandla Bala Abhishikth : sign-in, staff, customers, seed
// WHAT : Creates the first service manager from .env (SEED_MANAGER_*) and the two demo accounts shown on the sign-in page (mechanic Ravi, customer Vikram). The register API only makes customers.
// USED BY : npm run seed
// CALLS   : src/config/env.js, src/db/database.js, bcrypt
// ----------------------------------------------------------------------

// Creates the first service manager and the demo accounts (self-registration only creates customers)
const bcrypt = require('bcrypt');
require('../src/config/env');
const { initDb, getDb, closeDb } = require('../src/db/database');

// Keep these emails and passwords the same as the demo buttons in public/index.html
const DEMO = [
  { name: 'Ravi', email: 'ravi@workshop.local', password: 'Ravi@1234', role: 'mechanic' },
  { name: 'Vikram', email: 'vikram@example.com', password: 'Vikram@123', role: 'customer', phone: '9876543210' },
];

async function addDemoAccounts() {
  for (const demo of DEMO) {
    const email = demo.email.toLowerCase();
    let user = await getDb().get('SELECT id FROM users WHERE email = ?', email);
    if (user) {
      console.log(`Demo ${demo.role} ${email} already exists`);
    } else {
      const { lastID } = await getDb().run(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        [demo.name, email, await bcrypt.hash(demo.password, 10), demo.role],
      );
      user = { id: lastID };
      console.log(`Demo ${demo.role} created: ${email}`);
    }
    // A customer login also needs a customer profile (the phone number is unique)
    if (demo.role === 'customer' && !(await getDb().get('SELECT 1 FROM customers WHERE user_id = ?', user.id))) {
      await getDb().run(
        'INSERT INTO customers (user_id, name, phone, email) VALUES (?, ?, ?, ?)',
        [user.id, demo.name, demo.phone, email],
      );
    }
  }
}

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
  await addDemoAccounts();
  await closeDb();
}

seed().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
