'use strict';

function registerRoutes(app, { authController, requireSignin, requireAuth }) {
  app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/', requireAuth, (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.status(200).json({
      authenticated: true,
      user: req.user.toPublicProfile()
    });
  });

  app.get('/me', requireAuth, authController.currentUser);
  app.post('/signin', requireSignin, authController.signin);
  app.post('/signup', authController.signup);
}

module.exports = registerRoutes;
