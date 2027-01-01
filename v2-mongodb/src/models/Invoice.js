// ----------------------------------------------------------------------
// FILE : src/models/Invoice.js
// Part 5 - Gunda Pardhiv Ganesh Chandra : invoices and invoice file
// WHAT : Invoice: one per job card, invoice number, totals, file path, paymentStatus (unpaid | paid), issuedAt, paidAt.
// USED BY : invoices controller, job cards, models/index.js
// ----------------------------------------------------------------------

const { Schema, model } = require('mongoose');

const invoiceSchema = new Schema({
  jobCard: { type: Schema.Types.ObjectId, ref: 'JobCard', required: true, unique: true },
  invoiceNumber: { type: String, required: true, unique: true },
  filePath: { type: String, default: null }, // full path of the generated text file
  labourTotal: { type: Number, required: true, min: 0 },
  partsTotal: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  paymentStatus: { type: String, enum: ['unpaid', 'paid'], default: 'unpaid' },
  issuedAt: { type: Date, default: Date.now },
  paidAt: { type: Date, default: null },
});

module.exports = model('Invoice', invoiceSchema);
