// ----------------------------------------------------------------------
// FILE : src/validators/vehicles.schema.js
// Part 3 - Gorrela Vijayendra : vehicles and tasks
// WHAT : Joi rules for vehicle create and update bodies (regNumber, make, model, year, fuelType, customerId).
// USED BY : routes/vehicles.routes.js
// CALLS   : validators/common.js
// ----------------------------------------------------------------------

const { Joi, id, text, regNumber } = require('./common');

const fields = {
  regNumber,
  make: text(40),
  model: text(40),
  year: Joi.number().integer().min(1980).max(new Date().getFullYear() + 1),
  fuelType: Joi.string().valid('petrol', 'diesel', 'cng', 'electric', 'hybrid'),
};

module.exports = {
  create: Joi.object(fields)
    .fork(Object.keys(fields), (field) => field.required())
    .append({ customerId: id }),
  update: Joi.object(fields).min(1),
};
