// ----------------------------------------------------------------------
// FILE : src/controllers/parts.controller.js
// Part 4 - Gummadidala Hemanth Venkata Sai : parts and CSV import
// WHAT : Parts records: list (search), get, create, update, remove (blocked when a job card uses it) and importCsv (new code = insert, known code = replace price and stock).
// USED BY : routes/parts.routes.js
// CALLS   : db/database.js, services/partsImport.js, utils/respond.js
// ----------------------------------------------------------------------

const { Part, JobCard } = require('../models');
const ApiError = require('../utils/ApiError');
const { ok, created, noContent } = require('../utils/respond');
const { escapeRegex } = require('../utils/helpers');
const { withUploadedCsv, saveRows } = require('../services/partsImport');

const toPart = (p) => ({
  id: String(p._id), partCode: p.partCode, name: p.name, unitPrice: p.unitPrice,
  stockQty: p.stockQty, updatedAt: p.updatedAt,
});

async function findPart(id) {
  const part = await Part.findById(id);
  if (!part) throw new ApiError(404, 'Part not found');
  return part;
}

async function list(req, res) {
  const { search } = req.valid.query;
  const pattern = search && new RegExp(escapeRegex(search), 'i');
  const filter = pattern ? { $or: [{ name: pattern }, { partCode: pattern }] } : {};
  ok(res, (await Part.find(filter).sort({ partCode: 1 })).map(toPart));
}

async function get(req, res) {
  ok(res, toPart(await findPart(req.valid.params.id)));
}

async function create(req, res) {
  created(res, toPart(await Part.create(req.valid.body)));
}

async function update(req, res) {
  const part = await findPart(req.valid.params.id);
  part.set(req.valid.body);
  await part.save();
  ok(res, toPart(part));
}

async function remove(req, res) {
  const part = await findPart(req.valid.params.id);
  if (await JobCard.exists({ 'parts.part': part._id })) {
    throw new ApiError(409, 'Part is used on a job card and cannot be deleted');
  }
  await part.deleteOne();
  noContent(res);
}

// New part codes are inserted; for an existing code the new price and the
// stock quantity REPLACE the stored values (as the project spec requires)
async function importCsv(req, res) {
  const report = await withUploadedCsv(req, (file) =>
    saveRows(file, async (row) => {
      const result = await Part.updateOne(
        { partCode: row.part_code },
        { $set: { name: row.name, unitPrice: row.unit_price, stockQty: row.quantity } },
        { upsert: true, runValidators: true },
      );
      return result.upsertedCount === 1;
    }));
  ok(res, report);
}

module.exports = { list, get, create, update, remove, importCsv };
