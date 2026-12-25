/**
 * CookieSmith - 3rd Party filter (partitioned / CHIPS cookies)
 * The chrome.cookies stub below follows behavior measured in Chromium 159:
 * a query without partitionKey returns unpartitioned cookies only, and
 * topLevelSite accepts the tab's full origin and is reduced to its site.
 */
import fs from 'fs';

let passed = 0;
let failed = 0;
function assert(condition, label) {
  if (condition) { passed++; console.log(`  ✓ ${label}`); }
  else { failed++; console.error(`  ✗ ${label}`); }
}

const key = (site, cross) => ({ topLevelSite: site, hasCrossSiteAncestor: cross });
const base = { path: '/', secure: true, httpOnly: true, sameSite: 'no_restriction', storeId: '0', value: 'v' };
const jar = [
  { ...base, name: 'own', domain: 'www.shop.co.nz' },
  { ...base, name: 'own_part', domain: 'www.shop.co.nz', partitionKey: key('https://shop.co.nz', false) },
  { ...base, name: 'own_sibling', domain: '.pay.shop.co.nz', partitionKey: key('https://shop.co.nz', true) },
  { ...base, name: 'trk', domain: '.tracker.test', partitionKey: key('https://shop.co.nz', true) },
  { ...base, name: 'same_suffix', domain: '.ads.co.nz', partitionKey: key('https://shop.co.nz', true) },
  { ...base, name: 'lookalike', domain: '.notshop.co.nz', partitionKey: key('https://shop.co.nz', true) },
  { ...base, name: 'elsewhere', domain: '.tracker.test', partitionKey: key('https://news.test', true) },
  { ...base, name: 'plain_third', domain: '.plain.test' }
];
const siteOf = (origin) => {
  const u = new URL(origin);
  return `${u.protocol}//${u.hostname.split('.').slice(u.hostname.endsWith('.co.nz') ? -3 : -2).join('.')}`;
};
const setCalls = [];
let getAllThrows = false;
globalThis.chrome = {
  runtime: {},
  cookies: {
    async getAll(q) {
      if (getAllThrows) throw new Error('unsupported');
      return jar.filter((c) => {
        if (!q.partitionKey) { if (c.partitionKey) return false; }
        else if (!c.partitionKey || c.partitionKey.topLevelSite !== siteOf(q.partitionKey.topLevelSite)) return false;
        const d = c.domain.replace(/^\./, '');
        if (q.url) { const h = new URL(q.url).hostname; return h === d || h.endsWith('.' + d); }
        if (q.domain) return d === q.domain || d.endsWith('.' + q.domain);
        return true;
      });
    },
    async set(d) { setCalls.push(d); return d; },
    async remove(d) { return d; }
  }
};

const { getCookies, getThirdPartyCookies, enrichCookie, setCookie } = await import('../src/cookie-manager.js');
const tab = {
  isSupported: true, url: 'https://www.shop.co.nz/cart', origin: 'https://www.shop.co.nz',
  hostname: 'www.shop.co.nz', baseDomain: 'co.nz', protocol: 'https:'
};

console.log('\n[3rd Party source]');
const third = await getThirdPartyCookies(tab);
const names = third.map((c) => c.name).sort().join();
assert(names === 'lookalike,same_suffix,trk', `Only this site's third-party cookies are returned (got ${names})`);
assert(third.every((c) => c.isThirdParty && c.partitionKey), 'Each is flagged isThirdParty and keeps its partitionKey');
assert((await getThirdPartyCookies({ isSupported: false })).length === 0, 'Unsupported tab returns none');
getAllThrows = true;
const warn = console.warn; console.warn = () => {};
assert((await getThirdPartyCookies(tab)).length === 0, 'A browser without partitionKey support returns none, without throwing');
console.warn = warn;
getAllThrows = false;

console.log('\n[Free list unchanged]');
assert((await getCookies(tab)).map((c) => c.name).join() === 'own', 'getCookies still returns no partitioned or third-party cookies');

console.log('\n[Classification]');
const flix = { hostname: 'flix.com', baseDomain: 'flix.com' };
assert(enrichCookie({ name: 'a', domain: '.netflix.com' }, flix).isThirdParty === true, 'Lookalike domain suffix is third-party');
assert(enrichCookie({ name: 'a', domain: '.api.flix.com' }, flix).isThirdParty === false, 'Real subdomain stays first-party');

console.log('\n[Editing keeps the partition]');
const trk = third.find((c) => c.name === 'trk') || {};
await setCookie({ ...trk, sameSite: 'lax', secure: false }, tab.url, trk);
assert(setCalls.at(-1).partitionKey?.topLevelSite === 'https://shop.co.nz', 'setCookie writes into the same partition');
assert(setCalls.at(-1).secure === true, 'Partitioned cookies are always written Secure (Chrome refuses them otherwise)');

console.log('\n[Popup wiring]');
const popup = fs.readFileSync(new URL('../popup/popup.js', import.meta.url), 'utf8');
const submit = popup.slice(popup.indexOf("form.addEventListener('submit'"), popup.indexOf('// Add Cookie Modal Logic'));
assert(submit.includes('partitionKey: cookie.partitionKey'), 'Inline editor passes partitionKey on save');
assert(/deleteAllCookies\(state\.rawCookies,/.test(popup), 'Clear All still covers only the site list');
assert(/exportCookiesToJson\(state\.rawCookies\)/.test(popup), 'Export still covers only the site list');
assert(/activeFilter === 'thirdparty' \? state\.thirdPartyCookies : state\.rawCookies/.test(popup), '3rd Party chip lists the third-party source');

console.log(`\nThird-party suite: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
