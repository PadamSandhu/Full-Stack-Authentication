'use strict';

const { validateSignupInput } = require('../utils/validation');

function createAuthController({ userRepository, tokenService }) {
  return {
    async signup(req, res, next) {
      try {
        const validation = validateSignupInput(req.body);
        if (!validation.valid) {
          return res.status(422).json({ error: validation.error });
        }

        const existingUser = await userRepository.findByEmail(validation.email);
        if (existingUser) {
          return res.status(422).json({ error: 'Email is already in use' });
        }

        const user = await userRepository.createUser({
          email: validation.email,
          password: validation.password
        });

        const { token, expiresIn } = tokenService.issueToken(user);
        res.set('Cache-Control', 'no-store');
        return res.status(201).json({
          token,
          expiresIn,
          user: user.toPublicProfile()
        });
      } catch (err) {
        if (err && err.code === 'DUPLICATE_EMAIL') {
          return res.status(422).json({ error: 'Email is already in use' });
        }
        return next(err);
      }
    },

    signin(req, res, next) {
      try {
        const { token, expiresIn } = tokenService.issueToken(req.user);
        res.set('Cache-Control', 'no-store');
        return res.status(200).json({
          token,
          expiresIn,
          user: req.user.toPublicProfile()
        });
      } catch (err) {
        return next(err);
      }
    },

    currentUser(req, res) {
      res.set('Cache-Control', 'no-store');
      return res.status(200).json({
        user: req.user.toPublicProfile()
      });
    }
  };
}

module.exports = {
  createAuthController
};
