const mongoose = require('mongoose');
const { createHash } = require('node:crypto');
const Booking = require('../models/Booking');
const Room = require('../models/Room');
const RoomOccupancy = require('../models/RoomOccupancy');
const withRoomWriteLock = require('./roomWriteLock');
const ApiError = require('../utils/ApiError');
const {
  startOfUTCDay,
  addDays,
  nightsBetween,
  toDateString,
} = require('../utils/dates');
const { getPagination } = require('../utils/pagination');

const BOOKING_POPULATE = [
  {
    path: 'room',
    select: 'roomNumber type pricePerNight capacity amenities isActive',
  },
  { path: 'user', select: 'name email role' },
];

/**
 * Two bookings overlap when each starts before the other ends:
 *
 *   existing.checkIn < new.checkOut AND existing.checkOut > new.checkIn
 *
 * Because the comparisons are strict, an existing checkout on the same day as
 * a new check-in is NOT a conflict. Same-day turnover is allowed.
 */
function buildOverlapFilter(checkIn, checkOut) {
  return {
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn },
  };
}

function parseDateRange(checkInInput, checkOutInput) {
  const checkIn = startOfUTCDay(checkInInput);
  const checkOut = startOfUTCDay(checkOutInput);

  if (!checkIn || !checkOut) {
    throw new ApiError(400, 'Valid checkIn and checkOut dates are required');
  }

  const today = startOfUTCDay(new Date());
  if (checkIn < today) {
    throw new ApiError(422, 'checkIn cannot be in the past');
  }

  if (checkOut <= checkIn) {
    throw new ApiError(422, 'checkOut must be after checkIn');
  }

  return { checkIn, checkOut, nights: validateStayLength(checkIn, checkOut) };
}

function validateStayLength(checkIn, checkOut) {
  const nights = nightsBetween(checkIn, checkOut);
  if (nights > 365) throw new ApiError(422, 'A stay cannot exceed 365 nights');
  return nights;
}

function validateGuestCount(guests, capacity) {
  const guestCount = Number(guests);

  if (!Number.isInteger(guestCount) || guestCount < 1) {
    throw new ApiError(422, 'guests must be a whole number of at least 1');
  }

  if (guestCount > capacity) {
    throw new ApiError(
      422,
      `This room sleeps a maximum of ${capacity} guest(s), but ${guestCount} were requested`
    );
  }

  return guestCount;
}

function calculateTotalPrice(nights, pricePerNight) {
  // The server always calculates price from trusted room data.
  return Math.round(nights * pricePerNight * 100) / 100;
}

async function findConflictingBooking({
  roomId,
  checkIn,
  checkOut,
  excludeBookingId,
}) {
  const filter = {
    room: roomId,
    status: 'confirmed', // cancelled bookings never block availability
    ...buildOverlapFilter(checkIn, checkOut),
  };

  if (excludeBookingId) {
    filter._id = { $ne: excludeBookingId };
  }

  return Booking.findOne(filter)
    .select('_id')
    .sort({ checkIn: 1 })
    .lean();
}

/**
 * Finds the first gap of at least `nights` nights for a room, starting from
 * the requested check-in date. Returns ISO date strings for the API response.
 */
async function findNextAvailableRange({
  roomId,
  desiredCheckIn,
  nights,
  excludeBookingId,
}) {
  const today = startOfUTCDay(new Date());
  const searchStart = desiredCheckIn < today ? today : desiredCheckIn;
  const searchHorizon = addDays(searchStart, 365 + nights);

  const filter = {
    room: roomId,
    status: 'confirmed',
    checkOut: { $gt: searchStart },
    checkIn: { $lt: searchHorizon },
  };
  const claimsFilter = { room: roomId, date: { $gte: searchStart, $lt: searchHorizon } };

  if (excludeBookingId) {
    filter._id = { $ne: excludeBookingId };
    claimsFilter.booking = { $ne: excludeBookingId };
  }

  const bookings = await Booking.find(filter).select('checkIn checkOut').lean();
  const claims = await RoomOccupancy.find(claimsFilter).select('date').lean();
  const occupied = [
    ...bookings,
    ...claims.map(({ date }) => ({ checkIn: date, checkOut: addDays(date, 1) })),
  ].sort((a, b) => a.checkIn - b.checkIn);

  let candidate = searchStart;

  for (const booking of occupied) {
    const bookingCheckIn = startOfUTCDay(booking.checkIn);
    const bookingCheckOut = startOfUTCDay(booking.checkOut);
    const candidateCheckOut = addDays(candidate, nights);

    if (bookingCheckIn >= candidateCheckOut) {
      break; // the requested number of nights fits before this booking
    }

    if (bookingCheckOut > candidate) {
      candidate = bookingCheckOut;
    }
  }

  if (addDays(candidate, nights) > searchHorizon) return null;

  return {
    checkIn: toDateString(candidate),
    checkOut: toDateString(addDays(candidate, nights)),
  };
}

