// ----------------------------------------------------------------------
// FILE : src/validators/invoices.schema.js
// Part 5 - Gunda Pardhiv Ganesh Chandra : invoices and invoice file
// WHAT : Joi rules for invoice create (jobCardId) and payment status update (unpaid | paid).
// USED BY : routes/invoices.routes.js
// CALLS   : validators/common.js
// ----------------------------------------------------------------------

const { Joi, id } = require('./common');

module.exports = {
  create: Joi.object({ jobCardId: id.required() }),
  update: Joi.object({ paymentStatus: Joi.string().valid('unpaid', 'paid').required() }),
};
