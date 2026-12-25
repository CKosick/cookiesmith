# Privacy Policy for CookieSmith

**Last Updated:** December 25, 2026

## The Short Version: We Collect Nothing

CookieSmith is built on a single core principle: **Trust is the product.**

- **Zero Data Collection:** We do not collect, track, or transmit any personal data, cookie data, browsing history, or analytics.
- **100% Local Execution:** CookieSmith operates entirely inside your local browser. All cookie reading, editing, import, and export operations happen on your device.
- **Zero Telemetry / Zero Analytics:** CookieSmith contains no analytics SDKs, no tracking pixels, no telemetry pings, and no third-party scripts.
- **Zero Network Traffic:** DevTools network inspection will confirm that CookieSmith makes zero outbound network requests—ever.
- **Open Source & Auditable:** CookieSmith's source code is 100% open source. Anyone can inspect, build, and verify the extension.

---

## 1. What Data We Collect
**None.** CookieSmith does not collect any personally identifiable information (PII), browsing history, keystrokes, IP addresses, or cookie values.

## 2. What Permissions We Request & Why
CookieSmith requests only the minimal permissions necessary to inspect and manage cookies on the pages you choose to visit:

| Permission | Purpose |
| :--- | :--- |
| `cookies` | Reads, adds, edits, and deletes cookies when you use the popup. It also counts the active tab's cookies for the toolbar badge, including while the popup is closed. Cookie values never leave your device. |
| `activeTab` | Used strictly to identify the current tab's hostname and protocol so the popup displays only cookies relevant to your active page. |
| `storage` | Stores data on your device only: whether you dismissed the first-run guide and, if you use CookieSmith Pro, your license key and the cookie profiles you save. |
| Host Permissions (`<all_urls>`) | Lets CookieSmith work with cookies on whichever site you open it on. With CookieSmith Pro, it also lets you search cookies across all sites and check them against a bundled list of known trackers, when you open those tools. |

## 3. How Data Is Stored
The free features keep cookie contents in memory only while the popup is open. No data is ever transmitted to remote servers, cloud databases, or third parties.

**CookieSmith Pro profiles:** Saved profiles contain full cookie contents, which can include sign-in cookies. They are stored only on your device, only when you save them, and they are not encrypted. Deleting a profile or removing CookieSmith deletes them. Files you export are yours to protect.

**CookieSmith Pro license key:** CookieSmith Pro is unlocked with a license key bought on a separate storefront site, which handles payment under its own privacy policy. The key you enter is checked on your device. CookieSmith collects nothing from it and sends nothing.

## 4. Third-Party Services
CookieSmith does not integrate with any third-party APIs, CDNs, crash-reporters, or advertising networks.

## 5. Contact & Audits
If you have any questions, feedback, or security audit inquiries, please contact:
- **Project Lead:** Cliff
- **Repository:** [https://github.com/CKosick/cookiesmith](https://github.com/CKosick/cookiesmith)
- **Support / Inquiries:** cliff@cookiesmith.dev
