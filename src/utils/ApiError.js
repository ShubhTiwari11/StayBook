class ApiError extends Error {
  /**
   * An error that is safe to send to the client.
   * @param {number} statusCode HTTP status code
   * @param {string} message human-readable message
   * @param {Array<object>} [errors] optional field-level details
   */
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ApiError;
