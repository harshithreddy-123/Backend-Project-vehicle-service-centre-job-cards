// ----------------------------------------------------------------------
// FILE : src/controllers/invoices.controller.js
// Part 5 - Gunda Pardhiv Ganesh Chandra : invoices and invoice file
// WHAT : Invoices: list (customer sees own), get, create, createInvoiceForJobCard (the close step: totals, invoice row, text file, job card -> invoice_generated), update payment status, remove (void unpaid, re-open card), download.
// USED BY : routes/invoices.routes.js, controllers/jobCards.controller.js (close)
// CALLS   : db/database.js, services/access.js, services/invoiceFile.js, utils/respond.js
// ----------------------------------------------------------------------

const fs = require('node:fs/promises');
const { pipeline } = require('node:stream/promises');
const { getDb, write, transaction } = require('../db/database');
const ApiError = require('../utils/ApiError');
const { ok, created, noContent } = require('../utils/respond');
const { findJobCardFor } = require('../services/access');
const files = require('../services/invoiceFile');

const SELECT = `SELECT i.id, i.invoice_number AS invoiceNumber, i.job_card_id AS jobCardId,
  'JC' || (1000 + i.job_card_id) AS jobCardNumber, i.file_path AS filePath,
  v.reg_number AS regNumber, c.name AS customerName, i.labour_total AS labourTotal,
  i.parts_total AS partsTotal, i.total, i.payment_status AS paymentStatus,
  i.issued_at AS issuedAt, i.paid_at AS paidAt, c.user_id AS ownerUserId
  FROM invoices i
  JOIN job_cards jc ON jc.id = i.job_card_id
  JOIN vehicles v ON v.id = jc.vehicle_id
  JOIN customers c ON c.id = v.customer_id`;

const shape = ({ ownerUserId, ...invoice }) => invoice;

async function findInvoiceFor(user, id, db = getDb()) {
  const row = await db.get(`${SELECT} WHERE i.id = ?`, id);
  if (!row) throw new ApiError(404, 'Invoice not found');
  if (user.role !== 'manager' && row.ownerUserId !== user.id) {
    throw new ApiError(403, 'This invoice belongs to another customer');
  }
  return row;
}

async function list(req, res) {
  const { status } = req.query;
  if (status && !['unpaid', 'paid'].includes(status)) {
    throw new ApiError(400, 'status must be unpaid or paid');
  }
  const conditions = [];
  const params = [];
  if (req.user.role === 'customer') {
    conditions.push('c.user_id = ?');
    params.push(req.user.id);
  }
  if (status) {
    conditions.push('i.payment_status = ?');
    params.push(status);
  }
  const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
  const rows = conditions.length
    ? await getDb().all(`${SELECT}${where} ORDER BY i.id DESC`, params)
    : await getDb().all(`${SELECT} ORDER BY i.id DESC`);
  ok(res, rows.map(shape));
}

async function get(req, res) {
  ok(res, shape(await findInvoiceFor(req.user, req.valid.params.id)));
}

