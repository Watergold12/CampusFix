const MaintenanceRequest = require('../models/MaintenanceRequest');
const ApiError = require('../utils/ApiError');
const { createImageStorage } = require('../utils/imageStorage');

function createAttachmentController(config) {
  const storage = createImageStorage(config);

  return {
    add: async (req, res, next) => {
      const maintenanceRequest = await MaintenanceRequest.findOne({
        _id: req.params.id,
        requester: req.user.id,
        status: 'submitted',
      });
      if (!maintenanceRequest) {
        return next(new ApiError(404, 'REQUEST_NOT_FOUND', 'Maintenance request not found'));
      }
      if (!req.files?.length) {
        return next(new ApiError(400, 'IMAGE_REQUIRED', 'At least one image file is required'));
      }
      if (maintenanceRequest.attachments.length + req.files.length > config.maxFilesPerRequest) {
        return next(new ApiError(413, 'LIMIT_FILE_COUNT', 'Request attachment limit exceeded'));
      }

      const attachments = [];
      try {
        for (const file of req.files) {
          attachments.push(await storage.save(file));
        }
        maintenanceRequest.attachments.push(...attachments);
        await maintenanceRequest.save();
      } catch (error) {
        await Promise.allSettled(attachments.map(({ storageKey }) => storage.remove(storageKey)));
        return next(error);
      }

      const savedAttachments = maintenanceRequest.attachments.slice(-attachments.length);
      return res.status(201).json({
        data: {
          attachments: savedAttachments.map((attachment) => ({
            id: attachment.id,
            originalName: attachment.originalName,
            mimeType: attachment.mimeType,
            size: attachment.size,
          })),
        },
      });
    },

    get: async (req, res, next) => {
      const filter = { _id: req.params.id, 'attachments._id': req.params.attachmentId };
      if (req.user.role !== 'administrator') {
        filter.requester = req.user.id;
      }
      const maintenanceRequest = await MaintenanceRequest.findOne(filter);
      if (!maintenanceRequest) {
        return next(new ApiError(404, 'ATTACHMENT_NOT_FOUND', 'Attachment not found'));
      }

      const attachment = maintenanceRequest.attachments.id(req.params.attachmentId);
      if (!attachment) {
        return next(new ApiError(404, 'ATTACHMENT_NOT_FOUND', 'Attachment not found'));
      }
      const content = await storage.open(attachment.storageKey);

      res.set('Content-Type', attachment.mimeType);
      res.set('Content-Length', String(content.length));
      res.set('Content-Disposition', 'inline');
      res.set('X-Content-Type-Options', 'nosniff');
      return res.status(200).send(content);
    },
  };
}

module.exports = createAttachmentController;
