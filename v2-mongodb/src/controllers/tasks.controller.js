// ----------------------------------------------------------------------
// FILE : src/controllers/tasks.controller.js
// Part 3 - Gorrela Vijayendra : vehicles and tasks
// WHAT : Tasks (labour lines) on a job card: list, get, create, update (description, charge, pending/done), remove. Only in open, assigned, in_progress.
// USED BY : routes/tasks.routes.js
// CALLS   : db/database.js, services/access.js, utils/respond.js
// ----------------------------------------------------------------------

const ApiError = require('../utils/ApiError');
const { ok, created, noContent } = require('../utils/respond');
const { toTask } = require('../utils/shapes');
const { findJobCardFor, assertWorkable } = require('../services/access');

function findTask(jobCard, taskId) {
  const task = jobCard.tasks.id(taskId);
  if (!task) throw new ApiError(404, 'Task not found on this job card');
  return task;
}

async function list(req, res) {
  const jobCard = await findJobCardFor(req.user, req.valid.params.id);
  ok(res, jobCard.tasks.map(toTask));
}

async function get(req, res) {
  const jobCard = await findJobCardFor(req.user, req.valid.params.id);
  ok(res, toTask(findTask(jobCard, req.valid.params.taskId)));
}

async function create(req, res) {
  const jobCard = await findJobCardFor(req.user, req.valid.params.id);
  assertWorkable(jobCard);
  jobCard.tasks.push(req.valid.body);
  await jobCard.save();
  created(res, toTask(jobCard.tasks.at(-1)));
}

async function update(req, res) {
  const jobCard = await findJobCardFor(req.user, req.valid.params.id);
  assertWorkable(jobCard);
  const task = findTask(jobCard, req.valid.params.taskId);
  task.set(req.valid.body);
  await jobCard.save();
  ok(res, toTask(task));
}

async function remove(req, res) {
  const jobCard = await findJobCardFor(req.user, req.valid.params.id);
  assertWorkable(jobCard);
  findTask(jobCard, req.valid.params.taskId).deleteOne();
  await jobCard.save();
  noContent(res);
}

module.exports = { list, get, create, update, remove };
