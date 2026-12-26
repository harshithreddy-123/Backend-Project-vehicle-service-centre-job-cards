const ApiError = require('../utils/ApiError');

// validate({ params, query, body }) with Joi schemas. Clean values are placed on req.valid.
module.exports = (schemas) => (req, res, next) => {
  req.valid = {};
  const problems = [];

  for (const [source, schema] of Object.entries(schemas)) {
    const { value, error } = schema.validate(req[source] ?? {}, { abortEarly: false });
    if (error) problems.push(...error.details.map((d) => d.message.replace(/"/g, '')));
    else req.valid[source] = value;
  }

  if (problems.length) return next(new ApiError(400, 'Validation failed', problems));
  next();
};
