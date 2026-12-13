const http = require('node:http');
const mongoose = require('mongoose');
const createApp = require('./app');
const connectDatabase = require('./config/database');
const { loadConfig } = require('./config/env');

async function start() {
  const config = loadConfig();
  await connectDatabase(config.mongoUri);

  const server = http.createServer(createApp(config));
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, resolve);
  });

  const shutdown = () => {
    server.close(async (error) => {
      if (error) {
        console.error('HTTP server shutdown failed:', error);
        process.exitCode = 1;
      }
      await mongoose.disconnect();
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  return server;
}

if (require.main === module) {
  start().catch((error) => {
    console.error('Server startup failed:', error.message);
    process.exitCode = 1;
  });
}

module.exports = start;