// Closing a job card: one invoice, one text file, one status change.
// Used by PATCH /job-cards/:id/close and POST /invoices.
// Repeated calls are safe: an invoiced job card gives 409, never a second invoice.
async function createInvoiceForJobCard(jobCardId) {
  let invoiceNumber = null;
  let jobCardNumber = null;
  let filePath = null;

  try {
    const invoiceId = await transaction(async (db) => {
      const jobCard = await db.get(
        'SELECT id, status, complaint FROM job_cards WHERE id = ?',
        jobCardId,
      );
      if (!jobCard) throw new ApiError(404, 'Job card not found');
      if (jobCard.status === 'invoice_generated') {
        const existing = await db.get('SELECT invoice_number FROM invoices WHERE job_card_id = ?', jobCardId);
        throw new ApiError(409, `This job card is already invoiced (${existing ? existing.invoice_number : 'invoice exists'})`);
      }
      if (jobCard.status === 'cancelled') throw new ApiError(409, 'A cancelled job card cannot be invoiced');
      if (jobCard.status !== 'completed') {
        throw new ApiError(409, `Only a completed job card can be closed and invoiced (this one is ${jobCard.status})`);
      }

      const details = await db.get(
        `SELECT v.reg_number AS regNumber, v.make, v.model, v.year, c.name AS customerName,
                c.phone AS customerPhone, m.name AS mechanicName
         FROM job_cards jc
         JOIN vehicles v ON v.id = jc.vehicle_id
         JOIN customers c ON c.id = v.customer_id
         LEFT JOIN users m ON m.id = jc.mechanic_id
         WHERE jc.id = ?`,
        jobCardId,
      );
      const tasks = await db.all(
        'SELECT description, labour_charge AS labourCharge FROM tasks WHERE job_card_id = ? ORDER BY id',
        jobCardId,
      );
      const parts = await db.all(
        `SELECT p.part_code AS partCode, p.name, jp.quantity, jp.unit_price AS unitPrice
         FROM job_card_parts jp JOIN parts p ON p.id = jp.part_id
         WHERE jp.job_card_id = ? ORDER BY p.part_code`,
        jobCardId,
      );
      if (!tasks.length && !parts.length) throw new ApiError(409, 'Nothing to bill: add a task or a part first');

      const totals = files.computeTotals(tasks, parts);
      const { lastID } = await db.run(
        'INSERT INTO invoices (job_card_id, labour_total, parts_total, total) VALUES (?, ?, ?, ?)',
        [jobCardId, totals.labourTotal, totals.partsTotal, totals.total],
      );
      invoiceNumber = files.invoiceNumberFor(lastID);
      jobCardNumber = files.jobCardNumberFor(jobCardId);

      // Written before COMMIT: if the disk write fails, the job card is not closed
      filePath = await files.writeInvoiceFile(
        {
          invoiceNumber,
          issuedAt: new Date().toISOString(),
          ...details,
          complaint: jobCard.complaint,
          tasks,
          parts,
          ...totals,
        },
        jobCardNumber,
      );

      await db.run('UPDATE invoices SET invoice_number = ?, file_path = ? WHERE id = ?', [invoiceNumber, filePath, lastID]);
      await db.run(
        `UPDATE job_cards SET status = 'invoice_generated',
           closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`,
        jobCardId,
      );
      return lastID;
    });
    return invoiceId;
  } catch (err) {
    if (filePath) await fs.rm(filePath, { force: true });
    throw err;
  }
}

async function create(req, res) {
  const { jobCardId } = req.valid.body;
  await findJobCardFor(req.user, jobCardId);
  const invoiceId = await createInvoiceForJobCard(jobCardId);
  created(res, shape(await findInvoiceFor(req.user, invoiceId)));
}

async function update(req, res) {
  const { id } = req.valid.params;
  const { paymentStatus } = req.valid.body;
  await findInvoiceFor(req.user, id);
  await write(
    `UPDATE invoices SET payment_status = ?,
       paid_at = CASE WHEN ? = 'paid' THEN strftime('%Y-%m-%dT%H:%M:%fZ', 'now') END
     WHERE id = ?`,
    [paymentStatus, paymentStatus, id],
  );
  ok(res, shape(await findInvoiceFor(req.user, id)));
}

// Voiding an unpaid invoice re-opens the job card as "completed"
async function remove(req, res) {
  const { id } = req.valid.params;
  const removed = await transaction(async (db) => {
    const invoice = await findInvoiceFor(req.user, id, db);
    if (invoice.paymentStatus === 'paid') throw new ApiError(409, 'A paid invoice cannot be deleted');
    await db.run('DELETE FROM invoices WHERE id = ?', id);
    await db.run("UPDATE job_cards SET status = 'completed', closed_at = NULL WHERE id = ?", invoice.jobCardId);
    return invoice;
  });
  if (removed.filePath) await fs.rm(removed.filePath, { force: true });
  noContent(res);
}

async function download(req, res) {
  const invoice = await findInvoiceFor(req.user, req.valid.params.id);
  if (!invoice.filePath) throw new ApiError(404, 'No file path is stored for this invoice');
  const handle = await files.openInvoiceFile(invoice.filePath);
  res.attachment(invoice.filePath.split(/[\\/]/).pop());
  try {
    await pipeline(handle.createReadStream(), res);
  } catch (err) {
    throw new ApiError(500, 'Failed to read the invoice file');
  }
}

module.exports = { list, get, create, createInvoiceForJobCard, update, remove, download };
