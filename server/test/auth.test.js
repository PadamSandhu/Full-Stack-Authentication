'use strict';

const assert = require('assert');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { createApp } = require('../app');
const { loadConfig } = require('../config');
const { User, hashPassword, verifyPassword } = require('../models/user');
const { createMemoryUserRepository } = require('../repositories/userRepository');

function buildTestEnvironment(overrides = {}) {
  const config = loadConfig(
    Object.assign(
      {
        NODE_ENV: 'test',
        PORT: '3090',
        JWT_SECRET: 'test-secret-key-with-at-least-32-characters',
        JWT_EXPIRES_IN: '3600',
        JWT_ISSUER: 'full-stack-auth',
        BCRYPT_ROUNDS: '4',
        CORS_ORIGIN: 'http://localhost:3000'
      },
      overrides
    )
  );
  const userRepository = createMemoryUserRepository({ bcryptRounds: config.bcryptRounds });
  const app = createApp({ config, userRepository });
  return { app, config, userRepository };
}

describe('Server configuration and password primitives', () => {
  it('enforces a strong JWT_SECRET in production', () => {
    assert.throws(
      () => loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'too-short' }),
      /at least 32 characters/
    );

    const prodConfig = loadConfig({
      NODE_ENV: 'production',
      JWT_SECRET: '0123456789abcdef0123456789abcdef',
      PORT: '4000',
      CORS_ORIGIN: 'https://app.example.com, https://admin.example.com'
    });
    assert.strictEqual(prodConfig.port, 4000);
    assert.deepStrictEqual(prodConfig.corsOrigin, [
      'https://app.example.com',
      'https://admin.example.com'
    ]);
  });

  it('rejects invalid PORT and BCRYPT_ROUNDS values', () => {
    assert.throws(() => loadConfig({ PORT: '70000' }), /PORT/);
    assert.throws(() => loadConfig({ BCRYPT_ROUNDS: '2' }), /BCRYPT_ROUNDS/);
  });

  it('hashes passwords with bcrypt and rejects passwords over 72 UTF-8 bytes', async () => {
    const hash = await hashPassword('CorrectHorseBattery9!', 4);
    assert.ok(hash.startsWith('$2'));
    assert.strictEqual(await verifyPassword('CorrectHorseBattery9!', hash), true);
    assert.strictEqual(await verifyPassword('WrongPassword123!', hash), false);
    assert.strictEqual(await verifyPassword('', hash), false);

    const oversized = 'a'.repeat(73);
    await assert.rejects(() => hashPassword(oversized, 4), /72 bytes/);
    assert.strictEqual(await verifyPassword(oversized, hash), false);
  });

  it('exposes only id and email from Mongoose User.toPublicProfile', () => {
    const doc = new User({
      email: 'Dev@Example.com',
      password: 'hashed-value'
    });
    const profile = doc.toPublicProfile();
    assert.strictEqual(profile.email, 'dev@example.com');
    assert.ok(profile.id);
    assert.strictEqual(Object.prototype.hasOwnProperty.call(profile, 'password'), false);
  });
});

