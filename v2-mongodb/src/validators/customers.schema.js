// ----------------------------------------------------------------------
// FILE : src/validators/customers.schema.js
// Part 2 - Gandla Bala Abhishikth : sign-in, staff, customers, seed
// WHAT : Joi rules for customer create and update bodies. Update needs at least one field.
// USED BY : routes/customers.routes.js
// CALLS   : validators/common.js
// ----------------------------------------------------------------------

const { Joi, text, email, phone } = require('./common');

module.exports = {
  create: Joi.object({ name: text(60).min(2).required(), phone: phone.required(), email, address: text(200) }),
  update: Joi.object({ name: text(60).min(2), phone, email, address: text(200) }).min(1),
};
