// ----------------------------------------------------------------------
// FILE : src/validators/auth.schema.js
// Part 2 - Gandla Bala Abhishikth : sign-in, staff, customers, seed
// WHAT : Joi rules for register, staff and login bodies.
// USED BY : routes/auth.routes.js
// CALLS   : validators/common.js
// ----------------------------------------------------------------------

const { Joi, text, email, phone } = require('./common');

const account = {
  name: text(60).min(2).required(),
  email: email.required(),
  password: Joi.string().min(8).max(72).pattern(/(?=.*[A-Za-z])(?=.*\d)/).required(), // bcrypt ignores anything past 72 bytes
};

module.exports = {
  // Self-registration always creates a customer, so "role" is not accepted here
  register: Joi.object({ ...account, phone: phone.required(), address: text(200) }),
  login: Joi.object({ email: email.required(), password: Joi.string().required() }),
  staff: Joi.object({ ...account, role: Joi.string().valid('mechanic', 'manager').required() }),
};
