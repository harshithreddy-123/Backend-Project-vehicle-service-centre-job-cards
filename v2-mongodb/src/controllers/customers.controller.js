// ----------------------------------------------------------------------
// FILE : src/controllers/customers.controller.js
// Part 2 - Gandla Bala Abhishikth : sign-in, staff, customers, seed
// WHAT : Customer records: list (with vehicle count), get (with vehicles), create walk-in, update, remove (also removes the login user).
// USED BY : routes/customers.routes.js
// CALLS   : db/database.js, utils/respond.js
// ----------------------------------------------------------------------

const { User, Customer, Vehicle } = require('../models');
const ApiError = require('../utils/ApiError');
const { ok, created, noContent } = require('../utils/respond');

const toCustomer = (c) => ({
  id: String(c._id), name: c.name, phone: c.phone, email: c.email, address: c.address, createdAt: c.createdAt,
});

// A manager can reach any profile; a customer only their own
async function findCustomerFor(user, id) {
  const customer = await Customer.findById(id);
  if (!customer) throw new ApiError(404, 'Customer not found');
  if (user.role !== 'manager' && String(customer.user) !== user.id) {
    throw new ApiError(403, 'You can only access your own profile');
  }
  return customer;
}

async function list(req, res) {
  const [customers, counts] = await Promise.all([
    Customer.find().sort({ name: 1 }),
    Vehicle.aggregate([{ $group: { _id: '$customer', total: { $sum: 1 } } }]),
  ]);
  const byCustomer = new Map(counts.map((c) => [String(c._id), c.total]));
  ok(res, customers.map((c) => ({ ...toCustomer(c), vehicleCount: byCustomer.get(String(c._id)) || 0 })));
}

async function get(req, res) {
  const customer = await findCustomerFor(req.user, req.valid.params.id);
  const vehicles = await Vehicle.find({ customer: customer._id }).sort({ _id: 1 });
  ok(res, {
    ...toCustomer(customer),
    vehicles: vehicles.map((v) => ({ id: String(v._id), regNumber: v.regNumber, make: v.make, model: v.model, year: v.year })),
  });
}

// Walk-in customer without a login
async function create(req, res) {
  created(res, toCustomer(await Customer.create(req.valid.body)));
}

async function update(req, res) {
  const customer = await findCustomerFor(req.user, req.valid.params.id);
  customer.set(req.valid.body);
  await customer.save();
  ok(res, toCustomer(customer));
}

async function remove(req, res) {
  const customer = await findCustomerFor(req.user, req.valid.params.id);
  if (await Vehicle.exists({ customer: customer._id })) {
    throw new ApiError(409, 'Customer still has vehicles; delete those first');
  }
  await customer.deleteOne();
  if (customer.user) await User.deleteOne({ _id: customer.user });
  noContent(res);
}

module.exports = { list, get, create, update, remove };
