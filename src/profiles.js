/**
 * CookieSmith Pro - Saved cookie profiles
 *
 * A profile is a named copy of every cookie belonging to one site, including
 * cookies partitioned to it. Profiles live in chrome.storage.local, one entry
 * per profile, and are never sent anywhere.
 */

import { buildCookieUrl } from './cookie-manager.js';

const PREFIX = 'cookiesmith_profile_';
const FILE_FORMAT = 'cookiesmith-profiles';
const FIELDS = ['name', 'value', 'domain', 'path', 'secure', 'httpOnly', 'sameSite', 'hostOnly', 'expirationDate', 'partitionKey'];

export const STORAGE_FULL_MESSAGE = 'Not enough storage left for this profile. Export your profiles to a file, delete some, then try again.';

const pickFields = (cookie) => Object.fromEntries(
  FIELDS.filter((f) => cookie[f] !== undefined).map((f) => [f, cookie[f]])
);
const hostOf = (url) => new URL(url).hostname;
const isExpired = (cookie) => Boolean(cookie.expirationDate) && cookie.expirationDate <= Date.now() / 1000;

/** True if the cookie is the site's own, or is partitioned to the site. */
export function belongsToSite(cookie, site) {
  try {
    if (cookie.partitionKey) return hostOf(cookie.partitionKey.topLevelSite) === site;
  } catch {
    return false;
  }
  const domain = String(cookie.domain || '').replace(/^\./, '').toLowerCase();
  return domain === site || domain.endsWith('.' + site);
}

/**
 * The tab's site (registrable domain), as Chrome computes it. getBaseDomain is
 * not used: it treats e.g. every .co.nz site as one, and restoring a profile
 * deletes cookies across the whole site.
 */
export async function getSite(tabInfo) {
  if (!tabInfo || !tabInfo.isSupported || !/^https?:$/.test(tabInfo.protocol)) {
    throw new Error('Open a website in this tab first.');
  }
  if (tabInfo.tab.incognito) {
    throw new Error('Profiles are not available in Incognito windows.');
  }
  const { partitionKey } = await chrome.cookies.getPartitionKey({ tabId: tabInfo.tab.id, frameId: 0 });
  return hostOf(partitionKey.topLevelSite);
}

/** Every cookie of a site: its own, its subdomains', and those partitioned to it. */
export async function collectSiteCookies(site) {
  const sets = await Promise.all([ // a query without partitionKey returns unpartitioned cookies only
    chrome.cookies.getAll({ domain: site }),
    chrome.cookies.getAll({ partitionKey: { topLevelSite: `https://${site}` } }),
    chrome.cookies.getAll({ partitionKey: { topLevelSite: `http://${site}` } })
  ]);
  return sets.flat();
}

/**
 * Write cookies exactly as recorded. setCookie is not used because it trims
 * names, rounds expiry and changes flags, which suits a form, not a restore.
 */
export async function writeCookies(cookies) {
  const result = { written: 0, expired: 0, failed: [] };
  for (const cookie of cookies) {
    if (isExpired(cookie)) {
      result.expired++;
      continue;
    }
    const { hostOnly, domain, ...rest } = pickFields(cookie);
    const details = { ...rest, url: buildCookieUrl(cookie) };
    if (!hostOnly && domain) details.domain = domain;
    try {
      if (!await chrome.cookies.set(details)) throw new Error('refused by the browser');
      result.written++;
    } catch (err) {
      result.failed.push({ name: cookie.name, error: err.message });
    }
  }
  return result;
}

/** Replace all of a site's cookies. Returns the previous set so it can be undone. */
export async function replaceSiteCookies(site, cookies) {
  const previous = (await collectSiteCookies(site)).map(pickFields);
  for (const cookie of previous) {
    const details = { url: buildCookieUrl(cookie), name: cookie.name };
    if (cookie.partitionKey) details.partitionKey = cookie.partitionKey;
    // One removal can also take a same-named cookie with it, so a "nothing
    // removed" answer is normal. What is left is checked below instead.
    await chrome.cookies.remove(details).catch(() => {});
  }
  const leftover = await collectSiteCookies(site);
  const result = await writeCookies(cookies.filter((c) => belongsToSite(c, site)));
  return { ...result, notRemoved: leftover.length, previous };
}

export async function listProfiles() {
  const all = await chrome.storage.local.get(null);
  return Object.entries(all)
    .filter(([key]) => key.startsWith(PREFIX))
    .map(([, profile]) => profile)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

async function store(profile) {
  try {
    await chrome.storage.local.set({ [PREFIX + profile.id]: profile });
  } catch (err) {
    throw new Error(/quota/i.test(err.message) ? STORAGE_FULL_MESSAGE : err.message);
  }
  return profile;
}

function cleanName(name) {
  const clean = String(name || '').trim().slice(0, 80);
  if (!clean) throw new Error('Give the profile a name.');
  return clean;
}

async function assertNameFree(name, site, exceptId) {
  const taken = (await listProfiles()).some((p) =>
    p.id !== exceptId && p.site === site && p.name.toLowerCase() === name.toLowerCase());
  if (taken) throw new Error(`You already have a profile called "${name}" for ${site}.`);
}

export async function saveProfile(name, site, cookies) {
  const clean = cleanName(name);
  const own = cookies.filter((c) => belongsToSite(c, site)).map(pickFields);
  if (own.length === 0) throw new Error(`There are no cookies for ${site} to save.`);
  await assertNameFree(clean, site);
  return store({ id: crypto.randomUUID(), name: clean, site, savedAt: Date.now(), cookies: own });
}

export async function renameProfile(profile, name) {
  const clean = cleanName(name);
  await assertNameFree(clean, profile.site, profile.id);
  return store({ ...profile, name: clean });
}

export async function deleteProfile(id) {
  await chrome.storage.local.remove(PREFIX + id);
}

export function exportProfiles(profiles) {
  return JSON.stringify({
    format: FILE_FORMAT,
    version: 1,
    profiles: profiles.map(({ name, site, savedAt, cookies }) => ({ name, site, savedAt, cookies }))
  }, null, 2);
}

/** Add profiles from an exported file. Never overwrites an existing profile. */
export async function importProfiles(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  if (!data || data.format !== FILE_FORMAT || !Array.isArray(data.profiles)) {
    throw new Error('This is not a CookieSmith profiles file.');
  }
  if (data.version !== 1) throw new Error('This file was made by a newer version of CookieSmith.');

  const usable = data.profiles.map((p) => {
    if (!p || typeof p.site !== 'string' || typeof p.name !== 'string' || !p.name.trim() || !Array.isArray(p.cookies)) return null;
    const cookies = p.cookies
      .filter((c) => c && typeof c.name === 'string' && typeof c.domain === 'string' && belongsToSite(c, p.site))
      .map(pickFields);
    return cookies.length ? { ...p, cookies } : null;
  }).filter(Boolean);

  const names = new Set((await listProfiles()).map((p) => `${p.site}\n${p.name.toLowerCase()}`));
  for (const p of usable) {
    const base = cleanName(p.name);
    let name = base;
    for (let n = 2; names.has(`${p.site}\n${name.toLowerCase()}`); n++) name = `${base} (${n})`;
    names.add(`${p.site}\n${name.toLowerCase()}`);
    await store({ id: crypto.randomUUID(), name, site: p.site, savedAt: Number(p.savedAt) || Date.now(), cookies: p.cookies });
  }
  return { imported: usable.length, skipped: data.profiles.length - usable.length };
}

export async function storageUse() {
  const used = await chrome.storage.local.getBytesInUse(null);
  return { used, quota: chrome.storage.local.QUOTA_BYTES };
}
