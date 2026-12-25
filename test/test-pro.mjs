/**
 * CookieSmith Pro - licensing, profiles, formats and tracker report.
 * Keys are signed here with a throwaway key pair; no private key is committed.
 * RELEASE=1 also fails the suite if the test public key is still embedded.
 */
import fs from 'fs';
import { generateKeyPairSync, sign } from 'crypto';

let passed = 0;
let failed = 0;
function assert(condition, label) {
  if (condition) { passed++; console.log(`  ✓ ${label}`); }
  else { failed++; console.error(`  ✗ FAILED: ${label}`); }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function rejects(promise, pattern, label) {
  try { await promise; assert(false, label); } catch (err) { assert(pattern.test(err.message), `${label} ("${err.message}")`); }
}

// --- chrome stub: storage, and a cookie jar that partitions like Chrome does
const store = {};
let quotaError = false;
let jar = [];
const hostOf = (u) => new URL(u).hostname;
const idOf = (c) => [c.name, c.domain, c.path, c.partitionKey?.topLevelSite || ''].join('|');
globalThis.chrome = {
  runtime: {},
  storage: { local: {
    async get(key) { return key === null ? { ...store } : (key in store ? { [key]: store[key] } : {}); },
    async set(items) { if (quotaError) throw new Error('Resource::kQuotaBytes quota exceeded'); Object.assign(store, structuredClone(items)); },
    async remove(key) { delete store[key]; }
  } },
  cookies: {
    async getPartitionKey() { return { partitionKey: { topLevelSite: 'https://shop.co.nz', hasCrossSiteAncestor: false } }; },
    async getAll(q) {
      return jar.filter((c) => {
        if (q.partitionKey ? c.partitionKey?.topLevelSite !== q.partitionKey.topLevelSite : c.partitionKey) return false;
        const d = c.domain.replace(/^\./, '');
        if (q.name !== undefined && c.name !== q.name) return false;
        return !q.domain || d === q.domain || d.endsWith('.' + q.domain);
      });
    },
    async set({ url, ...d }) {
      if (d.name === 'refused') return null;
      const cookie = { ...d, domain: d.domain || hostOf(url), hostOnly: !d.domain };
      jar = jar.filter((c) => idOf(c) !== idOf(cookie));
      if (d.expirationDate <= Date.now() / 1000) return null;
      jar.push(cookie);
      return cookie;
    },
    async remove(d) { jar = jar.filter((c) => !(c.name === d.name && c.domain.replace(/^\./, '') === hostOf(d.url) && c.partitionKey?.topLevelSite === d.partitionKey?.topLevelSite)); return null; }
  }
};

const license = await import('../src/license.js');
const profiles = await import('../src/profiles.js');
const formats = await import('../src/cookie-formats.js');
const tracker = await import('../src/tracker-report.js');
const { TRACKER_DOMAINS, TRACKER_COOKIES, TRACKER_LIST_VERSION } = await import('../src/tracker-list.js');

console.log('\n[License]');
const pair = generateKeyPairSync('ed25519');
const key = { kid: 'k1', spki: pair.publicKey.export({ type: 'spki', format: 'der' }).toString('base64') };
const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
const makeKey = (payload, header = { alg: 'EdDSA', kid: 'k1' }, signer = pair.privateKey) => {
  const body = `${b64(header)}.${b64(payload)}`;
  return `${body}.${sign(null, Buffer.from(body), signer).toString('base64url')}`;
};
const good = makeKey({ product: 'cookiesmith-pro', email_hash: 'abc' });
const reason = async (token) => (await license.verifyLicense(token, key)).reason;
assert((await license.verifyLicense(good, key)).valid, 'A correctly signed key is valid');
assert((await license.verifyLicense(`  ${good.slice(0, 40)}\r\n ${good.slice(40)}\n`, key)).valid, 'Line breaks from an email are ignored');
let accepted = 0;
for (let i = 0; i < good.length; i++) {
  const swap = good[i] === 'A' ? 'B' : 'A';
  if ((await license.verifyLicense(good.slice(0, i) + swap + good.slice(i + 1), key)).valid) accepted++;
}
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
for (const ch of alphabet) if (ch !== good.at(-1) && (await license.verifyLicense(good.slice(0, -1) + ch, key)).valid) accepted++;
assert(accepted === 0, 'Changing any one character makes the key invalid, including the last');
assert(await reason(makeKey({ product: 'formkeep-pro' })) === 'product', 'A signed key for another product is refused as such');
assert(await reason(makeKey({ product: 'cookiesmith-pro' }, undefined, generateKeyPairSync('ed25519').privateKey)) === 'signature', 'A key signed by someone else is refused');
assert(await reason(makeKey({ product: 'cookiesmith-pro' }, { alg: 'none', kid: 'k1' })) === 'signature', 'Any other algorithm is refused');
assert(await reason(makeKey({ product: 'cookiesmith-pro' }, { alg: 'EdDSA', kid: 'k2' })) === 'signature', 'An unknown key ID is refused');
for (const bad of ['hello', 'a.b', 'a.b.c', `${b64('null')}.${b64('null')}.AAAA`]) assert(await reason(bad) === 'malformed', `"${bad.slice(0, 12)}" is reported as malformed`);
assert(await reason('  ') === 'empty', 'An empty key asks for a key');
assert(!(await license.activateLicense(good)).valid && !store.cookiesmith_license, 'A key that fails the embedded public key is not stored');
store.cookiesmith_license = { token: good, state: 'valid' };
assert(!(await license.loadLicense()).valid, 'A stored "valid" state is not trusted without a valid key');
const realImport = crypto.subtle.importKey;
crypto.subtle.importKey = async () => { throw new DOMException('Unrecognized name.', 'NotSupportedError'); };
const oldChrome = await license.verifyLicense(good, key);
delete crypto.subtle.importKey;
assert(!oldChrome.valid && /needs Chrome 137 or newer/.test(oldChrome.message), 'A browser without Ed25519 gets a plain message, not an "invalid key" one');
assert(crypto.subtle.importKey === realImport && (await license.verifyLicense(good, key)).valid, 'The same key works once the browser supports it');
if (process.env.RELEASE) assert(!license.LICENSE_KEY.kid.startsWith('test'), 'Release build embeds the production public key');

console.log('\n[Profiles]');
const future = Math.floor(Date.now() / 1000) + 86400 + 0.25;
const part = (site) => ({ topLevelSite: site, hasCrossSiteAncestor: true });
const c = (over) => ({ name: 'n', value: 'v', domain: 'www.shop.co.nz', hostOnly: true, path: '/', secure: true, httpOnly: false, sameSite: 'lax', ...over });
const siteSet = [
  c({ name: 'sid', value: 'a=b==', httpOnly: true, sameSite: 'strict', expirationDate: future }),
  c({ name: 'wide', domain: '.shop.co.nz', hostOnly: false, secure: false, sameSite: 'unspecified' }),
  c({ name: ' ', path: '/app' }),
  c({ name: 'trk', domain: '.tracker.test', hostOnly: false, sameSite: 'no_restriction', partitionKey: part('https://shop.co.nz') })
];
const others = [c({ name: 'x', domain: 'www.bank.co.nz' }), c({ name: 'x', domain: 'notshop.co.nz' }), c({ name: 'trk', domain: '.tracker.test', hostOnly: false, partitionKey: part('https://news.test') })];
const tab = { isSupported: true, protocol: 'https:', tab: { id: 1 }, baseDomain: 'co.nz' };
const snapshot = (list) => list.map((x) => JSON.stringify(Object.entries(x).sort())).sort();
jar = [...siteSet, ...others].map((x) => ({ ...x }));

const site = await profiles.getSite(tab);
assert(site === 'shop.co.nz', 'The site comes from Chrome, not from getBaseDomain ("co.nz")');
await rejects(profiles.getSite({ ...tab, tab: { id: 1, incognito: true } }), /Incognito/, 'Incognito is refused');
await rejects(profiles.getSite({ isSupported: false }), /Open a website/, 'A browser page is refused');
const saved = await profiles.saveProfile('  Account A ', site, await profiles.collectSiteCookies(site));
assert(saved.name === 'Account A' && saved.cookies.length === 4, 'Saves every cookie of the site, partitioned ones included');
await rejects(profiles.saveProfile('ACCOUNT a', site, siteSet), /already have/, 'A duplicate name is refused');
await rejects(profiles.saveProfile(' ', site, siteSet), /name/, 'A blank name is refused');
await rejects(profiles.saveProfile('Empty', site, []), /no cookies/, 'An empty profile is refused');

jar = [...others, c({ name: 'sid', value: 'other' }), c({ name: 'extra' })];
const restored = await profiles.replaceSiteCookies(site, saved.cookies);
assert(same(snapshot(jar), snapshot([...siteSet, ...others])), 'Restore replaces the site set exactly and leaves other sites alone');
assert(restored.written === 4 && restored.previous.length === 2, 'Restore reports what it wrote and returns the previous set');
const partial = await profiles.writeCookies([c({ name: 'old', expirationDate: 1 }), c({ name: 'refused' })]);
assert(partial.expired === 1 && partial.failed[0].name === 'refused' && partial.written === 0, 'Expired and refused cookies are counted, not hidden');

const renamed = await profiles.renameProfile(saved, 'Account B');
assert(renamed.id === saved.id && (await profiles.listProfiles())[0].name === 'Account B', 'Rename keeps the same profile');
const file = profiles.exportProfiles(await profiles.listProfiles());
assert(same(await profiles.importProfiles(file), { imported: 1, skipped: 0 }), 'An exported file imports');
const list = await profiles.listProfiles();
assert(list.length === 2 && list[1].name === 'Account B (2)' && same(list[0].cookies, list[1].cookies), 'Import keeps the existing profile and all cookie fields');
await rejects(profiles.importProfiles('{}'), /not a CookieSmith/, 'Another JSON file is refused');
await rejects(profiles.importProfiles('nope'), /not valid JSON/, 'Broken JSON is refused');
const foreign = JSON.stringify({ format: 'cookiesmith-profiles', version: 1, profiles: [{ name: 'p', site, cookies: [c({ domain: '.bank.co.nz' })] }, null] });
assert(same(await profiles.importProfiles(foreign), { imported: 0, skipped: 2 }), 'Imported profiles cannot carry cookies for other sites');
quotaError = true;
await rejects(profiles.saveProfile('Big', site, siteSet), /Export your profiles/, 'A full store points to export');
quotaError = false;
await profiles.deleteProfile(list[1].id);
assert((await profiles.listProfiles()).length === 1, 'Delete removes one profile');

console.log('\n[cookies.txt]');
const sample = [...siteSet, c({ name: 'tabbed', value: 'a\tb' }), c({ name: 'empty', value: '' })];
const out = formats.toNetscape(sample);
const back = formats.parseNetscape(out.text);
const norm = (l) => snapshot(l.map((x) => ({ ...x, ...(x.expirationDate && { expirationDate: Math.round(x.expirationDate) }) })));
assert(back.errors.length === 0 && same(norm(back.cookies), norm(sample)), 'Round trip keeps every field, SameSite and partition included');
assert(back.cookies[0].expirationDate === Math.round(future), 'Expiry is kept to the whole second');
assert(same(norm(formats.parseNetscape(out.text.replace(/\n/g, '\r\n')).cookies), norm(sample)), 'Windows line endings are accepted');
const plain = formats.parseNetscape('# Netscape HTTP Cookie File\n.a.test\tTRUE\t/\tFALSE\t0\tk\tv\n#HttpOnly_b.test\tFALSE\t/\tTRUE\t0\th\t1\n.a.test TRUE / FALSE 0 bad v\n');
assert(plain.cookies.length === 2 && plain.cookies[0].sameSite === 'unspecified' && !plain.cookies[0].hostOnly && plain.cookies[1].httpOnly && plain.cookies[1].hostOnly, 'Files from other tools import');
assert(same(plain.errors, ['Line 4 is not a cookies.txt entry']), 'A bad line is reported by number');
assert(formats.toNetscape([c({ name: 'a\tb' })]).skipped.length === 1, 'A cookie the format cannot hold is reported, not dropped silently');

console.log('\n[Cookie header]');
assert(formats.toHeader(siteSet.slice(0, 2)) === 'sid=a=b==; wide=v', 'Export is names and values');
assert(same(formats.parseHeader('Cookie: sid=a=b==; wide=v').cookies, [{ name: 'sid', value: 'a=b==' }, { name: 'wide', value: 'v' }]), 'Import accepts a "Cookie:" prefix and "=" in values');
assert(formats.parseHeader('hello').errors.length === 1, 'Text without "=" is reported');
const merged = formats.headerToCookies([{ name: 'wide', value: 'new' }, { name: 'fresh', value: '1' }], siteSet, 'https://www.shop.co.nz/x');
assert(merged[0].domain === '.shop.co.nz' && merged[0].value === 'new', 'A known name keeps its settings and changes value');
assert(merged[1].hostOnly && merged[1].domain === 'www.shop.co.nz' && merged[1].secure, 'A new name becomes a cookie for this host');

console.log('\n[Tracker report]');
const planted = [
  c({ name: 'IDE', value: 'SECRET', domain: '.doubleclick.net' }), c({ name: '_ga_ABC', value: 'SECRET', domain: '.news.test' }),
  c({ name: 'fr', domain: '.facebook.com' }), c({ name: 'fr', domain: '.france.test' }), c({ name: 'my_ga', domain: 'a.test' }),
  c({ name: 'z', domain: 'notdoubleclick.net' }), c({ name: '<b>', domain: '.x.criteo.com', partitionKey: part('https://shop.co.nz') })
];
const rep = tracker.buildReport(planted, new Date(0));
assert(same(rep.findings.map((f) => f.name).sort(), ['<b>', 'IDE', '_ga_ABC', 'fr']), 'Flags planted trackers across sites and no lookalikes');
const text = tracker.reportToText(rep);
const html = tracker.reportToHtml(rep);
for (const [kind, body] of [['Text', text], ['HTML', html]]) {
  assert(body.includes('whole browser') && body.includes('not about the page you have open') && body.includes(TRACKER_LIST_VERSION), `${kind} export says it is browser-wide and names the list version`);
  assert(!body.includes('SECRET'), `${kind} export leaves cookie values out`);
}
assert(!html.includes('<b>') && !/src=|href=/.test(html), 'HTML export escapes names and loads nothing');
assert(Object.values(TRACKER_DOMAINS).every((v) => v.length === 2) && TRACKER_COOKIES.every((v) => v.length === 3 || v.length === 4), 'Every list entry has an owner and a reason');

console.log('\n[Free version unchanged]');
const popup = fs.readFileSync(new URL('../popup/popup.html', import.meta.url), 'utf8');
assert(/id="proPanel" class="modal-backdrop hidden"/.test(popup) && /id="proUnlocked" class="[^"]*hidden"/.test(popup), 'Pro panel and Pro tools start hidden');
const manifest = JSON.parse(fs.readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
assert(same(manifest.permissions, ['cookies', 'activeTab', 'storage']) && same(manifest.host_permissions, ['<all_urls>']), 'Manifest permissions are the same as 1.1.1');
assert(!('minimum_chrome_version' in manifest), 'No minimum Chrome version: free features keep working on older Chrome');

console.log(`\nPro suite: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