describe('Authentication HTTP API', () => {
  it('responds on GET /health with status ok and hardening headers', async () => {
    const { app } = buildTestEnvironment();
    const res = await request(app).get('/health').expect(200);

    assert.deepStrictEqual(res.body, { status: 'ok' });
    assert.strictEqual(res.headers['x-content-type-options'], 'nosniff');
    assert.strictEqual(res.headers['x-frame-options'], 'DENY');
    assert.strictEqual(res.headers['x-powered-by'], undefined);
  });

  it('handles unknown routes with 404 and malformed JSON bodies with 400', async () => {
    const { app } = buildTestEnvironment();

    const notFound = await request(app).get('/nonexistent').expect(404);
    assert.strictEqual(notFound.body.error, 'Route not found');

    const badJson = await request(app)
      .post('/signup')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken"')
      .expect(400);
    assert.strictEqual(badJson.body.error, 'Malformed JSON request body');
  });

  it('registers a new user, normalizes email, hashes stored password, and returns JWT', async () => {
    const { app, userRepository } = buildTestEnvironment();

    const res = await request(app)
      .post('/signup')
      .send({ email: '  Alice@Example.com ', password: 'StrongPassword123' })
      .expect(201);

    assert.ok(typeof res.body.token === 'string' && res.body.token.length > 20);
    assert.strictEqual(res.body.expiresIn, 3600);
    assert.strictEqual(res.body.user.email, 'alice@example.com');
    assert.strictEqual(res.body.user.password, undefined);
    assert.strictEqual(res.headers['cache-control'], 'no-store');

    const stored = await userRepository.findByEmail('alice@example.com');
    assert.ok(stored);
    assert.notStrictEqual(stored.password, 'StrongPassword123');
    assert.strictEqual(await stored.comparePassword('StrongPassword123'), true);
  });

  it('rejects duplicate email registration regardless of case', async () => {
    const { app } = buildTestEnvironment();

    await request(app)
      .post('/signup')
      .send({ email: 'bob@example.com', password: 'StrongPassword123' })
      .expect(201);

    const dup = await request(app)
      .post('/signup')
      .send({ email: 'BOB@EXAMPLE.COM', password: 'AnotherPassword123' })
      .expect(422);

    assert.strictEqual(dup.body.error, 'Email is already in use');
  });

  it('validates signup payload fields, email syntax, and password bounds', async () => {
    const { app } = buildTestEnvironment();

    await request(app).post('/signup').send({}).expect(422);
    await request(app)
      .post('/signup')
      .send({ email: 'not-an-email', password: 'StrongPassword123' })
      .expect(422);
    await request(app)
      .post('/signup')
      .send({ email: 'valid@example.com', password: 'short' })
      .expect(422);
    await request(app)
      .post('/signup')
      .send({ email: 'valid@example.com', password: 'x'.repeat(73) })
      .expect(422);
  });

  it('authenticates existing users on POST /signin and rejects invalid credentials', async () => {
    const { app } = buildTestEnvironment();

    await request(app)
      .post('/signup')
      .send({ email: 'carol@example.com', password: 'CarolPassword99' })
      .expect(201);

    const ok = await request(app)
      .post('/signin')
      .send({ email: 'CAROL@example.com', password: 'CarolPassword99' })
      .expect(200);
    assert.ok(ok.body.token);
    assert.strictEqual(ok.body.user.email, 'carol@example.com');

    const wrongPass = await request(app)
      .post('/signin')
      .send({ email: 'carol@example.com', password: 'WrongPassword00' })
      .expect(401);
    assert.strictEqual(wrongPass.body.error, 'Invalid email or password');

    const unknownUser = await request(app)
      .post('/signin')
      .send({ email: 'nobody@example.com', password: 'CarolPassword99' })
      .expect(401);
    assert.strictEqual(unknownUser.body.error, 'Invalid email or password');

    await request(app).post('/signin').send({ email: '', password: '' }).expect(422);
  });

  it('protects GET /me and GET / with Bearer and raw token support', async () => {
    const { app } = buildTestEnvironment();

    const signup = await request(app)
      .post('/signup')
      .send({ email: 'dave@example.com', password: 'DavePassword123' })
      .expect(201);

    const meRes = await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${signup.body.token}`)
      .expect(200);
    assert.strictEqual(meRes.body.user.email, 'dave@example.com');

    const rootRes = await request(app)
      .get('/')
      .set('Authorization', signup.body.token)
      .expect(200);
    assert.strictEqual(rootRes.body.authenticated, true);
    assert.strictEqual(rootRes.body.user.email, 'dave@example.com');
  });

  it('rejects missing, tampered, alg:none, wrong-issuer, orphaned, and expired tokens', async () => {
    const { app, config, userRepository } = buildTestEnvironment();

    const user = await userRepository.createUser({
      email: 'eve@example.com',
      password: 'EvePassword123!'
    });

    const missing = await request(app).get('/me').expect(401);
    assert.strictEqual(missing.body.error, 'Authentication token is required');

    const wrongSecretToken = jwt.sign(
      { sub: user.id, email: user.email },
      'different-secret-that-does-not-match-server',
      { algorithm: 'HS256', expiresIn: '1h', issuer: config.jwtIssuer }
    );
    await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${wrongSecretToken}`)
      .expect(401);

    const unsignedHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString(
      'base64'
    );
    const unsignedPayload = Buffer.from(
      JSON.stringify({
        sub: user.id,
        iss: config.jwtIssuer,
        exp: Math.floor(Date.now() / 1000) + 3600
      })
    ).toString('base64');
    await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${unsignedHeader}.${unsignedPayload}.`)
      .expect(401);

    const wrongIssuerToken = jwt.sign({ sub: user.id, email: user.email }, config.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: '1h',
      issuer: 'untrusted-issuer'
    });
    await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${wrongIssuerToken}`)
      .expect(401);

    const orphanedToken = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', email: 'ghost@example.com' },
      config.jwtSecret,
      { algorithm: 'HS256', expiresIn: '1h', issuer: config.jwtIssuer }
    );
    await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${orphanedToken}`)
      .expect(401);

    const expiredToken = jwt.sign(
      {
        sub: user.id,
        email: user.email,
        iat: Math.floor(Date.now() / 1000) - 120,
        exp: Math.floor(Date.now() / 1000) - 60
      },
      config.jwtSecret,
      { algorithm: 'HS256', issuer: config.jwtIssuer }
    );
    const expiredRes = await request(app)
      .get('/me')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);
    assert.strictEqual(expiredRes.body.error, 'Authentication token has expired');
  });
});
