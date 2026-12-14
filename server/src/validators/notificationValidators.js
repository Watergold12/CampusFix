const { param, query } = require('express-validator');
const { allowOnlyFields } = require('./requestValidators');

const listNotificationValidators = [
  query('page').optional().isInt({ min: 1, max: 100000 })
    .withMessage('Page must be a positive integer'),
  query('pageSize').optional().isInt({ min: 1, max: 100 })
    .withMessage('Page size must be between 1 and 100'),
  query('unreadOnly').optional().isIn(['true', 'false'])
    .withMessage('Unread filter must be true or false'),
  allowOnlyFields('query', ['page', 'pageSize', 'unreadOnly']),
];

const notificationIdValidator = param('id').isMongoId()
  .withMessage('Notification ID must be valid');

module.exports = { listNotificationValidators, notificationIdValidator };
