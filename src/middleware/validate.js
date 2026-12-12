const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Converts express-validator results into the API's consistent 422 shape.
 */
function validate(req, _res, next) {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array().map((error) => ({
    field: error.path || error.location || 'input',
    message: error.msg,
  }));

  return next(new ApiError(422, 'Validation failed', errors));
}

module.exports = validate;
