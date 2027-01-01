// ----------------------------------------------------------------------
// FILE : src/controllers/jobCards.controller.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Job card API: list (search, filter, sort, page), get, create, update, assign, changeStatus (open -> assigned -> in_progress -> completed), close (makes the invoice), remove. All status rules live here.
// USED BY : routes/jobCards.routes.js
// CALLS   : db/database.js, services/access.js, controllers/invoices.controller.js, utils/*
// ----------------------------------------------------------------------

const { getDb, transaction } = require('../db/database');
const ApiError = require('../utils/ApiError');
const { ok, created, noContent } = require('../utils/respond');
const { escapeLike, normaliseReg, isoDay } = require('../utils/helpers');
const { findJobCardFor } = require('../services/access');
const invoices = require('./invoices.controller');

// Status chain: open -> assigned -> in_progress -> completed -> invoice_generated.
// "closed" is the moment inside invoice creation; "invoice_generated" is the saved end state.
const TRANSITIONS = {
  open: ['cancelled'],
  assigned: ['in_progress', 'cancelled'],
  in_progress: ['completed', 'cancelled'],
  completed: ['in_progress'],
  closed: [],
  invoice_generated: [],
  cancelled: [],
};

const FROZEN = ['closed', 'invoice_generated', 'cancelled'];

const FROM = `FROM job_cards jc
  JOIN vehicles v ON v.id = jc.vehicle_id
  JOIN customers c ON c.id = v.customer_id
  LEFT JOIN users m ON m.id = jc.mechanic_id`;

const SELECT = `SELECT jc.id, 'JC' || (1000 + jc.id) AS jobCardNumber,
  jc.status, jc.complaint, jc.odometer_km AS odometerKm,
  jc.opened_at AS openedAt, jc.closed_at AS closedAt,
  v.id AS vehicleId, v.reg_number AS regNumber, v.make, v.model,
  c.id AS customerId, c.name AS customerName, c.phone AS customerPhone,
  m.id AS mechanicId, m.name AS mechanicName,
  ROUND((SELECT COALESCE(SUM(labour_charge), 0) FROM tasks WHERE job_card_id = jc.id)
      + (SELECT COALESCE(SUM(quantity * unit_price), 0) FROM job_card_parts WHERE job_card_id = jc.id), 2) AS billAmount
  ${FROM}`;

const SORT_COLUMNS = { date: 'jc.opened_at', amount: 'billAmount' };

const toJobCard = (r) => ({
  id: r.id,
  jobCardNumber: r.jobCardNumber,
  status: r.status,
  complaint: r.complaint,
  odometerKm: r.odometerKm,
  openedAt: r.openedAt,
  closedAt: r.closedAt,
  billAmount: r.billAmount,
  vehicle: { id: r.vehicleId, regNumber: r.regNumber, make: r.make, model: r.model },
  customer: { id: r.customerId, name: r.customerName, phone: r.customerPhone },
  mechanic: r.mechanicId ? { id: r.mechanicId, name: r.mechanicName } : null,
});

async function jobCardDetail(id) {
  const db = getDb();
  const row = await db.get(`${SELECT} WHERE jc.id = ?`, id);
  const tasks = await db.all(
    `SELECT id, description, labour_charge AS labourCharge, status, created_at AS createdAt
     FROM tasks WHERE job_card_id = ? ORDER BY id`,
    id,
  );
  const parts = await db.all(
    `SELECT p.id AS partId, p.part_code AS partCode, p.name, jp.quantity, jp.unit_price AS unitPrice,
            ROUND(jp.quantity * jp.unit_price, 2) AS lineTotal
     FROM job_card_parts jp JOIN parts p ON p.id = jp.part_id
     WHERE jp.job_card_id = ? ORDER BY p.part_code`,
    id,
  );
  const invoice = await db.get(
    `SELECT id, invoice_number AS invoiceNumber, total, payment_status AS paymentStatus
     FROM invoices WHERE job_card_id = ?`,
    id,
  );
  return { ...toJobCard(row), tasks, parts, invoice: invoice || null };
}

