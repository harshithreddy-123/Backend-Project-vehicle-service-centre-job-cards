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
