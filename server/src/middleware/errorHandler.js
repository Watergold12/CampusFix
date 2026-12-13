const multer = require('multer');
const ApiError = require('../utils/ApiError');

function normalizeError(error) {
  if (error instanceof ApiError) {
    return error;
  }

  if (error instanceof multer.MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' || error.code === 'LIMIT_FILE_COUNT'
      ? 413
      : 400;
    return new ApiError(status, error.code, error.message);
  }

  if (error.type === 'entity.parse.failed') {
    return new ApiError(400, 'INVALID_JSON', 'Request body contains invalid JSON');
  }

  if (error.name === 'ValidationError') {
    return new ApiError(400, 'VALIDATION_ERROR', 'Request validation failed');
  }

  if (error.code === 11000) {
    return new ApiError(409, 'DUPLICATE_RESOURCE', 'A record with that value already exists');
  }

  if (error.name === 'CastError') {
    return new ApiError(400, 'INVALID_IDENTIFIER', 'A supplied identifier is invalid');
  }

  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500
    ? error.status
    : 500;
  const code = status === 404 ? 'NOT_FOUND' : status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR';
  const message = status === 500 ? 'An unexpected error occurred' : error.message;
  return new ApiError(status, error.code || code, message);
}

function errorHandler({ nodeEnv }) {
  return (error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }

    const normalized = normalizeError(error);
    const body = {
      error: {
        code: normalized.code,
        message: normalized.message,
      },
    };

    if (normalized.details) {
      body.error.details = normalized.details;
    }
    if (nodeEnv === 'development' && normalized.status >= 500) {
      body.error.stack = error.stack;
    }

    return res.status(normalized.status).json(body);
  };
}

module.exports = errorHandler;
