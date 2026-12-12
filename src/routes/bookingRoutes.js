const express = require('express');
const bookingController = require('../controllers/bookingController');
const protect = require('../middleware/auth');
const authorize = require('../middleware/role');
const validate = require('../middleware/validate');
const {
  bookingIdValidator,
  createBookingValidator,
  updateBookingValidator,
  listBookingsValidator,
  listMyBookingsValidator,
} = require('../middleware/validators/bookingValidators');

const router = express.Router();

// Every booking route requires authentication.
router.use(protect);

// /my must be declared before /:id.
router.get('/my', listMyBookingsValidator, validate, bookingController.getMyBookings);

router.post('/', createBookingValidator, validate, bookingController.createBooking);

router.get(
  '/',
  authorize('admin'),
  listBookingsValidator,
  validate,
  bookingController.getAllBookings
);

router.get('/:id', bookingIdValidator, validate, bookingController.getBooking);
router.put(
  '/:id',
  bookingIdValidator,
  updateBookingValidator,
  validate,
  bookingController.updateBooking
);
router.patch(
  '/:id/cancel',
  bookingIdValidator,
  validate,
  bookingController.cancelBooking
);

module.exports = router;
