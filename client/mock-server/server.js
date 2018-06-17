'use strict';

const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PBKDF2_ITERATIONS = 1000;
const PBKDF2_KEYLEN = 32;

function toBase64Url(bufferOrString) {
  const buf = Buffer.isBuffer(bufferOrString)
    ? bufferOrString
    : Buffer.from(String(bufferOrString), 'utf8');
  return buf
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function fromBase64Url(segment) {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signMockJwt(payload, secret) {
  const headerSegment = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadSegment = toBase64Url(JSON.stringify(payload));
  const signingInput = `${headerSegment}.${payloadSegment}`;
  const signature = toBase64Url(
    crypto.createHmac('sha256', secret).update(signingInput).digest()
  );
  return `${signingInput}.${signature}`;
}

function verifyMockJwt(token, secret, issuer) {
  if (typeof token !== 'string') {
    return { valid: false, reason: 'invalid' };
  }
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return { valid: false, reason: 'invalid' };
  }
  const expectedSig = toBase64Url(
    crypto.createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest()
  );
  const actualBuf = Buffer.from(parts[2], 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    actualBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(actualBuf, expectedBuf)
  ) {
    return { valid: false, reason: 'invalid' };
  }

  try {
    const header = JSON.parse(fromBase64Url(parts[0]));
    const payload = JSON.parse(fromBase64Url(parts[1]));
    if (!header || header.alg !== 'HS256' || !payload || payload.iss !== issuer) {
      return { valid: false, reason: 'invalid' };
    }
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) {
      return { valid: false, reason: 'expired' };
    }
    return { valid: true, payload };
  } catch (_err) {
    return { valid: false, reason: 'invalid' };
  }
}

function deriveDigest(password, salt) {
  return crypto
    .pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, 'sha256')
    .toString('hex');
}

