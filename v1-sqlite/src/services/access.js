// ----------------------------------------------------------------------
// FILE : src/services/access.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Shared access rules: ownCustomerId, findJobCardFor (load a job card and check the user may see it), assertWorkable (tasks and parts change only in open, assigned, in_progress).
// USED BY : controllers/jobCards.controller.js, controllers/tasks.controller.js, controllers/partLines.controller.js, controllers/invoices.controller.js
// ----------------------------------------------------------------------

const { getDb } = require('../db/database');
const ApiError = require('../utils/ApiError');

const WORKABLE = ['open', 'assigned', 'in_progress'];

async function ownCustomerId(userId) {
  const row = await getDb().get('SELECT id FROM customers WHERE user_id = ?', userId);
  return row ? row.id : null;
}

// Loads a job card and checks that this user is allowed to see it
async function findJobCardFor(user, jobCardId, db = getDb()) {
  const jobCard = await db.get(
    `SELECT jc.*, c.user_id AS customer_user_id
     FROM job_cards jc
     JOIN vehicles v ON v.id = jc.vehicle_id
     JOIN customers c ON c.id = v.customer_id
     WHERE jc.id = ?`,
    jobCardId,
  );
  if (!jobCard) throw new ApiError(404, 'Job card not found');

  const allowed =
    user.role === 'manager' ||
    (user.role === 'mechanic' && jobCard.mechanic_id === user.id) ||
    (user.role === 'customer' && jobCard.customer_user_id === user.id);
  if (!allowed) throw new ApiError(403, 'You do not have access to this job card');
  return jobCard;
}

function assertWorkable(jobCard) {
  if (!WORKABLE.includes(jobCard.status)) {
    throw new ApiError(409, `Job card is ${jobCard.status}; tasks and parts can no longer change`);
  }
}

module.exports = { ownCustomerId, findJobCardFor, assertWorkable };
