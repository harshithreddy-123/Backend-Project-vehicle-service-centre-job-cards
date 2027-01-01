// ----------------------------------------------------------------------
// FILE : src/services/partsImport.js
// Part 4 - Gummadidala Hemanth Venkata Sai : parts and CSV import
// WHAT : CSV stream import. Pass 1 counts rows (empty file = 400). Pass 2 streams rows through a validating Transform into a Writable that saves each part. Returns processed / inserted / updated / rejected / errors.
// USED BY : controllers/parts.controller.js
// CALLS   : validators/common.js, csv-parse, node:stream
// ----------------------------------------------------------------------

// Stream task: import the parts price list from a CSV upload.
// The file is never loaded into memory as a whole:
// readable stream -> CSV parser -> validating Transform -> writable that saves each row.
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { Transform, Writable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { parse } = require('csv-parse');
const { Joi, text, money } = require('../validators/common');
const ApiError = require('../utils/ApiError');

const CSV_TYPES = ['text/csv', 'application/csv', 'application/vnd.ms-excel', 'application/octet-stream'];
const COLUMNS = ['part_code', 'name', 'unit_price', 'quantity'];
// Both the spec header names (price, stock) and the long names are accepted
const HEADER_ALIASES = { price: 'unit_price', stock: 'quantity' };
const MAX_REPORTED_ERRORS = 50;

const rowSchema = Joi.object({
  part_code: text(30).uppercase().required(),
  name: text(100).required(),
  unit_price: money.required().greater(0),
  quantity: Joi.number().integer().min(0).max(100000).required(),
});

const createParser = () =>
  parse({
    bom: true,
    trim: true,
    skip_empty_lines: true,
    relax_column_count: true, // a short or long row is reported, not fatal
    info: true,
    columns: (header) => {
      const names = header.map((h) => h.trim().toLowerCase()).map((h) => HEADER_ALIASES[h] || h);
      const missing = COLUMNS.filter((c) => !names.includes(c));
      if (missing.length) {
        throw new ApiError(400, `CSV is missing column(s): ${missing.map((c) => `${c} (${Object.keys(HEADER_ALIASES).find((k) => HEADER_ALIASES[k] === c)})`).join(', ')}`);
      }
      return names;
    },
  });

// Pass 1: read the whole file without saving, so a broken file changes nothing
async function countRows(file) {
  let rows = 0;
  const counter = new Writable({
    objectMode: true,
    write(row, encoding, done) {
      rows += 1;
      done();
    },
  });
  await pipeline(fs.createReadStream(file), createParser(), counter);
  return rows;
}

// Pass 2: readable -> parser -> validating Transform -> writable that saves each part
async function saveRows(file, savePart) {
  const report = { message: 'CSV import completed', processed: 0, inserted: 0, updated: 0, rejected: 0, errors: [] };

  const validateRow = new Transform({
    objectMode: true,
    transform({ record, info }, encoding, done) {
      report.processed += 1;
      const { value, error } = rowSchema.validate(record, { stripUnknown: true });
      const reason = info.error ? 'wrong number of columns' : error?.details[0].message.replace(/"/g, '');
      if (!reason) return done(null, value);

      report.rejected += 1;
      if (report.errors.length < MAX_REPORTED_ERRORS) report.errors.push({ line: info.lines, reason });
      done();
    },
  });

  const writePart = new Writable({
    objectMode: true,
    write(part, encoding, done) {
      savePart(part).then((isNew) => {
        report[isNew ? 'inserted' : 'updated'] += 1;
        done();
      }, done);
    },
  });

  await pipeline(fs.createReadStream(file), createParser(), validateRow, writePart);
  return report;
}

async function readCsv(file, work) {
  try {
    if ((await countRows(file)) === 0) throw new ApiError(400, 'The CSV file has no data rows');
    return await work(file);
  } catch (err) {
    if (err.code?.startsWith('CSV_')) throw new ApiError(400, `CSV is malformed: ${err.message}`);
    throw err;
  }
}

// Multer has already saved the upload to a temp file; a raw body is streamed there now.
// The temp file is removed when the import ends, whatever the result.
async function withUploadedCsv(req, work) {
  if (req.file?.path) {
    try {
      return await readCsv(req.file.path, work);
    } finally {
      await fsp.rm(req.file.path, { force: true });
    }
  }

  if (!req.is(CSV_TYPES)) {
    throw new ApiError(400, 'Send the CSV as multipart form-data in the "file" field, or as a raw body with Content-Type: text/csv');
  }

  const tempFile = path.join(os.tmpdir(), `parts-${randomUUID()}.csv`);
  try {
    await pipeline(req, fs.createWriteStream(tempFile));
    return await readCsv(tempFile, work);
  } finally {
    await fsp.rm(tempFile, { force: true });
  }
}

module.exports = { withUploadedCsv, saveRows };
