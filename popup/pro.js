/**
 * CookieSmith Pro - Panel controller
 *
 * Everything Pro lives in one panel behind the header's Pro button. Without a
 * valid key the panel shows only the unlock form, and nothing else in the
 * popup changes.
 */

import { isFeatureEnabled } from '../src/feature-flags.js';
import { getCookies, enrichCookie, filterAndSortCookies } from '../src/cookie-manager.js';
import { loadLicense, activateLicense, removeLicense } from '../src/license.js';
import * as profiles from '../src/profiles.js';
import * as formats from '../src/cookie-formats.js';
import { buildReport, reportToText, reportToHtml, SCOPE_NOTE } from '../src/tracker-report.js';

const SEARCH_LIMIT = 200;
const $ = (id) => document.getElementById(id);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const TABS = [
  { id: 'profiles', flag: 'SAVED_PROFILES', open: openProfiles },
  { id: 'formats', flag: 'EXTRA_FORMATS', open: openFormats },
  { id: 'search', flag: 'CROSS_DOMAIN_SEARCH', open: openSearch },
  { id: 'trackers', flag: 'TRACKER_REPORT', open: openTrackers }
];

let app;            // helpers and state shared by popup.js
let activeTab = '';
let site = '';
let report = null;
let undoRestore = null; // { site, cookies } held in popup memory only

export function initPro(shared) {
  app = shared;
  if (!isFeatureEnabled('PRO_FEATURES_ENABLED')) return;
  $('btnOpenPro').classList.remove('hidden');
  $('btnOpenPro').addEventListener('click', openPanel);
  $('proUnlockForm').addEventListener('submit', onUnlock);
  $('btnRemoveLicense').addEventListener('click', guarded(onRemoveLicense));
  for (const tab of TABS) {
    const button = $(`proTab-${tab.id}`);
    button.classList.toggle('hidden', !isFeatureEnabled(tab.flag));
    button.addEventListener('click', guarded(() => showTab(tab.id)));
  }

  $('profileSaveForm').addEventListener('submit', guarded(onSaveProfile));
  $('btnExportProfiles').addEventListener('click', guarded(onExportProfiles));
  $('profileImportFile').addEventListener('change', guarded(onImportProfiles));
  $('btnUndoRestore').addEventListener('click', guarded(onUndoRestore));

  $('formatSource').addEventListener('change', guarded(refreshFormatExport));
  $('formatType').addEventListener('change', guarded(refreshFormatExport));
  $('btnCopyFormat').addEventListener('click', guarded(onCopyFormat));
  $('btnDownloadFormat').addEventListener('click', guarded(onDownloadFormat));
  $('formatImportFile').addEventListener('change', guarded(onFormatFile));
  $('btnImportFormat').addEventListener('click', guarded(onImportFormat));

  let timer = null;
  $('proSearchInput').addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(guarded(runSearch), 120);
  });

  $('btnDownloadReportText').addEventListener('click', guarded(() => downloadReport('txt')));
  $('btnDownloadReportHtml').addEventListener('click', guarded(() => downloadReport('html')));
}

/** popup.js calls this after any cookie change so open Pro lists stay current. */
export async function onCookiesReloaded() {
  if (activeTab === 'search' && !$('proPanel').classList.contains('hidden')) await runSearch();
}

function guarded(fn) {
  return async (event) => {
    if (event && event.type === 'submit') event.preventDefault();
    try {
      await fn(event);
    } catch (err) {
      app.showToast(err.message, true);
    }
  };
}

function download(text, filename, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  app.showToast(`Downloaded ${filename}`);
}

const today = () => new Date().toISOString().slice(0, 10);
const safeName = (text) => text.replace(/[^a-zA-Z0-9.-]+/g, '_').slice(0, 60);

// ---------------------------------------------------------------- License

