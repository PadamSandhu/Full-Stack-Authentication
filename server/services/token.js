'use strict';

const jwt = require('jsonwebtoken');

function createTokenService({ jwtSecret, jwtExpiresIn = '1h', jwtIssuer = 'full-stack-auth' }) {
  if (typeof jwtSecret !== 'string' || jwtSecret.length === 0) {
    throw new Error('jwtSecret is required to initialize token service');
  }

  return {
    issueToken(user) {
      const userId = user && (user.id || user._id);
      if (!userId || !user.email) {
        throw new Error('Cannot issue token without user id and email');
      }

      const token = jwt.sign(
        {
          sub: String(userId),
          email: user.email
        },
        jwtSecret,
        {
          algorithm: 'HS256',
          expiresIn: jwtExpiresIn,
          issuer: jwtIssuer
        }
      );

      const decoded = jwt.decode(token);
      const expiresIn =
        decoded && typeof decoded.exp === 'number' && typeof decoded.iat === 'number'
          ? decoded.exp - decoded.iat
          : undefined;

      return {
        token,
        expiresIn
      };
    },

    verifyToken(token) {
      return jwt.verify(token, jwtSecret, {
        algorithms: ['HS256'],
        issuer: jwtIssuer
      });
    }
  };
}

module.exports = {
  createTokenService
};
