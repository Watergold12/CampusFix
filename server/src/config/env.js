const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config();

function positiveInteger(value, name) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return parsed;
}

function loadConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const port = positiveInteger(env.PORT || '5000', 'PORT');
  const mongoUri = env.MONGODB_URI;
  const jwtSecret = env.JWT_SECRET;
  const clientOrigin = env.CLIENT_ORIGIN || 'http://localhost:5173';

  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    throw new Error('NODE_ENV must be development, test, or production');
  }

  if (!mongoUri || !/^mongodb(?:\+srv)?:\/\//.test(mongoUri)) {
    throw new Error('MONGODB_URI must be a MongoDB connection URI');
  }

  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters');
  }

  let parsedOrigin;
  try {
    parsedOrigin = new URL(clientOrigin);
  } catch {
    throw new Error('CLIENT_ORIGIN must be a valid origin URL');
  }
  if (!['http:', 'https:'].includes(parsedOrigin.protocol) || parsedOrigin.origin !== clientOrigin) {
    throw new Error('CLIENT_ORIGIN must be an HTTP(S) origin without a path');
  }

  return Object.freeze({
    nodeEnv,
    port,
    mongoUri,
    jwtSecret,
    jwtExpiresIn: env.JWT_EXPIRES_IN || '1d',
    clientOrigin,
    uploadDir: env.UPLOAD_DIR || path.resolve(process.cwd(), 'uploads'),
    maxUploadBytes: positiveInteger(env.MAX_UPLOAD_BYTES || `${5 * 1024 * 1024}`, 'MAX_UPLOAD_BYTES'),
    maxFilesPerRequest: positiveInteger(env.MAX_FILES_PER_REQUEST || '5', 'MAX_FILES_PER_REQUEST'),
  });
}

module.exports = { loadConfig };
