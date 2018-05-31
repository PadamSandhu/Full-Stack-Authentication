'use strict';

const crypto = require('crypto');
const mongoose = require('mongoose');
const { User, hashPassword, verifyPassword } = require('../models/user');
const { normalizeEmail } = require('../utils/validation');

function createDuplicateEmailError() {
  const error = new Error('Email is already in use');
  error.code = 'DUPLICATE_EMAIL';
  return error;
}

function toMemoryUserRecord(stored) {
  return {
    id: stored.id,
    _id: stored.id,
    email: stored.email,
    password: stored.passwordHash,
    createdAt: stored.createdAt,
    comparePassword(candidatePassword, callback) {
      const promise = verifyPassword(candidatePassword, stored.passwordHash);
      if (typeof callback === 'function') {
        promise.then((isMatch) => callback(null, isMatch)).catch((err) => callback(err));
      }
      return promise;
    },
    toPublicProfile() {
      return {
        id: stored.id,
        email: stored.email
      };
    }
  };
}

function createMemoryUserRepository(options = {}) {
  const bcryptRounds = options.bcryptRounds || 10;
  const usersById = new Map();
  const usersByEmail = new Map();

  return {
    async findByEmail(email) {
      const normalized = normalizeEmail(email);
      if (!normalized) {
        return null;
      }
      const record = usersByEmail.get(normalized);
      return record ? toMemoryUserRecord(record) : null;
    },

    async findById(id) {
      if (typeof id !== 'string' || id.length === 0) {
        return null;
      }
      const record = usersById.get(id);
      return record ? toMemoryUserRecord(record) : null;
    },

    async createUser({ email, password }) {
      const normalized = normalizeEmail(email);
      if (usersByEmail.has(normalized)) {
        throw createDuplicateEmailError();
      }
      const passwordHash = await hashPassword(password, bcryptRounds);
      if (usersByEmail.has(normalized)) {
        throw createDuplicateEmailError();
      }
      const record = {
        id: crypto.randomBytes(12).toString('hex'),
        email: normalized,
        passwordHash,
        createdAt: new Date()
      };
      usersById.set(record.id, record);
      usersByEmail.set(record.email, record);
      return toMemoryUserRecord(record);
    }
  };
}

function createMongooseUserRepository(UserModel = User) {
  return {
    async findByEmail(email) {
      const normalized = normalizeEmail(email);
      if (!normalized) {
        return null;
      }
      return UserModel.findOne({ email: normalized }).exec();
    },

    async findById(id) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return null;
      }
      return UserModel.findById(id).exec();
    },

    async createUser({ email, password }) {
      const normalized = normalizeEmail(email);
      const user = new UserModel({
        email: normalized,
        password
      });
      try {
        await user.save();
        return user;
      } catch (err) {
        if (err && (err.code === 11000 || err.code === 11001)) {
          throw createDuplicateEmailError();
        }
        throw err;
      }
    }
  };
}

module.exports = {
  createMemoryUserRepository,
  createMongooseUserRepository
};
