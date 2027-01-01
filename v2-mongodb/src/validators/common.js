// ----------------------------------------------------------------------
// FILE : src/validators/common.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Shared Joi rules: id, idParam, text, money (0 to 1,000,000, 2 decimals), email, phone (10 digits), regNumber (TS09EA1234 style).
// USED BY : all validators/*.schema.js
// ----------------------------------------------------------------------

const Joi = require('joi');

const id = Joi.string().hex().length(24); // MongoDB ObjectId
const idParam = Joi.object({ id: id.required() });
const text = (max) => Joi.string().trim().max(max);
const money = Joi.number().min(0.01).max(1000000).precision(2);
const email = Joi.string().trim().lowercase().max(100).email({ tlds: { allow: false } });
const phone = Joi.string().trim().pattern(/^[6-9]\d{9}$/)
  .messages({ 'string.pattern.base': '{{#label}} must be a 10-digit mobile number' });
const regNumber = Joi.string().trim().uppercase().replace(/[\s-]/g, '')
  .pattern(/^(?=.*[A-Z])(?=.*\d)[A-Z0-9]{6,12}$/)
  .messages({ 'string.pattern.base': '{{#label}} must look like TS09EA1234' });

module.exports = { Joi, id, idParam, text, money, email, phone, regNumber };
