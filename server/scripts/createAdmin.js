const mongoose = require('mongoose');
const connectDatabase = require('../src/config/database');
const User = require('../src/models/User');

function readAdminCredentials(env = process.env) {
  const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = env;
  const email = ADMIN_EMAIL?.trim();
  if (!MONGODB_URI || !/^mongodb(?:\+srv)?:\/\//.test(MONGODB_URI)) {
    throw new Error('MONGODB_URI must be set to a valid MongoDB URI');
  }
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address (maximum 254 characters)');
  }
  if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 10 || ADMIN_PASSWORD.length > 128) {
    throw new Error('ADMIN_PASSWORD must be between 10 and 128 characters');
  }
  return {
    mongoUri: MONGODB_URI,
    email: email.toLowerCase(),
    password: ADMIN_PASSWORD,
  };
}

async function createAdmin({ credentials, UserModel = User, connect = connectDatabase, disconnect = () => mongoose.disconnect() }) {
  const existing = await UserModel.findOne({ email: credentials.email }).select('role');
  if (existing) {
    if (existing.role !== 'administrator') {
      const error = new Error('The configured email already belongs to a non-administrator account; no changes were made');
      error.code = 'ADMIN_EMAIL_NON_ADMIN';
      throw error;
    }
    return 'Administrator already exists; no changes made.';
  }

  const administrator = new UserModel({
    name: 'Campus Administrator',
    email: credentials.email,
    passwordHash: credentials.password,
    role: 'administrator',
  });
  await administrator.save();
  return 'Administrator account created.';
}

async function run({ env = process.env, UserModel = User, connect = connectDatabase, disconnect = () => mongoose.disconnect(), logger = console } = {}) {
  let connectionAttempted = false;
  try {
    const credentials = readAdminCredentials(env);
    connectionAttempted = true;
    await connect(credentials.mongoUri);
    const outcome = await createAdmin({ credentials, UserModel, connect, disconnect });
    logger.log(outcome);
  } catch (error) {
    if (error.code === 'ADMIN_EMAIL_NON_ADMIN') {
      logger.error(error.message);
    } else {
      logger.error('Administrator provisioning failed. Check the required environment variables and database connection.');
    }
    process.exitCode = 1;
  } finally {
    if (connectionAttempted) {
      try {
        await disconnect();
      } catch {
        logger.error('Administrator provisioning failed while closing the database connection.');
        process.exitCode = 1;
      }
    }
  }
}

if (require.main === module) {
  require('dotenv').config();
  run();
}

module.exports = { createAdmin, readAdminCredentials, run };
