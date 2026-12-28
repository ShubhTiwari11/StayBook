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
const writeLimit = require('express-rate-limit')({
  windowMs: 60000, limit: 60, keyGenerator: req => req.user.id,
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { success: false, message: 'Too many booking changes. Retry later.' },
});

// Every booking route requires authentication.
router.use(protect);
router.use((req, res, next) => ['POST', 'PUT', 'PATCH'].includes(req.method)
  ? writeLimit(req, res, next) : next());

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
