const express = require('express');
const roomController = require('../controllers/roomController');
const protect = require('../middleware/auth');
const authorize = require('../middleware/role');
const validate = require('../middleware/validate');
const {
  roomIdValidator,
  listRoomsValidator,
  availabilityValidator,
  createRoomValidator,
  updateRoomValidator,
} = require('../middleware/validators/roomValidators');

const router = express.Router();

// Public routes. /available must be declared before /:id.
router.get('/', listRoomsValidator, validate, roomController.getRooms);
router.get('/available', availabilityValidator, validate, roomController.getAvailableRooms);
router.get('/:id', roomIdValidator, validate, roomController.getRoom);

// Admin-only management routes.
router.post(
  '/',
  protect,
  authorize('admin'),
  createRoomValidator,
  validate,
  roomController.createRoom
);
router.put(
  '/:id',
  protect,
  authorize('admin'),
  roomIdValidator,
  updateRoomValidator,
  validate,
  roomController.updateRoom
);
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  roomIdValidator,
  validate,
  roomController.deleteRoom
);

module.exports = router;
