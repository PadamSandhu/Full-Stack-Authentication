'use strict';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
// Cap UTF-8 password bytes at 72 to prevent bcrypt truncation collisions
const MAX_PASSWORD_BYTES = 72;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizeEmail(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim().toLowerCase();
}

function isValidEmail(email) {
  return (
    typeof email === 'string' &&
    email.length >= 3 &&
    email.length <= 254 &&
    EMAIL_PATTERN.test(email)
  );
}

function validateSignupInput(body) {
  if (!isPlainObject(body)) {
    return { valid: false, error: 'Email and password are required' };
  }

  const email = normalizeEmail(body.email);
  const password = body.password;

  if (!email || typeof password !== 'string' || password.length === 0) {
    return { valid: false, error: 'Email and password are required' };
  }

  if (!isValidEmail(email)) {
    return { valid: false, error: 'Enter a valid email address' };
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
    };
  }

  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    return {
      valid: false,
      error: `Password must not exceed ${MAX_PASSWORD_BYTES} bytes`
    };
  }

  return { valid: true, email, password };
}

function validateSigninInput(body) {
  if (!isPlainObject(body)) {
    return { valid: false, error: 'Email and password are required' };
  }

  const email = normalizeEmail(body.email);
  const password = body.password;

  if (!email || typeof password !== 'string' || password.length === 0) {
    return { valid: false, error: 'Email and password are required' };
  }

  if (!isValidEmail(email)) {
    return { valid: false, error: 'Enter a valid email address' };
  }

  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    return { valid: false, error: 'Invalid email or password' };
  }

  return { valid: true, email, password };
}

module.exports = {
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_BYTES,
  normalizeEmail,
  isValidEmail,
  validateSignupInput,
  validateSigninInput
};
