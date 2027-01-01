// ----------------------------------------------------------------------
// FILE : src/controllers/customers.controller.js
// Part 2 - Gandla Bala Abhishikth : sign-in, staff, customers, seed
// WHAT : Customer records: list (with vehicle count), get (with vehicles), create walk-in, update, remove (also removes the login user).
// USED BY : routes/customers.routes.js
// CALLS   : db/database.js, utils/respond.js
// ----------------------------------------------------------------------

const { getDb, write, transaction } = require('../db/database');
const ApiError = require('../utils/ApiError');
const { ok, created, noContent } = require('../utils/respond');

const COLUMNS = 'c.id, c.name, c.phone, c.email, c.address, c.created_at AS createdAt';

// A manager can reach any profile; a customer only their own
async function findCustomerFor(user, id) {
  const row = await getDb().get(`SELECT ${COLUMNS}, c.user_id AS userId FROM customers c WHERE c.id = ?`, id);
  if (!row) throw new ApiError(404, 'Customer not found');
  if (user.role !== 'manager' && row.userId !== user.id) {
    throw new ApiError(403, 'You can only access your own profile');
  }
  const { userId, ...customer } = row;
  return { customer, userId };
}

async function list(req, res) {
  const rows = await getDb().all(
    `SELECT ${COLUMNS}, COUNT(v.id) AS vehicleCount
     FROM customers c LEFT JOIN vehicles v ON v.customer_id = c.id
     GROUP BY c.id ORDER BY c.name`,
  );
  ok(res, rows);
}

async function get(req, res) {
  const { customer } = await findCustomerFor(req.user, req.valid.params.id);
  const vehicles = await getDb().all(
    'SELECT id, reg_number AS regNumber, make, model, year FROM vehicles WHERE customer_id = ? ORDER BY id',
    customer.id,
  );
  ok(res, { ...customer, vehicles });
}

// Walk-in customer without a login
async function create(req, res) {
  const { name, phone, email = null, address = null } = req.valid.body;
  const { lastID } = await write(
    'INSERT INTO customers (name, phone, email, address) VALUES (?, ?, ?, ?)',
    [name, phone, email, address],
  );
  const { customer } = await findCustomerFor(req.user, lastID);
  created(res, customer);
}

async function update(req, res) {
  const { id } = req.valid.params;
  await findCustomerFor(req.user, id);
  const { name = null, phone = null, email = null, address = null } = req.valid.body;
  await write(
    `UPDATE customers SET name = COALESCE(?, name), phone = COALESCE(?, phone),
       email = COALESCE(?, email), address = COALESCE(?, address)
     WHERE id = ?`,
    [name, phone, email, address, id],
  );
  const { customer } = await findCustomerFor(req.user, id);
  ok(res, customer);
}

async function remove(req, res) {
  const { id } = req.valid.params;
  const { userId } = await findCustomerFor(req.user, id);
  await transaction(async (db) => {
    const { total } = await db.get('SELECT COUNT(*) AS total FROM vehicles WHERE customer_id = ?', id);
    if (total) throw new ApiError(409, 'Customer still has vehicles; delete those first');
    await db.run('DELETE FROM customers WHERE id = ?', id);
    if (userId) await db.run('DELETE FROM users WHERE id = ?', userId);
  });
  noContent(res);
}

module.exports = { list, get, create, update, remove };
