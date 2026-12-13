const cors = require('cors');
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const errorHandler = require('./middleware/errorHandler');
const apiRoutes = require('./routes');

function createApp(config) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: '1mb' }));

  if (config.nodeEnv !== 'test') {
    app.use(morgan('combined'));
  }

  app.use('/api/v1', apiRoutes(config));
  app.use((req, res, next) => {
    const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
    error.status = 404;
    error.code = 'NOT_FOUND';
    next(error);
  });
  app.use(errorHandler({ nodeEnv: config.nodeEnv }));

  return app;
}

module.exports = createApp;