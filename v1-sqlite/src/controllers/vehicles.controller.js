// ----------------------------------------------------------------------
// FILE : src/controllers/vehicles.controller.js
// Part 3 - Gorrela Vijayendra : vehicles and tasks
// WHAT : Vehicle records: list (customer sees own), get, create (customer adds to own account), update, remove (blocked when the vehicle has job cards).
// USED BY : routes/vehicles.routes.js
// CALLS   : db/database.js, services/access.js, utils/respond.js
// ----------------------------------------------------------------------

const { getDb, write } = require('../db/database');
const ApiError = require('../utils/ApiError');
const { ok, created, noContent } = require('../utils/respond');
const { ownCustomerId } = require('../services/access');

const SELECT = `SELECT v.id, v.reg_number AS regNumber, v.make, v.model, v.year, v.fuel_type AS fuelType,
  c.id AS customerId, c.name AS ownerName, c.phone AS ownerPhone, c.user_id AS ownerUserId
  FROM vehicles v JOIN customers c ON c.id = v.customer_id`;

const shape = ({ ownerUserId, ...vehicle }) => vehicle;

async function findVehicleFor(user, id) {
  const row = await getDb().get(`${SELECT} WHERE v.id = ?`, id);
  if (!row) throw new ApiError(404, 'Vehicle not found');
  if (user.role !== 'manager' && row.ownerUserId !== user.id) {
    throw new ApiError(403, 'This vehicle belongs to another customer');
  }
  return shape(row);
}

async function list(req, res) {
  if (req.user.role === 'customer') {
    const rows = await getDb().all(`${SELECT} WHERE c.user_id = ? ORDER BY v.reg_number`, req.user.id);
    return ok(res, rows.map(shape));
  }
  const { customer_id: customerId } = req.query;
  if (customerId && !/^\d+$/.test(customerId)) throw new ApiError(400, 'customer_id must be a positive number');
  const rows = customerId
    ? await getDb().all(`${SELECT} WHERE v.customer_id = ? ORDER BY v.reg_number`, Number(customerId))
    : await getDb().all(`${SELECT} ORDER BY v.reg_number`);
  ok(res, rows.map(shape));
}

async function get(req, res) {
  ok(res, await findVehicleFor(req.user, req.valid.params.id));
}

async function create(req, res) {
  const { regNumber, make, model, year, fuelType } = req.valid.body;
  let { customerId } = req.valid.body;

  if (req.user.role === 'customer') {
    const own = await ownCustomerId(req.user.id);
    if (customerId && customerId !== own) throw new ApiError(403, 'You can add vehicles only to your own account');
    customerId = own;
  }
  if (!customerId) throw new ApiError(400, 'customerId is required');
  if (!(await getDb().get('SELECT 1 FROM customers WHERE id = ?', customerId))) {
    throw new ApiError(404, 'Customer not found');
  }

  const { lastID } = await write(
    'INSERT INTO vehicles (customer_id, reg_number, make, model, year, fuel_type) VALUES (?, ?, ?, ?, ?, ?)',
    [customerId, regNumber, make, model, year, fuelType],
  );
  created(res, await findVehicleFor(req.user, lastID));
}

async function update(req, res) {
  const { id } = req.valid.params;
  await findVehicleFor(req.user, id);
  const { regNumber = null, make = null, model = null, year = null, fuelType = null } = req.valid.body;
  await write(
    `UPDATE vehicles SET reg_number = COALESCE(?, reg_number), make = COALESCE(?, make),
       model = COALESCE(?, model), year = COALESCE(?, year), fuel_type = COALESCE(?, fuel_type)
     WHERE id = ?`,
    [regNumber, make, model, year, fuelType, id],
  );
  ok(res, await findVehicleFor(req.user, id));
}

async function remove(req, res) {
  const { id } = req.valid.params;
  await findVehicleFor(req.user, id);
  if (await getDb().get('SELECT 1 FROM job_cards WHERE vehicle_id = ?', id)) {
    throw new ApiError(409, 'Vehicle has job cards and cannot be deleted');
  }
  await write('DELETE FROM vehicles WHERE id = ?', id);
  noContent(res);
}

module.exports = { list, get, create, update, remove };
