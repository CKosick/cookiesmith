/**
 * CookieSmith Pro - Offline license check
 *
 * A license key is a compact JWS (header.payload.signature, base64url, EdDSA).
 *   header:  { "alg": "EdDSA", "kid": <key ID> }
 *   payload: { "product": "cookiesmith-pro", "email_hash"?: string, "iat"?: number }
 * The signature is checked here against the public key below. Nothing is sent
 * anywhere, and only the public key ships, so keys cannot be made from this code.
 */

export const PRODUCT_ID = 'cookiesmith-pro';

// TEST KEY. Replace this one line with the production key before a release build.
export const LICENSE_KEY = { kid: 'test-2026-12', spki: 'MCowBQYDK2VwAyEA5O0IQRQErg4pW+N2KW3gcFh0V45CgUK55gJb1NT0m3k=' };

const STORAGE_KEY = 'cookiesmith_license';

const MESSAGES = {
  empty: 'Paste your license key first.',
  malformed: 'This does not look like a complete CookieSmith Pro key. Copy the whole key and try again.',
  signature: 'This key is not valid. It may have been changed or cut off when it was copied.',
  product: 'This key is for a different product, not CookieSmith Pro.',
  unsupported: 'This browser cannot check license keys. CookieSmith Pro needs Chrome 137 or newer.'
};

const fail = (reason) => ({ valid: false, reason, message: MESSAGES[reason] });

function decodeBase64(text) {
  return Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0));
}

// Strict base64url. The last character of a signature has spare bits, so more
// than one spelling decodes to the same bytes; only the exact one is accepted.
function decodeBase64Url(text) {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error('not base64url');
  const bytes = decodeBase64(text.replace(/-/g, '+').replace(/_/g, '/'));
  const canonical = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (canonical !== text) throw new Error('not canonical base64url');
  return bytes;
}

/**
 * Check a license key. Never throws.
 * @returns {Promise<{valid: true, token: string} | {valid: false, reason: string, message: string}>}
 */
export async function verifyLicense(input, key = LICENSE_KEY) {
  // Email clients wrap long lines, so whitespace inside a pasted key is ignored.
  const token = String(input || '').replace(/\s+/g, '');
  if (!token) return fail('empty');

  let header;
  let payload;
  let signature;
  const parts = token.split('.');
  try {
    if (parts.length !== 3) throw new Error('wrong part count');
    const utf8 = new TextDecoder('utf-8', { fatal: true });
    header = JSON.parse(utf8.decode(decodeBase64Url(parts[0])));
    payload = JSON.parse(utf8.decode(decodeBase64Url(parts[1])));
    signature = decodeBase64Url(parts[2]);
    if (!header || !payload || typeof payload !== 'object') throw new Error('not objects');
  } catch {
    return fail('malformed');
  }

  let publicKey;
  try {
    publicKey = await crypto.subtle.importKey('spki', decodeBase64(key.spki), { name: 'Ed25519' }, false, ['verify']);
  } catch {
    return fail('unsupported');
  }

  let signatureOk = false;
  try {
    const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    signatureOk = header.alg === 'EdDSA' && header.kid === key.kid &&
      await crypto.subtle.verify({ name: 'Ed25519' }, publicKey, signature, signed);
  } catch {
    signatureOk = false;
  }
  if (!signatureOk) return fail('signature');
  if (payload.product !== PRODUCT_ID) return fail('product');
  return { valid: true, token };
}

/**
 * Re-check the stored key. Called on every popup open, so a stored "valid"
 * state is never trusted on its own.
 */
export async function loadLicense() {
  const stored = (await chrome.storage.local.get(STORAGE_KEY))[STORAGE_KEY];
  if (!stored || !stored.token) return { valid: false, reason: 'none', message: '' };
  return verifyLicense(stored.token);
}

export async function activateLicense(input) {
  const result = await verifyLicense(input);
  if (result.valid) {
    await chrome.storage.local.set({ [STORAGE_KEY]: { token: result.token, state: 'valid' } });
  }
  return result;
}

export async function removeLicense() {
  await chrome.storage.local.remove(STORAGE_KEY);
}
