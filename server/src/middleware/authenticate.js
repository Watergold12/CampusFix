const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

function authenticate({ jwtSecret }) {
  return async (req, res, next) => {
    const authorization = req.get('authorization');
    const match = authorization && authorization.match(/^Bearer ([^\s]+)$/i);
    if (!match) {
      return next(new ApiError(401, 'AUTHENTICATION_REQUIRED', 'A bearer token is required'));
    }

    let payload;
    try {
      payload = jwt.verify(match[1], jwtSecret);
    } catch (error) {
      const message = error.name === 'TokenExpiredError' ? 'Authentication token has expired' : 'Authentication token is invalid';
      return next(new ApiError(401, 'INVALID_TOKEN', message));
    }

    if (!payload || typeof payload.sub !== 'string') {
      return next(new ApiError(401, 'INVALID_TOKEN', 'Authentication token is invalid'));
    }

    try {
      const user = await User.findById(payload.sub).select('name email role');
      if (!user) {
        return next(new ApiError(401, 'INVALID_TOKEN', 'Authentication token is no longer valid'));
      }

      req.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      };
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = authenticate;
