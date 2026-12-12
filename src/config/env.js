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

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
};
