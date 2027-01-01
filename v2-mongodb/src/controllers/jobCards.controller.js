// ----------------------------------------------------------------------
// FILE : src/controllers/jobCards.controller.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Job card API: list (search, filter, sort, page), get, create, update, assign, changeStatus (open -> assigned -> in_progress -> completed), close (makes the invoice), remove. All status rules live here.
// USED BY : routes/jobCards.routes.js
// CALLS   : db/database.js, services/access.js, controllers/invoices.controller.js, utils/*
// ----------------------------------------------------------------------

const { User, Vehicle, JobCard, Part, Invoice, Counter } = require('../models');
const ApiError = require('../utils/ApiError');
const { ok, created, noContent } = require('../utils/respond');
const { escapeRegex, normaliseReg } = require('../utils/helpers');
const { toTask, toPartLine } = require('../utils/shapes');
const { findJobCardFor, ownCustomerId } = require('../services/access');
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

const POPULATE = [
  { path: 'vehicle', populate: { path: 'customer' } },
  { path: 'mechanic', select: 'name' },
];

const toJobCard = (jc) => ({
  id: String(jc._id),
  jobCardNumber: jc.code || null,
  status: jc.status,
  complaint: jc.complaint,
  odometerKm: jc.odometerKm,
  openedAt: jc.openedAt,
  closedAt: jc.closedAt,
  billAmount: jc.billAmount,
  vehicle: {
    id: String(jc.vehicle._id), regNumber: jc.vehicle.regNumber, make: jc.vehicle.make, model: jc.vehicle.model,
  },
  customer: { id: String(jc.vehicle.customer._id), name: jc.vehicle.customer.name, phone: jc.vehicle.customer.phone },
  mechanic: jc.mechanic ? { id: String(jc.mechanic._id), name: jc.mechanic.name } : null,
});

async function jobCardDetail(id) {
  const jc = await JobCard.findById(id).populate(POPULATE).populate('parts.part');
  const invoice = await Invoice.findOne({ jobCard: id });
  return {
    ...toJobCard(jc),
    tasks: jc.tasks.map(toTask),
    parts: jc.parts.map(toPartLine).sort((a, b) => a.partCode.localeCompare(b.partCode)),
    invoice: invoice && {
      id: String(invoice._id), invoiceNumber: invoice.invoiceNumber,
      total: invoice.total, paymentStatus: invoice.paymentStatus, filePath: invoice.filePath,
    },
  };
}

async function assertMechanic(userId) {
  if (!(await User.exists({ _id: userId, role: 'mechanic' }))) {
    throw new ApiError(400, 'mechanicId does not belong to a mechanic');
  }
}

const returnPartsToStock = (lines) =>
  Promise.all(lines.map((line) => Part.updateOne({ _id: line.part }, { $inc: { stockQty: line.quantity } })));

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

  // Role scoping is ANDed with the user's filters, so a filter can never widen access
  if (req.user.role === 'mechanic') conditions.push({ mechanic: req.user.id });

  const vehicleFilter = {};
  if (req.user.role === 'customer') vehicleFilter.customer = await ownCustomerId(req.user.id);
  // "i" = case-insensitive. The text is escaped so it cannot act as a regex pattern.
  if (registration) vehicleFilter.regNumber = new RegExp(escapeRegex(normaliseReg(registration)), 'i');
  if (Object.keys(vehicleFilter).length) {
    conditions.push({ vehicle: { $in: await Vehicle.find(vehicleFilter).distinct('_id') } });
  }

  if (q.status) conditions.push({ status: q.status });
  if (mechanicId) conditions.push({ mechanic: mechanicId });
  if (from) conditions.push({ openedAt: { $gte: from } });
  if (to) conditions.push({ openedAt: { $lt: new Date(to.getTime() + 24 * 60 * 60 * 1000) } });

  const filter = conditions.length ? { $and: conditions } : {};
  const field = sortBy === 'amount' ? 'billAmount' : 'openedAt';
  const direction = q.order === 'asc' ? 1 : -1;

  const [total, jobCards] = await Promise.all([
    JobCard.countDocuments(filter),
    JobCard.find(filter)
      .sort({ [field]: direction, _id: direction })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .populate(POPULATE),
  ]);
  ok(res, jobCards.map(toJobCard), { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) });
}

async function get(req, res) {
  await findJobCardFor(req.user, req.valid.params.id);
  ok(res, await jobCardDetail(req.valid.params.id));
}

async function nextJobCardCode() {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'jobCard' }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' },
  );
  return `JC${1000 + counter.seq}`;
}

