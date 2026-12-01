/* AltMapper - licensing
 * Gumroad license keys, verified from the browser (Gumroad allows CORS).
 * The result is cached so the tool keeps working offline for 30 days.
 */
(function (root) {
  'use strict';

  var CACHE_KEY = 'altmapper.license.v1';
  var ENDPOINT = 'https://api.gumroad.com/v2/licenses/verify';

  function readCache() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.key || !parsed.at) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function writeCache(key) {
    try {
      root.localStorage.setItem(CACHE_KEY, JSON.stringify({ key: key, at: Date.now() }));
    } catch (e) { /* private mode */ }
  }

  function clearCache() {
    try {
      root.localStorage.removeItem(CACHE_KEY);
    } catch (e) { /* ignore */ }
  }

  function ageInDays(cache, days) {
    return (Date.now() - Number(cache.at)) < days * 86400000;
  }

  /**
   * @param {string} key
   * @param {{productId: string, cacheDays?: number, devUnlock?: boolean}} opts
   * @returns {Promise<{valid: boolean, reason?: string, offline?: boolean}>}
   */
  function verify(key, opts) {
    var options = opts || {};
    var productId = options.productId || '';
    var trimmed = String(key || '').trim();

    if (options.devUnlock) return Promise.resolve({ valid: true, reason: 'dev' });
    if (!trimmed) return Promise.resolve({ valid: false, reason: 'empty' });
    if (!productId || productId.indexOf('REPLACE_WITH') === 0) {
      return Promise.resolve({ valid: false, reason: 'not-configured' });
    }
    if (typeof root.fetch !== 'function') {
      return Promise.resolve({ valid: false, reason: 'offline' });
    }

    var body = new URLSearchParams();
    body.set('product_id', productId);
    body.set('license_key', trimmed);
    body.set('increment_uses_count', 'false');

    return root.fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (response.ok && data && data.success) {
          var purchase = data.purchase || {};
          if (purchase.refunded || purchase.chargebacked || purchase.disputed) {
            clearCache();
            return { valid: false, reason: 'refunded' };
          }
          writeCache(trimmed);
          return { valid: true };
        }
        var message = data && data.message ? String(data.message) : 'That license key was not recognised.';
        clearCache();
        return { valid: false, reason: 'invalid', message: message };
      });
    }).catch(function () {
      var cached = readCache();
      if (cached && cached.key === trimmed && ageInDays(cached, options.cacheDays || 30)) {
        return { valid: true, offline: true };
      }
      return { valid: false, reason: 'offline' };
    });
  }

  function isLicensed(opts) {
    var options = opts || {};
    if (options.devUnlock) return true;
    var cached = readCache();
    return !!(cached && ageInDays(cached, options.cacheDays || 30));
  }

  var api = { verify: verify, isLicensed: isLicensed, readCache: readCache, clearCache: clearCache };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AltMapper = root.AltMapper || {};
  root.AltMapper.license = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
