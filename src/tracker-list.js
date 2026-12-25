/**
 * CookieSmith Pro - Bundled tracker list. Data only: no code, never downloaded.
 * Compiled by hand for CookieSmith from vendors' public cookie names and
 * advertising domains. Update TRACKER_LIST_VERSION with every change.
 */

export const TRACKER_LIST_VERSION = '2026-12-25';

// Domains used for advertising or tracking. Subdomains match too.
export const TRACKER_DOMAINS = {
  'doubleclick.net': ['Google', 'advertising'],
  'adnxs.com': ['Microsoft (Xandr)', 'advertising'],
  'clarity.ms': ['Microsoft Clarity', 'session analytics'],
  'amazon-adsystem.com': ['Amazon', 'advertising'],
  'adsrvr.org': ['The Trade Desk', 'advertising'],
  'rubiconproject.com': ['Magnite', 'advertising'],
  'pubmatic.com': ['PubMatic', 'advertising'],
  'openx.net': ['OpenX', 'advertising'],
  'casalemedia.com': ['Index Exchange', 'advertising'],
  'criteo.com': ['Criteo', 'advertising'],
  'criteo.net': ['Criteo', 'advertising'],
  'bidswitch.net': ['BidSwitch', 'advertising'],
  '3lift.com': ['TripleLift', 'advertising'],
  'sharethrough.com': ['Sharethrough', 'advertising'],
  'smartadserver.com': ['Equativ', 'advertising'],
  'adform.net': ['Adform', 'advertising'],
  'mathtag.com': ['MediaMath', 'advertising'],
  'contextweb.com': ['PulsePoint', 'advertising'],
  'lijit.com': ['Sovrn', 'advertising'],
  'gumgum.com': ['GumGum', 'advertising'],
  'yieldmo.com': ['Yieldmo', 'advertising'],
  'teads.tv': ['Teads', 'advertising'],
  'taboola.com': ['Taboola', 'advertising'],
  'outbrain.com': ['Outbrain', 'advertising'],
  'turn.com': ['Amobee', 'advertising'],
  'everesttech.net': ['Adobe Advertising', 'advertising'],
  'demdex.net': ['Adobe Audience Manager', 'audience data'],
  'bluekai.com': ['Oracle BlueKai', 'audience data'],
  'krxd.net': ['Salesforce (Krux)', 'audience data'],
  'crwdcntrl.net': ['Lotame', 'audience data'],
  'agkn.com': ['Neustar', 'audience data'],
  'rlcdn.com': ['LiveRamp', 'cross-site identity'],
  'tapad.com': ['Tapad', 'cross-site identity'],
  'id5-sync.com': ['ID5', 'cross-site identity'],
  'liadm.com': ['LiveIntent', 'cross-site identity'],
  'scorecardresearch.com': ['Comscore', 'audience measurement'],
  'quantserve.com': ['Quantcast', 'audience measurement']
};

// Cookie names set by tracking scripts on the sites that use them. "*" matches
// any run of characters. An optional last item limits the name to one domain.
export const TRACKER_COOKIES = [
  ['_ga', 'Google Analytics', 'analytics'],
  ['_ga_*', 'Google Analytics', 'analytics'],
  ['_gid', 'Google Analytics', 'analytics'],
  ['_gat*', 'Google Analytics', 'analytics'],
  ['__utma', 'Google Analytics', 'analytics'],
  ['__utmz', 'Google Analytics', 'analytics'],
  ['_gcl_*', 'Google Ads', 'ad conversion tracking'],
  ['_fbp', 'Meta Pixel', 'advertising'],
  ['_fbc', 'Meta Pixel', 'ad conversion tracking'],
  ['fr', 'Meta', 'advertising', 'facebook.com'],
  ['_uetsid', 'Microsoft Advertising', 'ad conversion tracking'],
  ['_uetvid', 'Microsoft Advertising', 'ad conversion tracking'],
  ['MUID', 'Microsoft', 'advertising', 'bing.com'],
  ['_clck', 'Microsoft Clarity', 'session analytics'],
  ['_clsk', 'Microsoft Clarity', 'session analytics'],
  ['_hjSession*', 'Hotjar', 'session analytics'],
  ['_ttp', 'TikTok Pixel', 'advertising'],
  ['_pin_unauth', 'Pinterest Tag', 'advertising'],
  ['_scid', 'Snap Pixel', 'advertising'],
  ['_rdt_uuid', 'Reddit Pixel', 'advertising'],
  ['li_fat_id', 'LinkedIn', 'ad conversion tracking'],
  ['li_sugr', 'LinkedIn', 'advertising', 'linkedin.com'],
  ['personalization_id', 'X (Twitter)', 'advertising', 'twitter.com'],
  ['guest_id_ads', 'X (Twitter)', 'advertising'],
  ['__hstc', 'HubSpot', 'analytics'],
  ['hubspotutk', 'HubSpot', 'analytics'],
  ['_mkto_trk', 'Adobe Marketo', 'marketing analytics'],
  ['AMCV_*', 'Adobe Experience Cloud', 'analytics'],
  ['s_vi', 'Adobe Analytics', 'analytics'],
  ['mp_*_mixpanel', 'Mixpanel', 'analytics'],
  ['ajs_anonymous_id', 'Segment', 'analytics'],
  ['ajs_user_id', 'Segment', 'analytics'],
  ['AMP_*', 'Amplitude', 'analytics'],
  ['amplitude_id*', 'Amplitude', 'analytics'],
  ['_pk_id*', 'Matomo', 'analytics'],
  ['__qca', 'Quantcast', 'audience measurement'],
  ['cto_bundle', 'Criteo', 'advertising'],
  ['optimizelyEndUserId', 'Optimizely', 'testing and analytics'],
  ['_vwo_uuid*', 'VWO', 'testing and analytics']
];
