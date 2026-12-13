const express = require('express');
const createAdminController = require('../controllers/adminController');
const createAttachmentController = require('../controllers/attachmentController');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validateRequest = require('../middleware/validateRequest');
const {
  adminListValidators,
  adminUpdateValidators,
  attachmentIdValidator,
  requestIdValidator,
} = require('../validators/requestValidators');

function createAdminRoutes(config) {
  const router = express.Router();
  const attachmentController = createAttachmentController(config);
  router.use(authenticate(config), authorize('administrator'));

  router.get('/requests', adminListValidators, validateRequest, createAdminController.listRequests);
  router.patch('/requests/:id', adminUpdateValidators, validateRequest, createAdminController.updateRequest);
  router.get(
    '/requests/:id/attachments/:attachmentId',
    requestIdValidator,
    attachmentIdValidator,
    validateRequest,
    attachmentController.get,
  );
  router.get('/dashboard/stats', createAdminController.dashboardStats);

  return router;
}

module.exports = createAdminRoutes;
