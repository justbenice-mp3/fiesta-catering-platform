import { createHmac } from 'crypto';

const SECRET = process.env.SUPABASE_SERVICE_ROLE_KEY;
// fiestacatering.example is not attached as a custom domain on the Vercel project — using it here
// 404s every link. Falls back to the live Vercel deployment URL until a custom domain is wired up.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export function makeUnsubscribeToken(customerId) {
  const sig = createHmac('sha256', SECRET).update(customerId).digest('base64url');
  return `${customerId}.${sig}`;
}

export function verifyUnsubscribeToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const idx = token.lastIndexOf('.');
  const customerId = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = createHmac('sha256', SECRET).update(customerId).digest('base64url');
  return sig === expected ? customerId : null;
}

export function unsubscribeUrl(customerId) {
  return `${SITE_URL}/api/unsubscribe?token=${encodeURIComponent(makeUnsubscribeToken(customerId))}`;
}

export function quoteUrl() {
  return `${SITE_URL}/`;
}
