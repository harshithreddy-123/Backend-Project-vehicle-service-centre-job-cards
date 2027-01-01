// ----------------------------------------------------------------------
// FILE : src/controllers/vehicles.controller.js
// Part 3 - Gorrela Vijayendra : vehicles and tasks
// WHAT : Vehicle records: list (customer sees own), get, create (customer adds to own account), update, remove (blocked when the vehicle has job cards).
// USED BY : routes/vehicles.routes.js
// CALLS   : db/database.js, services/access.js, utils/respond.js
// ----------------------------------------------------------------------

const { Customer, Vehicle, JobCard } = require('../models');
const ApiError = require('../utils/ApiError');
const { ok, created, noContent } = require('../utils/respond');
const { ownCustomerId } = require('../services/access');

const toVehicle = (v) => ({
  id: String(v._id), regNumber: v.regNumber, make: v.make, model: v.model, year: v.year, fuelType: v.fuelType,
  customerId: String(v.customer._id), ownerName: v.customer.name, ownerPhone: v.customer.phone,
});

async function findVehicleFor(user, id) {
  const vehicle = await Vehicle.findById(id).populate('customer');
  if (!vehicle) throw new ApiError(404, 'Vehicle not found');
  if (user.role !== 'manager' && String(vehicle.customer.user) !== user.id) {
    throw new ApiError(403, 'This vehicle belongs to another customer');
  }
  return vehicle;
}

async function list(req, res) {
  const filter = req.user.role === 'customer' ? { customer: await ownCustomerId(req.user.id) } : {};
  const { customer_id: customerId } = req.query;
  if (req.user.role !== 'customer' && customerId) {
    if (!/^[a-f\d]{24}$/i.test(customerId)) throw new ApiError(400, 'customer_id must be a valid id');
    filter.customer = customerId;
  }
  const vehicles = await Vehicle.find(filter).populate('customer').sort({ regNumber: 1 });
  ok(res, vehicles.map(toVehicle));
}

async function get(req, res) {
  ok(res, toVehicle(await findVehicleFor(req.user, req.valid.params.id)));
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
  if (!(await Customer.exists({ _id: customerId }))) throw new ApiError(404, 'Customer not found');

  const vehicle = await Vehicle.create({ customer: customerId, regNumber, make, model, year, fuelType });
  created(res, toVehicle(await vehicle.populate('customer')));
}

async function update(req, res) {
  const vehicle = await findVehicleFor(req.user, req.valid.params.id);
  vehicle.set(req.valid.body);
  await vehicle.save();
  ok(res, toVehicle(vehicle));
}

async function remove(req, res) {
  const vehicle = await findVehicleFor(req.user, req.valid.params.id);
  if (await JobCard.exists({ vehicle: vehicle._id })) {
    throw new ApiError(409, 'Vehicle has job cards and cannot be deleted');
  }
  await vehicle.deleteOne();
  noContent(res);
}

module.exports = { list, get, create, update, remove };
