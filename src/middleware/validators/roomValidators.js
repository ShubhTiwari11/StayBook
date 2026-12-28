const { body, param, query } = require('express-validator');

const roomFields = [
  'roomNumber',
  'type',
  'pricePerNight',
  'capacity',
  'amenities',
  'isActive',
];

const roomIdValidator = [
  param('id').isMongoId().withMessage('Invalid room id'),
];

const listRoomsValidator = [
  query('type')
    .optional()
    .isIn(['single', 'double', 'suite'])
    .withMessage('Type must be single, double or suite'),
  query('capacity')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Capacity must be a whole number of at least 1')
    .toInt(),
  query('maxPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('maxPrice must be a positive number')
    .toFloat(),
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

const availabilityValidator = [
  query('room').optional().isMongoId(),
  query('page').optional().isInt({ min: 1, max: 1000000 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('checkIn')
    .exists()
    .withMessage('checkIn is required')
    .isISO8601({ strict: true })
    .withMessage('checkIn must be a valid date (YYYY-MM-DD)')
    .toDate(),
  query('checkOut')
    .exists()
    .withMessage('checkOut is required')
    .isISO8601({ strict: true })
    .withMessage('checkOut must be a valid date (YYYY-MM-DD)')
    .toDate(),
  query('guests')
    .exists()
    .withMessage('guests is required')
    .isInt({ min: 1 })
    .withMessage('guests must be a whole number of at least 1')
    .toInt(),
  query('type')
    .optional()
    .isIn(['single', 'double', 'suite'])
    .withMessage('Type must be single, double or suite'),
  query('maxPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('maxPrice must be a positive number')
    .toFloat(),
];

const createRoomValidator = [
  body('roomNumber')
    .trim()
    .notEmpty()
    .withMessage('Room number is required')
    .isLength({ max: 10 })
    .withMessage('Room number cannot exceed 10 characters'),
  body('type')
    .isIn(['single', 'double', 'suite'])
    .withMessage('Type must be single, double or suite'),
  body('pricePerNight')
    .isFloat({ min: 0 })
    .withMessage('pricePerNight must be a positive number')
    .toFloat(),
  body('capacity')
    .isInt({ min: 1 })
    .withMessage('capacity must be a whole number of at least 1')
    .toInt(),
  body('amenities')
    .optional()
    .isArray()
    .withMessage('amenities must be an array of strings'),
  body('amenities.*')
    .optional()
    .isString()
    .withMessage('Each amenity must be a string'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean')
    .toBoolean(),
];

const updateRoomValidator = [
  body().custom((value) => {
    const hasField = roomFields.some((field) => value?.[field] !== undefined);
    if (!hasField) {
      throw new Error(`Provide at least one field to update: ${roomFields.join(', ')}`);
    }
    return true;
  }),
  body('roomNumber')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Room number cannot be empty')
    .isLength({ max: 10 })
    .withMessage('Room number cannot exceed 10 characters'),
  body('type')
    .optional()
    .isIn(['single', 'double', 'suite'])
    .withMessage('Type must be single, double or suite'),
  body('pricePerNight')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('pricePerNight must be a positive number')
    .toFloat(),
  body('capacity')
    .optional()
    .isInt({ min: 1 })
    .withMessage('capacity must be a whole number of at least 1')
    .toInt(),
  body('amenities')
    .optional()
    .isArray()
    .withMessage('amenities must be an array of strings'),
  body('amenities.*')
    .optional()
    .isString()
    .withMessage('Each amenity must be a string'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean')
    .toBoolean(),
];

module.exports = {
  roomIdValidator,
  listRoomsValidator,
  availabilityValidator,
  createRoomValidator,
  updateRoomValidator,
};
