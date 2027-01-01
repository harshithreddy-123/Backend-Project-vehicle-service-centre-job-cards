// ----------------------------------------------------------------------
// FILE : src/controllers/auth.controller.js
// Part 2 - Gandla Bala Abhishikth : sign-in, staff, customers, seed
// WHAT : Sign-in logic: register (new customer + login in one transaction), createStaff, login (bcrypt check + JWT), me (my profile), listStaff.
// USED BY : routes/auth.routes.js
// CALLS   : db/database.js, config/env.js, utils/respond.js, bcrypt, jsonwebtoken
// ----------------------------------------------------------------------

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { getDb, write, transaction } = require('../db/database');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/respond');

const SALT_ROUNDS = 10;

const signToken = (user) => jwt.sign({ id: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

async function register(req, res) {
  const { name, email, password, phone, address = null } = req.valid.body;
  const hash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await transaction(async (db) => {
    const { lastID } = await db.run(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'customer')",
      [name, email, hash],
    );
    const customer = await db.run(
      'INSERT INTO customers (user_id, name, phone, email, address) VALUES (?, ?, ?, ?, ?)',
      [lastID, name, phone, email, address],
    );
    return { id: lastID, name, email, role: 'customer', customerId: customer.lastID };
  });
  created(res, user);
}

async function createStaff(req, res) {
  const { name, email, password, role } = req.valid.body;
  const hash = await bcrypt.hash(password, SALT_ROUNDS);
  const { lastID } = await write(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    [name, email, hash, role],
  );
  created(res, { id: lastID, name, email, role });
}

async function login(req, res) {
  const { email, password } = req.valid.body;
  const user = await getDb().get('SELECT * FROM users WHERE email = ?', email);
  const matches = user && (await bcrypt.compare(password, user.password_hash));
  // Same message for both cases, so nobody can discover which emails exist
  if (!matches) throw new ApiError(401, 'Invalid email or password');

  ok(res, { token: signToken(user), user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}

async function me(req, res) {
  const user = await getDb().get(
    `SELECT u.id, u.name, u.email, u.role, c.id AS customerId
     FROM users u LEFT JOIN customers c ON c.user_id = u.id
     WHERE u.id = ?`,
    req.user.id,
  );
  if (!user) throw new ApiError(401, 'This account no longer exists');
  ok(res, user);
}

async function listStaff(req, res) {
  ok(res, await getDb().all("SELECT id, name, email, role FROM users WHERE role <> 'customer' ORDER BY role, name"));
}

module.exports = { register, createStaff, login, me, listStaff };
