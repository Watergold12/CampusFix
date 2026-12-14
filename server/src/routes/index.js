const express = require('express');
const createAuthRoutes = require('./authRoutes');
const createRequestRoutes = require('./requestRoutes');
const createAdminRoutes = require('./adminRoutes');
const createNotificationRoutes = require('./notificationRoutes');

function createApiRoutes(config) {
  const router = express.Router();

  router.get('/health', (req, res) => {
    res.status(200).json({ data: { status: 'ok' } });
  });
  router.use('/auth', createAuthRoutes(config));
  router.use('/requests', createRequestRoutes(config));
  router.use('/admin', createAdminRoutes(config));
  router.use('/notifications', createNotificationRoutes(config));

  return router;
}

module.exports = createApiRoutes;
