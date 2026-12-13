const { body, param, query } = require('express-validator');
const ApiError = require('../utils/ApiError');

function allowOnlyFields(location, allowedFields) {
  const allowed = new Set(allowedFields);
  return (req, res, next) => {
    const values = req[location] || {};
    const unknown = Object.keys(values).filter((field) => !allowed.has(field));
    if (unknown.length) {
      return next(new ApiError(
        400,
        'VALIDATION_ERROR',
        'Request contains unsupported fields',
        unknown.map((field) => ({ field, message: 'Field is not allowed' })),
      ));
    }
    return next();
  };
}

const requestIdValidator = param('id').isMongoId().withMessage('Request ID must be valid');
const attachmentIdValidator = param('attachmentId').isMongoId().withMessage('Attachment ID must be valid');

const createRequestValidators = [
  body('title')
    .isString().withMessage('Title must be a string')
    .bail()
    .trim()
    .isLength({ min: 3, max: 120 }).withMessage('Title must be between 3 and 120 characters'),
  body('description')
    .isString().withMessage('Description must be a string')
    .bail()
    .trim()
    .isLength({ min: 10, max: 5000 }).withMessage('Description must be between 10 and 5000 characters'),
  body('location')
    .isString().withMessage('Location must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 200 }).withMessage('Location must be at most 200 characters'),
  body('category')
    .isString().withMessage('Category must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 80 }).withMessage('Category must be at most 80 characters'),
  allowOnlyFields('body', ['title', 'description', 'location', 'category']),
];

const updateRequestValidators = [
  requestIdValidator,
  body('title')
    .optional()
    .isString().withMessage('Title must be a string')
    .bail()
    .trim()
    .isLength({ min: 3, max: 120 }).withMessage('Title must be between 3 and 120 characters'),
  body('description')
    .optional()
    .isString().withMessage('Description must be a string')
    .bail()
    .trim()
    .isLength({ min: 10, max: 5000 }).withMessage('Description must be between 10 and 5000 characters'),
  body('location')
    .optional()
    .isString().withMessage('Location must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 200 }).withMessage('Location must be at most 200 characters'),
  body('category')
    .optional()
    .isString().withMessage('Category must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 80 }).withMessage('Category must be at most 80 characters'),
  body().custom((value) => Object.keys(value || {}).length > 0)
    .withMessage('At least one editable field is required'),
  allowOnlyFields('body', ['title', 'description', 'location', 'category']),
];

const listRequestValidators = [
  query('page').optional().isInt({ min: 1, max: 100000 }).withMessage('Page must be a positive integer'),
  query('pageSize').optional().isInt({ min: 1, max: 100 }).withMessage('Page size must be between 1 and 100'),
  allowOnlyFields('query', ['page', 'pageSize']),
];

const adminListValidators = [
  query('page').optional().isInt({ min: 1, max: 100000 }).withMessage('Page must be a positive integer'),
  query('pageSize').optional().isInt({ min: 1, max: 100 }).withMessage('Page size must be between 1 and 100'),
  query('status').optional().isIn(['submitted', 'in_progress', 'resolved', 'rejected'])
    .withMessage('Status filter is invalid'),
  query('priority').optional().isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Priority filter is invalid'),
  query('search').optional().isString().trim().isLength({ min: 1, max: 100 })
    .withMessage('Search must be between 1 and 100 characters'),
  allowOnlyFields('query', ['page', 'pageSize', 'status', 'priority', 'search']),
];

const adminUpdateValidators = [
  requestIdValidator,
  body('status').optional().isIn(['submitted', 'in_progress', 'resolved', 'rejected'])
    .withMessage('Status is invalid'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Priority is invalid'),
  body('note').optional().isString().trim().isLength({ max: 500 })
    .withMessage('Note must be at most 500 characters'),
  body().custom((value) => {
    const keys = Object.keys(value || {});
    return keys.length > 0 && keys.some((key) => key === 'status' || key === 'priority');
  }).withMessage('At least one status or priority change is required'),
  body('note').custom((value, { req }) => value === undefined || req.body.status !== undefined)
    .withMessage('A note can only accompany a status change'),
  allowOnlyFields('body', ['status', 'priority', 'note']),
];

module.exports = {
  adminListValidators,
  adminUpdateValidators,
  attachmentIdValidator,
  allowOnlyFields,
  createRequestValidators,
  listRequestValidators,
  requestIdValidator,
  updateRequestValidators,
};
