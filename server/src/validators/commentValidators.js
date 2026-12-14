const { body, query } = require('express-validator');
const { allowOnlyFields, requestIdValidator } = require('./requestValidators');

const listCommentValidators = [
  requestIdValidator,
  query('page').optional().isInt({ min: 1, max: 100000 })
    .withMessage('Page must be a positive integer'),
  query('pageSize').optional().isInt({ min: 1, max: 100 })
    .withMessage('Page size must be between 1 and 100'),
  allowOnlyFields('query', ['page', 'pageSize']),
];

const createCommentValidators = [
  requestIdValidator,
  body('content')
    .isString().withMessage('Comment content must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Comment content must be between 1 and 2000 characters'),
  allowOnlyFields('body', ['content']),
];

module.exports = { createCommentValidators, listCommentValidators };
