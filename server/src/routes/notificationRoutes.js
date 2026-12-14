const express = require('express');
const notificationController = require('../controllers/notificationController');
const authenticate = require('../middleware/authenticate');
const validateRequest = require('../middleware/validateRequest');
const { listNotificationValidators, notificationIdValidator } = require('../validators/notificationValidators');

function createNotificationRoutes(config) {
  const router = express.Router();
  router.use(authenticate(config));

  router.get('/', listNotificationValidators, validateRequest, notificationController.list);
  router.get('/unread-count', notificationController.unreadCount);
  router.patch('/read-all', notificationController.markAllRead);
  router.patch('/:id/read', notificationIdValidator, validateRequest, notificationController.markRead);

  return router;
}

module.exports = createNotificationRoutes;
