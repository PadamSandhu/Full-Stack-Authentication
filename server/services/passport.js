'use strict';

const passport = require('passport');
const { Strategy: JwtStrategy } = require('passport-jwt');
const LocalStrategy = require('passport-local');
const { normalizeEmail, validateSigninInput } = require('../utils/validation');

function extractTokenFromRequest(req) {
  const header = req && req.headers && req.headers.authorization;
  if (typeof header !== 'string') {
    return null;
  }

  const trimmed = header.trim();
  if (!trimmed) {
    return null;
  }

  if (/^Bearer\s+/i.test(trimmed)) {
    const bearerToken = trimmed.replace(/^Bearer\s+/i, '').trim();
    return bearerToken && !/\s/.test(bearerToken) ? bearerToken : null;
  }

  return /\s/.test(trimmed) ? null : trimmed;
}

function configurePassport({ userRepository, config }) {
  const passportInstance = new passport.Passport();

  const localStrategy = new LocalStrategy(
    {
      usernameField: 'email',
      passwordField: 'password',
      session: false
    },
    (email, password, done) => {
      const normalized = normalizeEmail(email);
      userRepository
        .findByEmail(normalized)
        .then((user) => {
          if (!user) {
            return done(null, false);
          }
          return user.comparePassword(password).then((isMatch) => {
            if (!isMatch) {
              return done(null, false);
            }
            return done(null, user);
          });
        })
        .catch((err) => done(err));
    }
  );

  const jwtStrategy = new JwtStrategy(
    {
      jwtFromRequest: extractTokenFromRequest,
      secretOrKey: config.jwtSecret,
      issuer: config.jwtIssuer,
      algorithms: ['HS256'],
      ignoreExpiration: false
    },
    (payload, done) => {
      if (!payload || typeof payload.sub !== 'string' || !payload.sub) {
        return done(null, false);
      }
      return userRepository
        .findById(payload.sub)
        .then((user) => done(null, user || false))
        .catch((err) => done(err, false));
    }
  );

  passportInstance.use(localStrategy);
  passportInstance.use(jwtStrategy);

  function requireSignin(req, res, next) {
    const validation = validateSigninInput(req.body);
    if (!validation.valid) {
      return res.status(422).json({ error: validation.error });
    }

    return passportInstance.authenticate('local', { session: false }, (err, user) => {
      if (err) {
        return next(err);
      }
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      req.user = user;
      return next();
    })(req, res, next);
  }

  function requireAuth(req, res, next) {
    const rawToken = extractTokenFromRequest(req);
    if (!rawToken) {
      return res.status(401).json({ error: 'Authentication token is required' });
    }

    return passportInstance.authenticate('jwt', { session: false }, (err, user, info) => {
      if (err) {
        return next(err);
      }
      if (info && info.name === 'TokenExpiredError') {
        return res.status(401).json({ error: 'Authentication token has expired' });
      }
      if (!user) {
        return res.status(401).json({ error: 'Invalid authentication token' });
      }
      req.user = user;
      return next();
    })(req, res, next);
  }

  return {
    passportInstance,
    requireSignin,
    requireAuth
  };
}

module.exports = {
  configurePassport,
  extractTokenFromRequest
};