async function assertMechanic(db, userId) {
  if (!(await db.get("SELECT 1 FROM users WHERE id = ? AND role = 'mechanic'", userId))) {
    throw new ApiError(400, 'mechanicId does not belong to a mechanic');
  }
}

async function returnPartsToStock(db, jobCardId) {
  await db.run(
    `UPDATE parts SET stock_qty = stock_qty +
       (SELECT quantity FROM job_card_parts WHERE job_card_id = ? AND part_id = parts.id)
     WHERE id IN (SELECT part_id FROM job_card_parts WHERE job_card_id = ?)`,
    [jobCardId, jobCardId],
  );
  await db.run('DELETE FROM job_card_parts WHERE job_card_id = ?', jobCardId);
}

// Query endpoint: search, filters, sorting and pagination
async function list(req, res) {
  const q = req.valid.query;
  // Accept the names from the project spec and the short names used by the UI
  const registration = q.registration ?? q.regNumber;
  const mechanicId = q.mechanic ?? q.mechanicId;
  const from = q.startDate ?? q.from;
  const to = q.endDate ?? q.to;
  const sortBy = q.sortBy === 'billAmount' ? 'amount' : q.sortBy;
  const conditions = [];
  const params = [];
  const where = (sql, value) => {
    conditions.push(sql);
    params.push(value);
  };

  // Role scoping is ANDed with the user's filters, so a filter can never widen access
  if (req.user.role === 'mechanic') where('jc.mechanic_id = ?', req.user.id);
  if (req.user.role === 'customer') where('c.user_id = ?', req.user.id);

  // LIKE is case-insensitive in SQLite for A-Z
  if (registration) where("v.reg_number LIKE ? ESCAPE '\\'", `%${escapeLike(normaliseReg(registration))}%`);
  if (q.status) where('jc.status = ?', q.status);
  if (mechanicId) where('jc.mechanic_id = ?', mechanicId);
  if (from) where('date(jc.opened_at) >= ?', isoDay(from));
  if (to) where('date(jc.opened_at) <= ?', isoDay(to));

  // Only the fixed strings above are joined into the SQL; every user value goes through "?".
  // ORDER BY cannot take a placeholder, so it comes from a whitelist.
  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const direction = q.order === 'asc' ? 'ASC' : 'DESC';

  const { total } = await getDb().get(`SELECT COUNT(*) AS total ${FROM} ${whereSql}`, params);
  const rows = await getDb().all(
    `${SELECT} ${whereSql} ORDER BY ${SORT_COLUMNS[sortBy]} ${direction}, jc.id ${direction} LIMIT ? OFFSET ?`,
    [...params, q.limit, (q.page - 1) * q.limit],
  );
  ok(res, rows.map(toJobCard), { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) });
}

async function get(req, res) {
  await findJobCardFor(req.user, req.valid.params.id);
  ok(res, await jobCardDetail(req.valid.params.id));
}

async function create(req, res) {
  const { vehicleId, complaint, odometerKm, mechanicId = null } = req.valid.body;
  const id = await transaction(async (db) => {
    if (!(await db.get('SELECT 1 FROM vehicles WHERE id = ?', vehicleId))) throw new ApiError(404, 'Vehicle not found');
    if (mechanicId) await assertMechanic(db, mechanicId);
    const active = await db.get(
      "SELECT 1 FROM job_cards WHERE vehicle_id = ? AND status IN ('open', 'assigned', 'in_progress', 'completed')",
      vehicleId,
    );
    if (active) throw new ApiError(409, 'This vehicle already has an active job card');
    const { lastID } = await db.run(
      `INSERT INTO job_cards (vehicle_id, mechanic_id, complaint, odometer_km, status)
       VALUES (?, ?, ?, ?, ?)`,
      [vehicleId, mechanicId, complaint, odometerKm, mechanicId ? 'assigned' : 'open'],
    );
    return lastID;
  });
  created(res, await jobCardDetail(id));
}

