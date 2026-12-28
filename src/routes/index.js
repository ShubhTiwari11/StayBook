const express = require('express');
const mongoose = require('mongoose');
const authRoutes = require('./authRoutes');
const roomRoutes = require('./roomRoutes');
const bookingRoutes = require('./bookingRoutes');
const reportRoutes = require('./reportRoutes');

const router = express.Router();
const cache = require('../services/catalogCache');
const protect = require('../middleware/auth');
const authorize = require('../middleware/role');

router.get('/live', (_req, res) => res.json({ success: true }));
router.get('/ready', async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) throw new Error();
    await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 1500 });
    return res.json({ success: true, status: 'UP' });
  } catch {
    return res.status(503).json({ success: false, status: 'DOWN' });
  }
});
router.get('/cache-stats', protect, authorize('admin'), (_req, res) => {
  res.json({ success: true, data: { connected: cache.ready(), ...cache.stats() } });
});

router.get('/health', (_req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ success: false, message: 'Database unavailable' });
  }

  res.status(200).json({
    success: true,
    message: 'StayBook API is running',
    data: {
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/rooms', roomRoutes);
router.use('/bookings', bookingRoutes);
router.use('/reports', reportRoutes);

module.exports = router;
