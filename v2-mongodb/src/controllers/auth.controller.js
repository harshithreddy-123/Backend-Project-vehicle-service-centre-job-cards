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
const { User, Customer } = require('../models');
const ApiError = require('../utils/ApiError');
const { ok, created } = require('../utils/respond');

const SALT_ROUNDS = 10;

const signToken = (user) =>
  jwt.sign({ id: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
const toUser = (u) => ({ id: String(u._id), name: u.name, email: u.email, role: u.role });

async function register(req, res) {
  const { name, email, password, phone, address = null } = req.valid.body;
  if (await Customer.exists({ phone })) throw new ApiError(409, 'A record with this phone already exists');

  const user = await User.create({
    name, email, role: 'customer', passwordHash: await bcrypt.hash(password, SALT_ROUNDS),
  });
  try {
    const customer = await Customer.create({ user: user._id, name, phone, email, address });
    created(res, { ...toUser(user), customerId: String(customer._id) });
  } catch (err) {
    await user.deleteOne(); // do not leave a login without a profile
    throw err;
  }
}

async function createStaff(req, res) {
  const { name, email, password, role } = req.valid.body;
  const user = await User.create({ name, email, role, passwordHash: await bcrypt.hash(password, SALT_ROUNDS) });
  created(res, toUser(user));
}

async function login(req, res) {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = user && (await bcrypt.compare(password, user.passwordHash));
  // Same message for both cases, so nobody can discover which emails exist
  if (!matches) throw new ApiError(401, 'Invalid email or password');

  ok(res, { token: signToken(user), user: toUser(user) });
}

async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw new ApiError(401, 'This account no longer exists');
  const customer = await Customer.findOne({ user: user._id });
  ok(res, { ...toUser(user), customerId: customer ? String(customer._id) : null });
}

async function listStaff(req, res) {
  const staff = await User.find({ role: { $ne: 'customer' } }).sort({ role: 1, name: 1 });
  ok(res, staff.map(toUser));
}

module.exports = { register, createStaff, login, me, listStaff };
