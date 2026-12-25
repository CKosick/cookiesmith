/**
 * CookieSmith - Deleting one cookie must delete exactly one cookie.
 *
 * The stub below follows behavior measured in Chromium 159:
 *  - chrome.cookies.remove({url, name}) removes EVERY cookie of that name that
 *    the URL matches: parent paths, parent domains, and, when a partitionKey
 *    is given, the unpartitioned ones as well.
 *  - chrome.cookies.set with a past expiry removes only the cookie with the
 *    same name, domain, path and partition.
 */
import fs from 'fs';

let passed = 0;
let failed = 0;
function assert(condition, label) {
  if (condition) { passed++; console.log(`  ✓ ${label}`); }
  else { failed++; console.error(`  ✗ FAILED: ${label}`); }
}

let jar = [];
const bare = (d) => d.replace(/^\./, '');
const part = (k) => (k ? `${k.topLevelSite}|${Boolean(k.hasCrossSiteAncestor)}` : '');
// A query without hasCrossSiteAncestor matches both kinds.
const keyMatch = (c, k) => c.partitionKey?.topLevelSite === k.topLevelSite &&
  (k.hasCrossSiteAncestor === undefined || part(c.partitionKey) === part(k));
const id = (c) => [c.name, c.domain, c.path, part(c.partitionKey)].join(' ');
const ids = () => jar.map(id).sort();
const hostMatch = (c, host) => host === bare(c.domain) || (!c.hostOnly && host.endsWith('.' + bare(c.domain)));
const pathMatch = (c, path) => c.path === '/' || path === c.path || path.startsWith(c.path + '/');
const urlMatch = (c, url) => { const u = new URL(url); return hostMatch(c, u.hostname) && pathMatch(c, u.pathname) && (!c.secure || u.protocol === 'https:'); };
globalThis.chrome = {
  runtime: {},
  cookies: {
    async getAll(q) {
      return jar.filter((c) => (q.partitionKey ? keyMatch(c, q.partitionKey) : !c.partitionKey) &&
        (q.name === undefined || c.name === q.name) && (!q.url || urlMatch(c, q.url)) &&
        (!q.domain || bare(c.domain) === q.domain || bare(c.domain).endsWith('.' + q.domain))).map((c) => ({ ...c }));
    },
    async set({ url, ...d }) {
      if (/[;\n]/.test(d.value) || (!d.name && !d.value)) throw new Error(`Failed to parse or set cookie named "${d.name}".`);
      const c = { storeId: '0', ...d, domain: d.domain ? '.' + bare(d.domain) : new URL(url).hostname, hostOnly: !d.domain };
      jar = jar.filter((x) => id(x) !== id(c));
      if (d.expirationDate && d.expirationDate <= Date.now() / 1000) return undefined;
      jar.push(c);
      return c;
    },
    async remove(q) {
      const before = jar.length;
      jar = jar.filter((c) => !(c.name === q.name && urlMatch(c, q.url) && (!c.partitionKey || part(c.partitionKey) === part(q.partitionKey))));
      return jar.length < before ? { name: q.name } : null;
    }
  }
};

const { deleteCookie, deleteAllCookies, setCookie, buildCookieUrl } = await import('../src/cookie-manager.js');
const { replaceSiteCookies } = await import('../src/profiles.js');

const tab = 'https://www.shop.test/a/b';
const own = { topLevelSite: 'https://shop.test', hasCrossSiteAncestor: false };
const here = { topLevelSite: 'https://shop.test', hasCrossSiteAncestor: true };
const news = { topLevelSite: 'https://news.test', hasCrossSiteAncestor: true };
const c = (over) => ({ name: 'sid', value: 'v', domain: 'www.shop.test', hostOnly: true, path: '/', secure: true, httpOnly: true, sameSite: 'no_restriction', storeId: '0', ...over });

// Undo exactly as popup.js does it.
const popup = fs.readFileSync(new URL('../popup/popup.js', import.meta.url), 'utf8');
const snapshot = new Function(`${popup.match(/function snapshotCookieForUndo[\s\S]*?\n}/)[0]}; return snapshotCookieForUndo;`)();
const undoCall = popup.match(/await setCookie\((\{ \.\.\.snapshot[^}]*\}), restoreUrl\)/)[1];
const undo = (snap) => setCookie(new Function('snapshot', `return ${undoCall}`)(snap), buildCookieUrl(snap, tab));

