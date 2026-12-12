const { Types } = require('mongoose');
const { setTimeout: delay } = require('node:timers/promises');
const Room = require('../models/Room');
const ApiError = require('../utils/ApiError');

// A standalone MongoDB server can acquire this lock in a single atomic write.
// It never expires during an operation: a stalled writer cannot resume after
// another writer has taken its place.
async function withRoomWriteLock(roomId, task) {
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
