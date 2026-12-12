/**
 * Wraps an async route handler and forwards rejected promises to Express's
 * error handler. This removes repetitive try/catch blocks from controllers.
 */
function asyncHandler(handler) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