const cases = {
  'Two paths': [c({ value: '1' }), c({ value: '2', path: '/a' }), c({ value: '3', path: '/a/b' })],
  'Host-only and domain-wide': [c({}), c({ domain: '.shop.test', hostOnly: false }), c({ domain: '.www.shop.test', hostOnly: false })],
  'Two paths in one partition, plus an unpartitioned one': [c({ partitionKey: own }), c({ path: '/a', partitionKey: own }), c({}), c({ path: '/a' })],
  'Third-party partitioned on two paths, two sites, plus unpartitioned': ['/', '/a'].flatMap((path) =>
    [here, news, undefined].map((partitionKey) => c({ name: 'trk', domain: '.ads.test', hostOnly: false, path, partitionKey }))),
  'Secure and insecure': [c({ path: '/a' }), c({ secure: false, sameSite: 'lax' })],
  'No name': [c({ name: '' }), c({ name: '', path: '/a' })]
};

for (const [label, cookies] of Object.entries(cases)) {
  console.log(`\n[${label}]`);
  for (const target of cookies) {
    jar = cookies.map((x) => ({ ...x }));
    const full = JSON.stringify([...jar].sort((a, b) => id(a).localeCompare(id(b))).map((x) => [id(x), x.value, x.secure, x.httpOnly, x.sameSite]));
    await deleteCookie(target, tab);
    const want = cookies.filter((x) => x !== target).map(id).sort();
    assert(JSON.stringify(ids()) === JSON.stringify(want), `Deleting ${id(target)} removes only that cookie`);
    await undo(snapshot(target));
    const after = JSON.stringify([...jar].sort((a, b) => id(a).localeCompare(id(b))).map((x) => [id(x), x.value, x.secure, x.httpOnly, x.sameSite]));
    assert(after === full, 'Undo brings the whole set back unchanged');
  }
}

console.log('\n[Delete outcomes]');
jar = [];
let message = '';
await deleteCookie(c({}), tab).catch((err) => { message = err.message; });
assert(/Failed to delete/.test(message), 'Deleting a cookie that is already gone is reported');
jar = cases['Two paths'].map((x) => ({ ...x }));
const cleared = await deleteAllCookies(jar.slice(), tab);
assert(cleared.deletedCount === 3 && jar.length === 0, 'Clear All counts every same-named cookie');
// A cookie Chrome will no longer write, so it cannot be overwritten.
const realSet = chrome.cookies.set;
chrome.cookies.set = async () => { throw new Error('refused'); };
jar = [c({})];
await deleteCookie(c({}), tab);
assert(jar.length === 0, 'A cookie that cannot be overwritten is still removed when it stands alone');
jar = [c({}), c({ path: '/a' })];
message = '';
await deleteCookie(c({ path: '/a' }), tab).catch((err) => { message = err.message; });
assert(jar.length === 2 && /same name/.test(message), 'With a same-named neighbour it is refused, never widened');
chrome.cookies.set = realSet;

console.log('\n[Profiles]');
jar = [c({}), c({ name: 'trk', domain: '.ads.test', hostOnly: false, partitionKey: here }), c({ name: 'trk', domain: '.ads.test', hostOnly: false })];
await replaceSiteCookies('shop.test', [c({ name: 'new' })]);
assert(ids().join() === 'new www.shop.test / ,trk .ads.test / ', "Restoring a profile leaves a tracker's unpartitioned cookie alone");

console.log('\n[Editing]');
const old = c({ value: 'keep' });
jar = [old, c({ path: '/a' })];
message = '';
await setCookie({ ...old, isSession: true, value: 'bad;value' }, tab, old).catch((err) => { message = err.message; });
assert(message && jar.some((x) => x.value === 'keep'), 'A refused edit keeps the original cookie');
await setCookie({ ...old, isSession: true, value: 'new' }, tab, old);
assert(jar.length === 2 && jar.some((x) => x.value === 'new'), 'Editing a value changes one cookie in place');
await setCookie({ ...old, isSession: true, path: '/moved' }, tab, old);
assert(ids().join() === 'sid www.shop.test /a ,sid www.shop.test /moved ', 'Changing the path moves only that cookie');
jar = [c({ domain: 'localhost' })];
await setCookie({ ...jar[0], hostOnly: false, isSession: true, value: 'x' }, 'http://localhost/', jar[0]);
assert(jar.some((x) => x.value === 'x'), 'An edit never ends with the edited cookie gone');

console.log(`\nDelete suite: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
