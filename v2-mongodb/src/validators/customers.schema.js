const { Joi, text, email, phone } = require('./common');

module.exports = {
  create: Joi.object({ name: text(60).min(2).required(), phone: phone.required(), email, address: text(200) }),
  update: Joi.object({ name: text(60).min(2), phone, email, address: text(200) }).min(1),
};
