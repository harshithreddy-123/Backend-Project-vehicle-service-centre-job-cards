// ----------------------------------------------------------------------
// FILE : src/validators/jobCards.schema.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Joi rules for job card list query, create, update, status change, assign, part line add and part line params.
// USED BY : routes/jobCards.routes.js
// CALLS   : validators/common.js
// ----------------------------------------------------------------------

const { Joi, id, text, regNumber } = require('./common');

// Full status chain from the project spec. "closed" exists only for the
// moment inside invoice creation; an invoiced card ends as "invoice_generated".
const STATUSES = ['open', 'assigned', 'in_progress', 'completed', 'closed', 'invoice_generated', 'cancelled'];
const complaint = text(500).min(3);
const odometerKm = Joi.number().integer().min(0).max(2000000);
const day = Joi.date().iso();

module.exports = {
  create: Joi.object({
    vehicleId: id.required(),
    complaint: complaint.required(),
    odometerKm: odometerKm.required(),
    mechanicId: id,
  }),
  update: Joi.object({ complaint, odometerKm, mechanicId: id.allow(null) }).min(1),
  assign: Joi.object({ mechanicId: id.required() }),
  // "closed" and "invoice_generated" are deliberately missing:
  // those states come only from PATCH /job-cards/:id/close
  status: Joi.object({
    status: Joi.string().valid('in_progress', 'completed', 'cancelled').required(),
  }),
  // The spec names come first; the short names are kept for the web UI
  query: Joi.object({
    registration: Joi.string().trim().max(20),
    regNumber: Joi.string().trim().max(20),
    status: Joi.string().valid(...STATUSES),
    mechanic: id,
    mechanicId: id,
    startDate: day,
    endDate: day,
    from: day,
    to: day,
    sortBy: Joi.string().valid('date', 'amount', 'billAmount').default('date'),
    order: Joi.string().valid('asc', 'desc').default('desc'),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
  }),
  partLine: Joi.object({ partId: id.required(), quantity: Joi.number().integer().min(1).max(100).required() }),
  partParams: Joi.object({ id: id.required(), partId: id.required() }),
};
