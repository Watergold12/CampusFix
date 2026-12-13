const multer = require('multer');
const ApiError = require('../utils/ApiError');

function createImageUpload({ maxUploadBytes, maxFilesPerRequest }) {
  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxUploadBytes,
      files: maxFilesPerRequest,
      fields: 0,
      parts: maxFilesPerRequest,
    },
    fileFilter(req, file, callback) {
      if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.mimetype)) {
        return callback(new ApiError(400, 'INVALID_IMAGE', 'Only JPEG, PNG, GIF, and WebP images are allowed'));
      }
      return callback(null, true);
    },
  }).array('images', maxFilesPerRequest);
}

module.exports = createImageUpload;