async function openPanel() {
  const license = await loadLicense().catch((err) => ({ valid: false, message: err.message }));
  showLocked(license);
  app.openModal($('proPanel'));
  if (license.valid) await guarded(() => showTab(activeTab || firstTab()))();
}

const firstTab = () => TABS.find((t) => isFeatureEnabled(t.flag)).id;

function showLocked(license) {
  $('proLocked').classList.toggle('hidden', license.valid);
  $('proUnlocked').classList.toggle('hidden', !license.valid);
  $('licenseError').textContent = license.valid ? '' : license.message;
}

async function onUnlock(event) {
  event.preventDefault();
  let license;
  try {
    license = await activateLicense($('licenseInput').value);
  } catch (err) {
    license = { valid: false, message: `The key could not be saved: ${err.message}` };
  }
  showLocked(license);
  if (!license.valid) return;
  $('licenseInput').value = '';
  app.showToast('CookieSmith Pro unlocked');
  await guarded(() => showTab(firstTab()))();
}

async function onRemoveLicense() {
  await removeLicense();
  undoRestore = null;
  showLocked({ valid: false, message: '' });
  app.showToast('Key removed. Saved profiles are kept.');
}

async function showTab(id) {
  activeTab = id;
  for (const tab of TABS) {
    const selected = tab.id === id;
    $(`proTab-${tab.id}`).classList.toggle('active', selected);
    $(`proTab-${tab.id}`).setAttribute('aria-selected', String(selected));
    $(`proView-${tab.id}`).classList.toggle('hidden', !selected);
  }
  await TABS.find((t) => t.id === id).open();
}

// --------------------------------------------------------------- Profiles

async function findSite() {
  try {
    site = await profiles.getSite(app.state.tabInfo);
    return '';
  } catch (err) {
    site = '';
    return err.message;
  }
}

async function openProfiles() {
  const problem = await findSite();
  $('profileSite').textContent = site ? `Current site: ${site}` : problem;
  $('btnSaveProfile').disabled = !site;
  await renderProfiles();
}

async function renderProfiles() {
  const list = await profiles.listProfiles();
  list.sort((a, b) => (b.site === site) - (a.site === site));
  $('profileList').replaceChildren(...list.map(profileRow));
  $('profileEmpty').classList.toggle('hidden', list.length > 0);
  $('btnExportProfiles').disabled = list.length === 0;
  $('btnUndoRestore').classList.toggle('hidden', !undoRestore || undoRestore.site !== site);

  const { used, quota } = await profiles.storageUse();
  const nearlyFull = used > quota * 0.8;
  $('profileStorage').classList.toggle('hidden', !nearlyFull);
  $('profileStorage').textContent = nearlyFull
    ? `Storage is ${Math.round(100 * used / quota)}% full. Export your profiles to a file, then delete ones you do not need.` : '';
}

function profileRow(profile) {
  const row = document.createElement('div');
  row.className = 'pro-row';
  row.setAttribute('role', 'listitem');
  const esc = app.escapeHtml;
  const here = profile.site === site;
  const label = esc(profile.name);
  row.innerHTML = `
    <div class="pro-row-text">
      <div class="pro-row-title">${label}</div>
      <div class="pro-row-sub">${esc(profile.site)} · ${plural(profile.cookies.length, 'cookie')} · ${esc(new Date(profile.savedAt).toLocaleDateString())}</div>
    </div>
    <div class="pro-row-actions">
      <button type="button" class="btn btn-primary btn-sm" data-act="restore" aria-label="Restore ${label}" ${here ? 'title="Replace this site\'s cookies with this profile"' : `disabled title="Open ${esc(profile.site)} to restore this profile"`}>Restore</button>
      <button type="button" class="btn btn-secondary btn-sm" data-act="rename" aria-label="Rename ${label}">Rename</button>
      <button type="button" class="btn btn-danger-ghost btn-sm" data-act="delete" aria-label="Delete ${label}">Delete</button>
    </div>`;
  const on = (act, fn) => row.querySelector(`[data-act="${act}"]`).addEventListener('click', guarded(fn));
  on('restore', () => restoreProfile(profile));
  on('rename', () => startRename(row, profile));
  on('delete', (event) => confirmDelete(event.currentTarget || row.querySelector('[data-act="delete"]'), profile));
  return row;
}

