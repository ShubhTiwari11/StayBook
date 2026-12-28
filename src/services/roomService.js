const mongoose = require('mongoose');
const Room = require('../models/Room');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const { startOfUTCDay } = require('../utils/dates');
const { getPagination } = require('../utils/pagination');
const withRoomWriteLock = require('./roomWriteLock');
const cache = require('./catalogCache');

async function listRooms({ type, capacity, maxPrice, page, limit }) {
  const filter = { isActive: true };

  if (type) {
    filter.type = type;
  }
  if (capacity !== undefined) {
    filter.capacity = { $gte: Number(capacity) };
  }
  if (maxPrice !== undefined) {
    filter.pricePerNight = { $lte: Number(maxPrice) };
  }

  const pagination = getPagination({ page, limit });

  return cache.read(['list', filter, pagination.page, pagination.limit], async () => {
    const [rooms, total] = await Promise.all([
      Room.find(filter)
        .sort({ pricePerNight: 1, roomNumber: 1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      Room.countDocuments(filter),
    ]);
    return { rooms, total, page: pagination.page, limit: pagination.limit };
  });
}

async function getRoomById(roomId) {
  if (!mongoose.isValidObjectId(roomId)) {
    throw new ApiError(400, 'Invalid room id');
  }

  return cache.read(['room', roomId], async () => {
    const room = await Room.findOne({ _id: roomId, isActive: true }).lean();
    if (!room) throw new ApiError(404, 'Room not found');
    return room;
  });
}

async function createRoom(roomData) {
  const created = await Room.create({
    roomNumber: roomData.roomNumber,
    type: roomData.type,
    pricePerNight: roomData.pricePerNight,
    capacity: roomData.capacity,
    amenities: roomData.amenities || [],
    isActive: roomData.isActive === undefined ? true : roomData.isActive,
  });
  await cache.invalidate();
  return created;
}

async function updateRoom(roomId, updates) {
  if (!mongoose.isValidObjectId(roomId)) {
    throw new ApiError(400, 'Invalid room id');
  }

  const allowedFields = [
    'roomNumber',
    'type',
    'pricePerNight',
    'capacity',
    'amenities',
    'isActive',
  ];

  const updated = await withRoomWriteLock(roomId, async (room) => {
    if (room.isActive && updates.isActive === false) {
      await ensureCanDeactivate(room);
    }
    if (updates.capacity < room.capacity && await Booking.exists({
      room: room._id, status: 'confirmed', checkOut: { $gt: startOfUTCDay(new Date()) },
      guests: { $gt: updates.capacity },
    })) {
      throw new ApiError(409, 'A confirmed stay needs more capacity');
    }
    allowedFields.forEach((field) => {
      if (updates[field] !== undefined) room[field] = updates[field];
    });
    return room.save();
  });
  await cache.invalidate();
  return updated;
}

async function softDeleteRoom(roomId) {
  if (!mongoose.isValidObjectId(roomId)) {
    throw new ApiError(400, 'Invalid room id');
  }

  const updated = await withRoomWriteLock(roomId, async (room) => {
    if (!room.isActive) return room;
    await ensureCanDeactivate(room);
    room.isActive = false;
    return room.save();
  });
  await cache.invalidate();
  return updated;
}

async function ensureCanDeactivate(room) {
  const today = startOfUTCDay(new Date());
  const futureBookings = await Booking.countDocuments({
    room: room._id,
    status: 'confirmed',
    checkOut: { $gt: today },
  });

  if (futureBookings > 0) {
    throw new ApiError(
      409,
      `Cannot deactivate room ${room.roomNumber}: it has ${futureBookings} future confirmed booking(s). Cancel those bookings first.`
    );
  }
}

module.exports = {
  listRooms,
  getRoomById,
  createRoom,
  updateRoom,
  softDeleteRoom,
};
