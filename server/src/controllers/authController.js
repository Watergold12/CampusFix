const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

function createAuthController(config) {
  function issueToken(user) {
    return jwt.sign(
      { sub: user.id },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn, algorithm: 'HS256' },
    );
  }

  function publicUser(user) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }

  return {
    register: async (req, res) => {
      const user = new User({
        name: req.body.name,
        email: req.body.email,
        passwordHash: req.body.password,
        role: 'student',
      });
      await user.save();

      return res.status(201).json({
        data: {
          user: publicUser(user),
          token: issueToken(user),
        },
      });
    },

    login: async (req, res, next) => {
      const user = await User.findOne({ email: req.body.email }).select('+passwordHash');
      if (!user || !(await user.verifyPassword(req.body.password))) {
        return next(new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect'));
      }

      return res.status(200).json({
        data: {
          user: publicUser(user),
          token: issueToken(user),
        },
      });
    },

    me: (req, res) => res.status(200).json({ data: { user: req.user } }),
  };
}

module.exports = createAuthController;