async function onSaveProfile() {
  const profile = await profiles.saveProfile($('profileName').value, site, await profiles.collectSiteCookies(site));
  $('profileName').value = '';
  app.showToast(`Saved "${profile.name}" with ${plural(profile.cookies.length, 'cookie')}`);
  await renderProfiles();
}

async function replaceCookies(cookies, doneText) {
  const result = await profiles.replaceSiteCookies(site, cookies);
  // The whole cookie set changed, so a pending single-cookie Undo must end.
  app.endUndoOffer();
  await app.reloadCookies();
  const problems = [];
  if (result.expired) problems.push(`${result.expired} had expired`);
  if (result.failed.length) problems.push(`${result.failed.length} could not be set`);
  if (result.notRemoved) problems.push(`${result.notRemoved} old could not be removed`);
  if (result.failed.length) console.warn('CookieSmith: cookies not restored:', result.failed);
  app.showToast(`${doneText}: ${plural(result.written, 'cookie')}${problems.length ? ` (${problems.join(', ')})` : ''}. Reload the page.`,
    result.failed.length > 0 || result.notRemoved > 0);
  return result;
}

async function restoreProfile(profile) {
  if (!profile.cookies.some((c) => !c.expirationDate || c.expirationDate > Date.now() / 1000)) {
    throw new Error('Every cookie in this profile has expired, so nothing was changed.');
  }
  const { previous } = await replaceCookies(profile.cookies, `Restored "${profile.name}"`);
  undoRestore = { site, cookies: previous };
  await renderProfiles();
}

async function onUndoRestore() {
  const { cookies } = undoRestore;
  undoRestore = null;
  await replaceCookies(cookies, 'Put back the previous cookies');
  await renderProfiles();
}

function startRename(row, profile) {
  const form = document.createElement('form');
  form.className = 'pro-inline-form';
  form.innerHTML = `<input class="form-input" maxlength="80" aria-label="New name" value="${app.escapeHtml(profile.name)}">
    <button type="submit" class="btn btn-primary btn-sm">Save</button>
    <button type="button" class="btn btn-secondary btn-sm">Cancel</button>`;
  form.addEventListener('submit', guarded(async () => {
    await profiles.renameProfile(profile, form.querySelector('input').value);
    await renderProfiles();
  }));
  form.querySelector('[type="button"]').addEventListener('click', guarded(renderProfiles));
  row.replaceChildren(form);
  form.querySelector('input').select();
}

// Deleting a profile cannot be undone, so the button asks once in place.
async function confirmDelete(button, profile) {
  if (button.dataset.armed) {
    await profiles.deleteProfile(profile.id);
    app.showToast(`Deleted profile "${profile.name}"`);
    await renderProfiles();
    return;
  }
  button.dataset.armed = 'true';
  button.textContent = 'Really delete?';
  setTimeout(() => {
    delete button.dataset.armed;
    button.textContent = 'Delete';
  }, 4000);
}

async function onExportProfiles() {
  download(profiles.exportProfiles(await profiles.listProfiles()), `cookiesmith-profiles-${today()}.json`, 'application/json');
}

async function onImportProfiles() {
  const input = $('profileImportFile');
  const file = input.files[0];
  if (!file) return;
  const text = await file.text();
  input.value = '';
  try {
    const { imported, skipped } = await profiles.importProfiles(text);
    app.showToast(`Imported ${plural(imported, 'profile')}${skipped ? `, skipped ${skipped} with no usable cookies` : ''}`, imported === 0);
  } finally {
    await renderProfiles();
  }
}

