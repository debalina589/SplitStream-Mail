import crypto from 'crypto';
import { config } from '../config.js';

// AES-256-GCM token encryption
// Key must be 32 bytes (stored as base64 in TOKEN_ENC_KEY)
function getKeyBuffer() {
  const b = Buffer.from(config.tokenEncKey, 'base64');
  if (b.length !== 32) {
    // Fallback sha256 to guarantee 32 bytes
    return crypto.createHash('sha256').update(config.tokenEncKey).digest();
  }
  return b;
}

export function encryptToken(plainText, keyId = 'k1') {
  if (!plainText) return null;
  const key = getKeyBuffer();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(plainText, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  const tag = cipher.getAuthTag().toString('base64');
  return `${keyId}.${iv.toString('base64')}.${tag}.${encrypted}`;
}

export function decryptToken(encString) {
  if (!encString) return null;
  const parts = encString.split('.');
  if (parts.length !== 4) throw new Error('Invalid encrypted token format');
  const [, ivB64, tagB64, cipherB64] = parts;
  const key = getKeyBuffer();
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  let decrypted = decipher.update(cipherB64, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

export function sha256Hash(text) {
  if (!text) return '';
  const clean = text.toLowerCase().replace(/\s+/g, ' ').trim();
  return crypto.createHash('sha256').update(clean, 'utf8').digest('hex');
}
