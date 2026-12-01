/* AltMapper - CSV layer
 * Zero-dependency RFC 4180 parser/serializer that preserves what Shopify exports:
 * BOM, line endings, quoting style decisions are re-made minimally on output,
 * every untouched cell keeps its exact string.
 */
(function (root) {
  'use strict';

  function detectEol(text) {
    var i = text.indexOf('\n');
    if (i === -1) return '\n';
    return i > 0 && text.charAt(i - 1) === '\r' ? '\r\n' : '\n';
  }

  /**
   * Parse CSV text.
   * @param {string} input
   * @returns {{rows: string[][], meta: {bom: string, eol: string, trailingNewline: boolean}}}
   */
  function parse(input) {
    var text = String(input == null ? '' : input);
    var bom = '';
    if (text.charCodeAt(0) === 0xfeff) {
      bom = '\ufeff';
      text = text.slice(1);
    }
    var eol = detectEol(text);
    var trailingNewline = /\r?\n$/.test(text);

    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;
    var i = 0;
    var len = text.length;

    while (i < len) {
      var ch = text.charAt(i);

      if (inQuotes) {
        if (ch === '"') {
          if (text.charAt(i + 1) === '"') {
            field += '"';
            i += 2;
            continue;
          }
          inQuotes = false;
          i += 1;
          continue;
        }
        field += ch;
        i += 1;
        continue;
      }

      if (ch === '"' && field.length === 0) {
        inQuotes = true;
        i += 1;
        continue;
      }
      if (ch === ',') {
        row.push(field);
        field = '';
        i += 1;
        continue;
      }
      if (ch === '\r' && text.charAt(i + 1) === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i += 2;
        continue;
      }
      if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
    }

    // Last field/row: only push if there is content or we are inside a row.
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    } else if (rows.length === 0 && text.length === 0) {
      rows.push(['']);
    }

    return { rows: rows, meta: { bom: bom, eol: eol, trailingNewline: trailingNewline } };
  }

  function needsQuoting(cell) {
    return /[",\r\n]/.test(cell) || /^\s|\s$/.test(cell);
  }

  function encodeCell(cell) {
    var value = cell == null ? '' : String(cell);
    if (!needsQuoting(value)) return value;
    return '"' + value.replace(/"/g, '""') + '"';
  }

  /**
   * Serialize rows back to CSV text.
   * @param {string[][]} rows
   * @param {{bom?: string, eol?: string, trailingNewline?: boolean}} [meta]
   */
  function stringify(rows, meta) {
    var m = meta || {};
    var eol = m.eol || '\n';
    var out = rows.map(function (row) {
      return row.map(encodeCell).join(',');
    }).join(eol);
    if (m.trailingNewline !== false) out += eol;
    return (m.bom || '') + out;
  }

  var api = { parse: parse, stringify: stringify, detectEol: detectEol };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AltMapper = root.AltMapper || {};
  root.AltMapper.csv = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
