const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const ApiError = require('./ApiError');

const imageTypes = {
  jpeg: { mimeType: 'image/jpeg', extension: '.jpg' },
  png: { mimeType: 'image/png', extension: '.png' },
  gif: { mimeType: 'image/gif', extension: '.gif' },
  webp: { mimeType: 'image/webp', extension: '.webp' },
};

function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }
  if (
    buffer.length >= 8
    && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'png';
  }
  if (
    buffer.length >= 6
    && (buffer.subarray(0, 6).toString('ascii') === 'GIF87a'
      || buffer.subarray(0, 6).toString('ascii') === 'GIF89a')
  ) {
    return 'gif';
  }
  if (
    buffer.length >= 12
    && buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function createImageStorage({ uploadDir, maxUploadBytes }) {
  async function save(file) {
    if (!file || !Buffer.isBuffer(file.buffer)) {
      throw new ApiError(400, 'INVALID_IMAGE', 'A valid image file is required');
    }

    const detectedType = detectImageType(file.buffer);
    if (!detectedType) {
      throw new ApiError(400, 'INVALID_IMAGE', 'Only JPEG, PNG, GIF, and WebP images are allowed');
    }
    if (file.size !== file.buffer.length || file.size > maxUploadBytes) {
      throw new ApiError(413, 'FILE_TOO_LARGE', 'Image exceeds the configured size limit');
    }

    const storageKey = `${randomUUID()}${imageTypes[detectedType].extension}`;
    const filePath = path.join(uploadDir, storageKey);
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(filePath, file.buffer, { flag: 'wx', mode: 0o600 });

    return {
      storageKey,
      originalName: path.basename(file.originalname || 'image').slice(0, 255),
      mimeType: imageTypes[detectedType].mimeType,
      size: file.size,
    };
  }

  async function remove(storageKey) {
    if (!/^[0-9a-f-]{36}\.(jpg|png|gif|webp)$/.test(storageKey)) {
      throw new ApiError(400, 'INVALID_ATTACHMENT', 'Attachment identifier is invalid');
    }
    await fs.unlink(path.join(uploadDir, storageKey));
  }

  async function open(storageKey) {
    if (!/^[0-9a-f-]{36}\.(jpg|png|gif|webp)$/.test(storageKey)) {
      throw new ApiError(400, 'INVALID_ATTACHMENT', 'Attachment identifier is invalid');
    }
    return fs.readFile(path.join(uploadDir, storageKey));
  }

  return { open, remove, save };
}

module.exports = { createImageStorage, detectImageType };
