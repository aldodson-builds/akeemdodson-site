// Shared helper (the leading underscore stops Vercel from turning this file into its own endpoint).
// Builds and checks the signed unsubscribe link, so nobody can unsubscribe someone else's email.

const crypto = require('crypto');

const secret = () => process.env.UNSUBSCRIBE_SECRET || process.env.RESEND_API_KEY || '';

function token(email) {
  return crypto.createHmac('sha256', secret()).update(String(email).toLowerCase()).digest('hex').slice(0, 32);
}

function valid(email, t) {
  if (!email || typeof t !== 'string' || t.length !== 32 || !secret()) return false;
  const a = Buffer.from(token(email)), b = Buffer.from(t);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function link(site, email) {
  return `${site}/api/unsubscribe?e=${encodeURIComponent(email)}&t=${token(email)}`;
}

module.exports = { token, valid, link };
