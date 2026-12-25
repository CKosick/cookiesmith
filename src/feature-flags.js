/**
 * CookieSmith Feature Flags & Architecture Seam
 * 
 * These flags decide which Pro features a build contains. They do not unlock
 * anything: Pro features also need a valid license key (src/license.js), and
 * the free features never depend on either.
 */

export const FEATURE_FLAGS = {
  // Master Pro switch: shows the Pro button in the popup header
  PRO_FEATURES_ENABLED: true,

  SAVED_PROFILES: true,      // Save and restore a site's cookies under a name
  EXTRA_FORMATS: true,       // Netscape cookies.txt and Cookie header strings
  CROSS_DOMAIN_SEARCH: true, // Search, edit and delete cookies across all sites
  TRACKER_REPORT: true,      // Browser-wide report of known tracking cookies

  // Not built:
  TEAM_SHARING: false,       // Encrypted peer cookie sharing
  EXPORT_TEMPLATES: false,   // Curl, Postman, Puppeteer code export templates
  COOKIE_WATCHER: false      // Real-time cookie alteration notifications
};

/**
 * Check if a specific feature is enabled.
 * @param {keyof typeof FEATURE_FLAGS} featureName 
 * @returns {boolean}
 */
export function isFeatureEnabled(featureName) {
  return Boolean(FEATURE_FLAGS[featureName]);
}
