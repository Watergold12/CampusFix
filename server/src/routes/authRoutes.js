const express = require('express');
const createAuthController = require('../controllers/authController');
const authenticate = require('../middleware/authenticate');
const createAuthRateLimit = require('../middleware/authRateLimit');
const validateRequest = require('../middleware/validateRequest');
const { loginValidators, registerValidators } = require('../validators/authValidators');

function createAuthRoutes(config) {
  const router = express.Router();
  const controller = createAuthController(config);
  const authRateLimit = createAuthRateLimit();

  router.post('/register', authRateLimit, registerValidators, validateRequest, controller.register);
  router.post('/login', authRateLimit, loginValidators, validateRequest, controller.login);
  router.get('/me', authenticate(config), controller.me);

  return router;
}

module.exports = createAuthRoutes;
