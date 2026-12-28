const { connectDB, databaseFromUri, disconnectDB } = require('../config/db');
const { mongoUri } = require('../config/env');
const Room = require('../models/Room');
const User = require('../models/User');
const rooms = require('./roomData');

function confirmDatabase(uri, args) {
  const name = args.length === 1 && /^--database=([a-zA-Z0-9_-]{1,63})$/.exec(args[0])?.[1];
  if (!name || ['admin', 'config', 'local'].includes(name.toLowerCase())) {
    throw new Error('Confirm the application database with --database=<name>.');
  }

  if (databaseFromUri(uri) !== name) {
    throw new Error('--database must match the database named in MONGO_URI.');
  }
  return name;
}

function getAdmin(env) {
  const email = env.INIT_ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.INIT_ADMIN_PASSWORD;
  if (!email && !password) return null;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !password || password.length < 16 || Buffer.byteLength(password) > 72) {
    throw new Error('Provide INIT_ADMIN_EMAIL and a unique INIT_ADMIN_PASSWORD of at least 16 characters and at most 72 bytes.');
  }

  return { name: 'StayBook Administrator', email, password, role: 'admin' };
}

async function insertIfMissing(Model, record) {
  try {
    await Model.create(record);
    return true;
  } catch (error) {
    if (error.code !== 11000) throw error;
    return false;
  }
}

async function initializeDatabase(uri, args, env) {
  const database = confirmDatabase(uri, args);
  const admin = getAdmin(env);
  const connection = await connectDB(uri);
  try {
    if (connection.name !== database) {
      throw new Error('Connected database does not match the confirmed target.');
    }
    await Promise.all([Room.init(), User.init()]);

    const adminCreated = admin ? await insertIfMissing(User, admin) : false;
    if (admin && !adminCreated && !(await User.exists({ email: admin.email, role: 'admin' }))) {
      throw new Error('That email belongs to an existing guest. Use a different administrator email.');
    }

    const inserted = await Promise.all(rooms.map((room) => insertIfMissing(Room, room)));
    return { database, roomsCreated: inserted.filter(Boolean).length, adminCreated };
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) {
  initializeDatabase(mongoUri, process.argv.slice(2), process.env)
    .then(({ database, roomsCreated, adminCreated }) => {
      console.log(`${database}: added ${roomsCreated} rooms and ${adminCreated ? 1 : 0} administrators.`);
    })
    .catch((error) => {
      console.error('Database initialization failed. Check configuration and database access.');
      process.exitCode = 1;
    });
}

module.exports = { confirmDatabase, initializeDatabase };
