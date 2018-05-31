'use strict';

const crypto = require('crypto');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '.env') });

const EPHEMERAL_DEV_SECRET = crypto.randomBytes(32).toString('hex');

function parsePort(rawPort) {
  if (rawPort === undefined || rawPort === '') {
    return 3090;
  }
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  return port;
}

function parseBcryptRounds(rawRounds) {
  if (rawRounds === undefined || rawRounds === '') {
    return 10;
  }
  const rounds = Number(rawRounds);
  if (!Number.isInteger(rounds) || rounds < 4 || rounds > 15) {
    throw new Error('BCRYPT_ROUNDS must be an integer between 4 and 15');
  }
  return rounds;
}

function parseExpiresIn(rawValue) {
  if (rawValue === undefined || String(rawValue).trim() === '') {
    return '1h';
  }
  const trimmed = String(rawValue).trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (seconds <= 0) {
      throw new Error('JWT_EXPIRES_IN must be positive');
    }
    return seconds;
  }
  return trimmed;
}

function parseCorsOrigin(rawOrigin) {
  if (rawOrigin === undefined || String(rawOrigin).trim() === '') {
    return 'http://localhost:3000';
  }
  const trimmed = String(rawOrigin).trim();
  if (trimmed === '*') {
    return true;
  }
  const origins = trimmed
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  return origins.length === 1 ? origins[0] : origins;
}

function loadConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const configuredSecret = typeof env.JWT_SECRET === 'string' ? env.JWT_SECRET.trim() : '';

  if (nodeEnv === 'production' && configuredSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }

  return {
    nodeEnv,
    port: parsePort(env.PORT),
    mongoUri: env.MONGODB_URI || 'mongodb://localhost:27017/auth',
    jwtSecret: configuredSecret || EPHEMERAL_DEV_SECRET,
    jwtExpiresIn: parseExpiresIn(env.JWT_EXPIRES_IN),
    jwtIssuer: (typeof env.JWT_ISSUER === 'string' && env.JWT_ISSUER.trim()) || 'full-stack-auth',
    bcryptRounds: parseBcryptRounds(env.BCRYPT_ROUNDS),
    corsOrigin: parseCorsOrigin(env.CORS_ORIGIN)
  };
}

module.exports = {
  loadConfig,
  parsePort,
  parseBcryptRounds,
  parseExpiresIn,
  parseCorsOrigin
};
