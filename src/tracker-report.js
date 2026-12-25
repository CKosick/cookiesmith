/**
 * CookieSmith Pro - Browser-wide tracker report
 *
 * Compares every cookie in the browser with the bundled list. The cookies API
 * does not say which page loaded a tracker, so results are never attributed to
 * the current page. Cookie values are left out of the report.
 */

import { TRACKER_LIST_VERSION, TRACKER_DOMAINS, TRACKER_COOKIES } from './tracker-list.js';

export const SCOPE_NOTE = 'This report covers your whole browser. It does not show which page set or uses a cookie, and the results are not about the page you have open.';
export const LIST_NOTE = 'It only finds trackers on the list bundled with CookieSmith, so a cookie that is not listed here may still be used for tracking.';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NAME_RULES = TRACKER_COOKIES.map(([pattern, owner, purpose, onlyDomain]) => ({
  regex: new RegExp(`^${pattern.split('*').map(escapeRegex).join('.*')}$`),
  owner, purpose, onlyDomain
}));

const within = (host, domain) => host === domain || host.endsWith('.' + domain);

export function matchTracker(cookie) {
  const host = String(cookie.domain || '').replace(/^\./, '').toLowerCase();
  for (const [domain, [owner, purpose]] of Object.entries(TRACKER_DOMAINS)) {
    if (within(host, domain)) return `${domain} is a known ${purpose} domain (${owner})`;
  }
  const rule = NAME_RULES.find((r) => r.regex.test(cookie.name) && (!r.onlyDomain || within(host, r.onlyDomain)));
  return rule ? `This name is used by ${rule.owner} for ${rule.purpose}` : null;
}

export function buildReport(cookies, now = new Date()) {
  const findings = [];
  for (const cookie of cookies) {
    const reason = matchTracker(cookie);
    if (!reason) continue;
    findings.push({
      name: cookie.name,
      domain: cookie.domain,
      reason,
      partitionedTo: cookie.partitionKey ? cookie.partitionKey.topLevelSite : ''
    });
  }
  findings.sort((a, b) => a.domain.replace(/^\./, '').localeCompare(b.domain.replace(/^\./, '')) || a.name.localeCompare(b.name));
  return { createdAt: now.toISOString(), listVersion: TRACKER_LIST_VERSION, scanned: cookies.length, findings };
}

const summary = (r) => `${r.findings.length} known tracking cookie${r.findings.length === 1 ? '' : 's'} found among ${r.scanned} cookies in this browser.`;

export function reportToText(report) {
  const rows = report.findings.map((f) =>
    `${f.name}\n  Domain: ${f.domain}\n  Why: ${f.reason}${f.partitionedTo ? `\n  Partitioned to: ${f.partitionedTo}` : ''}`);
  return [
    'CookieSmith tracker report (whole browser)',
    `Created: ${report.createdAt}`,
    `Tracker list: ${report.listVersion}`,
    '', summary(report), SCOPE_NOTE, LIST_NOTE, '',
    rows.join('\n\n') || 'No known tracking cookies found.', ''
  ].join('\n');
}

export function reportToHtml(report) {
  const esc = (v) => String(v).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
  const rows = report.findings.map((f) =>
    `<tr><td>${esc(f.name)}</td><td>${esc(f.domain)}</td><td>${esc(f.reason)}</td><td>${esc(f.partitionedTo)}</td></tr>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>CookieSmith tracker report</title>
<style>body{font:14px/1.5 system-ui,sans-serif;max-width:900px;margin:32px auto;padding:0 16px;color:#111}table{border-collapse:collapse;width:100%}th,td{text-align:left;vertical-align:top;border-bottom:1px solid #ddd;padding:6px 8px;overflow-wrap:anywhere}</style></head>
<body><h1>CookieSmith tracker report (whole browser)</h1>
<p>Created: ${esc(report.createdAt)}<br>Tracker list: ${esc(report.listVersion)}</p>
<p><strong>${esc(summary(report))}</strong></p><p>${esc(SCOPE_NOTE)}</p><p>${esc(LIST_NOTE)}</p>
<table><thead><tr><th>Cookie</th><th>Domain</th><th>Why it is listed</th><th>Partitioned to</th></tr></thead>
<tbody>
${rows || '<tr><td colspan="4">No known tracking cookies found.</td></tr>'}
</tbody></table></body></html>
`;
}