// ---------------------------------------------------------------- Formats

let formatExport = { text: '', filename: '' };

async function openFormats() {
  const problem = await findSite();
  const list = await profiles.listProfiles();
  const options = [];
  if (site) options.push(['page', 'This page'], ['site', `All of ${site}`]);
  options.push(...list.map((p) => [p.id, `Profile: ${p.name} (${p.site})`]));
  const previous = $('formatSource').value;
  $('formatSource').replaceChildren(...options.map(([value, text]) => new Option(text, value)));
  if (options.some(([value]) => value === previous)) $('formatSource').value = previous;
  $('formatProblem').textContent = problem;
  $('btnImportFormat').disabled = !site;
  await refreshFormatExport();
}

/** Cookies the browser would send with a request for this page. */
async function pageCookies() {
  const own = await getCookies(app.state.tabInfo);
  const all = await profiles.collectSiteCookies(site);
  const { hostname, pathname, protocol } = new URL(app.state.tabInfo.url);
  const partitioned = all.filter((c) => {
    if (!c.partitionKey || c.partitionKey.hasCrossSiteAncestor || protocol !== 'https:') return false;
    const domain = c.domain.replace(/^\./, '');
    const hostOk = hostname === domain || (!c.hostOnly && hostname.endsWith('.' + domain));
    const base = c.path.replace(/\/$/, '');
    return hostOk && (pathname === base || pathname.startsWith(base + '/'));
  });
  return [...own, ...partitioned];
}

async function sourceCookies() {
  const source = $('formatSource').value;
  if (source === 'page') return { label: site, cookies: await pageCookies() };
  if (source === 'site') return { label: site, cookies: await profiles.collectSiteCookies(site) };
  const profile = (await profiles.listProfiles()).find((p) => p.id === source);
  return profile ? { label: `${profile.site}-${profile.name}`, cookies: profile.cookies } : { label: '', cookies: [] };
}

async function refreshFormatExport() {
  const { label, cookies } = await sourceCookies();
  const header = $('formatType').value === 'header';
  const out = header ? { text: formats.toHeader(cookies), skipped: [] } : formats.toNetscape(cookies);
  formatExport = { text: out.text, filename: `${safeName(label || 'cookies')}-${header ? 'header' : 'cookies'}.txt` };
  $('formatOutput').value = cookies.length ? out.text : '';
  $('btnCopyFormat').disabled = $('btnDownloadFormat').disabled = cookies.length === 0;
  $('formatNote').textContent = (header
    ? 'Names and values only. Domain, path, expiry, Secure, HttpOnly and SameSite are not included. Use JSON or cookies.txt to keep them.'
    : 'Keeps every field. SameSite is stored in a comment line that other tools ignore.') +
    (out.skipped.length ? ` Skipped ${plural(out.skipped.length, 'cookie')} this format cannot hold: ${out.skipped.join(', ')}.` : '');
}

async function onCopyFormat() {
  try {
    await navigator.clipboard.writeText(formatExport.text);
  } catch (err) {
    throw new Error(`Copy failed: ${err.message}`);
  }
  app.showToast('Copied to clipboard');
}

async function onDownloadFormat() {
  download(formatExport.text, formatExport.filename, 'text/plain');
}

async function onFormatFile() {
  const input = $('formatImportFile');
  if (input.files[0]) $('formatInput').value = await input.files[0].text();
  input.value = '';
}

