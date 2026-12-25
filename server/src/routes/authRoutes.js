const express = require('express');
const { body } = require('express-validator');
const { register, login, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').isString().bail().trim().notEmpty().withMessage('Name is required'),
    body('email')
      .isString()
      .bail()
      .isEmail()
      .withMessage('Enter a valid email address')
      .normalizeEmail(),
    body('password')
      .isString()
      .bail()
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
  ],
  validate,
  register,
);

router.post(
  '/login',
  [
    body('email')
      .isString()
      .bail()
      .isEmail()
      .withMessage('Enter a valid email address')
      .normalizeEmail(),
    body('password').isString().bail().notEmpty().withMessage('Password is required'),
  ],
  validate,
  login,
);

router.get('/me', protect, getMe);

module.exports = router;
