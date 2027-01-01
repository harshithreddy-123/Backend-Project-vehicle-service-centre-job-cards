// ----------------------------------------------------------------------
// FILE : src/controllers/partLines.controller.js
// Part 4 - Gummadidala Hemanth Venkata Sai : parts and CSV import
// WHAT : Parts used on a job card: add (check and subtract stock in one transaction) and remove (give the stock back).
// USED BY : routes/jobCards.routes.js
// CALLS   : db/database.js, services/access.js, utils/respond.js
// ----------------------------------------------------------------------

// Parts used on a job card. Stock changes together with the line, in one transaction.
const { transaction } = require('../db/database');
const ApiError = require('../utils/ApiError');
const { created, noContent } = require('../utils/respond');
const { findJobCardFor, assertWorkable } = require('../services/access');

async function add(req, res) {
  const { id } = req.valid.params;
  const { partId, quantity } = req.valid.body;

  const line = await transaction(async (db) => {
    assertWorkable(await findJobCardFor(req.user, id, db));
    const part = await db.get('SELECT id, unit_price FROM parts WHERE id = ?', partId);
    if (!part) throw new ApiError(404, 'Part not found');

    // Check and decrement in one statement, so stock can never go negative
    const stock = await db.run(
      'UPDATE parts SET stock_qty = stock_qty - ? WHERE id = ? AND stock_qty >= ?',
      [quantity, partId, quantity],
    );
    if (!stock.changes) throw new ApiError(409, 'Not enough stock for this part');

    await db.run(
      `INSERT INTO job_card_parts (job_card_id, part_id, quantity, unit_price) VALUES (?, ?, ?, ?)
       ON CONFLICT (job_card_id, part_id) DO UPDATE SET quantity = quantity + excluded.quantity`,
      [id, partId, quantity, part.unit_price],
    );
    return db.get(
      `SELECT p.id AS partId, p.part_code AS partCode, p.name, jp.quantity, jp.unit_price AS unitPrice,
              ROUND(jp.quantity * jp.unit_price, 2) AS lineTotal
       FROM job_card_parts jp JOIN parts p ON p.id = jp.part_id
       WHERE jp.job_card_id = ? AND jp.part_id = ?`,
      [id, partId],
    );
  });
  created(res, line);
}

async function remove(req, res) {
  const { id, partId } = req.valid.params;
  await transaction(async (db) => {
    assertWorkable(await findJobCardFor(req.user, id, db));
    const line = await db.get('SELECT quantity FROM job_card_parts WHERE job_card_id = ? AND part_id = ?', [id, partId]);
    if (!line) throw new ApiError(404, 'This part is not on the job card');
    await db.run('UPDATE parts SET stock_qty = stock_qty + ? WHERE id = ?', [line.quantity, partId]);
    await db.run('DELETE FROM job_card_parts WHERE job_card_id = ? AND part_id = ?', [id, partId]);
  });
  noContent(res);
}

module.exports = { add, remove };
