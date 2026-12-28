const bookingService = require('../services/bookingService');
const asyncHandler = require('../utils/asyncHandler');
const { buildPagination } = require('../utils/pagination');

const createBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.createBooking({
    key: req.get('Idempotency-Key'),
    userId: req.user._id,
    roomId: req.body.room,
    checkIn: req.body.checkIn,
    checkOut: req.body.checkOut,
    guests: req.body.guests,
  });

  res.status(201).json({
    success: true,
    message: 'Booking created successfully',
    data: booking,
  });
});

const getMyBookings = asyncHandler(async (req, res) => {
  const { bookings, total, page, limit } = await bookingService.listBookingsForUser({
    userId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
  });

  res.status(200).json({
    success: true,
    count: bookings.length,
    pagination: buildPagination(page, limit, total),
    data: bookings,
  });
});

const getAllBookings = asyncHandler(async (req, res) => {
  const { bookings, total, page, limit } = await bookingService.listAllBookings({
    status: req.query.status,
    room: req.query.room,
    from: req.query.from,
    to: req.query.to,
    page: req.query.page,
    limit: req.query.limit,
  });

  res.status(200).json({
    success: true,
    count: bookings.length,
    pagination: buildPagination(page, limit, total),
    data: bookings,
  });
});

const getBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.getBookingById({
    bookingId: req.params.id,
    userId: req.user._id,
    isAdmin: req.user.role === 'admin',
  });

  res.status(200).json({
    success: true,
    data: booking,
  });
});

const updateBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.updateBooking({
    bookingId: req.params.id,
    userId: req.user._id,
    isAdmin: req.user.role === 'admin',
    checkIn: req.body.checkIn,
    checkOut: req.body.checkOut,
    guests: req.body.guests,
  });

  res.status(200).json({
    success: true,
    message: 'Booking updated successfully',
    data: booking,
  });
});

const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.cancelBooking({
    bookingId: req.params.id,
    userId: req.user._id,
    isAdmin: req.user.role === 'admin',
  });

  res.status(200).json({
    success: true,
    message: 'Booking cancelled successfully',
    data: booking,
  });
});

module.exports = {
  createBooking,
  getMyBookings,
  getAllBookings,
  getBooking,
  updateBooking,
  cancelBooking,
};
