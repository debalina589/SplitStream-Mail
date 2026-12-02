import argon2 from 'argon2';
import { User } from '../../db/models/user.js';
import { GmailConnection } from '../../db/models/gmailConnection.js';
import { AppError } from '../../utils/errors.js';

// Dummy hash for timing attack mitigation
const DUMMY_HASH = '$argon2id$v=19$m=65536,t=3,p=4$anVzdGFkdW1teXNhbHQ$dHVtYnlodW1teXBhc3N3b3JkZHVtbXloYXNo';

export async function registerUser({ name, email, password }) {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('EMAIL_TAKEN', 409, 'An account with this email already exists.');
  }

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: 'user', // Always user on public register
    consentAcceptedAt: new Date(),
  });

  return formatUserResponse(user);
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    await argon2.verify(DUMMY_HASH, password);
    throw new AppError('INVALID_CREDENTIALS', 401, 'Invalid email or password.');
  }

  if (user.disabled) {
    throw new AppError('UNAUTHENTICATED', 401, 'Account has been disabled.');
  }

  // Check lockout
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const waitMins = Math.ceil((user.lockedUntil - new Date()) / 60000);
    throw new AppError('RATE_LIMITED', 429, `Account is locked due to multiple failed login attempts. Please try again in ${waitMins} minute(s).`);
  }

  const valid = await argon2.verify(user.passwordHash, password);
  if (!valid) {
    user.failedLogins = (user.failedLogins || 0) + 1;
    if (user.failedLogins >= 5) {
      user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 mins
    }
    await user.save();
    throw new AppError('INVALID_CREDENTIALS', 401, 'Invalid email or password.');
  }

  // Reset failed logins on success
  user.failedLogins = 0;
  user.lockedUntil = null;
  user.lastLoginAt = new Date();
  await user.save();

  return formatUserResponse(user);
}

export async function getCurrentUser(userId) {
  const user = await User.findById(userId);
  if (!user || user.disabled) {
    throw new AppError('UNAUTHENTICATED', 401, 'User session not found.');
  }
  return formatUserResponse(user);
}

export async function formatUserResponse(user) {
  const gmailConn = await GmailConnection.findOne({ userId: user._id, status: 'active' });
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    gmail: {
      connected: !!gmailConn,
      address: gmailConn ? gmailConn.googleEmail : null,
      scope: 'read-only',
    },
  };
}
