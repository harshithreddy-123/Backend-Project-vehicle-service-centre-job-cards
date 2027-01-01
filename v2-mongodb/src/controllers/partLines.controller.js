// ----------------------------------------------------------------------
// FILE : src/controllers/partLines.controller.js
// Part 4 - Gummadidala Hemanth Venkata Sai : parts and CSV import
// WHAT : Parts used on a job card: add (check and subtract stock in one transaction) and remove (give the stock back).
// USED BY : routes/jobCards.routes.js
// CALLS   : db/database.js, services/access.js, utils/respond.js
// ----------------------------------------------------------------------

// Parts used on a job card
const { Part } = require('../models');
const ApiError = require('../utils/ApiError');
const { created, noContent } = require('../utils/respond');
const { toPartLine } = require('../utils/shapes');
const { findJobCardFor, assertWorkable } = require('../services/access');

async function add(req, res) {
  const { partId, quantity } = req.valid.body;
  const jobCard = await findJobCardFor(req.user, req.valid.params.id);
  assertWorkable(jobCard);

  // Check and decrement in one atomic update, so stock can never go negative
  const part = await Part.findOneAndUpdate(
    { _id: partId, stockQty: { $gte: quantity } },
    { $inc: { stockQty: -quantity } },
    { returnDocument: 'after' },
  );
  if (!part) {
    if (!(await Part.exists({ _id: partId }))) throw new ApiError(404, 'Part not found');
    throw new ApiError(409, 'Not enough stock for this part');
  }

  let line = jobCard.parts.find((l) => String(l.part) === partId);
  if (line) line.quantity += quantity;
  else {
    jobCard.parts.push({ part: part._id, quantity, unitPrice: part.unitPrice });
    line = jobCard.parts.at(-1);
  }
  try {
    await jobCard.save();
  } catch (err) {
    await Part.updateOne({ _id: partId }, { $inc: { stockQty: quantity } }); // give the stock back
    throw err;
  }
  created(res, toPartLine({ part, quantity: line.quantity, unitPrice: line.unitPrice }));
}

async function remove(req, res) {
  const { id, partId } = req.valid.params;
  const jobCard = await findJobCardFor(req.user, id);
  assertWorkable(jobCard);
  const line = jobCard.parts.find((l) => String(l.part) === partId);
  if (!line) throw new ApiError(404, 'This part is not on the job card');

  const { quantity } = line;
  jobCard.parts = jobCard.parts.filter((l) => String(l.part) !== partId);
  await jobCard.save();
  await Part.updateOne({ _id: partId }, { $inc: { stockQty: quantity } });
  noContent(res);
}

module.exports = { add, remove };
