'use strict';

const mongoose = require('mongoose');
const { createApp } = require('./app');
const { loadConfig } = require('./config');
const {
  createMemoryUserRepository,
  createMongooseUserRepository
} = require('./repositories/userRepository');

async function startServer() {
  const config = loadConfig();
  let userRepository;

  if (config.mongoUri === 'memory') {
    userRepository = createMemoryUserRepository({ bcryptRounds: config.bcryptRounds });
  } else {
    await mongoose.connect(config.mongoUri, { useNewUrlParser: true });
    userRepository = createMongooseUserRepository();
  }

  const app = createApp({ config, userRepository });
  const server = app.listen(config.port, () => {
    process.stdout.write(`Auth server listening on port ${config.port}\n`);
  });

  const shutdown = () => {
    server.close(() => {
      if (mongoose.connection.readyState !== 0) {
        mongoose.connection.close(false, () => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    process.stderr.write(`Failed to start server: ${err.message}\n`);
    process.exit(1);
  });
}

module.exports = {
  startServer
};
