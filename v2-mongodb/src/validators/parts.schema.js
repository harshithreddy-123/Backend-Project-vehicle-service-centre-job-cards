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
