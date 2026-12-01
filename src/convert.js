/* AltMapper - Shopify converter
 * Maps a Shopify product CSV to a new CSV with generated image alt text.
 * Only the "Image Alt Text" column is written; everything else is preserved.
 */
(function (root) {
  'use strict';

  var alt = (typeof module !== 'undefined' && module.exports)
    ? require('./alt.js')
    : (root.AltMapper && root.AltMapper.alt);

  var COLUMNS = {
    handle: 'handle',
    title: 'title',
    vendor: 'vendor',
    type: 'type',
    option1Name: 'option1 name',
    option1Value: 'option1 value',
    option2Name: 'option2 name',
    option2Value: 'option2 value',
    option3Name: 'option3 name',
    option3Value: 'option3 value',
    imageSrc: 'image src',
    imagePosition: 'image position',
    alt: 'image alt text'
  };

  function normalizeHeader(cell) {
    return String(cell == null ? '' : cell).replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function buildIndex(header) {
    var index = {};
    header.forEach(function (cell, i) {
      var key = normalizeHeader(cell);
      if (!(key in index)) index[key] = i;
    });
    var map = {};
    Object.keys(COLUMNS).forEach(function (name) {
      var pos = index[COLUMNS[name]];
      map[name] = pos === undefined ? -1 : pos;
    });
    return map;
  }

  function variantLabel(row, map) {
    var parts = [];
    ['option1Value', 'option2Value', 'option3Value'].forEach(function (k) {
      if (map[k] < 0) return;
      var value = String(row[map[k]] || '').trim();
      if (value && value.toLowerCase() !== 'default title') parts.push(value);
    });
    return parts.join(' / ');
  }

  function validate(rows) {
    if (!rows || rows.length < 2) {
      return 'This file has no data rows. Export your products from Shopify and try again.';
    }
    var map = buildIndex(rows[0]);
    if (map.alt < 0) {
      return 'No "Image Alt Text" column found. In Shopify: Products > Export > All products > CSV.';
    }
    if (map.imageSrc < 0) {
      return 'No "Image Src" column found. This does not look like a Shopify product export.';
    }
    if (map.handle < 0) {
      return 'No "Handle" column found. This does not look like a Shopify product export.';
    }
    return null;
  }

  /**
   * @param {string[][]} rows
   * @param {{template?: string, maxLength?: number, skipExisting?: boolean, uniquePerProduct?: boolean}} options
   */
  function convert(rows, options) {
    var opts = options || {};
    var maxLength = opts.maxLength || 125;
    var skipExisting = opts.skipExisting !== false;
    var uniquePerProduct = opts.uniquePerProduct !== false;

    var error = validate(rows);
    if (error) return { error: error };

    var out = rows.map(function (row) { return row.slice(); });
    var map = buildIndex(rows[0]);
    var seenByHandle = {};
    var seenImages = {};
    var images = [];
    var stats = { rows: rows.length - 1, products: 0, images: 0, filled: 0, kept: 0, empty: 0, repeated: 0 };
    var handles = {};
    var lastHandle = '';
    var productMeta = {};

    function cell(row, key) {
      return map[key] >= 0 ? String(row[map[key]] == null ? '' : row[map[key]]) : '';
    }

    /* Some exports repeat the product only on the first row; carry the last
     * non-empty title/vendor/type forward per handle so image-only rows still
     * describe the right product. */
    function productContext(row, handle) {
      var meta = productMeta[handle] || (productMeta[handle] = { title: '', vendor: '', type: '' });
      ['title', 'vendor', 'type'].forEach(function (key) {
        var value = cell(row, key).trim();
        if (value) meta[key] = value;
      });
      return meta;
    }

    for (var r = 1; r < rows.length; r++) {
      var row = rows[r];
      if (!row || row.length === 0) continue;
      var handle = map.handle >= 0 ? String(row[map.handle] || '').trim() : '';
      var src = String(row[map.imageSrc] || '').trim();
      if (handle) {
        lastHandle = handle;
      } else if (src && lastHandle) {
        handle = lastHandle;
      }
      if (handle) handles[handle] = true;
      if (!src) { stats.empty++; continue; }

      var meta = productContext(row, handle);
      var existing = map.alt >= 0 ? String(row[map.alt] || '') : '';
      var imageKey = handle + '|' + src;
      var record = seenImages[imageKey];

      if (!record) {
        record = {
          handle: handle,
          title: meta.title,
          imageSrc: src,
          position: map.imagePosition >= 0 ? String(row[map.imagePosition] || '') : '',
          existing: existing,
          generated: '',
          status: 'filled',
          rows: []
        };
        seenImages[imageKey] = record;
        stats.images++;

        if (existing.trim() && skipExisting) {
          record.status = 'kept';
          record.generated = existing;
          stats.kept++;
        } else {
          var text = alt.generate({
            title: record.title,
            variant: variantLabel(row, map),
            type: meta.type,
            vendor: meta.vendor,
            option1: map.option1Value >= 0 ? row[map.option1Value] : '',
            option2: map.option2Value >= 0 ? row[map.option2Value] : '',
            option3: map.option3Value >= 0 ? row[map.option3Value] : '',
            imageSrc: src,
            index: record.position || stats.images,
            handle: handle
          }, { template: opts.template, maxLength: maxLength });

          if (uniquePerProduct) {
            seenByHandle[handle] = seenByHandle[handle] || {};
            text = alt.makeUnique(text, seenByHandle[handle], maxLength);
          }
          record.generated = text;
          stats.filled++;
        }
        images.push(record);
      } else {
        stats.repeated++;
      }

      record.rows.push(r);
      out[r][map.alt] = record.generated;
    }

    stats.products = Object.keys(handles).length;
    return { rows: out, images: images, header: rows[0], stats: stats, map: map };
  }

  var api = { convert: convert, validate: validate, buildIndex: buildIndex, COLUMNS: COLUMNS };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AltMapper = root.AltMapper || {};
  root.AltMapper.convert = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
