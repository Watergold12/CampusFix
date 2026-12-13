const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const details = result.array({ onlyFirstError: true }).map(({ path, msg }) => ({
    field: path,
    message: msg,
  }));
  return next(new ApiError(400, 'VALIDATION_ERROR', 'Request validation failed', details));
}

module.exports = validateRequest;
