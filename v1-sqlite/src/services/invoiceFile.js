// ----------------------------------------------------------------------
// FILE : src/services/invoiceFile.js
// Part 5 - Gunda Pardhiv Ganesh Chandra : invoices and invoice file
// WHAT : Invoice text file: computeTotals, invoice number (INV-2027-00001), job card number (JC1001), renderInvoice (64 columns), writeInvoiceFile, openInvoiceFile (404 if missing).
// USED BY : controllers/invoices.controller.js
// CALLS   : config/env.js, utils/helpers.js, node:fs/promises
// ----------------------------------------------------------------------

// File task: one text file per invoice, using the fs promises API.
// The file name follows the job card: invoice_JC1001.txt
const fs = require('node:fs/promises');
const path = require('node:path');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { round2 } = require('../utils/helpers');

const WIDTH = 64;
const rule = (char = '-') => char.repeat(WIDTH);
const row = (label, amount) => label.slice(0, WIDTH - 15).padEnd(WIDTH - 14) + amount.toFixed(2).padStart(14);
const invoiceNumberFor = (sequence) => `INV-${new Date().getFullYear()}-${String(sequence).padStart(5, '0')}`;
const jobCardNumberFor = (jobCardId) => `JC${1000 + Number(jobCardId)}`;
const fileNameFor = (jobCardNumber) => `invoice_${jobCardNumber}.txt`;
const filePathFor = (jobCardNumber) => path.join(env.invoiceDir, fileNameFor(jobCardNumber));

function computeTotals(tasks, parts) {
  const labourTotal = round2(tasks.reduce((sum, t) => sum + t.labourCharge, 0));
  const partsTotal = round2(parts.reduce((sum, p) => sum + p.quantity * p.unitPrice, 0));
  return { labourTotal, partsTotal, total: round2(labourTotal + partsTotal) };
}

function renderInvoice(inv) {
  return [
    rule('='),
    'VEHICLE SERVICE CENTRE - INVOICE',
    rule('='),
    `Invoice No : ${inv.invoiceNumber}`,
    `Job Card   : ${inv.jobCardNumber}`,
    `Issued     : ${new Date(inv.issuedAt).toISOString().slice(0, 10)}`,
    `Customer   : ${inv.customerName} (${inv.customerPhone})`,
    `Vehicle    : ${inv.regNumber} - ${inv.make} ${inv.model} (${inv.year})`,
    `Mechanic   : ${inv.mechanicName || '-'}`,
    `Complaint  : ${inv.complaint}`,
    rule(),
    'LABOUR',
    ...(inv.tasks.length ? inv.tasks.map((t) => row(`  ${t.description}`, t.labourCharge)) : ['  (none)']),
    'PARTS',
    ...(inv.parts.length
      ? inv.parts.map((p) => row(`  ${p.quantity} x ${p.partCode} ${p.name}`, p.quantity * p.unitPrice))
      : ['  (none)']),
    rule(),
    row('Labour total', inv.labourTotal),
    row('Parts total', inv.partsTotal),
    row('GRAND TOTAL (INR)', inv.total),
    rule('='),
    '',
  ].join('\n');
}

// Returns the full path of the file that was written
async function writeInvoiceFile(invoice, jobCardNumber) {
  await fs.mkdir(env.invoiceDir, { recursive: true });
  const file = filePathFor(jobCardNumber);
  await fs.writeFile(file, renderInvoice({ ...invoice, jobCardNumber }), 'utf8');
  return file;
}

const removeInvoiceFile = (jobCardNumber) => fs.rm(filePathFor(jobCardNumber), { force: true });

// Opened before any response header is sent, so a missing file can still give a clean 404
async function openInvoiceFile(filePath) {
  try {
    return await fs.open(filePath, 'r');
  } catch (err) {
    if (err.code === 'ENOENT') throw new ApiError(404, 'Invoice file not found on disk');
    throw err;
  }
}

module.exports = {
  computeTotals, invoiceNumberFor, jobCardNumberFor, fileNameFor,
  writeInvoiceFile, removeInvoiceFile, openInvoiceFile,
};
