const express = require('express');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validateRequest = require('../middleware/validateRequest');
const requestController = require('../controllers/requestController');
const commentController = require('../controllers/commentController');
const createAttachmentController = require('../controllers/attachmentController');
const createImageUpload = require('../middleware/upload');
const { createCommentValidators, listCommentValidators } = require('../validators/commentValidators');
const {
  createRequestValidators,
  attachmentIdValidator,
  listRequestValidators,
  requestIdValidator,
  updateRequestValidators,
  allowOnlyFields,
} = require('../validators/requestValidators');

function createRequestRoutes(config) {
  const router = express.Router();
  const attachmentController = createAttachmentController(config);
  const imageUpload = createImageUpload(config);
  router.use(authenticate(config), authorize('student'));

  router.post('/', createRequestValidators, validateRequest, requestController.create);
  router.get('/', listRequestValidators, validateRequest, requestController.listMine);
  router.get('/:id/comments', listCommentValidators, validateRequest, commentController.list);
  router.post('/:id/comments', createCommentValidators, validateRequest, commentController.create);
  router.post(
    '/:id/attachments',
    requestIdValidator,
    validateRequest,
    allowOnlyFields('query', []),
    imageUpload,
    attachmentController.add,
  );
  router.get(
    '/:id/attachments/:attachmentId',
    requestIdValidator,
    attachmentIdValidator,
    validateRequest,
    attachmentController.get,
  );
  router.get('/:id', requestIdValidator, validateRequest, requestController.getMine);
  router.patch('/:id', updateRequestValidators, validateRequest, requestController.updateMine);

  return router;
}

module.exports = createRequestRoutes;