async function throwConflict({
  roomId,
  checkIn,
  checkOut,
  excludeBookingId,
}) {
  const nextAvailable = await findNextAvailableRange({
    roomId,
    desiredCheckIn: checkIn,
    nights: nightsBetween(checkIn, checkOut),
    excludeBookingId,
  });

  const range = `${toDateString(checkIn)} to ${toDateString(checkOut)}`;
  const suggestion = nextAvailable
    ? ` Next available range: ${nextAvailable.checkIn} to ${nextAvailable.checkOut}.`
    : '';
  const message = `Room is not available from ${range}.${suggestion}`;

  throw new ApiError(409, message, [
    {
      field: 'dates',
      message: 'The room is occupied for part of these dates.',
      nextAvailable,
    },
  ]);
}

async function ensureNoConflict({
  roomId,
  checkIn,
  checkOut,
  excludeBookingId,
}) {
  const conflictingBooking = await findConflictingBooking({
    roomId,
    checkIn,
    checkOut,
    excludeBookingId,
  });

  if (conflictingBooking) {
    await throwConflict({
      roomId,
      checkIn,
      checkOut,
      excludeBookingId,
    });
  }
}

// Only this booking can reuse an existing claim; the unique index rejects
// matching room-nights owned by anyone else. Checkout is exclusive.
async function claimNights({ roomId, checkIn, checkOut, bookingId, previous, atomic }) {
  const today = startOfUTCDay(new Date());
  const writes = [];
  for (let date = checkIn < today ? today : checkIn; date < checkOut; date = addDays(date, 1)) {
    const key = { room: roomId, date, booking: bookingId };
    writes.push({ updateOne: { filter: key, update: { $setOnInsert: key }, upsert: true } });
  }

  try {
    if (writes.length) await RoomOccupancy.bulkWrite(writes);
  } catch (error) {
    // A duplicate key aborts the entire transaction. Query suggestions only
    // after leaving its session; no compensating writes are needed.
    if (atomic) {
      if (error.code === 11000) error.conflict = { roomId, checkIn, checkOut, excludeBookingId: bookingId };
      throw error;
    }
    await releaseNights(bookingId, previous);
    if (error.code === 11000) {
      await throwConflict({
        roomId, checkIn, checkOut, excludeBookingId: bookingId,
      });
    }
    throw error;
  }
}

async function releaseNights(bookingId, keep) {
  const filter = { booking: bookingId };
  if (keep) {
    filter.$or = [
      { date: { $lt: keep.checkIn } },
      { date: { $gte: keep.checkOut } },
    ];
  }
  await RoomOccupancy.deleteMany(filter);
}

// Make sure the unique index exists before relying on it. Cached so the
// one-time handshake is not repeated on every request.
let occupancyIndexReady = null;

function ensureOccupancyIndex() {
  if (!occupancyIndexReady) {
    occupancyIndexReady = Promise.all([RoomOccupancy.createIndexes(), Booking.init()]).catch((error) => {
      occupancyIndexReady = null;
      throw error;
    });
  }

  return occupancyIndexReady;
}

/**
 * Keeps booking statuses honest without a background scheduler: any confirmed
 * stay whose checkout day has arrived is treated as completed when read.
 */
async function syncCompletedBookings() {
  const today = startOfUTCDay(new Date());
  const result = await Booking.updateMany({
    status: 'confirmed',
    checkOut: { $lte: today },
  }, { $set: { status: 'completed' } });
  if (result.modifiedCount) {
    await RoomOccupancy.deleteMany({ date: { $lt: today } });
  }
}

