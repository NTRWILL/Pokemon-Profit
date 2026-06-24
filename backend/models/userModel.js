import crypto from 'crypto';

export function sanitizeUsername(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, '-');
}

export function createUser(username, email, passwordHash) {
  return {
    id: crypto.randomUUID(),
    username,
    email,
    passwordHash,
    emailConfirmed: false,
    inflationRate: 10,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}
