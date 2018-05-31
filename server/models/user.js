'use strict';

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { MAX_PASSWORD_BYTES } = require('../utils/validation');

const { Schema } = mongoose;

function hashPassword(plainPassword, rounds = 10) {
  return new Promise((resolve, reject) => {
    if (typeof plainPassword !== 'string' || plainPassword.length === 0) {
      return reject(new Error('Password must be a non-empty string'));
    }
    if (Buffer.byteLength(plainPassword, 'utf8') > MAX_PASSWORD_BYTES) {
      return reject(new Error(`Password must not exceed ${MAX_PASSWORD_BYTES} bytes`));
    }
    bcrypt.genSalt(rounds, (saltErr, salt) => {
      if (saltErr) {
        return reject(saltErr);
      }
      bcrypt.hash(plainPassword, salt, (hashErr, hash) => {
        if (hashErr) {
          return reject(hashErr);
        }
        return resolve(hash);
      });
    });
  });
}

function verifyPassword(candidatePassword, passwordHash) {
  return new Promise((resolve, reject) => {
    if (
      typeof candidatePassword !== 'string' ||
      candidatePassword.length === 0 ||
      typeof passwordHash !== 'string' ||
      passwordHash.length === 0 ||
      Buffer.byteLength(candidatePassword, 'utf8') > MAX_PASSWORD_BYTES
    ) {
      return resolve(false);
    }
    bcrypt.compare(candidatePassword, passwordHash, (err, isMatch) => {
      if (err) {
        return reject(err);
      }
      return resolve(Boolean(isMatch));
    });
  });
}

const userSchema = new Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

userSchema.pre('save', function preSave(next) {
  if (!this.isModified('password')) {
    return next();
  }
  hashPassword(this.password)
    .then((hashed) => {
      this.password = hashed;
      next();
    })
    .catch(next);
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword, callback) {
  const promise = verifyPassword(candidatePassword, this.password);
  if (typeof callback === 'function') {
    promise.then((isMatch) => callback(null, isMatch)).catch((err) => callback(err));
  }
  return promise;
};

userSchema.methods.toPublicProfile = function toPublicProfile() {
  return {
    id: String(this._id),
    email: this.email
  };
};

const User = mongoose.models.user || mongoose.model('user', userSchema);

module.exports = {
  User,
  hashPassword,
  verifyPassword
};
