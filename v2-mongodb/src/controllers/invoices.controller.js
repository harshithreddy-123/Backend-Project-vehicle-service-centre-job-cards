// ----------------------------------------------------------------------
// FILE : src/controllers/invoices.controller.js
// Part 5 - Gunda Pardhiv Ganesh Chandra : invoices and invoice file
// WHAT : Invoices: list (customer sees own), get, create, createInvoiceForJobCard (the close step: totals, invoice row, text file, job card -> invoice_generated), update payment status, remove (void unpaid, re-open card), download.
// USED BY : routes/invoices.routes.js, controllers/jobCards.controller.js (close)
// CALLS   : db/database.js, services/access.js, services/invoiceFile.js, utils/respond.js
// ----------------------------------------------------------------------

const fs = require('node:fs/promises');
const { pipeline } = require('node:stream/promises');
const { Vehicle, JobCard, Invoice, Counter } = require('../models');
const ApiError = require('../utils/ApiError');
const { ok, created, noContent } = require('../utils/respond');
const { findJobCardFor, ownCustomerId } = require('../services/access');
const files = require('../services/invoiceFile');

const POPULATE = { path: 'jobCard', populate: { path: 'vehicle', populate: { path: 'customer' } } };

const toInvoice = (inv) => ({
  id: String(inv._id),
  invoiceNumber: inv.invoiceNumber,
  jobCardId: String(inv.jobCard._id),
  jobCardNumber: inv.jobCard.code || null,
  regNumber: inv.jobCard.vehicle.regNumber,
  customerName: inv.jobCard.vehicle.customer.name,
  labourTotal: inv.labourTotal,
  partsTotal: inv.partsTotal,
  total: inv.total,
  paymentStatus: inv.paymentStatus,
  filePath: inv.filePath || null,
  issuedAt: inv.issuedAt,
  paidAt: inv.paidAt,
});

async function findInvoiceFor(user, id) {
  const invoice = await Invoice.findById(id).populate(POPULATE);
  if (!invoice) throw new ApiError(404, 'Invoice not found');
  if (user.role !== 'manager' && String(invoice.jobCard.vehicle.customer.user) !== user.id) {
    throw new ApiError(403, 'This invoice belongs to another customer');
  }
  return invoice;
}

async function list(req, res) {
  const { status } = req.query;
  if (status && !['unpaid', 'paid'].includes(status)) {
    throw new ApiError(400, 'status must be unpaid or paid');
  }
  let filter = {};
  if (req.user.role === 'customer') {
    const vehicleIds = await Vehicle.find({ customer: await ownCustomerId(req.user.id) }).distinct('_id');
    filter = { jobCard: { $in: await JobCard.find({ vehicle: { $in: vehicleIds } }).distinct('_id') } };
  }
  if (status) filter.paymentStatus = status;
  const invoices = await Invoice.find(filter).sort({ _id: -1 }).populate(POPULATE);
  ok(res, invoices.map(toInvoice));
}

async function get(req, res) {
  ok(res, toInvoice(await findInvoiceFor(req.user, req.valid.params.id)));
}

// Closing a job card: one invoice, one text file, one status change.
// Used by PATCH /job-cards/:id/close and POST /invoices.
// Repeated calls are safe: an invoiced job card gives 409, never a second invoice.
async function createInvoiceForJobCard(jobCardId) {
  const jobCard = await JobCard.findById(jobCardId)
    .populate([{ path: 'vehicle', populate: { path: 'customer' } }, { path: 'mechanic', select: 'name' }, { path: 'parts.part' }]);
  if (!jobCard) throw new ApiError(404, 'Job card not found');
  if (jobCard.status === 'invoice_generated') {
    const existing = await Invoice.findOne({ jobCard: jobCardId });
    throw new ApiError(409, `This job card is already invoiced (${existing ? existing.invoiceNumber : 'invoice exists'})`);
  }
  if (jobCard.status === 'cancelled') throw new ApiError(409, 'A cancelled job card cannot be invoiced');
  if (jobCard.status !== 'completed') {
    throw new ApiError(409, `Only a completed job card can be closed and invoiced (this one is ${jobCard.status})`);
  }
  if (!jobCard.tasks.length && !jobCard.parts.length) {
    throw new ApiError(409, 'Nothing to bill: add a task or a part first');
  }

  // Atomic claim: only one request can move this card out of completed
  const claimed = await JobCard.findOneAndUpdate(
    { _id: jobCardId, status: 'completed' },
    { status: 'closed', closedAt: new Date(), $inc: { __v: 1 } }, // __v: stale saves must fail
  );
  if (!claimed) throw new ApiError(409, 'This job card was already invoiced');

  const jobCardNumber = jobCard.code || `JC${String(jobCard._id).slice(-4).toUpperCase()}`;
  const tasks = jobCard.tasks;
  const parts = jobCard.parts
    .map((l) => ({ partCode: l.part.partCode, name: l.part.name, quantity: l.quantity, unitPrice: l.unitPrice }))
    .sort((a, b) => a.partCode.localeCompare(b.partCode));

  let invoice;
  let filePath;
  try {
    const counter = await Counter.findOneAndUpdate(
      { _id: 'invoice' }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' },
    );
    invoice = await Invoice.create({
      jobCard: jobCardId, invoiceNumber: files.invoiceNumberFor(counter.seq), ...files.computeTotals(tasks, parts),
    });
    const { vehicle } = jobCard;
    filePath = await files.writeInvoiceFile({
      ...invoice.toObject(),
      customerName: vehicle.customer.name,
      customerPhone: vehicle.customer.phone,
      regNumber: vehicle.regNumber,
      make: vehicle.make,
      model: vehicle.model,
      year: vehicle.year,
      mechanicName: jobCard.mechanic?.name,
      complaint: jobCard.complaint,
      tasks,
      parts,
    }, jobCardNumber);
    invoice.filePath = filePath;
    await invoice.save();
    await JobCard.updateOne({ _id: jobCardId }, { status: 'invoice_generated', $inc: { __v: 1 } });
  } catch (err) {
    // Undo, so a failed file write never leaves a closed card without its invoice
    if (invoice) await invoice.deleteOne();
    if (filePath) await fs.rm(filePath, { force: true });
    await JobCard.updateOne({ _id: jobCardId }, { status: 'completed', closedAt: null, $inc: { __v: 1 } });
    throw err;
  }
  return invoice;
}

async function create(req, res) {
  const { jobCardId } = req.valid.body;
  await findJobCardFor(req.user, jobCardId);
  const invoice = await createInvoiceForJobCard(jobCardId);
  created(res, toInvoice(await findInvoiceFor(req.user, invoice._id)));
}

async function update(req, res) {
  const invoice = await findInvoiceFor(req.user, req.valid.params.id);
  invoice.paymentStatus = req.valid.body.paymentStatus;
  invoice.paidAt = invoice.paymentStatus === 'paid' ? new Date() : null;
  await invoice.save();
  ok(res, toInvoice(invoice));
}

// Voiding an unpaid invoice re-opens the job card as "completed"
async function remove(req, res) {
  const invoice = await findInvoiceFor(req.user, req.valid.params.id);
  if (invoice.paymentStatus === 'paid') throw new ApiError(409, 'A paid invoice cannot be deleted');
  await JobCard.updateOne({ _id: invoice.jobCard._id }, { status: 'completed', closedAt: null, $inc: { __v: 1 } });
  const { filePath } = invoice;
  await invoice.deleteOne();
  if (filePath) await fs.rm(filePath, { force: true });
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
