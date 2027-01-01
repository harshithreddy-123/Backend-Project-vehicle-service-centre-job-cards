// ----------------------------------------------------------------------
// FILE : src/middleware/upload.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Multer setup for the CSV import: accepts one CSV in the "file" field (max 5 MB) and saves it to a temp file.
// USED BY : routes/parts.routes.js
// CALLS   : utils/ApiError.js
// ----------------------------------------------------------------------

// Multer keeps the upload on disk, so the CSV service can read it as a stream.
const os = require('node:os');
const multer = require('multer');
const { randomUUID } = require('node:crypto');
const ApiError = require('../utils/ApiError');

const storage = multer.diskStorage({
  destination: os.tmpdir(),
  filename: (req, file, cb) => cb(null, `parts-${randomUUID()}.csv`),
});

module.exports = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const csv = /\.csv$/i.test(file.originalname || '')
      || ['text/csv', 'application/csv', 'application/vnd.ms-excel', 'application/octet-stream'].includes(file.mimetype);
    cb(csv ? null : new ApiError(400, 'Upload a CSV file in the "file" field'), csv);
  },
}).single('file');
