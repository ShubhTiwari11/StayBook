const path = require('node:path');
const dotenv = require('dotenv');

// Load the project-level .env file regardless of the directory the process starts in.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const requiredVariables = ['MONGO_URI', 'JWT_SECRET'];
const missingVariables = requiredVariables.filter((key) => !process.env[key]);

if (missingVariables.length > 0) {
  throw new Error(
    `Missing required environment variable(s): ${missingVariables.join(
      ', '
    )}. Copy .env.example to .env and fill in the values.`
  );
}

const nodeEnv = process.env.NODE_ENV || 'development';
const port = Number(process.env.PORT || 5050);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

if (nodeEnv === 'production' &&
    (process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET === 'replace-this-with-a-long-random-secret')) {
  throw new Error('Set JWT_SECRET to a unique secret of at least 32 characters in production.');
}

module.exports = {
  nodeEnv,
  port,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
};
