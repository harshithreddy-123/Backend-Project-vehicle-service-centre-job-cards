const { Joi, id } = require('./common');

module.exports = {
  create: Joi.object({ jobCardId: id.required() }),
  update: Joi.object({ paymentStatus: Joi.string().valid('unpaid', 'paid').required() }),
};