async function createBooking({ userId, roomId, checkIn, checkOut, guests, key }) {
  if (!mongoose.isValidObjectId(roomId)) {
    throw new ApiError(400, 'Invalid room id');
  }
  await ensureOccupancyIndex();

  if (key !== undefined && !/^[A-Za-z0-9._:-]{1,128}$/.test(key)) {
    throw new ApiError(422, 'Invalid Idempotency-Key');
  }
  const requestKey = key && createHash('sha256').update(key).digest('hex');
  const requestHash = key && createHash('sha256').update(JSON.stringify([
    String(roomId).toLowerCase(), startOfUTCDay(checkIn), startOfUTCDay(checkOut), Number(guests),
  ])).digest('hex');
  async function replay() {
    const existing = await Booking.findOne({ user: userId, requestKey }).select('+requestHash');
    if (existing && existing.requestHash !== requestHash) {
      throw new ApiError(409, 'Idempotency-Key already used with different booking details');
    }
    return existing;
  }
  const booking = await withRoomWriteLock(roomId, async (room, atomic) => {
    if (requestKey) {
      const existing = await replay();
      if (existing) return existing;
    }
    if (!room.isActive) {
      throw new ApiError(404, 'Room not found or is no longer available');
    }
    const dates = parseDateRange(checkIn, checkOut);
    const booking = new Booking({
      requestKey, requestHash,
      user: userId,
      room: room._id,
      checkIn: dates.checkIn,
      checkOut: dates.checkOut,
      guests: validateGuestCount(guests, room.capacity),
      totalPrice: calculateTotalPrice(dates.nights, room.pricePerNight),
    });

    await booking.validate();
    await ensureNoConflict({ roomId: room._id, ...dates });
    await claimNights({ roomId: room._id, ...dates, bookingId: booking._id, atomic });
    // An ambiguous database failure may have committed the booking. Leave its
    // claims in place rather than allowing another stay to take those dates.
    try {
      return await booking.save({ validateBeforeSave: false });
    } catch (error) {
      if (!atomic && error.code === 11000) await releaseNights(booking._id);
      throw error;
    }
  }).catch(async error => {
    if (error.conflict) return throwConflict(error.conflict);
    if (requestKey && error.code === 11000) {
      const existing = await replay();
      if (existing) return existing;
    }
    throw error;
  });
  await booking.populate(BOOKING_POPULATE);
  return booking;
}

function assertBookingAccess(booking, userId, isAdmin) {
  const ownerId = (booking.user._id || booking.user).toString();

  if (!isAdmin && ownerId !== userId.toString()) {
    throw new ApiError(403, 'You are not allowed to access this booking');
  }
}

async function getBookingById({ bookingId, userId, isAdmin }) {
  if (!mongoose.isValidObjectId(bookingId)) {
    throw new ApiError(400, 'Invalid booking id');
  }

  await syncCompletedBookings();

  const booking = await Booking.findById(bookingId).populate(BOOKING_POPULATE).lean();
  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }

  assertBookingAccess(booking, userId, isAdmin);
  return booking;
}

async function listBookingsForUser({ userId, page, limit }) {
  await syncCompletedBookings();
  const pagination = getPagination({ page, limit });
  const filter = { user: userId };

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate(BOOKING_POPULATE)
      .sort({ checkIn: -1, _id: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit).lean(),
    Booking.countDocuments(filter),
  ]);

  return {
    bookings,
    total,
    page: pagination.page,
    limit: pagination.limit,
  };
}

async function listAllBookings({ status, room, from, to, page, limit }) {
  await syncCompletedBookings();
  const filter = {};

  if (status) {
    filter.status = status;
  }
  if (room) {
    if (!mongoose.isValidObjectId(room)) {
      throw new ApiError(400, 'Invalid room id');
    }
    filter.room = room;
  }

  // The admin list treats from/to as a range the booking overlaps.
  if (from || to) {
    const fromDate = from ? startOfUTCDay(from) : null;
    const toDate = to ? startOfUTCDay(to) : null;

    if ((from && !fromDate) || (to && !toDate)) {
      throw new ApiError(400, 'Invalid date range');
    }
    if (fromDate && toDate && fromDate >= toDate) {
      throw new ApiError(422, '"to" must be after "from"');
    }

    if (toDate) {
      filter.checkIn = { $lt: toDate };
    }
    if (fromDate) {
      filter.checkOut = { $gt: fromDate };
    }
  }

  const pagination = getPagination({ page, limit });

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate(BOOKING_POPULATE)
      .sort({ checkIn: -1, _id: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit).lean(),
    Booking.countDocuments(filter),
  ]);

  return {
    bookings,
    total,
    page: pagination.page,
    limit: pagination.limit,
  };
}

