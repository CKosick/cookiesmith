/**
 * CookieSmith Pro - Netscape cookies.txt and Cookie header formats
 *
 * cookies.txt has no field for SameSite or partitioning. Like the common
 * "#HttpOnly_" prefix, CookieSmith carries them in a comment that other tools
 * ignore, on the line directly above the cookie it describes:
 *   # CookieSmith: {"sameSite":"lax"}
 * A Cookie header carries names and values only.
 */

const META = '# CookieSmith: ';
const SAME_SITE = ['no_restriction', 'lax', 'strict', 'unspecified'];

export function toNetscape(cookies) {
  const lines = [
    '# Netscape HTTP Cookie File',
    '# Exported by CookieSmith. The "# CookieSmith:" lines hold SameSite and',
    '# partition details, which this format has no field for. Other tools ignore them.',
    ''
  ];
  const skipped = [];
  for (const c of cookies) {
    // The format is tab separated and a name has no escape for a tab.
    if (/[\t\r\n]/.test(c.name) || /[\r\n]/.test(c.value || '')) {
      skipped.push(c.name);
      continue;
    }
    const meta = { sameSite: c.sameSite || 'unspecified' };
    if (c.partitionKey) meta.partitionKey = c.partitionKey;
    const bare = c.domain.replace(/^\./, '');
    lines.push(META + JSON.stringify(meta));
    lines.push([
      (c.httpOnly ? '#HttpOnly_' : '') + (c.hostOnly ? bare : '.' + bare),
      c.hostOnly ? 'FALSE' : 'TRUE',
      c.path || '/',
      c.secure ? 'TRUE' : 'FALSE',
      c.expirationDate ? Math.round(c.expirationDate) : 0,
      c.name,
      c.value || ''
    ].join('\t'));
  }
  return { text: lines.join('\n') + '\n', skipped };
}

function readMeta(line) {
  try {
    const raw = JSON.parse(line.slice(META.length));
    const meta = {};
    if (SAME_SITE.includes(raw.sameSite)) meta.sameSite = raw.sameSite;
    if (raw.partitionKey && typeof raw.partitionKey.topLevelSite === 'string') {
      meta.partitionKey = { topLevelSite: raw.partitionKey.topLevelSite };
      if (typeof raw.partitionKey.hasCrossSiteAncestor === 'boolean') {
        meta.partitionKey.hasCrossSiteAncestor = raw.partitionKey.hasCrossSiteAncestor;
      }
    }
    return meta;
  } catch {
    return {};
  }
}

export function parseNetscape(text) {
  const cookies = [];
  const errors = [];
  let meta = {};
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, i) => {
    let line = raw;
    if (line.startsWith(META)) {
      meta = readMeta(line);
      return;
    }
    const httpOnly = line.startsWith('#HttpOnly_');
    if (httpOnly) line = line.slice('#HttpOnly_'.length);
    else if (line.startsWith('#') || !line.trim()) return;

    const own = meta;
    meta = {};
    const fields = line.split('\t');
    const [domain, subdomains, path, secure, expiry, name] = fields;
    const expires = Number(expiry);
    if (fields.length < 6 || !domain || !Number.isFinite(expires) ||
        !/^(true|false)$/i.test(subdomains) || !/^(true|false)$/i.test(secure)) {
      errors.push(`Line ${i + 1} is not a cookies.txt entry`);
      return;
    }
    const cookie = {
      name,
      value: fields.slice(6).join('\t'),
      domain,
      path: path || '/',
      secure: /^true$/i.test(secure),
      httpOnly,
      hostOnly: !/^true$/i.test(subdomains) && !domain.startsWith('.'),
      sameSite: 'unspecified',
      ...own
    };
    if (expires > 0) cookie.expirationDate = expires;
    cookies.push(cookie);
  });
  return { cookies, errors };
}

export function toHeader(cookies) {
  return cookies.map((c) => `${c.name}=${c.value || ''}`).join('; ');
}

export function parseHeader(text) {
  const cookies = [];
  const errors = [];
  for (const part of text.trim().replace(/^cookie:/i, '').split(/[;\r\n]/)) {
    const pair = part.trim();
    if (!pair) continue;
    const eq = pair.indexOf('=');
    if (eq < 0) errors.push(`"${pair.slice(0, 40)}" has no "="`);
    else cookies.push({ name: pair.slice(0, eq).trim(), value: pair.slice(eq + 1).trim() });
  }
  return { cookies, errors };
}

/**
 * Turn header pairs into full cookies for one page. A name the page already has
 * keeps its other settings and only changes value; otherwise a second cookie
 * with the same name would be sent next to the first. New names become session
 * cookies for this host.
 */
export function headerToCookies(pairs, pageCookies, pageUrl) {
  const url = new URL(pageUrl);
  return pairs.map((pair) => {
    const existing = pageCookies.find((c) => c.name === pair.name);
    if (existing) return { ...existing, value: pair.value };
    return {
      ...pair,
      domain: url.hostname,
      path: '/',
      secure: url.protocol === 'https:',
      httpOnly: false,
      hostOnly: true,
      sameSite: 'unspecified'
    };
  });
}