function verifyPasswordDigest(candidate, salt, expectedHex) {
  if (
    typeof candidate !== 'string' ||
    candidate.length === 0 ||
    Buffer.byteLength(candidate, 'utf8') > 72
  ) {
    return false;
  }
  const actualBuf = Buffer.from(deriveDigest(candidate, salt), 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  return (
    actualBuf.length === expectedBuf.length && crypto.timingSafeEqual(actualBuf, expectedBuf)
  );
}

function loadSeedUsers(seedFilePath) {
  const resolved = seedFilePath || path.resolve(__dirname, 'db.json');
  if (!fs.existsSync(resolved)) {
    return [];
  }
  const parsed = JSON.parse(fs.readFileSync(resolved, 'utf8'));
  return Array.isArray(parsed.users) ? parsed.users : [];
}

function extractAuthToken(req) {
  const header = req.headers && req.headers.authorization;
  if (typeof header !== 'string' || !header.trim()) {
    return null;
  }
  const trimmed = header.trim();
  if (/^Bearer\s+/i.test(trimmed)) {
    const token = trimmed.replace(/^Bearer\s+/i, '').trim();
    return token && !/\s/.test(token) ? token : null;
  }
  return /\s/.test(trimmed) ? null : trimmed;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk.toString('utf8');
      if (Buffer.byteLength(raw, 'utf8') > 16384) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        return resolve({});
      }
      try {
        return resolve(JSON.parse(raw));
      } catch (_err) {
        return reject(new Error('MALFORMED_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(body);
}

function createMockAuthServer(options = {}) {
  const secret = options.jwtSecret || crypto.randomBytes(32).toString('hex');
  const issuer = options.jwtIssuer || 'full-stack-auth';
  const tokenTtlSeconds =
    typeof options.tokenTtlSeconds === 'number' ? options.tokenTtlSeconds : 3600;
  const seedUsers = options.seedUsers || loadSeedUsers(options.seedFilePath);

  const usersById = new Map();
  const usersByEmail = new Map();

  seedUsers.forEach((entry) => {
    const email = String(entry.email).trim().toLowerCase();
    const record = {
      id: String(entry.id),
      email,
      passwordSalt: String(entry.passwordSalt),
      passwordDigest: String(entry.passwordDigest)
    };
    usersById.set(record.id, record);
    usersByEmail.set(record.email, record);
  });

  function issueSessionResponse(userRecord) {
    const iat = Math.floor(Date.now() / 1000);
    const exp = iat + tokenTtlSeconds;
    const token = signMockJwt(
      {
        sub: userRecord.id,
        email: userRecord.email,
        iss: issuer,
        iat,
        exp
      },
      secret
    );
    return {
      token,
      expiresIn: tokenTtlSeconds,
      user: {
        id: userRecord.id,
        email: userRecord.email
      }
    };
  }

  function authenticateRequest(req, res) {
    const token = extractAuthToken(req);
    if (!token) {
      sendJson(res, 401, { error: 'Authentication token is required' });
      return null;
    }
    const verification = verifyMockJwt(token, secret, issuer);
    if (!verification.valid) {
      const errorMessage =
        verification.reason === 'expired'
          ? 'Authentication token has expired'
          : 'Invalid authentication token';
      sendJson(res, 401, { error: errorMessage });
      return null;
    }
    const user = usersById.get(String(verification.payload.sub));
    if (!user) {
      sendJson(res, 401, { error: 'Invalid authentication token' });
      return null;
    }
    return user;
  }

  const server = http.createServer(async (req, res) => {
    const method = req.method || 'GET';
    const pathname = (req.url || '/').split('?')[0];

    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
      });
      return res.end();
    }

    if (method === 'GET' && pathname === '/health') {
      return sendJson(res, 200, { status: 'ok', mode: 'mock' });
    }

    if (method === 'GET' && pathname === '/me') {
      const user = authenticateRequest(req, res);
      if (!user) {
        return undefined;
      }
      return sendJson(res, 200, { user: { id: user.id, email: user.email } });
    }

    if (method === 'GET' && pathname === '/') {
      const user = authenticateRequest(req, res);
      if (!user) {
        return undefined;
      }
      return sendJson(res, 200, {
        authenticated: true,
        user: { id: user.id, email: user.email }
      });
    }

    if (method === 'POST' && (pathname === '/signup' || pathname === '/signin')) {
      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        const status = err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
        return sendJson(res, status, { error: 'Malformed JSON request body' });
      }

      const email =
        body && typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = body && typeof body.password === 'string' ? body.password : '';

      if (!email || !password) {
        return sendJson(res, 422, { error: 'Email and password are required' });
      }
      if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
        return sendJson(res, 422, { error: 'Enter a valid email address' });
      }

      if (pathname === '/signup') {
        if (password.length < 8) {
          return sendJson(res, 422, { error: 'Password must be at least 8 characters' });
        }
        if (Buffer.byteLength(password, 'utf8') > 72) {
          return sendJson(res, 422, { error: 'Password must not exceed 72 bytes' });
        }
        if (usersByEmail.has(email)) {
          return sendJson(res, 422, { error: 'Email is already in use' });
        }
        const salt = crypto.randomBytes(16).toString('hex');
        const userRecord = {
          id: `usr_${crypto.randomBytes(8).toString('hex')}`,
          email,
          passwordSalt: salt,
          passwordDigest: deriveDigest(password, salt)
        };
        usersById.set(userRecord.id, userRecord);
        usersByEmail.set(userRecord.email, userRecord);
        return sendJson(res, 201, issueSessionResponse(userRecord));
      }

      const existing = usersByEmail.get(email);
      if (
        !existing ||
        !verifyPasswordDigest(password, existing.passwordSalt, existing.passwordDigest)
      ) {
        return sendJson(res, 401, { error: 'Invalid email or password' });
      }
      return sendJson(res, 200, issueSessionResponse(existing));
    }

    return sendJson(res, 404, { error: 'Route not found' });
  });

  return server;
}

if (require.main === module) {
  const port = Number(process.env.MOCK_API_PORT || 3090);
  const server = createMockAuthServer();
  server.listen(port, () => {
    process.stdout.write(`Mock auth API listening on http://localhost:${port}\n`);
  });
}

module.exports = {
  createMockAuthServer,
  signMockJwt
};
