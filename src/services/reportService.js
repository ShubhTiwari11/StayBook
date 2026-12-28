const Booking = require('../models/Booking');
const Room = require('../models/Room');
const ApiError = require('../utils/ApiError');
const {
  MS_PER_DAY,
  startOfUTCDay,
  addDays,
  nightsBetween,
} = require('../utils/dates');

function resolveDateRange(fromInput, toInput, defaultDays) {
  const today = startOfUTCDay(new Date());

  const toDate = toInput ? startOfUTCDay(toInput) : today;
  const fromDate = fromInput ? startOfUTCDay(fromInput) : addDays(toDate, -defaultDays);

  if (!fromDate || !toDate) {
    throw new ApiError(400, 'Invalid date range');
  }

  if (fromDate >= toDate) {
    throw new ApiError(422, '"to" must be after "from"');
  }

  return {
    fromDate,
    toDate,
    periodDays: nightsBetween(fromDate, toDate),
  };
}

/**
 * One aggregation: group all bookings and sum the status/revenue counters.
 */
async function getSummary() {
  const [summary] = await Booking.aggregate([
    { $set: { status: { $cond: [
      { $and: [{ $eq: ['$status', 'confirmed'] }, { $lte: ['$checkOut', startOfUTCDay(new Date())] }] },
      'completed', '$status',
    ] } } },
    {
      $group: {
        _id: null,
        totalBookings: { $sum: 1 },
        confirmed: {
          $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] },
        },
        cancelled: {
          $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
        },
        completed: {
          $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
        },
        // Revenue is only recognised for bookings that were not cancelled.
        totalRevenue: {
          $sum: {
            $cond: [
              { $in: ['$status', ['confirmed', 'completed']] },
              '$totalPrice',
              0,
            ],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        totalBookings: 1,
        confirmed: 1,
        cancelled: 1,
        completed: 1,
        totalRevenue: { $round: ['$totalRevenue', 2] },
      },
    },
  ]);

  return (
    summary || {
      totalBookings: 0,
      confirmed: 0,
      cancelled: 0,
      completed: 0,
      totalRevenue: 0,
    }
  );
}

/**
 * One aggregation: revenue by calendar month of check-in.
 */
async function getRevenueByMonth(fromInput, toInput) {
  const { fromDate, toDate } = resolveDateRange(fromInput, toInput, 365);

  return Booking.aggregate([
    {
      $match: {
        status: { $in: ['confirmed', 'completed'] },
        checkIn: { $gte: fromDate, $lte: toDate },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m', date: '$checkIn', timezone: 'UTC' },
        },
        revenue: { $sum: '$totalPrice' },
        bookings: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id: 0,
        month: '$_id',
        revenue: { $round: ['$revenue', 2] },
        bookings: 1,
      },
    },
  ]);
}

/**
 * One aggregation over rooms: booked room-nights divided by available
 * room-nights for each room type in the requested period.
 */
async function getOccupancyByRoomType(fromInput, toInput) {
  const { fromDate, toDate, periodDays } = resolveDateRange(
    fromInput,
    toInput,
    30
  );

  return Room.aggregate([
    { $match: { isActive: true } },
    {
      $lookup: {
        from: 'bookings',
        let: { roomId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$room', '$$roomId'] },
                  { $in: ['$status', ['confirmed', 'completed']] },
                  { $lt: ['$checkIn', toDate] },
                  { $gt: ['$checkOut', fromDate] },
                ],
              },
            },
          },
          {
            $project: {
              _id: 0,
              nights: {
                $divide: [
                  {
                    $subtract: [
                      { $min: ['$checkOut', toDate] },
                      { $max: ['$checkIn', fromDate] },
                    ],
                  },
                  MS_PER_DAY,
                ],
              },
            },
          },
        ],
        as: 'bookings',
      },
    },
    {
      $group: {
        _id: '$type',
        totalRooms: { $sum: 1 },
        bookedNights: { $sum: { $sum: '$bookings.nights' } },
      },
    },
    {
      $project: {
        _id: 0,
        type: '$_id',
        totalRooms: 1,
        bookedNights: { $round: ['$bookedNights', 2] },
        availableNights: { $multiply: ['$totalRooms', periodDays] },
        occupancyRate: {
          $round: [
            {
              $multiply: [
                {
                  $divide: [
                    '$bookedNights',
                    { $multiply: ['$totalRooms', periodDays] },
                  ],
                },
                100,
              ],
            },
            2,
          ],
        },
      },
    },
    { $sort: { type: 1 } },
  ]);
}

/**
 * One aggregation: top five rooms by non-cancelled bookings.
 */
async function getPopularRooms() {
  return Booking.aggregate([
    { $match: { status: { $in: ['confirmed', 'completed'] } } },
    {
      $group: {
        _id: '$room',
        bookingCount: { $sum: 1 },
        revenue: { $sum: '$totalPrice' },
      },
    },
    { $sort: { bookingCount: -1, revenue: -1 } },
    { $limit: 5 },
    {
      $lookup: {
        from: 'rooms',
        localField: '_id',
        foreignField: '_id',
        as: 'room',
      },
    },
    { $unwind: { path: '$room', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        roomId: '$_id',
        roomNumber: '$room.roomNumber',
        type: '$room.type',
        pricePerNight: '$room.pricePerNight',
        bookingCount: 1,
        revenue: { $round: ['$revenue', 2] },
      },
    },
  ]);
}

module.exports = {
  getSummary,
  getRevenueByMonth,
  getOccupancyByRoomType,
  getPopularRooms,
};
