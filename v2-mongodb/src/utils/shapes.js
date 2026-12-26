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
