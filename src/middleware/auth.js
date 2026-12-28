const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const protect = asyncHandler(async (req, _res, next) => {
  const authorization = req.headers.authorization || '';

  if (!authorization.startsWith('Bearer ')) {
    throw new ApiError(
      401,
      'Authentication required. Provide a Bearer token in the Authorization header.'
    );
  }

  const token = authorization.slice('Bearer '.length).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication required. The Bearer token is empty.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch (_error) {
    throw new ApiError(401, 'Invalid or expired access token');
  }

  if (typeof decoded.sub !== 'string' || !/^[a-f\d]{24}$/i.test(decoded.sub)) {
    throw new ApiError(401, 'Invalid access token');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'The user for this token no longer exists');
  }

  req.user = user;
  next();
});

module.exports = protect;
