/* AltMapper - configuration
 * After creating the Gumroad product, replace gumroadProductId and buyUrl.
 */
(function (root) {
  root.AltMapper = root.AltMapper || {};
  root.AltMapper.config = {
    productName: 'AltMapper',
    freeLimit: 25,
    gumroadProductId: 'REPLACE_WITH_GUMROAD_PRODUCT_ID',
    buyUrl: 'https://gumroad.com/l/altmapper',
    supportEmail: 'majdsong7@gmail.com',
    cacheDays: 30
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
