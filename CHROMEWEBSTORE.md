# Chrome Web Store Listing — CookieSmith

> Last Updated: 2026-12-25 (Pro release draft, not submitted. Needs Cliff's approval.)

## Store Listing

**Extension Name** [REQUIRED]
CookieSmith - Cookie Editor & Inspector

**Short Description** [REQUIRED]
Inspect, edit, create, and delete cookies for the current tab. 100% local, open-source cookie editor with zero telemetry.

**Detailed Description** [REQUIRED]
CookieSmith is an open-source, private, and lightweight cookie manager built for developers, testers, and security professionals who demand complete control and absolute privacy.

TRUST IS THE PRODUCT
Following the deprecation of Manifest V2, the browser extension landscape was plagued by malicious cookie editor clones and untrusted copycats. CookieSmith is built to restore trust. It is 100% open source from day one, contains zero tracking pixels, zero analytics SDKs, and zero telemetry. It makes zero outbound network requests. All cookie inspections, modifications, imports, and exports happen entirely in your local browser on your device.

KEY FEATURES
- View all cookies set by the active website with instant flag indicators (Secure, HttpOnly, SameSite, Session, Expiry).
- Edit any cookie value, domain, path, expiration date, or security flags in place.
- Add new cookies with an intuitive, pre-populated form.
- Delete individual cookies with one click or clear all cookies for the site.
- Real-time search across cookie names, domains, and values with instant matching.
- Filter cookies by Session, Persistent, Secure, and HttpOnly, and list third-party cookies partitioned to the current site.
- Sort cookies by name, expiration date, or size.
- Export cookies to standard JSON format (compatible with EditThisCookie and automated testing workflows) via clipboard or file download.
- Import cookies from a JSON file or pasted JSON, with per-item error reporting.
- Built strictly for Manifest V3 with an ephemeral service worker lifecycle.

Everything above is free and complete, with no limits or time trial.

COOKIESMITH PRO (OPTIONAL, $10 ONE TIME)
- Saved profiles: save all of a site's cookies under a name and restore them in one click, for example to switch between two accounts.
- More formats: import and export Netscape cookies.txt and Cookie header strings. Header strings carry names and values only.
- Search all sites: find, edit, and delete cookies on any site from one panel.
- Tracker report: list known tracking cookies across your whole browser, with the reason for each, and save it as text or HTML. It is not specific to the page you have open.
Pro is unlocked with a license key that is checked on your device. There is no account and no subscription.

HOW TO USE IT
1. Click the CookieSmith icon in your browser toolbar while on any webpage.
2. View the complete list of cookies for the current site.
3. Click any cookie row to expand its details and edit its value, flags, or expiration date.
4. Click "Add" to create a new cookie, or use "Import" / "Export" to transfer cookies as JSON.
5. Use "Clear All" whenever you need a clean session reset.

PRIVACY & PERMISSIONS
CookieSmith does not collect or transmit your personal data, browsing activity, or cookie contents. The free features do not store cookie contents. If you use Pro, cookie contents are stored only on your device, and only in the profiles you choose to save. Profiles are not encrypted.
CookieSmith requests only the permissions it needs to show and manage cookies for the site you are on, keep the cookie count badge current, and, with Pro, search cookies across all sites and check them against its bundled tracker list.
CookieSmith Pro is unlocked with a license key bought on a separate storefront site, which handles payment under its own privacy policy. The key you enter is checked on your device. CookieSmith collects nothing from it and sends nothing.

SUPPORT & SOURCE CODE
CookieSmith is fully open source. You can inspect the source code, verify network silence in Chrome DevTools, report issues, and submit feedback via GitHub.
CookieSmith is built and published by Cliff Kosick and is not affiliated with any other extension using a similar name.

**Category** [REQUIRED]
Developer Tools

**Single Purpose** [REQUIRED]
View and manage browser cookies in a local popup interface.

**Primary Language** [REQUIRED]
English

---

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|---|---|---|---|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Small Icon | 48×48 PNG | ✅ Ready | `icons/icon-48.png` |
| Action Icon | 16×16 PNG | ✅ Ready | `icons/icon-16.png` |
| Screenshot 1 [REQUIRED] | 1280×800 | 🟡 Dev Ready | `assets/screenshot-1-list-and-search.png` |
| Screenshot 2 [RECOMMENDED] | 1280×800 | 🟡 Dev Ready | `assets/screenshot-2-inline-editor.png` |
| Screenshot 3 [RECOMMENDED] | 1280×800 | 🟡 Dev Ready | `assets/screenshot-3-import-export.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 | ⬜ Optional | `assets/promo-small.png` |
| Marquee Promo Tile | 1400×560 | ⬜ Optional | `assets/promo-marquee.png` |

### Screenshot Notes
- **Screenshot 1:** Clean overview of CookieSmith popup open on a site displaying cookie list, search filter chips (Session, Persistent, Secure, HttpOnly, 3rd Party), and domain count pill.
- **Screenshot 2:** Detailed view of the expanded cookie editor showing value editing, domain/path inputs, expiration date picker, and flag toggles (Secure, HttpOnly, SameSite).
- **Screenshot 3:** Import/Export modal showing clean standard JSON export and one-click copy/download.

---

## Permissions Justification

| Permission | Type | Justification |
|---|---|---|
| `cookies` | permissions | Reads, creates, edits and deletes cookies when the user acts in the popup, and reads the active tab's cookie count to show it on the toolbar badge. Cookie contents never leave the device. |
| `activeTab` | permissions | Allows detecting the active tab's hostname and protocol when the user clicks the extension action, so CookieSmith displays cookies relevant strictly to that active webpage. |
| `storage` | permissions | Stores a flag recording that the user dismissed the first-run guide and, for Pro users, their license key and the cookie profiles they choose to save. Nothing is synced off the device. |
| `<all_urls>` | host_permissions | Required by Chrome's extension security model for the `chrome.cookies` API to inspect and manage cookies on whichever website the user chooses to open CookieSmith on. The free features read cookies only for the site in the active tab. With Pro, the user can also search cookies across all sites and list known tracking cookies. Cookies are read locally, and the extension never makes web requests. |

---

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

CookieSmith does not collect, transmit, or share any user data.

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|---|---|---|---|---|
| Personally identifiable info | No | No | None | No |
| Health info | No | No | None | No |
| Financial info | No | No | None | No |
| Authentication info | No | No | None | No |
| Personal communications | No | No | None | No |
| Location | No | No | None | No |
| Web history | No | No | None | No |
| User activity | No | No | None | No |
| Website content | No | No | None | No |

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

---

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
`https://ckosick.github.io/cookiesmith/privacy.html` (Hosted on GitHub Pages from repository root `/`)

---

## Distribution

**Visibility**: Public
**Regions**: All regions
**Pricing**: Free, with an optional $10 one-time Pro license sold on a separate storefront (storefront to be confirmed)

---

## Developer Info

**Publisher Name** [REQUIRED]
Cliff Kosick (CookieSmith)

**Contact Email** [REQUIRED]
cliff@cookiesmith.dev

**Support URL / Email** [RECOMMENDED]
`https://github.com/CKosick/cookiesmith/issues`

**Homepage URL** [RECOMMENDED]
`https://github.com/CKosick/cookiesmith`

---

## Version History

| Version | Date | Changes | Status |
|---|---|---|---|
| 1.0.0 | 2026-10-05 | Initial Free MVP release. Full Manifest V3 compliance, zero telemetry, local JSON import/export, real-time cookie inspection, editing, and deletion. | Draft |

---

## Review Notes

### Known Issues / Limitations
- Chrome internal pages (such as `chrome://extensions` or `about:blank`) do not allow cookie inspection by design. CookieSmith detects these pages and displays a clear explanatory message.
- The 3rd Party filter lists only partitioned (CHIPS) third-party cookies for the current top-level site. Chrome does not record which site unpartitioned third-party cookies belong to, so they are not shown.
