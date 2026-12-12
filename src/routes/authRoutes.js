const express = require('express');
const authController = require('../controllers/authController');
const protect = require('../middleware/auth');
const authLimiter = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const {
  registerValidator,
  loginValidator,
} = require('../middleware/validators/authValidators');

const router = express.Router();

router.post('/register', authLimiter, registerValidator, validate, authController.register);
router.post('/login', authLimiter, loginValidator, validate, authController.login);
router.get('/me', protect, authController.me);

module.exports = router;
