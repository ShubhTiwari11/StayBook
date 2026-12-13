const mongoose = require('mongoose');
const env = require('./env');

function databaseFromUri(uri) {
  if (!/^mongodb(?:\+srv)?:\/\/[^/?#]+\/[^/?#]+(?:\?|$)/.test(uri)) {
    throw new Error('MONGO_URI must include an explicit application database.');
  }

  try {
    return new mongoose.mongo.MongoClient(uri).options.dbName;
  } catch {
    throw new Error('MONGO_URI is not a valid MongoDB connection string.');
  }
}

async function connectDB(uri = env.mongoUri) {
  if (env.nodeEnv === 'production') databaseFromUri(uri);
  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
  });

  const { host, name } = mongoose.connection;
  console.log(`MongoDB connected: ${host}/${name}`);

  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = { connectDB, databaseFromUri, disconnectDB };
