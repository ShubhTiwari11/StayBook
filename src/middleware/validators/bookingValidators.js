const { body, param, query } = require('express-validator');

const bookingIdValidator = [
  param('id').isMongoId().withMessage('Invalid booking id'),
];

const createBookingValidator = [
  body('room').isMongoId().withMessage('room must be a valid room id'),
  body('checkIn')
    .exists()
    .withMessage('checkIn is required')
    .isISO8601({ strict: true })
    .withMessage('checkIn must be a valid date (YYYY-MM-DD)')
    .toDate(),
  body('checkOut')
    .exists()
    .withMessage('checkOut is required')
    .isISO8601({ strict: true })
    .withMessage('checkOut must be a valid date (YYYY-MM-DD)')
    .toDate(),
  body('guests')
    .exists()
    .withMessage('guests is required')
    .isInt({ min: 1 })
    .withMessage('guests must be a whole number of at least 1')
    .toInt(),
];

const updateBookingValidator = [
  body().custom((value) => {
    const hasField = ['checkIn', 'checkOut', 'guests'].some(
      (field) => value?.[field] !== undefined
    );
    if (!hasField) {
      throw new Error('Provide at least one field to update: checkIn, checkOut or guests');
    }
    return true;
  }),
  body('checkIn')
    .optional()
    .isISO8601({ strict: true })
    .withMessage('checkIn must be a valid date (YYYY-MM-DD)')
    .toDate(),
  body('checkOut')
    .optional()
    .isISO8601({ strict: true })
    .withMessage('checkOut must be a valid date (YYYY-MM-DD)')
    .toDate(),
  body('guests')
    .optional()
    .isInt({ min: 1 })
    .withMessage('guests must be a whole number of at least 1')
    .toInt(),
];

const listBookingsValidator = [
  query('status')
    .optional()
    .isIn(['confirmed', 'cancelled', 'completed'])
    .withMessage('status must be confirmed, cancelled or completed'),
  query('room').optional().isMongoId().withMessage('room must be a valid room id'),
  query('from')
    .optional()
    .isISO8601()
    .withMessage('from must be a valid date (YYYY-MM-DD)')
    .toDate(),
  query('to')
    .optional()
    .isISO8601()
    .withMessage('to must be a valid date (YYYY-MM-DD)')
    .toDate(),
  query()
    .custom((value) => {
      if (value.from && value.to && new Date(value.from) >= new Date(value.to)) {
        throw new Error('"to" must be after "from"');
      }
      return true;
    }),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('page must be at least 1')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('limit must be between 1 and 100')
    .toInt(),
];

const listMyBookingsValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('page must be at least 1')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('limit must be between 1 and 100')
    .toInt(),
];

module.exports = {
  bookingIdValidator,
  createBookingValidator,
  updateBookingValidator,
  listBookingsValidator,
  listMyBookingsValidator,
};
