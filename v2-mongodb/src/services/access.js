// ----------------------------------------------------------------------
// FILE : src/services/access.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Shared access rules: ownCustomerId, findJobCardFor (load a job card and check the user may see it), assertWorkable (tasks and parts change only in open, assigned, in_progress).
// USED BY : controllers/jobCards.controller.js, controllers/tasks.controller.js, controllers/partLines.controller.js, controllers/invoices.controller.js
// ----------------------------------------------------------------------

const { Customer, JobCard } = require('../models');
const ApiError = require('../utils/ApiError');

const WORKABLE = ['open', 'assigned', 'in_progress'];

async function ownCustomerId(userId) {
  const customer = await Customer.findOne({ user: userId }).select('_id');
  return customer ? String(customer._id) : null;
}

// Loads a job card and checks that this user is allowed to see it
async function findJobCardFor(user, jobCardId) {
  const jobCard = await JobCard.findById(jobCardId).populate({ path: 'vehicle', populate: { path: 'customer' } });
  if (!jobCard) throw new ApiError(404, 'Job card not found');

  const allowed =
    user.role === 'manager' ||
    (user.role === 'mechanic' && String(jobCard.mechanic) === user.id) ||
    (user.role === 'customer' && String(jobCard.vehicle.customer.user) === user.id);
  if (!allowed) throw new ApiError(403, 'You do not have access to this job card');
  return jobCard;
}

function assertWorkable(jobCard) {
  if (!WORKABLE.includes(jobCard.status)) {
    throw new ApiError(409, `Job card is ${jobCard.status}; tasks and parts can no longer change`);
  }
}

module.exports = { ownCustomerId, findJobCardFor, assertWorkable };
