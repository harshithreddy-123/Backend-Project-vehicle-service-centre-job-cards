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