async function updateBooking({
  bookingId,
  userId,
  isAdmin,
  checkIn,
  checkOut,
  guests,
}) {
  await ensureOccupancyIndex();

  return mutateBooking({ bookingId, userId, isAdmin }, async (booking, room, atomic) => {
    if (booking.status !== 'confirmed') {
      throw new ApiError(409, 'Only confirmed bookings can be modified');
    }
    if (!room.isActive) {
      throw new ApiError(409, 'The room for this booking is no longer available');
    }

    const previous = { checkIn: booking.checkIn, checkOut: booking.checkOut };
    const newCheckIn = checkIn === undefined ? previous.checkIn : startOfUTCDay(checkIn);
    const newCheckOut = checkOut === undefined ? previous.checkOut : startOfUTCDay(checkOut);
    const today = startOfUTCDay(new Date());

    if (!newCheckIn || !newCheckOut) {
      throw new ApiError(400, 'Valid checkIn and checkOut dates are required');
    }
    if (checkIn !== undefined && newCheckIn < today) {
      throw new ApiError(422, 'checkIn cannot be in the past');
    }
    if (newCheckOut <= newCheckIn || newCheckOut <= today) {
      throw new ApiError(422, 'Check-out must be after check-in and after today');
    }

    const nights = validateStayLength(newCheckIn, newCheckOut);
    booking.checkIn = newCheckIn;
    booking.checkOut = newCheckOut;
    booking.guests = validateGuestCount(guests ?? booking.guests, room.capacity);
    booking.totalPrice = calculateTotalPrice(nights, room.pricePerNight);
    await booking.validate();

    await ensureNoConflict({
      roomId: room._id,
      checkIn: newCheckIn,
      checkOut: newCheckOut,
      excludeBookingId: booking._id,
    });

    // Keep the old claims until the new range is saved. A rejected edit can
    // therefore never free nights the original booking still needs.
    await claimNights({
      roomId: room._id,
      checkIn: newCheckIn,
      checkOut: newCheckOut,
      bookingId: booking._id,
      previous,
      atomic,
    });

    try {
      await booking.save({ validateBeforeSave: false });
    } catch (error) {
      if (error instanceof mongoose.Error.DocumentNotFoundError) {
        await releaseNights(booking._id, previous);
        throw new ApiError(409, 'The booking status changed. Refresh and try again.');
      }
      throw error;
    }
    await releaseNights(booking._id, { checkIn: newCheckIn, checkOut: newCheckOut });
  });
}

async function mutateBooking({ bookingId, userId, isAdmin }, task) {
  if (!mongoose.isValidObjectId(bookingId)) {
    throw new ApiError(400, 'Invalid booking id');
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }
  assertBookingAccess(booking, userId, isAdmin);

  const { current, afterCommitError } = await withRoomWriteLock(booking.room, async (room, atomic) => {
    const current = await Booking.findById(bookingId);
    if (!current) throw new ApiError(404, 'Booking not found');
    if (current.status === 'confirmed' && current.checkOut <= startOfUTCDay(new Date())) {
      throw new ApiError(409, 'This stay is already completed');
    }
    current.$where = { status: current.status };
    const afterCommitError = await task(current, room, atomic);
    return { current, afterCommitError };
  }).catch(error => {
    if (error.conflict) return throwConflict(error.conflict);
    throw error;
  });
  if (afterCommitError) throw afterCommitError;
  return current.populate(BOOKING_POPULATE);
}

async function cancelBooking(access) {
  return mutateBooking(access, async (booking) => {
    if (booking.status === 'cancelled') {
      // A previous cancellation may have committed before cleanup completed.
      await releaseNights(booking._id);
      // Throwing inside the transaction would roll back the legacy repair.
      return new ApiError(409, 'This booking is already cancelled');
    }
    if (booking.status === 'completed') {
      throw new ApiError(409, 'Completed bookings cannot be cancelled');
    }
    booking.status = 'cancelled';
    try {
      await booking.save();
    } catch (error) {
      if (error instanceof mongoose.Error.DocumentNotFoundError) {
        throw new ApiError(409, 'The booking status changed. Refresh and try again.');
      }
      throw error;
    }
    await releaseNights(booking._id);
  });
}

async function findAvailableRooms({ checkIn, checkOut, guests, type, maxPrice, room, page, limit }) {
  const dates = parseDateRange(checkIn, checkOut);
  const guestCount = Number(guests);

  if (!Number.isInteger(guestCount) || guestCount < 1) {
    throw new ApiError(422, 'guests must be a whole number of at least 1');
  }

  const [bookedRooms, claimedRooms] = await Promise.all([
    Booking.distinct('room', {
      ...(room && { room }),
      status: 'confirmed',
      ...buildOverlapFilter(dates.checkIn, dates.checkOut),
    }),
    RoomOccupancy.distinct('room', {
      ...(room && { room }),
      date: { $gte: dates.checkIn, $lt: dates.checkOut },
    }),
  ]);

  const filter = {
    isActive: true,
    capacity: { $gte: guestCount },
  };

  if (type) {
    filter.type = type;
  }
  if (maxPrice !== undefined) {
    filter.pricePerNight = { $lte: Number(maxPrice) };
  }
  const occupied = new Set([...bookedRooms, ...claimedRooms].map(String));
  if (room && occupied.size) return { rooms: [] };
  filter._id = room || { $nin: [...occupied] };
  const query = Room.find(filter).sort({ pricePerNight: 1, roomNumber: 1 }).lean();
  if (!page && !limit) return { rooms: await query };
  const pagination = getPagination({ page, limit });
  const [rooms, total] = await Promise.all([
    query.skip(pagination.skip).limit(pagination.limit), Room.countDocuments(filter),
  ]);
  return { rooms, total, ...pagination };
}

module.exports = {
  buildOverlapFilter,
  findConflictingBooking,
  findNextAvailableRange,
  createBooking,
  getBookingById,
  listBookingsForUser,
  listAllBookings,
  updateBooking,
  cancelBooking,
  findAvailableRooms,
};
