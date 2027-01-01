// ----------------------------------------------------------------------
// FILE : src/middleware/errorHandler.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : notFound (404) and errorHandler: every error becomes { success: false, error }. Turns JSON, upload, database and Joi errors into the right status code.
// USED BY : app.js (last)
// CALLS   : utils/ApiError.js, middleware/logger.js
// ----------------------------------------------------------------------

const ApiError = require('../utils/ApiError');
const { logError } = require('./logger');

function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

function describe(err) {
  if (err.type === 'entity.parse.failed') return [400, 'Request body is not valid JSON'];
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') return [400, 'The file is larger than the upload limit'];
    return [400, `Upload failed: ${err.message}`];
  }
  if (err.code === 11000) return [409, `A record with this ${Object.keys(err.keyValue || {})[0] || 'value'} already exists`];
  if (err.name === 'VersionError' || err.name === 'DocumentNotFoundError') {
    return [409, 'The record was changed by another request. Please try again'];
  }
  if (err.name === 'ValidationError') return [400, err.message];
  if (err.name === 'CastError') return [400, `Invalid value for ${err.path}`];
  const status = err.status || err.statusCode || 500;
  return [status, status >= 500 ? 'Internal server error' : err.message];
}

// Central error handler. Express 5 sends rejected async handlers here automatically.
function errorHandler(err, req, res, next) {
  const [status, message] = describe(err);
  logError(err, req, status);
  if (res.headersSent) return next(err);
  res.status(status).json({ success: false, error: { message, ...(err.details && { details: err.details }) } });
}

module.exports = { notFound, errorHandler };
