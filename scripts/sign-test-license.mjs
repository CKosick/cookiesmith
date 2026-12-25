/**
 * Signs a CookieSmith Pro key for local testing. Not part of the extension
 * package. Keep private keys outside this repository.
 * Usage: node scripts/sign-test-license.mjs <private-key.pem> [product] [kid]
 */
import fs from 'node:fs';
import { sign } from 'node:crypto';
import { LICENSE_KEY, PRODUCT_ID } from '../src/license.js';

const [pemPath, product = PRODUCT_ID, kid = LICENSE_KEY.kid] = process.argv.slice(2);
const b64 = (value) => Buffer.from(value).toString('base64url');
const body = `${b64(JSON.stringify({ alg: 'EdDSA', kid }))}.${b64(JSON.stringify({ product, iat: Math.floor(Date.now() / 1000) }))}`;
console.log(`${body}.${sign(null, Buffer.from(body), fs.readFileSync(pemPath)).toString('base64url')}`);