async function create(req, res) {
  const { vehicleId, complaint, odometerKm, mechanicId = null } = req.valid.body;
  if (!(await Vehicle.exists({ _id: vehicleId }))) throw new ApiError(404, 'Vehicle not found');
  if (mechanicId) await assertMechanic(mechanicId);
  if (await JobCard.exists({ vehicle: vehicleId, status: { $in: JobCard.ACTIVE } })) {
    throw new ApiError(409, 'This vehicle already has an active job card');
  }
  const jobCard = await JobCard.create({
    code: await nextJobCardCode(),
    vehicle: vehicleId,
    mechanic: mechanicId,
    complaint,
    odometerKm,
    status: mechanicId ? 'assigned' : 'open',
  });
  created(res, await jobCardDetail(jobCard._id));
}

async function update(req, res) {
  const { complaint, odometerKm, mechanicId } = req.valid.body;
  const jobCard = await findJobCardFor(req.user, req.valid.params.id);
  if (FROZEN.includes(jobCard.status)) {
    throw new ApiError(409, `This job card is ${jobCard.status} and cannot be edited`);
  }
  if (mechanicId === null && jobCard.status !== 'open') {
    throw new ApiError(409, 'Work has started: reassign the mechanic instead of removing them');
  }
  if (mechanicId) await assertMechanic(mechanicId);

  if (complaint !== undefined) jobCard.complaint = complaint;
  if (odometerKm !== undefined) jobCard.odometerKm = odometerKm;
  if (mechanicId !== undefined) {
    jobCard.mechanic = mechanicId;
    if (mechanicId && jobCard.status === 'open') jobCard.status = 'assigned';
  }
  await jobCard.save();
  ok(res, await jobCardDetail(jobCard._id));
}

// PATCH /job-cards/:id/assign - only the manager can assign a mechanic
async function assign(req, res) {
  const { mechanicId } = req.valid.body;
  const jobCard = await findJobCardFor(req.user, req.valid.params.id);
  if (!['open', 'assigned', 'in_progress'].includes(jobCard.status)) {
    throw new ApiError(409, `A mechanic cannot be assigned to a ${jobCard.status} job card`);
  }
  await assertMechanic(mechanicId);
  jobCard.mechanic = mechanicId;
  if (jobCard.status === 'open') jobCard.status = 'assigned';
  await jobCard.save();
  ok(res, await jobCardDetail(jobCard._id));
}

// PATCH /job-cards/:id/close - the manager closes a completed job card:
// the bill is calculated, the invoice is saved and the text file is written.
async function close(req, res) {
  const jobCard = await findJobCardFor(req.user, req.valid.params.id);
  await invoices.createInvoiceForJobCard(jobCard.id);
  ok(res, await jobCardDetail(jobCard._id));
}

async function changeStatus(req, res) {
  const { status } = req.valid.body;
  const jobCard = await findJobCardFor(req.user, req.valid.params.id);
  if (!TRANSITIONS[jobCard.status].includes(status)) {
    throw new ApiError(409, `Cannot change status from ${jobCard.status} to ${status}`);
  }
  if (status === 'cancelled' && req.user.role !== 'manager') {
    throw new ApiError(403, 'Only the service manager can cancel a job card');
  }
  if (status === 'in_progress' && !jobCard.mechanic) throw new ApiError(409, 'Assign a mechanic first');
  if (status === 'completed') {
    const pending = jobCard.tasks.filter((t) => t.status === 'pending').length;
    if (pending) throw new ApiError(409, `${pending} task(s) are still pending`);
  }

  const returned = status === 'cancelled' ? [...jobCard.parts] : [];
  if (status === 'cancelled') jobCard.parts = [];
  jobCard.status = status;
  await jobCard.save();
  await returnPartsToStock(returned);
  ok(res, await jobCardDetail(jobCard._id));
}

async function remove(req, res) {
  const jobCard = await findJobCardFor(req.user, req.valid.params.id);
  if (['closed', 'invoice_generated'].includes(jobCard.status)) {
    throw new ApiError(409, 'This job card has an invoice and cannot be deleted');
  }
  // Return exactly what was on the card at the moment it was deleted
  const removed = await JobCard.findOneAndDelete({ _id: jobCard._id, status: { $nin: ['closed', 'invoice_generated'] } });
  if (!removed) throw new ApiError(409, 'The job card was changed by another request');
  await returnPartsToStock(removed.parts);
  noContent(res);
}

module.exports = { list, get, create, update, assign, close, changeStatus, remove };
