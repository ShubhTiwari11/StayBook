const mongoose = require('mongoose');
const { Types } = mongoose;
const { setTimeout: delay } = require('node:timers/promises');
const Room = require('../models/Room');
const ApiError = require('../utils/ApiError');

// Propagate the session to every Mongoose operation in the transaction,
// including bulkWrite. Do not parallelise queries inside the callback.
mongoose.set('transactionAsyncLocalStorage', true);
const capabilities = new WeakMap();

async function transactional() {
  const db = mongoose.connection.db;
  if (!capabilities.has(db)) {
    const hello = await db.admin().command({ hello: 1 });
    capabilities.set(db, Boolean(hello.setName || hello.msg === 'isdbgrid'));
  }
  return capabilities.get(db);
}

async function withRoomWriteLock(roomId, task) {
  if (!(await transactional())) return standaloneLock(roomId, task);
  // Write first: otherwise two snapshot readers can both observe free inventory.
  // A competing transaction conflicts and the driver retries the entire callback.
  return mongoose.connection.transaction(async () => {
    const room = await Room.findOneAndUpdate(
      { _id: roomId, writeLock: { $exists: false } },
      { $inc: { inventoryRevision: 1 } },
      { timestamps: false, returnDocument: 'after' }
    );
    if (!room) {
      if (await Room.exists({ _id: roomId })) throw new ApiError(503, 'Room is locked');
      throw new ApiError(404, 'Room not found');
    }
    return task(room, true);
  }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, timeoutMS: 10000 });
}

// A standalone MongoDB server can acquire this lock in a single atomic write.
// It never expires during an operation: a stalled writer cannot resume after
// another writer has taken its place.
async function standaloneLock(roomId, task) {
  const owner = new Types.ObjectId();
  const deadline = Date.now() + 1500;

  do {
    const room = await Room.findOneAndUpdate(
      { _id: roomId, writeLock: { $exists: false } },
      { $set: { writeLock: owner } },
      { timestamps: false, returnDocument: 'after' }
    );

    if (room) {
      try {
        return await task(room);
      } finally {
        await Room.updateOne(
          { _id: roomId, writeLock: owner },
          { $unset: { writeLock: 1 } },
          { timestamps: false }
        );
      }
    }

    if (!(await Room.exists({ _id: roomId }))) {
      throw new ApiError(404, 'Room not found');
    }
    await delay(25);
  } while (Date.now() < deadline);

  throw new ApiError(503, 'This room is being updated. Please try again shortly.');
}

module.exports = withRoomWriteLock;
