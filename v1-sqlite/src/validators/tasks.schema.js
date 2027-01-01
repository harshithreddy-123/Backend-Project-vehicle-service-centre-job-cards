const { Joi, id, text, money } = require('./common');

module.exports = {
  listParams: Joi.object({ id: id.required() }),
  params: Joi.object({ id: id.required(), taskId: id.required() }),
  create: Joi.object({ description: text(200).min(3).required(), labourCharge: money.required().greater(0) }),
  update: Joi.object({
    description: text(200).min(3),
    labourCharge: money,
    status: Joi.string().valid('pending', 'done'),
  }).min(1),
};
