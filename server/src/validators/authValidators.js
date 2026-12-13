const { body } = require('express-validator');

const registerValidators = [
  body('name')
    .isString().withMessage('Name must be a string')
    .bail()
    .trim()
    .isLength({ min: 2, max: 80 }).withMessage('Name must be between 2 and 80 characters'),
  body('email')
    .isEmail().withMessage('A valid email address is required')
    .bail()
    .normalizeEmail()
    .isLength({ max: 254 }).withMessage('Email must be at most 254 characters'),
  body('password')
    .isString().withMessage('Password must be a string')
    .bail()
    .isLength({ min: 10, max: 128 }).withMessage('Password must be between 10 and 128 characters'),
];

const loginValidators = [
  body('email')
    .isEmail().withMessage('A valid email address is required')
    .bail()
    .normalizeEmail(),
  body('password')
    .isString().withMessage('Password must be a string')
    .bail()
    .isLength({ min: 1, max: 128 }).withMessage('Password is required'),
];

module.exports = { loginValidators, registerValidators };
