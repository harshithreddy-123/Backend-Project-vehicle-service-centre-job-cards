// ----------------------------------------------------------------------
// FILE : src/middleware/auth.js
// Part 1 - Godsharapwad Harshith Reddy : server core and job cards
// WHAT : authenticate: reads "Authorization: Bearer <token>", checks the JWT and sets req.user = { id, role }. authorize(...roles): 403 when the role is not allowed.
// USED BY : every route file
// CALLS   : config/env.js (JWT secret), utils/ApiError.js
// ----------------------------------------------------------------------

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return next(new ApiError(401, 'Authentication token required'));

  try {
    const { id, role } = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    req.user = { id, role };
    next();
  } catch (err) {
    next(new ApiError(401, err.name === 'TokenExpiredError' ? 'Token has expired' : 'Invalid token'));
  }
}

// Usage: authorize('manager', 'mechanic')
const authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(new ApiError(403, 'Your role is not allowed to do this'));

module.exports = { authenticate, authorize };
