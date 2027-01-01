// ----------------------------------------------------------------------
// FILE : src/utils/shapes.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Turns embedded task and part-line documents into the same JSON shape that v1 returns.
// USED BY : controllers/jobCards.controller.js
// CALLS   : utils/helpers.js
// ----------------------------------------------------------------------

// Turns documents into the same JSON that Phase 1 returned
const { round2 } = require('./helpers');

const toTask = (t) => ({
  id: String(t._id),
  description: t.description,
  labourCharge: t.labourCharge,
  status: t.status,
  createdAt: t.createdAt,
});

const toPartLine = ({ part, quantity, unitPrice }) => ({
  partId: String(part._id),
  partCode: part.partCode,
  name: part.name,
  quantity,
  unitPrice,
  lineTotal: round2(quantity * unitPrice),
});

module.exports = { toTask, toPartLine };
