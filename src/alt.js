/* AltMapper - alt text engine
 * Turns Shopify row data into descriptive, non-duplicated alt text.
 * No AI, no network: deterministic templates the seller controls.
 */
(function (root) {
  'use strict';

  var DEFAULT_TEMPLATE = '{title} | {variant} | {type}';
  var TOKENS = ['title', 'variant', 'type', 'vendor', 'option1', 'option2', 'option3', 'filename', 'index', 'handle'];
  var DEFAULT_VARIANT_LABELS = { 'default title': true, 'default': true, '': true };

  function collapse(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }

  function tidy(rendered) {
    var s = collapse(rendered);
    s = s.replace(/\s*\|\s*/g, ' | ');
    s = s.replace(/(\|\s*){2,}/g, '| ');
    s = s.replace(/\s*[–—-]\s*(?=[–—-])/g, ' ');
    s = s.replace(/^[\s|,–—-]+/, '').replace(/[\s|,–—]+$/, '');
    s = s.replace(/\s*,\s*,+/g, ', ');
    s = s.replace(/\s{2,}/g, ' ').trim();
    return s;
  }

  function truncate(text, maxLength) {
    var limit = Number(maxLength) > 0 ? Number(maxLength) : 125;
    if (text.length <= limit) return text;
    var cut = text.slice(0, limit);
    var lastSpace = cut.lastIndexOf(' ');
    if (lastSpace >= Math.floor(limit * 0.6)) cut = cut.slice(0, lastSpace);
    return cut.replace(/[\s|,–—-]+$/, '');
  }

  /** "https://cdn.shopify.com/.../IMG_2043-blue.jpeg?v=1699" -> "IMG 2043 blue" */
  function filenameFromSrc(src) {
    var raw = collapse(src);
    if (!raw) return '';
    raw = raw.split('#')[0].split('?')[0];
    var base = raw.substring(raw.lastIndexOf('/') + 1);
    try {
      base = decodeURIComponent(base);
    } catch (e) { /* keep raw */ }
    base = base.replace(/\.[a-z0-9]{2,5}$/i, '');
    base = base.replace(/[_\-.]+/g, ' ');
    base = base.replace(/\b[0-9a-f]{6,}\b/gi, ' ');
    return collapse(base);
  }

  function fillTemplate(template, ctx) {
    var tpl = String(template == null ? '' : template);
    if (!tpl.trim()) tpl = DEFAULT_TEMPLATE;
    return tpl.replace(/\{(\w+)\}/g, function (match, key) {
      var value = ctx[key.toLowerCase()];
      return value == null ? '' : String(value);
    });
  }

  function buildContext(input) {
    var variant = collapse(input.variant);
    if (DEFAULT_VARIANT_LABELS[variant.toLowerCase()]) variant = '';
    var ctx = {
      title: collapse(input.title),
      variant: variant,
      type: collapse(input.type),
      vendor: collapse(input.vendor),
      option1: collapse(input.option1),
      option2: collapse(input.option2),
      option3: collapse(input.option3),
      filename: filenameFromSrc(input.imageSrc) || collapse(input.filename),
      index: input.index == null ? '' : String(input.index),
      handle: collapse(input.handle)
    };
    ctx.position = ctx.index;
    return ctx;
  }

  /**
   * Generate one alt text value.
   * @param {object} input {title, variant, type, vendor, option1..3, imageSrc, handle, index}
   * @param {object} options {template, maxLength}
   */
  function generate(input, options) {
    var opts = options || {};
    var ctx = buildContext(input || {});
    var text = tidy(fillTemplate(opts.template, ctx));
    if (!text) {
      var fallback = ctx.title || ctx.filename || ctx.handle || 'Product photo';
      text = ctx.index ? fallback + ' photo ' + ctx.index : fallback;
    }
    return truncate(text, opts.maxLength || 125);
  }

  /** Adds " (2)", " (3)" ... only when two images would otherwise share identical text. */
  function makeUnique(text, seen, maxLength) {
    var limit = Number(maxLength) > 0 ? Number(maxLength) : 125;
    var base = text;
    var n = 2;
    while (seen[text]) {
      text = truncate(base, Math.max(10, limit - 5)) + ' (' + n + ')';
      n += 1;
    }
    seen[text] = true;
    return text;
  }

  var api = {
    DEFAULT_TEMPLATE: DEFAULT_TEMPLATE,
    TOKENS: TOKENS,
    generate: generate,
    makeUnique: makeUnique,
    truncate: truncate,
    tidy: tidy,
    filenameFromSrc: filenameFromSrc
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AltMapper = root.AltMapper || {};
  root.AltMapper.alt = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