async function update(req, res) {
  const { id } = req.valid.params;
  const { complaint = null, odometerKm = null, mechanicId } = req.valid.body;
  await transaction(async (db) => {
    const jobCard = await findJobCardFor(req.user, id, db);
    if (FROZEN.includes(jobCard.status)) {
      throw new ApiError(409, `This job card is ${jobCard.status} and cannot be edited`);
    }
    if (mechanicId === null && jobCard.status !== 'open') {
      throw new ApiError(409, 'Work has started: reassign the mechanic instead of removing them');
    }
    if (mechanicId) await assertMechanic(db, mechanicId);
    await db.run(
      `UPDATE job_cards SET complaint = COALESCE(?, complaint), odometer_km = COALESCE(?, odometer_km),
         mechanic_id = CASE WHEN ? THEN ? ELSE mechanic_id END
       WHERE id = ?`,
      [complaint, odometerKm, mechanicId === undefined ? 0 : 1, mechanicId ?? null, id],
    );
    if (mechanicId) {
      await db.run("UPDATE job_cards SET status = 'assigned' WHERE id = ? AND status = 'open'", id);
    }
  });
  ok(res, await jobCardDetail(id));
}

// PATCH /job-cards/:id/assign - only the manager can assign a mechanic
async function assign(req, res) {
  const { id } = req.valid.params;
  const { mechanicId } = req.valid.body;
  await transaction(async (db) => {
    const jobCard = await findJobCardFor(req.user, id, db);
    if (!['open', 'assigned', 'in_progress'].includes(jobCard.status)) {
      throw new ApiError(409, `A mechanic cannot be assigned to a ${jobCard.status} job card`);
    }
    if (jobCard.mechanic_id === mechanicId) {
      throw new ApiError(409, 'This mechanic is already assigned to the job card');
    }
    await assertMechanic(db, mechanicId);
    await db.run(
      `UPDATE job_cards SET mechanic_id = ?,
         status = CASE WHEN status = 'open' THEN 'assigned' ELSE status END
       WHERE id = ?`,
      [mechanicId, id],
    );
  });
  ok(res, await jobCardDetail(id));
}

// PATCH /job-cards/:id/close - the manager closes a completed job card:
// the bill is calculated, the invoice is saved and the text file is written.
async function close(req, res) {
  const { id } = req.valid.params;
  await findJobCardFor(req.user, id);
  await invoices.createInvoiceForJobCard(id);
  ok(res, await jobCardDetail(id));
}

async function changeStatus(req, res) {
  const { id } = req.valid.params;
  const { status } = req.valid.body;
  await transaction(async (db) => {
    const jobCard = await findJobCardFor(req.user, id, db);
    if (!TRANSITIONS[jobCard.status].includes(status)) {
      throw new ApiError(409, `Cannot change status from ${jobCard.status} to ${status}`);
    }
    if (status === 'cancelled' && req.user.role !== 'manager') {
      throw new ApiError(403, 'Only the service manager can cancel a job card');
    }
    if (status === 'in_progress' && !jobCard.mechanic_id) throw new ApiError(409, 'Assign a mechanic first');
    if (status === 'completed') {
      const { pending } = await db.get(
        "SELECT COUNT(*) AS pending FROM tasks WHERE job_card_id = ? AND status = 'pending'",
        id,
      );
      if (pending) throw new ApiError(409, `${pending} task(s) are still pending`);
    }
    if (status === 'cancelled') await returnPartsToStock(db, id);
    await db.run('UPDATE job_cards SET status = ? WHERE id = ?', [status, id]);
  });
  ok(res, await jobCardDetail(id));
}

async function remove(req, res) {
  const { id } = req.valid.params;
  await transaction(async (db) => {
    const jobCard = await findJobCardFor(req.user, id, db);
    if (['closed', 'invoice_generated'].includes(jobCard.status)) {
      throw new ApiError(409, 'This job card has an invoice and cannot be deleted');
    }
    await returnPartsToStock(db, id);
    await db.run('DELETE FROM job_cards WHERE id = ?', id);
  });
  noContent(res);
}

module.exports = { list, get, create, update, assign, close, changeStatus, remove };
