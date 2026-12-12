const ApiError = require('../utils/ApiError');

/**
 * Role-based authorization. Must run after `protect`.
 */
function authorize(...allowedRoles) {
  return function roleCheck(req, _res, next) {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          `Access denied. This route requires one of these roles: ${allowedRoles.join(', ')}`
        )
      );
    }

    return next();
  };
}

module.exports = authorize;
