// ----------------------------------------------------------------------
// FILE : src/validators/parts.schema.js
// Part 4 - Gummadidala Hemanth Venkata Sai : parts and CSV import
// WHAT : Joi rules for part create/update and the part list search query.
// USED BY : routes/parts.routes.js
// CALLS   : validators/common.js
// ----------------------------------------------------------------------

const { Joi, text, money } = require('./common');

const stockQty = Joi.number().integer().min(0).max(100000);

module.exports = {
  create: Joi.object({
    partCode: text(30).uppercase().required(),
    name: text(100).required(),
    unitPrice: money.required().greater(0),
    stockQty: stockQty.default(0),
  }),
  update: Joi.object({ name: text(100), unitPrice: money.greater(0), stockQty }).min(1),
  listQuery: Joi.object({ search: text(50) }),
};
