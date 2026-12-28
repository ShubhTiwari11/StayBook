const ApiError = require('../utils/ApiError');

function notFound(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(error, _req, res, _next) {
  let statusCode = error.statusCode || 500;
  let message = error.message || 'Internal server error';
  let errors = error.errors;

  if (['MongoOperationTimeoutError', 'MongoServerSelectionError', 'MongoNetworkError'].includes(error.name) ||
      error.hasErrorLabel?.('TransientTransactionError') || error.hasErrorLabel?.('UnknownTransactionCommitResult')) {
    statusCode = 503;
    message = 'Database temporarily unavailable';
  } else if (error.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid resource id';
  } else if (error.name === 'ValidationError') {
    statusCode = 422;
    message = 'Validation failed';
    errors = Object.values(error.errors).map((validationError) => ({
      field: validationError.path,
      message: validationError.message,
    }));
  } else if (error.code === 11000) {
    statusCode = 409;
    const field = Object.keys(error.keyValue || { field: 'value' })[0];
    message = `A record with that ${field} already exists`;
  } else if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON body';
  }

  // Never expose internal implementation details on an unexpected 500.
  if (statusCode >= 500 && !error.isOperational && statusCode !== 503) {
    message = 'Internal server error';
    errors = undefined;
  }

  if (statusCode >= 500) {
    console.error('Request failed', statusCode);
  }

  if (res.headersSent) {
    return;
  }

  const body = { success: false, message };
  if (errors && errors.length > 0) {
    body.errors = errors;
  }

  res.status(statusCode).json(body);
}

module.exports = { notFound, errorHandler };
