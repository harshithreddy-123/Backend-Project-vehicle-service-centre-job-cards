// ----------------------------------------------------------------------
// FILE : src/controllers/tasks.controller.js
// Part 3 - Gorrela Vijayendra : vehicles and tasks
// WHAT : Tasks (labour lines) on a job card: list, get, create, update (description, charge, pending/done), remove. Only in open, assigned, in_progress.
// USED BY : routes/tasks.routes.js
// CALLS   : db/database.js, services/access.js, utils/respond.js
// ----------------------------------------------------------------------

const { getDb, transaction } = require('../db/database');
const ApiError = require('../utils/ApiError');
const { ok, created, noContent } = require('../utils/respond');
const { findJobCardFor, assertWorkable } = require('../services/access');

const COLUMNS = 'id, description, labour_charge AS labourCharge, status, created_at AS createdAt';

async function findTask(db, jobCardId, taskId) {
  const task = await db.get(`SELECT ${COLUMNS} FROM tasks WHERE id = ? AND job_card_id = ?`, [taskId, jobCardId]);
  if (!task) throw new ApiError(404, 'Task not found on this job card');
  return task;
}

async function list(req, res) {
  const { id } = req.valid.params;
  await findJobCardFor(req.user, id);
  ok(res, await getDb().all(`SELECT ${COLUMNS} FROM tasks WHERE job_card_id = ? ORDER BY id`, id));
}

async function get(req, res) {
  const { id, taskId } = req.valid.params;
  await findJobCardFor(req.user, id);
  ok(res, await findTask(getDb(), id, taskId));
}

async function create(req, res) {
  const { id } = req.valid.params;
  const { description, labourCharge } = req.valid.body;
  const task = await transaction(async (db) => {
    assertWorkable(await findJobCardFor(req.user, id, db));
    const { lastID } = await db.run(
      'INSERT INTO tasks (job_card_id, description, labour_charge) VALUES (?, ?, ?)',
      [id, description, labourCharge],
    );
    return findTask(db, id, lastID);
  });
  created(res, task);
}

async function update(req, res) {
  const { id, taskId } = req.valid.params;
  const { description = null, labourCharge = null, status = null } = req.valid.body;
  const task = await transaction(async (db) => {
    assertWorkable(await findJobCardFor(req.user, id, db));
    await findTask(db, id, taskId);
    await db.run(
      `UPDATE tasks SET description = COALESCE(?, description), labour_charge = COALESCE(?, labour_charge),
         status = COALESCE(?, status) WHERE id = ?`,
      [description, labourCharge, status, taskId],
    );
    return findTask(db, id, taskId);
  });
  ok(res, task);
}

async function remove(req, res) {
  const { id, taskId } = req.valid.params;
  await transaction(async (db) => {
    assertWorkable(await findJobCardFor(req.user, id, db));
    await findTask(db, id, taskId);
    await db.run('DELETE FROM tasks WHERE id = ?', taskId);
  });
  noContent(res);
}

module.exports = { list, get, create, update, remove };
