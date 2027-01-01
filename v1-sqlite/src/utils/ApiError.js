// ----------------------------------------------------------------------
// FILE : src/utils/ApiError.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : Small error class: new ApiError(status, message, details). The error handler reads .status and .details.
// USED BY : controllers, services, middleware
// ----------------------------------------------------------------------

class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

module.exports = ApiError;
