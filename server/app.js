'use strict';

const cors = require('cors');
const express = require('express');
const morgan = require('morgan');
const { loadConfig } = require('./config');
const { createAuthController } = require('./controllers/authentication');
const { createMongooseUserRepository } = require('./repositories/userRepository');
const registerRoutes = require('./router');
const { configurePassport } = require('./services/passport');
const { createTokenService } = require('./services/token');

function createApp(options = {}) {
  const config = options.config || loadConfig();
  const userRepository = options.userRepository || createMongooseUserRepository();
  const tokenService = createTokenService(config);
  const { passportInstance, requireSignin, requireAuth } = configurePassport({
    userRepository,
    config
  });
  const authController = createAuthController({ userRepository, tokenService });

  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('X-XSS-Protection', '1; mode=block');
    next();
  });

  if (config.nodeEnv !== 'test') {
    app.use(morgan('combined'));
  }

  app.use(
    cors({
      origin: config.corsOrigin,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization']
    })
  );

  app.use(express.json({ limit: '16kb' }));
  app.use(passportInstance.initialize());

  registerRoutes(app, { authController, requireSignin, requireAuth });

  app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });

  app.use((err, req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Malformed JSON request body' });
    }
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = {
  createApp
};
