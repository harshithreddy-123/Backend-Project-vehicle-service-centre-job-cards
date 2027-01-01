// ----------------------------------------------------------------------
// FILE : src/controllers/parts.controller.js
// Part 4 - Gummadidala Hemanth Venkata Sai : parts and CSV import
// WHAT : Parts records: list (search), get, create, update, remove (blocked when a job card uses it) and importCsv (new code = insert, known code = replace price and stock).
// USED BY : routes/parts.routes.js
// CALLS   : db/database.js, services/partsImport.js, utils/respond.js
// ----------------------------------------------------------------------

const { getDb, write, transaction } = require('../db/database');
const ApiError = require('../utils/ApiError');
const { ok, created, noContent } = require('../utils/respond');
const { escapeLike } = require('../utils/helpers');
const { withUploadedCsv, saveRows } = require('../services/partsImport');

const COLUMNS = `id, part_code AS partCode, name, unit_price AS unitPrice,
  stock_qty AS stockQty, updated_at AS updatedAt`;

async function findPart(id) {
  const part = await getDb().get(`SELECT ${COLUMNS} FROM parts WHERE id = ?`, id);
  if (!part) throw new ApiError(404, 'Part not found');
  return part;
}

async function list(req, res) {
  const { search } = req.valid.query;
  const like = search ? `%${escapeLike(search)}%` : null;
  const rows = await getDb().all(
    `SELECT ${COLUMNS} FROM parts
     WHERE ? IS NULL OR name LIKE ? ESCAPE '\\' OR part_code LIKE ? ESCAPE '\\'
     ORDER BY part_code`,
    [like, like, like],
  );
  ok(res, rows);
}

async function get(req, res) {
  ok(res, await findPart(req.valid.params.id));
}

async function create(req, res) {
  const { partCode, name, unitPrice, stockQty } = req.valid.body;
  const { lastID } = await write(
    'INSERT INTO parts (part_code, name, unit_price, stock_qty) VALUES (?, ?, ?, ?)',
    [partCode, name, unitPrice, stockQty],
  );
  created(res, await findPart(lastID));
}

async function update(req, res) {
  const { id } = req.valid.params;
  await findPart(id);
  const { name = null, unitPrice = null, stockQty = null } = req.valid.body;
  await write(
    `UPDATE parts SET name = COALESCE(?, name), unit_price = COALESCE(?, unit_price),
       stock_qty = COALESCE(?, stock_qty), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ?`,
    [name, unitPrice, stockQty, id],
  );
  ok(res, await findPart(id));
}

async function remove(req, res) {
  const { id } = req.valid.params;
  await findPart(id);
  if (await getDb().get('SELECT 1 FROM job_card_parts WHERE part_id = ?', id)) {
    throw new ApiError(409, 'Part is used on a job card and cannot be deleted');
  }
  await write('DELETE FROM parts WHERE id = ?', id);
  noContent(res);
}

// New part codes are inserted; for an existing code the new price and the
// stock quantity REPLACE the stored values (as the project spec requires)
async function importCsv(req, res) {
  const report = await withUploadedCsv(req, (file) =>
    // One transaction: if anything fails part-way, no stock changes
    transaction((db) =>
      saveRows(file, async (part) => {
        const existing = await db.get('SELECT 1 FROM parts WHERE part_code = ?', part.part_code);
        await db.run(
          `INSERT INTO parts (part_code, name, unit_price, stock_qty) VALUES (?, ?, ?, ?)
           ON CONFLICT (part_code) DO UPDATE SET name = excluded.name, unit_price = excluded.unit_price,
             stock_qty = excluded.stock_qty, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`,
          [part.part_code, part.name, part.unit_price, part.quantity],
        );
        return !existing;
      })));
  ok(res, report);
}

module.exports = { list, get, create, update, remove, importCsv };
