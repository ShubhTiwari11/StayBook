const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const generateToken = require('../utils/generateToken');

async function registerUser({ name, email, password }) {
  const normalizedEmail = email.toLowerCase().trim();

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  // Role is intentionally not taken from the request body. Public
  // registration always creates a guest account.
  const user = await User.create({
    name,
    email: normalizedEmail,
    password,
    role: 'guest',
  });

  return user;
}

async function loginUser({ email, password }) {
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new ApiError(401, 'Invalid credentials');
  }

  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  const passwordMatches = user ? await user.comparePassword(password) : false;

  // Same message for both cases so attackers cannot enumerate accounts.
  if (!user || !passwordMatches) {
    throw new ApiError(401, 'Invalid credentials');
  }

  return { user, token: generateToken(user) };
}

module.exports = { registerUser, loginUser };
