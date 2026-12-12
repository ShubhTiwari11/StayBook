const express = require('express');
const reportController = require('../controllers/reportController');
const protect = require('../middleware/auth');
const authorize = require('../middleware/role');
const validate = require('../middleware/validate');
const { reportRangeValidator } = require('../middleware/validators/reportValidators');

const router = express.Router();

// All report routes are admin-only.
router.use(protect, authorize('admin'));

router.get('/summary', reportController.getSummary);
router.get('/revenue', reportRangeValidator, validate, reportController.getRevenue);
router.get('/occupancy', reportRangeValidator, validate, reportController.getOccupancy);
router.get('/popular-rooms', reportController.getPopularRooms);

module.exports = router;
