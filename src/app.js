/* AltMapper - app shell
 * Vanilla JS, no build step, works from file:// and from static hosting.
 */
(function () {
  'use strict';

  var AM = window.AltMapper || {};
  var cfg = AM.config || {};
  var csv = AM.csv;
  var convert = AM.convert;
  var alt = AM.alt;
  var lic = AM.license;

  var state = {
    rows: null,
    meta: null,
    fileName: '',
    result: null,
    visible: 50,
    licensed: false
  };

  function $(id) { return document.getElementById(id); }

  var el = {
    drop: $('drop'),
    chooseBtn: $('chooseBtn'),
    fileInput: $('fileInput'),
    sampleBtn: $('sampleBtn'),
    filebar: $('filebar'),
    fileName: $('fileName'),
    fileMeta: $('fileMeta'),
    replaceBtn: $('replaceBtn'),
    resetBtn: $('resetBtn'),
    settings: $('settings'),
    template: $('template'),
    tokens: $('tokens'),
    maxLength: $('maxLength'),
    skipExisting: $('skipExisting'),
    unique: $('unique'),
    stats: $('stats'),
    statProducts: $('statProducts'),
    statImages: $('statImages'),
    statFill: $('statFill'),
    statKept: $('statKept'),
    preview: $('preview'),
    previewBody: $('previewBody'),
    rowCount: $('rowCount'),
    moreBtn: $('moreBtn'),
    status: $('status'),
    limitNote: $('limitNote'),
    actionsBar: $('actionsBar'),
    downloadBtn: $('downloadBtn'),
    buyBtn: $('buyBtn'),
    buyBtn2: $('buyBtn2'),
    unlockTop: $('unlockTop'),
    licensePill: $('licensePill'),
    licensePillText: $('licensePillText'),
    modal: $('modal'),
    licenseInput: $('licenseInput'),
    verifyBtn: $('verifyBtn'),
    closeModal: $('closeModal'),
    buyFromModal: $('buyFromModal'),
    modalStatus: $('modalStatus')
  };

  function setStatus(message, isError) {
    el.status.textContent = message || '';
    el.status.className = 'status-line' + (isError ? ' error' : '');
  }

  function extOf(src) {
    var name = String(src || '').split('?')[0];
    var m = name.match(/\.([a-z0-9]{2,5})$/i);
    return m ? m[1].toUpperCase() : 'IMG';
  }

  function baseName(src) {
    var name = String(src || '').split('?')[0].split('#')[0];
    name = name.substring(name.lastIndexOf('/') + 1);
    try { name = decodeURIComponent(name); } catch (e) { /* keep */ }
    return name || 'image';
  }

  function formatBytes(bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  }

  function number(value) { return Number(value || 0).toLocaleString('en-US'); }

  /* ---------- reading files ---------- */

  function readFileText(file) {
    return file.arrayBuffer().then(function (buffer) {
      var bytes = new Uint8Array(buffer);
      var encoding = 'utf-8';
      if (bytes.length > 1) {
        if (bytes[0] === 0xff && bytes[1] === 0xfe) encoding = 'utf-16le';
        else if (bytes[0] === 0xfe && bytes[1] === 0xff) encoding = 'utf-16be';
      }
      /* ignoreBOM keeps the BOM character in the string so the CSV layer can
       * detect it and write it back on export; by default TextDecoder eats it. */
      var decoder = new TextDecoder(encoding, { ignoreBOM: true });
      return decoder.decode(buffer);
    });
  }

  function stripExcelPrefix(text) {
    return String(text).replace(/^sep=(.)\r?\n/i, '');
  }

  function loadText(text, name, size) {
    var clean = stripExcelPrefix(text);
    var parsed;
    try {
      parsed = csv.parse(clean);
    } catch (e) {
      setStatus('That file could not be read as CSV. Export it again from Shopify and retry.', true);
      return;
    }
    var result = convert.convert(parsed.rows, readSettings());
    if (result.error) {
      setStatus(result.error, true);
      return;
    }
    state.rows = parsed.rows;
    state.meta = parsed.meta;
    state.fileName = name;
    state.result = result;
    state.visible = 50;

    el.drop.hidden = true;
    el.filebar.classList.add('is-visible');
    el.fileName.textContent = name;
    el.fileMeta.textContent = number(result.stats.rows) + ' rows · ' +
      number(result.stats.images) + ' images' + (size ? ' · ' + formatBytes(size) : '');
    el.settings.hidden = false;
    el.stats.hidden = false;
    el.preview.hidden = false;
    el.actionsBar.hidden = false;

    render();
    if (!size) {
      setStatus('Sample loaded: ' + number(result.stats.images) + ' images across ' +
        number(result.stats.products) + ' products.');
    } else {
      setStatus('Loaded ' + name + '. Nothing was uploaded anywhere.');
    }
  }

  function handleFile(file) {
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) {
      setStatus('That is not a .csv file. In Shopify choose Products → Export → CSV.', true);
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setStatus('That file is larger than 25 MB. Split the export into smaller batches.', true);
      return;
    }
    setStatus('Reading ' + file.name + '…');
    readFileText(file).then(function (text) {
      loadText(text, file.name, file.size);
    }).catch(function () {
      setStatus('Could not read that file. Try exporting it again from Shopify.', true);
    });
  }

  /* ---------- settings ---------- */

  function readSettings() {
    return {
      template: el.template.value,
      maxLength: Number(el.maxLength.value) || 125,
      skipExisting: el.skipExisting.checked,
      uniquePerProduct: el.unique.checked
    };
  }

  var recomputeTimer = null;
  function scheduleRecompute() {
    clearTimeout(recomputeTimer);
    recomputeTimer = setTimeout(function () {
      if (!state.rows) return;
      var result = convert.convert(state.rows, readSettings());
      if (result.error) { setStatus(result.error, true); return; }
      state.result = result;
      state.visible = 50;
      render();
      setStatus('Regenerated with the current template.');
    }, 220);
  }

  /* ---------- rendering ---------- */

  function render() {
    if (!state.result) return;
    var stats = state.result.stats;
    el.statProducts.textContent = number(stats.products);
    el.statImages.textContent = number(stats.images);
    el.statFill.textContent = number(stats.filled);
    el.statKept.textContent = number(stats.kept);
    renderTable();
    updateLimitNote();
  }

  function updateLimitNote() {
    if (!state.result) return;
    var total = state.result.stats.images;
    var limit = cfg.freeLimit || 25;
    if (state.licensed) {
      el.limitNote.innerHTML = 'Full version · unlimited images. <b>All ' + number(total) + ' images will export.</b>';
      el.downloadBtn.textContent = 'Download CSV';
    } else if (total <= limit) {
      el.limitNote.textContent = 'Free version covers up to ' + limit + ' images. This file fits.';
      el.downloadBtn.textContent = 'Download CSV';
    } else {
      el.limitNote.innerHTML = 'Free export fills the first <b>' + limit + ' of ' + number(total) +
        '</b> images. Unlock once to export the whole catalogue.';
      el.downloadBtn.textContent = 'Download first ' + limit;
    }
    el.downloadBtn.disabled = total === 0;
  }

  function chipFor(image, index) {
    var chip = document.createElement('span');
    var edited = image.userEdited;
    chip.className = 'chip ' + (edited ? 'edited' : image.status);
    chip.textContent = edited ? 'Edited' : image.status === 'kept' ? 'Kept' : 'New';
    return chip;
  }

  function renderTable() {
    var images = state.result.images;
    el.previewBody.textContent = '';
    var shown = Math.min(images.length, state.visible);

    for (var i = 0; i < shown; i++) {
      el.previewBody.appendChild(buildRow(images[i], i));
    }

    el.rowCount.textContent = 'Showing ' + number(shown) + ' of ' + number(images.length) + ' images';
    el.moreBtn.hidden = shown >= images.length;
  }

  function buildRow(image, index) {
    var tr = document.createElement('tr');

    var tdFile = document.createElement('td');
    var cellFile = document.createElement('div');
    cellFile.className = 'cell-file';
    var thumb = document.createElement('span');
    thumb.className = 'thumb';
    thumb.textContent = extOf(image.imageSrc);
    var fname = document.createElement('span');
    fname.className = 'fname';
    fname.textContent = baseName(image.imageSrc);
    fname.title = image.imageSrc;
    cellFile.appendChild(thumb);
    cellFile.appendChild(fname);
    tdFile.appendChild(cellFile);

    var tdProduct = document.createElement('td');
    tdProduct.className = 'cell-product';
    var title = document.createElement('div');
    title.className = 't';
    title.textContent = image.title || image.handle || 'Untitled';
    title.title = image.title || '';
    var handle = document.createElement('div');
    handle.className = 'h';
    handle.textContent = image.handle ? '/' + image.handle : '';
    tdProduct.appendChild(title);
    tdProduct.appendChild(handle);

    var tdOld = document.createElement('td');
    var old = document.createElement('div');
    old.className = 'old-alt' + (image.status === 'filled' && image.existing ? ' replaced' : '');
    old.textContent = image.existing ? image.existing : '—';
    tdOld.appendChild(old);

    var tdNew = document.createElement('td');
    var input = document.createElement('textarea');
    input.className = 'alt-input';
    input.rows = 2;
    input.value = image.generated;
    input.setAttribute('aria-label', 'Alt text for ' + baseName(image.imageSrc));
    input.dataset.index = String(index);
    var counter = document.createElement('span');
    counter.className = 'counter';
    tdNew.appendChild(input);
    tdNew.appendChild(counter);

    function refreshCounter() {
      var max = Number(el.maxLength.value) || 125;
      var len = input.value.length;
      counter.textContent = len + ' / ' + max;
      counter.className = 'counter' + (len > max ? ' over' : '');
      input.style.height = 'auto';
      input.style.height = Math.min(120, Math.max(34, input.scrollHeight)) + 'px';
    }
    refreshCounter();

    input.addEventListener('input', function () {
      var value = input.value;
      image.generated = value;
      image.userEdited = true;
      var chip = tr.querySelector('.chip');
      if (chip) {
        chip.className = 'chip edited';
        chip.textContent = 'Edited';
      }
      for (var r = 0; r < image.rows.length; r++) {
        state.result.rows[image.rows[r]][state.result.map.alt] = value;
      }
      refreshCounter();
    });
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        input.blur();
      }
    });

    var tdStatus = document.createElement('td');
    tdStatus.appendChild(chipFor(image, index));

    tr.appendChild(tdFile);
    tr.appendChild(tdProduct);
    tr.appendChild(tdOld);
    tr.appendChild(tdNew);
    tr.appendChild(tdStatus);
    return tr;
  }

  /* ---------- download ---------- */

  function download() {
    if (!state.result) return;
    var total = state.result.stats.images;
    var limit = state.licensed ? Infinity : (cfg.freeLimit || 25);
    var rows = state.result.rows.map(function (row) { return row.slice(); });

    if (total > limit) {
      state.result.images.slice(limit).forEach(function (image) {
        image.rows.forEach(function (r) {
          rows[r][state.result.map.alt] = image.existing;
        });
      });
    }

    var text = csv.stringify(rows, state.meta);
    var blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var base = state.fileName.replace(/\.csv$/i, '') || 'products';
    a.href = url;
    a.download = base + '-with-alt-text.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);

    if (total > limit) {
      setStatus('Downloaded the first ' + limit + ' images. Unlock to export all ' + number(total) + '.');
    } else {
      setStatus('Downloaded ' + number(total) + ' images of alt text. Import it in Shopify with “Overwrite products with the same handle”.');
    }
  }

  /* ---------- licensing ---------- */

  function updateLicenseUI() {
    if (state.licensed) {
      el.licensePill.dataset.state = 'full';
      el.licensePillText.textContent = 'Licensed';
      el.unlockTop.textContent = 'Licensed';
      el.unlockTop.disabled = true;
      el.buyBtn.hidden = true;
      if (el.buyBtn2) {
        el.buyBtn2.textContent = 'Licensed — thank you';
        el.buyBtn2.removeAttribute('href');
        el.buyBtn2.setAttribute('aria-disabled', 'true');
        el.buyBtn2.style.opacity = '.55';
        el.buyBtn2.style.pointerEvents = 'none';
      }
    } else {
      el.licensePill.dataset.state = 'free';
      el.licensePillText.textContent = 'Free — ' + (cfg.freeLimit || 25) + ' images';
      el.unlockTop.textContent = 'Unlock full version';
      el.unlockTop.disabled = false;
      el.buyBtn.hidden = false;
    }
    if (state.result) updateLimitNote();
  }

  function openModal() {
    el.modal.classList.add('is-open');
    el.modalStatus.textContent = '';
    el.modalStatus.className = 'modal-status';
    setTimeout(function () { el.licenseInput.focus(); }, 30);
  }

  function closeModal() {
    el.modal.classList.remove('is-open');
  }

  function verifyKey() {
    var key = el.licenseInput.value.trim();
    if (!key) {
      el.modalStatus.textContent = 'Paste the key from your receipt first.';
      el.modalStatus.className = 'modal-status error';
      return;
    }
    el.verifyBtn.disabled = true;
    el.modalStatus.textContent = 'Checking with Gumroad…';
    el.modalStatus.className = 'modal-status';

    lic.verify(key, { productId: cfg.gumroadProductId, cacheDays: cfg.cacheDays }).then(function (result) {
      el.verifyBtn.disabled = false;
      if (result.valid) {
        state.licensed = true;
        updateLicenseUI();
        el.licenseInput.value = '';
        closeModal();
        setStatus('Full version unlocked on this device.');
        return;
      }
      var message = 'That key was not accepted.';
      if (result.reason === 'refunded') message = 'This key was refunded or charged back, so it is no longer active.';
      else if (result.reason === 'offline') message = 'Could not reach Gumroad. Check your connection and try again.';
      else if (result.reason === 'not-configured') message = 'Licensing is not configured in this build yet.';
      else if (result.reason === 'invalid' && result.message) message = result.message;
      el.modalStatus.textContent = message;
      el.modalStatus.className = 'modal-status error';
    });
  }

  function withUtm(url, source) {
    if (!url) return url;
    var sep = url.indexOf('?') === -1 ? '?' : '&';
    return url + sep + 'utm_source=altmapper&utm_medium=' + source;
  }

  function buy(source) {
    if (!cfg.buyUrl) return;
    if (/REPLACE/i.test(cfg.gumroadProductId || '')) {
      setStatus('The full version is not on sale yet - the free 25 images work right now. Check back shortly.', true);
      return;
    }
    window.open(withUtm(cfg.buyUrl, source || 'hero'), '_blank', 'noopener');
  }

  /* ---------- wiring ---------- */

  function buildTokenChips() {
    (alt.TOKENS || []).forEach(function (token) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'token';
      button.textContent = '{' + token + '}';
      button.addEventListener('click', function () {
        var input = el.template;
        var start = input.selectionStart || input.value.length;
        var end = input.selectionEnd || input.value.length;
        var text = '{' + token + '}';
        input.value = input.value.slice(0, start) + text + input.value.slice(end);
        input.focus();
        input.selectionStart = input.selectionEnd = start + text.length;
        scheduleRecompute();
      });
      el.tokens.appendChild(button);
    });
  }

  function reset() {
    state.rows = null;
    state.result = null;
    el.drop.hidden = false;
    el.filebar.classList.remove('is-visible');
    el.settings.hidden = true;
    el.stats.hidden = true;
    el.preview.hidden = true;
    el.actionsBar.hidden = true;
    el.previewBody.textContent = '';
    el.downloadBtn.disabled = true;
    el.fileInput.value = '';
    setStatus('');
  }

  function init() {
    buildTokenChips();
    if (cfg.productName) document.title = cfg.productName + ' — bulk alt text for Shopify, from your own CSV';

    if (cfg.supportEmail) {
      var support = $('supportLink');
      if (support) support.href = 'mailto:' + cfg.supportEmail;
    }
    if (cfg.buyUrl) {
      el.buyFromModal.href = cfg.buyUrl;
      if (el.buyBtn2) el.buyBtn2.href = cfg.buyUrl;
    }

    state.licensed = lic.isLicensed({ cacheDays: cfg.cacheDays });
    updateLicenseUI();

    el.drop.addEventListener('click', function (event) {
      if (event.target.closest('button, a, input')) return;
      el.fileInput.click();
    });
    el.chooseBtn.addEventListener('click', function (event) {
      event.stopPropagation();
      el.fileInput.click();
    });
    el.fileInput.addEventListener('change', function (event) {
      handleFile(event.target.files && event.target.files[0]);
    });
    ['dragenter', 'dragover'].forEach(function (name) {
      el.drop.addEventListener(name, function (event) {
        event.preventDefault();
        el.drop.classList.add('is-over');
      });
    });
    ['dragleave', 'drop'].forEach(function (name) {
      el.drop.addEventListener(name, function (event) {
        event.preventDefault();
        el.drop.classList.remove('is-over');
      });
    });
    el.drop.addEventListener('drop', function (event) {
      var file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      handleFile(file);
    });

    el.sampleBtn.addEventListener('click', function (event) {
      event.stopPropagation();
      loadText(AM.sampleCsv || '', 'shopify-products-sample.csv', 0);
    });
    el.replaceBtn.addEventListener('click', function () { el.fileInput.click(); });
    el.resetBtn.addEventListener('click', reset);
    el.downloadBtn.addEventListener('click', download);
    el.moreBtn.addEventListener('click', function () {
      state.visible += 50;
      renderTable();
    });

    el.template.addEventListener('input', scheduleRecompute);
    el.maxLength.addEventListener('change', scheduleRecompute);
    el.skipExisting.addEventListener('change', scheduleRecompute);
    el.unique.addEventListener('change', scheduleRecompute);

    el.unlockTop.addEventListener('click', openModal);
    el.buyBtn.addEventListener('click', function () {
      if (state.licensed) return;
      buy('limit_gate');
    });
    if (el.buyBtn2) el.buyBtn2.addEventListener('click', function (event) { event.preventDefault(); buy(); });
    el.buyFromModal.addEventListener('click', function (event) { event.preventDefault(); buy(); });
    el.closeModal.addEventListener('click', closeModal);
    el.verifyBtn.addEventListener('click', verifyKey);
    el.licenseInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') verifyKey();
    });
    el.modal.addEventListener('click', function (event) {
      if (event.target === el.modal) closeModal();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && el.modal.classList.contains('is-open')) closeModal();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