async function onImportFormat() {
  const text = $('formatInput').value;
  if (!text.trim()) throw new Error('Paste some cookies or choose a file first.');
  // A cookies.txt entry always has tabs; a Cookie header never does.
  const netscape = /^#|\t/m.test(text);
  const parsed = netscape ? formats.parseNetscape(text) : formats.parseHeader(text);
  if (parsed.cookies.length === 0) throw new Error(parsed.errors[0] || 'No cookies found in this text.');
  const cookies = netscape ? parsed.cookies
    : formats.headerToCookies(parsed.cookies, await pageCookies(), app.state.tabInfo.url);

  const notes = [];
  if (parsed.errors.length) notes.push(`${parsed.errors.length} not readable: ${parsed.errors[0]}`);
  const profileName = $('formatProfileName').value.trim();
  if (profileName) {
    const other = cookies.filter((c) => !profiles.belongsToSite(c, site)).length;
    const saved = await profiles.saveProfile(profileName, site, cookies);
    if (other) notes.push(`${other} for other sites left out`);
    app.showToast(`Saved "${saved.name}" with ${plural(saved.cookies.length, 'cookie')}${notes.length ? ` (${notes.join('; ')})` : ''}`);
  } else {
    const result = await profiles.writeCookies(cookies);
    if (result.expired) notes.push(`${result.expired} had expired`);
    if (result.failed.length) notes.push(`${result.failed.length} refused by the browser`);
    app.endUndoOffer();
    await app.reloadCookies();
    app.showToast(`Imported ${result.written} of ${plural(cookies.length, 'cookie')}${notes.length ? ` (${notes.join('; ')})` : ''}`, result.written === 0);
  }
  $('formatInput').value = '';
  $('formatProfileName').value = '';
  await openFormats();
}

// ----------------------------------------------------- Search all sites

const allCookies = () => chrome.cookies.getAll({ partitionKey: {} });
let searchRun = 0;

async function openSearch() {
  await runSearch();
  $('proSearchInput').focus();
}

async function runSearch() {
  const run = ++searchRun;
  const all = await allCookies();
  if (run !== searchRun) return; // a newer search has started
  const query = $('proSearchInput').value.trim();
  if (!query) {
    $('proSearchStatus').textContent = `${plural(all.length, 'cookie')} across all sites. Type a name, domain or value.`;
    $('proSearchResults').replaceChildren();
    return;
  }
  const found = filterAndSortCookies(all.map((c) => enrichCookie(c, null)), { search: query });
  $('proSearchStatus').textContent = found.length > SEARCH_LIMIT
    ? `${found.length} matches. Showing the first ${SEARCH_LIMIT}; type more to narrow them down.`
    : `${found.length} match${found.length === 1 ? '' : 'es'}`;
  $('proSearchResults').replaceChildren(...found.slice(0, SEARCH_LIMIT).map((cookie) => {
    const card = app.createCookieCard(cookie);
    if (cookie.partitionKey) {
      const badge = document.createElement('span');
      badge.className = 'badge badge-thirdparty';
      badge.textContent = `Partitioned to ${cookie.partitionKey.topLevelSite}`;
      card.querySelector('.card-badges-row').append(badge);
    }
    return card;
  }));
}

// --------------------------------------------------------------- Trackers

async function openTrackers() {
  report = buildReport(await allCookies());
  $('trackerScope').textContent = SCOPE_NOTE;
  $('trackerSummary').textContent = `${plural(report.findings.length, 'known tracking cookie')} among ${report.scanned} in this browser (list ${report.listVersion})`;
  $('trackerResults').replaceChildren(...report.findings.map((finding) => {
    const row = document.createElement('div');
    row.className = 'pro-row pro-row-stack';
    row.setAttribute('role', 'listitem');
    const line = (className, text) => {
      const el = document.createElement('div');
      el.className = className;
      el.textContent = text;
      return el;
    };
    row.append(line('pro-row-title mono', finding.name),
      line('pro-row-sub', finding.domain + (finding.partitionedTo ? ` · partitioned to ${finding.partitionedTo}` : '')),
      line('pro-row-sub', finding.reason));
    return row;
  }));
}

async function downloadReport(kind) {
  const html = kind === 'html';
  download(html ? reportToHtml(report) : reportToText(report), `cookiesmith-tracker-report-${today()}.${kind}`, html ? 'text/html' : 'text/plain');
}
