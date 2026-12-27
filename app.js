/* ═══════════════════════════════════════════════
   SCANIFY v2.0 — QR Code Generator & Scanner
   Pure client-side architecture, zero backend
   ═══════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ── DOM & Utility Helpers ─────────────────── */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.from((ctx || document).querySelectorAll(sel)); }

  function debounce(fn, ms) {
    var timer;
    return function () {
      var args = arguments;
      var self = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }

  function escapeHTML(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isValidHex(val) {
    return /^#[0-9A-Fa-f]{6}$/.test(val);
  }

  function hexToLuminance(hex) {
    if (!isValidHex(hex)) return 0;
    var r = parseInt(hex.slice(1, 3), 16) / 255;
    var g = parseInt(hex.slice(3, 5), 16) / 255;
    var b = parseInt(hex.slice(5, 7), 16) / 255;
    var lin = [r, g, b].map(function (c) {
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }

  function contrastRatio(hexA, hexB) {
    var l1 = hexToLuminance(hexA);
    var l2 = hexToLuminance(hexB);
    var bright = Math.max(l1, l2);
    var dark = Math.min(l1, l2);
    return (bright + 0.05) / (dark + 0.05);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopyText(text);
      });
    }
    return fallbackCopyText(text);
  }

  function fallbackCopyText(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve(); else reject(new Error('Copy failed'));
      } catch (err) {
        document.body.removeChild(ta);
        reject(err);
      }
    });
  }

  function safeHttpUrl(raw) {
    try {
      var parsed = new URL(raw);
      return (parsed.protocol === 'https:' || parsed.protocol === 'http:') ? parsed.href : null;
    } catch (e) {
      return null;
    }
  }

  function escapeWifiValue(v) {
    return String(v || '').replace(/([\\;,:"])/g, '\\$1');
  }

  function escapeVCardValue(v) {
    return String(v || '')
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,');
  }

  /* ── Toast Notifications ───────────────────── */
  var Toast = (function () {
    var container = $('#toastContainer');

    function show(message, type, duration) {
      if (!container) return;
      type = type || 'info';
      duration = duration || 3200;

      var el = document.createElement('div');
      el.className = 'toast toast-' + type;
      el.setAttribute('role', 'status');
      var text = document.createElement('span');
      text.textContent = message;
      el.appendChild(text);

      container.appendChild(el);
      var timer = setTimeout(remove, duration);

      function remove() {
        clearTimeout(timer);
        if (el.parentNode) el.parentNode.removeChild(el);
      }
      el.addEventListener('click', remove);
    }

    return { show: show };
  })();

  /* ── Confirmation Modal (replaces confirm()) ─ */
  var ConfirmModal = (function () {
    var modal = $('#confirmModal');
    var titleEl = $('#confirmModalTitle');
    var bodyEl = $('#confirmModalBody');
    var urlEl = $('#confirmModalUrl');
    var cancelBtn = $('#confirmModalCancel');
    var proceedBtn = $('#confirmModalProceed');
    var onConfirm = null;
    var lastFocus = null;

    function close() {
      if (!modal) return;
      modal.hidden = true;
      onConfirm = null;
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    }

    function open(opts) {
      if (!modal) return;
      lastFocus = document.activeElement;
      titleEl.textContent = opts.title || 'Confirm action';
      bodyEl.textContent = opts.body || '';
      if (opts.code) {
        urlEl.textContent = opts.code;
        urlEl.hidden = false;
      } else {
        urlEl.textContent = '';
        urlEl.hidden = true;
      }
      proceedBtn.textContent = opts.confirmText || 'Continue';
      proceedBtn.className = opts.danger ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm';
      onConfirm = opts.onConfirm || null;
      modal.hidden = false;
      proceedBtn.focus();
    }

    if (cancelBtn) cancelBtn.addEventListener('click', close);
    if (proceedBtn) {
      proceedBtn.addEventListener('click', function () {
        var fn = onConfirm;
        close();
        if (typeof fn === 'function') fn();
      });
    }
    if (modal) {
      var backdrop = modal.querySelector('.modal-backdrop');
      if (backdrop) backdrop.addEventListener('click', close);
    }

    return { open: open, close: close, isOpen: function () { return modal && !modal.hidden; } };
  })();

  /* ── Theme & Preferences ───────────────────── */
  var Prefs = (function () {
    var root = document.documentElement;
    var themeMeta = $('#themeColorMeta');
    var sunIcon = $('#iconSun');
    var moonIcon = $('#iconMoon');
    var headerThemeBtn = $('#themeBtn');
    var settingsThemeToggle = $('#settingsThemeToggle');
    var reduceMotionToggle = $('#reduceMotionToggle');
    var saveHistoryToggle = $('#saveHistoryToggle');

    var storedTheme = localStorage.getItem('scfy-theme');
    var systemTheme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    var theme = (storedTheme === 'dark' || storedTheme === 'light') ? storedTheme : systemTheme;

    var reduceMotion = localStorage.getItem('scfy-reduce-motion') === 'true';
    var saveHistory = localStorage.getItem('scfy-save-history') !== 'false';

    function applyTheme(next) {
      theme = next;
      root.setAttribute('data-theme', next);
      localStorage.setItem('scfy-theme', next);
      if (themeMeta) themeMeta.setAttribute('content', next === 'dark' ? '#0B1120' : '#FFFFFF');
      if (sunIcon) sunIcon.hidden = next !== 'dark';
      if (moonIcon) moonIcon.hidden = next === 'dark';
      if (headerThemeBtn) {
        headerThemeBtn.setAttribute('aria-label', next === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      }
      if (settingsThemeToggle) {
        settingsThemeToggle.setAttribute('aria-checked', next === 'dark' ? 'true' : 'false');
      }
    }

    function applyReduceMotion(enabled) {
      reduceMotion = !!enabled;
      root.setAttribute('data-reduce-motion', reduceMotion ? 'true' : 'false');
      localStorage.setItem('scfy-reduce-motion', reduceMotion ? 'true' : 'false');
      if (reduceMotionToggle) reduceMotionToggle.setAttribute('aria-checked', reduceMotion ? 'true' : 'false');
    }

    function applySaveHistory(enabled) {
      saveHistory = !!enabled;
      localStorage.setItem('scfy-save-history', saveHistory ? 'true' : 'false');
      if (saveHistoryToggle) saveHistoryToggle.setAttribute('aria-checked', saveHistory ? 'true' : 'false');
      var banner = $('#historyPausedBanner');
      if (banner) banner.hidden = saveHistory;
    }

    applyTheme(theme);
    applyReduceMotion(reduceMotion);
    applySaveHistory(saveHistory);

    if (headerThemeBtn) headerThemeBtn.addEventListener('click', function () { applyTheme(theme === 'dark' ? 'light' : 'dark'); });
    if (settingsThemeToggle) settingsThemeToggle.addEventListener('click', function () { applyTheme(theme === 'dark' ? 'light' : 'dark'); });
    if (reduceMotionToggle) reduceMotionToggle.addEventListener('click', function () {
      applyReduceMotion(!reduceMotion);
      Toast.show(reduceMotion ? 'Reduced motion enabled' : 'Reduced motion disabled', 'info');
    });
    if (saveHistoryToggle) saveHistoryToggle.addEventListener('click', function () {
      applySaveHistory(!saveHistory);
      Toast.show(saveHistory ? 'History saving resumed' : 'History saving paused', 'info');
    });

    return {
      isSaveHistoryEnabled: function () { return saveHistory; }
    };
  })();

  /* ── QR Matrix / Canvas / True Vector SVG Engine ── */
  var QREngine = (function () {
    var levelMap = function () {
      if (typeof QRCode === 'undefined') return null;
      return {
        L: QRCode.CorrectLevel.L,
        M: QRCode.CorrectLevel.M,
        Q: QRCode.CorrectLevel.Q,
        H: QRCode.CorrectLevel.H
      };
    };

    function getMatrix(text, level) {
      if (typeof QRCode === 'undefined') {
        throw new Error('QR library is still loading. Please try again in a moment.');
      }
      var levels = levelMap();
      var holder = document.createElement('div');
      holder.style.position = 'fixed';
      holder.style.left = '-99999px';
      holder.style.top = '-99999px';
      document.body.appendChild(holder);
      try {
        var qr = new QRCode(holder, {
          text: text,
          width: 128,
          height: 128,
          colorDark: '#000000',
          colorLight: '#FFFFFF',
          correctLevel: levels[level] || QRCode.CorrectLevel.M
        });
        var model = qr._oQRCode;
        if (!model || typeof model.getModuleCount !== 'function') {
          throw new Error('Unable to generate QR matrix.');
        }
        var count = model.getModuleCount();
        var modules = [];
        for (var r = 0; r < count; r++) {
          var row = [];
          for (var c = 0; c < count; c++) row.push(model.isDark(r, c));
          modules.push(row);
        }
        return { count: count, modules: modules };
      } finally {
        if (holder.parentNode) holder.parentNode.removeChild(holder);
      }
    }

    function loadImage(src) {
      return new Promise(function (resolve, reject) {
        var img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function () { resolve(img); };
        img.onerror = function () { reject(new Error('Failed to load logo image')); };
        img.src = src;
      });
    }

    function computeLogoBox(size, imgW, imgH, pct) {
      var clampedPct = Math.max(10, Math.min(28, Number(pct) || 20));
      var maxBox = size * (clampedPct / 100);
      var ratio = imgW > 0 && imgH > 0 ? imgW / imgH : 1;
      var w = maxBox;
      var h = maxBox;
      if (ratio > 1) {
        h = maxBox / ratio;
      } else if (ratio < 1) {
        w = maxBox * ratio;
      }
      var x = Math.round((size - w) / 2);
      var y = Math.round((size - h) / 2);
      return { x: x, y: y, w: Math.round(w), h: Math.round(h) };
    }

    function drawRoundedRect(ctx, x, y, w, h, r) {
      var rad = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }

    function renderCanvas(opts) {
      var matrix = getMatrix(opts.text, opts.level || 'M');
      var size = Math.max(128, Math.min(1024, Number(opts.size) || 512));
      var margin = Math.max(0, Math.min(8, opts.margin == null ? 2 : Number(opts.margin)));
      var fg = isValidHex(opts.fg) ? opts.fg : '#0F172A';
      var bg = isValidHex(opts.bg) ? opts.bg : '#FFFFFF';

      var totalModules = matrix.count + margin * 2;
      var cellSize = size / totalModules;

      var canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      var ctx = canvas.getContext('2d');

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      ctx.fillStyle = fg;
      for (var r = 0; r < matrix.count; r++) {
        for (var c = 0; c < matrix.count; c++) {
          if (matrix.modules[r][c]) {
            var x0 = Math.floor((c + margin) * cellSize);
            var y0 = Math.floor((r + margin) * cellSize);
            var x1 = Math.ceil((c + margin + 1) * cellSize);
            var y1 = Math.ceil((r + margin + 1) * cellSize);
            ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
          }
        }
      }

      if (!opts.logo) {
        return Promise.resolve({ canvas: canvas, matrix: matrix });
      }

      return loadImage(opts.logo).then(function (img) {
        var box = computeLogoBox(size, img.naturalWidth || img.width, img.naturalHeight || img.height, opts.logoSize || 20);
        var pad = Math.max(4, Math.round(size * 0.015));
        ctx.fillStyle = bg;
        drawRoundedRect(ctx, box.x - pad, box.y - pad, box.w + pad * 2, box.h + pad * 2, Math.round(size * 0.02));
        ctx.fill();
        ctx.drawImage(img, box.x, box.y, box.w, box.h);
        return { canvas: canvas, matrix: matrix };
      }).catch(function () {
        return { canvas: canvas, matrix: matrix };
      });
    }

    function buildSVG(opts) {
      var matrix = getMatrix(opts.text, opts.level || 'M');
      var size = Math.max(128, Math.min(1024, Number(opts.size) || 512));
      var margin = Math.max(0, Math.min(8, opts.margin == null ? 2 : Number(opts.margin)));
      var fg = isValidHex(opts.fg) ? opts.fg : '#0F172A';
      var bg = isValidHex(opts.bg) ? opts.bg : '#FFFFFF';
      var total = matrix.count + margin * 2;

      var pathParts = [];
      for (var r = 0; r < matrix.count; r++) {
        for (var c = 0; c < matrix.count; c++) {
          if (matrix.modules[r][c]) {
            pathParts.push('M' + (c + margin) + ',' + (r + margin) + 'h1v1h-1z');
          }
        }
      }

      var logoMarkup = '';
      if (opts.logo) {
        var pct = Math.max(10, Math.min(28, Number(opts.logoSize) || 20));
        var boxUnits = total * (pct / 100);
        var pos = (total - boxUnits) / 2;
        var pad = total * 0.015;
        logoMarkup =
          '<rect x="' + (pos - pad).toFixed(2) + '" y="' + (pos - pad).toFixed(2) + '" ' +
          'width="' + (boxUnits + pad * 2).toFixed(2) + '" height="' + (boxUnits + pad * 2).toFixed(2) + '" ' +
          'rx="' + (total * 0.02).toFixed(2) + '" fill="' + bg + '"/>' +
          '<image href="' + escapeHTML(opts.logo) + '" x="' + pos.toFixed(2) + '" y="' + pos.toFixed(2) + '" ' +
          'width="' + boxUnits.toFixed(2) + '" height="' + boxUnits.toFixed(2) + '" preserveAspectRatio="xMidYMid meet"/>';
      }

      return '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges">' +
        '<rect width="' + total + '" height="' + total + '" fill="' + bg + '"/>' +
        '<path d="' + pathParts.join('') + '" fill="' + fg + '"/>' +
        logoMarkup +
        '</svg>';
    }

    function downloadCanvasPNG(canvas, filename) {
      var a = document.createElement('a');
      a.download = filename;
      a.href = canvas.toDataURL('image/png');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    function downloadSVGString(svgStr, filename) {
      var blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.download = filename;
      a.href = url;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
    }

    function waitForLibrary(cb) {
      var tries = 0;
      var timer = setInterval(function () {
        tries++;
        if (typeof QRCode !== 'undefined') {
          clearInterval(timer);
          cb();
        } else if (tries > 100) {
          clearInterval(timer);
        }
      }, 60);
    }

    return {
      renderCanvas: renderCanvas,
      buildSVG: buildSVG,
      downloadCanvasPNG: downloadCanvasPNG,
      downloadSVGString: downloadSVGString,
      waitForLibrary: waitForLibrary
    };
  })();

  /* ── Content Type Detection & Summary Parsing ── */
  function detectContentType(text) {
    if (/^https?:\/\//i.test(text)) return 'url';
    if (/^WIFI:/i.test(text)) return 'wifi';
    if (/^BEGIN:VCARD/i.test(text)) return 'vcard';
    if (/^BEGIN:VEVENT/i.test(text)) return 'event';
    if (/^mailto:/i.test(text)) return 'email';
    if (/^tel:/i.test(text)) return 'phone';
    if (/^(smsto|sms):/i.test(text)) return 'sms';
    if (/^geo:/i.test(text)) return 'location';
    if (/^upi:\/\//i.test(text)) return 'payment';
    if (/^bitcoin:/i.test(text)) return 'payment';
    return 'text';
  }

  function parseSummary(text, type) {
    var rows = [];
    if (type === 'wifi') {
      var s = text.match(/(?:^|;)S:((?:\\.|[^;])*)/i);
      var t = text.match(/(?:^|;)T:((?:\\.|[^;])*)/i);
      var p = text.match(/(?:^|;)P:((?:\\.|[^;])*)/i);
      var h = text.match(/(?:^|;)H:(true|false)/i);
      if (s) rows.push(['Network', s[1].replace(/\\(.)/g, '$1')]);
      if (t) rows.push(['Security', t[1] || 'Open']);
      if (p && p[1]) rows.push(['Password', p[1].replace(/\\(.)/g, '$1')]);
      if (h) rows.push(['Hidden', h[1] === 'true' ? 'Yes' : 'No']);
    } else if (type === 'vcard') {
      var fn = text.match(/^FN:(.*)$/im);
      var org = text.match(/^ORG:(.*)$/im);
      var tel = text.match(/^TEL[^:]*:(.*)$/im);
      var em = text.match(/^EMAIL[^:]*:(.*)$/im);
      if (fn) rows.push(['Name', fn[1].trim()]);
      if (org) rows.push(['Organization', org[1].trim()]);
      if (tel) rows.push(['Phone', tel[1].trim()]);
      if (em) rows.push(['Email', em[1].trim()]);
    } else if (type === 'location') {
      var coords = text.replace(/^geo:/i, '').split('?')[0];
      rows.push(['Coordinates', coords]);
    } else if (type === 'email') {
      var to = text.replace(/^mailto:/i, '').split('?')[0];
      if (to) rows.push(['To', decodeURIComponent(to)]);
    } else if (type === 'phone') {
      rows.push(['Number', text.replace(/^tel:/i, '')]);
    }
    return rows;
  }

  /* ── Hero Quick Preview ────────────────────── */
  (function () {
    var box = $('#heroQR');
    var input = $('#heroInput');
    var dlBtn = $('#heroDownloadBtn');
    if (!box) return;

    var latestCanvas = null;

    function renderQuick() {
      var val = (input && input.value.trim()) || 'https://jethwa76.github.io/Scanify/';
      QREngine.renderCanvas({
        text: val,
        size: 320,
        margin: 2,
        fg: '#0F172A',
        bg: '#FFFFFF',
        level: 'M'
      }).then(function (res) {
        latestCanvas = res.canvas;
        box.innerHTML = '';
        box.appendChild(res.canvas);
      }).catch(function () {});
    }

    QREngine.waitForLibrary(renderQuick);
    if (input) input.addEventListener('input', debounce(renderQuick, 180));
    if (dlBtn) {
      dlBtn.addEventListener('click', function () {
        if (!latestCanvas) {
          Toast.show('Preview QR is not ready yet', 'error');
          return;
        }
        QREngine.downloadCanvasPNG(latestCanvas, 'scanify-preview.png');
        Toast.show('Preview PNG downloaded', 'success');
      });
    }
  })();

  /* ── History & Favorites Module ────────────── */
  var History = (function () {
    var KEY = 'scfy-history';
    var items = [];
    var filter = 'all';
    var searchQ = '';
    var viewMode = 'list';

    var listEl = $('#histList');
    var emptyEl = $('#histEmpty');
    var emptyTitle = $('#histEmptyTitle');
    var emptyDesc = $('#histEmptyDesc');

    function load() {
      try {
        var parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
        items = Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        items = [];
      }
    }

    function persist() {
      try {
        localStorage.setItem(KEY, JSON.stringify(items));
      } catch (e) {
        Toast.show('Local storage is full. Consider clearing older items.', 'error');
      }
      updateStats();
    }

    function updateStats() {
      var total = items.length;
      var generated = 0;
      var scanned = 0;
      var favorites = 0;
      for (var i = 0; i < items.length; i++) {
        if (items[i].kind === 'generated') generated++;
        else if (items[i].kind === 'scanned') scanned++;
        if (items[i].starred) favorites++;
      }

      var setText = function (id, val) {
        var el = $('#' + id);
        if (el) el.textContent = String(val);
      };
      setText('statTotal', total);
      setText('statGenerated', generated);
      setText('statScanned', scanned);
      setText('statFavorites', favorites);

      var navBadge = $('#navHistoryCount');
      if (navBadge) {
        navBadge.textContent = String(total);
        navBadge.hidden = total === 0;
      }

      var storageEl = $('#storageDisplay');
      if (storageEl) {
        try {
          var bytes = new Blob([localStorage.getItem(KEY) || '']).size;
          storageEl.textContent = bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB';
        } catch (e) {
          storageEl.textContent = '0 B';
        }
      }
    }

    function add(entry) {
      if (!Prefs.isSaveHistoryEnabled()) return false;
      load();
      var recent = items.find(function (it) {
        return it.content === entry.content && it.kind === entry.kind && (Date.now() - it.ts < 4000);
      });
      if (recent) return false;

      items.unshift({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        type: entry.type || 'text',
        content: entry.content,
        kind: entry.kind || 'generated',
        fg: isValidHex(entry.fg) ? entry.fg : '#0F172A',
        bg: isValidHex(entry.bg) ? entry.bg : '#FFFFFF',
        level: entry.level || 'M',
        ts: Date.now(),
        starred: false
      });
      if (items.length > 200) items = items.slice(0, 200);
      persist();
      render();
      return true;
    }

    function remove(id) {
      items = items.filter(function (it) { return it.id !== id; });
      persist();
      render();
    }

    function toggleStar(id) {
      var item = items.find(function (it) { return it.id === id; });
      if (!item) return;
      item.starred = !item.starred;
      persist();
      render();
      Toast.show(item.starred ? 'Added to favorites' : 'Removed from favorites', 'info');
    }

    function clearAll() {
      items = [];
      persist();
      render();
      Toast.show('History cleared', 'info');
    }

    function exportJSON() {
      if (!items.length) {
        Toast.show('No history items to export', 'info');
        return;
      }
      var blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.download = 'scanify-history.json';
      a.href = url;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
      Toast.show('History exported as JSON', 'success');
    }

    function getFiltered() {
      var res = items.slice();
      if (filter === 'starred') res = res.filter(function (i) { return i.starred; });
      else if (filter === 'generated' || filter === 'scanned') res = res.filter(function (i) { return i.kind === filter; });
      if (searchQ) {
        var q = searchQ.toLowerCase();
        res = res.filter(function (i) {
          return (i.content || '').toLowerCase().indexOf(q) !== -1 ||
                 (i.type || '').toLowerCase().indexOf(q) !== -1 ||
                 (i.kind || '').toLowerCase().indexOf(q) !== -1;
        });
      }
      return res;
    }

    function formatTime(ts) {
      var diff = Date.now() - ts;
      if (diff < 60000) return 'Just now';
      if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
      if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
      return new Date(ts).toLocaleDateString();
    }

    function buildThumbSVG(item) {
      if (typeof QRCode === 'undefined') return '';
      try {
        return QREngine.buildSVG({
          text: item.content,
          size: 56,
          margin: 1,
          fg: item.fg || '#0F172A',
          bg: item.bg || '#FFFFFF',
          level: item.level || 'M'
        });
      } catch (e) {
        return '';
      }
    }

    function render() {
      if (!listEl) return;
      var filtered = getFiltered();
      listEl.innerHTML = '';

      if (filtered.length === 0) {
        if (emptyEl) emptyEl.hidden = false;
        if (items.length > 0 && emptyTitle && emptyDesc) {
          emptyTitle.textContent = 'No matching items';
          emptyDesc.textContent = 'Try adjusting your search query or switching the active filter.';
        } else if (emptyTitle && emptyDesc) {
          emptyTitle.textContent = 'No saved QR codes yet';
          emptyDesc.textContent = 'Generate or scan a QR code and it will appear here automatically.';
        }
        return;
      }

      if (emptyEl) emptyEl.hidden = true;
      listEl.className = 'hist-list' + (viewMode === 'grid' ? ' grid' : '');

      var frag = document.createDocumentFragment();
      filtered.forEach(function (item) {
        var el = document.createElement('article');
        el.className = 'hist-item';
        el.setAttribute('role', 'listitem');

        var thumb = document.createElement('div');
        thumb.className = 'hist-thumb';
        thumb.title = 'Preview QR code';
        thumb.setAttribute('data-action', 'preview');
        thumb.setAttribute('data-id', item.id);
        thumb.innerHTML = buildThumbSVG(item);

        var info = document.createElement('div');
        info.className = 'hist-info';

        var title = document.createElement('div');
        title.className = 'hist-title';
        title.textContent = item.content.length > 72 ? item.content.slice(0, 72) + '…' : item.content;
        title.title = item.content;
        title.setAttribute('data-action', 'preview');
        title.setAttribute('data-id', item.id);

        var meta = document.createElement('div');
        meta.className = 'hist-meta';
        var tag = document.createElement('span');
        tag.className = 'badge-tag';
        tag.textContent = (item.type || 'text').toUpperCase();
        var kind = document.createElement('span');
        kind.textContent = item.kind === 'generated' ? 'Generated' : 'Scanned';
        var time = document.createElement('span');
        time.textContent = formatTime(item.ts);
        meta.appendChild(tag);
        meta.appendChild(kind);
        meta.appendChild(time);
        info.appendChild(title);
        info.appendChild(meta);

        var actions = document.createElement('div');
        actions.className = 'hist-actions';

        var makeBtn = function (action, label, svgInner, extraClass) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'h-btn' + (extraClass ? ' ' + extraClass : '');
          b.setAttribute('data-action', action);
          b.setAttribute('data-id', item.id);
          b.setAttribute('aria-label', label);
          b.title = label;
          b.innerHTML = svgInner;
          return b;
        };

        actions.appendChild(makeBtn(
          'star',
          item.starred ? 'Remove from favorites' : 'Add to favorites',
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="' + (item.starred ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
          item.starred ? 'starred' : ''
        ));
        actions.appendChild(makeBtn(
          'download',
          'Download PNG',
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>'
        ));
        actions.appendChild(makeBtn(
          'copy',
          'Copy content',
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>'
        ));
        actions.appendChild(makeBtn(
          'delete',
          'Delete item',
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/></svg>',
          'danger'
        ));

        el.appendChild(thumb);
        el.appendChild(info);
        el.appendChild(actions);
        frag.appendChild(el);
      });

      listEl.appendChild(frag);
    }

    if (listEl) {
      listEl.addEventListener('click', function (e) {
        var target = e.target.closest('[data-action]');
        if (!target) return;
        var action = target.getAttribute('data-action');
        var id = target.getAttribute('data-id');
        var item = items.find(function (it) { return it.id === id; });
        if (!item) return;

        if (action === 'star') toggleStar(id);
        else if (action === 'delete') { remove(id); Toast.show('Item deleted', 'info'); }
        else if (action === 'copy') {
          copyText(item.content).then(function () { Toast.show('Content copied', 'success'); }).catch(function () { Toast.show('Copy failed', 'error'); });
        } else if (action === 'download') {
          QREngine.renderCanvas({ text: item.content, size: 512, margin: 2, fg: item.fg || '#0F172A', bg: item.bg || '#FFFFFF', level: item.level || 'M' })
            .then(function (res) {
              QREngine.downloadCanvasPNG(res.canvas, 'scanify-' + (item.type || 'qr') + '.png');
              Toast.show('PNG downloaded', 'success');
            }).catch(function () { Toast.show('Could not export QR image', 'error'); });
        } else if (action === 'preview') {
          PreviewModal.open(item);
        }
      });
    }

    var searchEl = $('#histSearch');
    if (searchEl) {
      searchEl.addEventListener('input', debounce(function (e) {
        searchQ = e.target.value.trim();
        render();
      }, 150));
    }

    $$('.chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        $$('.chip').forEach(function (c) { c.classList.remove('active'); });
        chip.classList.add('active');
        filter = chip.getAttribute('data-filter');
        render();
      });
    });

    var viewListBtn = $('#viewListBtn');
    var viewGridBtn = $('#viewGridBtn');
    if (viewListBtn) viewListBtn.addEventListener('click', function () {
      viewMode = 'list';
      viewListBtn.classList.add('active');
      viewListBtn.setAttribute('aria-pressed', 'true');
      if (viewGridBtn) { viewGridBtn.classList.remove('active'); viewGridBtn.setAttribute('aria-pressed', 'false'); }
      render();
    });
    if (viewGridBtn) viewGridBtn.addEventListener('click', function () {
      viewMode = 'grid';
      viewGridBtn.classList.add('active');
      viewGridBtn.setAttribute('aria-pressed', 'true');
      if (viewListBtn) { viewListBtn.classList.remove('active'); viewListBtn.setAttribute('aria-pressed', 'false'); }
      render();
    });

    var askClear = function () {
      if (!items.length) {
        Toast.show('History is already empty', 'info');
        return;
      }
      ConfirmModal.open({
        title: 'Clear all history?',
        body: 'This will permanently remove all ' + items.length + ' saved QR items from your browser storage.',
        confirmText: 'Clear All',
        danger: true,
        onConfirm: clearAll
      });
    };

    var clearToolbarBtn = $('#clearHistoryToolbarBtn');
    var clearSettingsBtn = $('#clearHistoryBtn');
    if (clearToolbarBtn) clearToolbarBtn.addEventListener('click', askClear);
    if (clearSettingsBtn) clearSettingsBtn.addEventListener('click', askClear);

    var exportHistBtn = $('#exportHistoryBtn');
    var exportSettingsBtn = $('#settingsExportBtn');
    if (exportHistBtn) exportHistBtn.addEventListener('click', exportJSON);
    if (exportSettingsBtn) exportSettingsBtn.addEventListener('click', exportJSON);

    load();
    updateStats();
    QREngine.waitForLibrary(render);

    return { add: add, refresh: render };
  })();

  /* ── History Preview Modal ─────────────────── */
  var PreviewModal = (function () {
    var modal = $('#previewModal');
    var closeBtn = $('#previewModalClose');
    var typeEl = $('#previewModalType');
    var titleEl = $('#previewModalTitle');
    var qrBox = $('#previewModalQR');
    var contentEl = $('#previewModalContent');
    var metaEl = $('#previewModalMeta');
    var copyBtn = $('#previewModalCopy');
    var pngBtn = $('#previewModalPNG');
    var svgBtn = $('#previewModalSVG');
    var activeItem = null;

    function close() {
      if (!modal) return;
      modal.hidden = true;
      activeItem = null;
    }

    function open(item) {
      if (!modal) return;
      activeItem = item;
      typeEl.textContent = (item.type || 'text').toUpperCase();
      titleEl.textContent = (item.kind === 'generated' ? 'Generated QR Code' : 'Scanned QR Code');
      contentEl.textContent = item.content;
      metaEl.textContent = 'Saved ' + new Date(item.ts).toLocaleString();
      qrBox.innerHTML = '';

      QREngine.renderCanvas({
        text: item.content,
        size: 360,
        margin: 2,
        fg: item.fg || '#0F172A',
        bg: item.bg || '#FFFFFF',
        level: item.level || 'M'
      }).then(function (res) {
        qrBox.appendChild(res.canvas);
      }).catch(function () {
        qrBox.textContent = 'Unable to render QR preview.';
      });

      modal.hidden = false;
    }

    if (closeBtn) closeBtn.addEventListener('click', close);
    if (modal) {
      var backdrop = modal.querySelector('.modal-backdrop');
      if (backdrop) backdrop.addEventListener('click', close);
    }
    if (copyBtn) copyBtn.addEventListener('click', function () {
      if (!activeItem) return;
      copyText(activeItem.content).then(function () { Toast.show('Content copied', 'success'); });
    });
    if (pngBtn) pngBtn.addEventListener('click', function () {
      if (!activeItem) return;
      QREngine.renderCanvas({
        text: activeItem.content, size: 512, margin: 2,
        fg: activeItem.fg || '#0F172A', bg: activeItem.bg || '#FFFFFF', level: activeItem.level || 'M'
      }).then(function (res) {
        QREngine.downloadCanvasPNG(res.canvas, 'scanify-' + (activeItem.type || 'qr') + '.png');
        Toast.show('PNG downloaded', 'success');
      });
    });
    if (svgBtn) svgBtn.addEventListener('click', function () {
      if (!activeItem) return;
      try {
        var svg = QREngine.buildSVG({
          text: activeItem.content, size: 512, margin: 2,
          fg: activeItem.fg || '#0F172A', bg: activeItem.bg || '#FFFFFF', level: activeItem.level || 'M'
        });
        QREngine.downloadSVGString(svg, 'scanify-' + (activeItem.type || 'qr') + '.svg');
        Toast.show('SVG downloaded', 'success');
      } catch (e) {
        Toast.show('Could not export SVG', 'error');
      }
    });

    return { open: open, close: close, isOpen: function () { return modal && !modal.hidden; } };
  })();

  /* ── QR Generator Module ───────────────────── */
  var Generator = (function () {
    var currentType = 'url';
    var uploadedLogo = null;
    var currentPayload = '';
    var currentCanvas = null;

    var stage = $('#genQR');
    var errBox = $('#genError');
    var metaBar = $('#genMeta');
    var payloadWrap = $('#payloadPreviewWrap');
    var payloadPre = $('#payloadPreview');
    var liveToggle = $('#livePreviewToggle');

    var fgPicker = $('#gFgColor');
    var fgHex = $('#gFgHex');
    var bgPicker = $('#gBgColor');
    var bgHex = $('#gBgHex');
    var sizeRange = $('#gSize');
    var sizeLabel = $('#gSizeLabel');
    var marginRange = $('#gMargin');
    var marginLabel = $('#gMarginLabel');
    var levelSelect = $('#gErrorLevel');
    var logoInput = $('#gLogoInput');
    var logoName = $('#gLogoName');
    var logoRemove = $('#gLogoRemove');
    var logoSizeRange = $('#gLogoSize');
    var logoSizeLabel = $('#gLogoSizeLabel');
    var contrastWarn = $('#contrastWarning');
    var contrastRatioText = $('#contrastRatioText');

    var dlPNG = $('#dlPNG');
    var dlSVG = $('#dlSVG');
    var copyImgBtn = $('#copyQRImg');
    var copyTextBtn = $('#copyQRText');

    if (!stage) return {};

    function setError(msg) {
      if (!errBox) return;
      if (msg) {
        errBox.textContent = msg;
        errBox.hidden = false;
      } else {
        errBox.textContent = '';
        errBox.hidden = true;
      }
    }

    function setExportEnabled(enabled) {
      if (dlPNG) dlPNG.disabled = !enabled;
      if (dlSVG) dlSVG.disabled = !enabled;
      if (copyImgBtn) copyImgBtn.disabled = !enabled;
      if (copyTextBtn) copyTextBtn.disabled = !enabled;
    }

    function showEmptyPreview() {
      currentPayload = '';
      currentCanvas = null;
      stage.innerHTML =
        '<div class="preview-empty">' +
        '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true">' +
        '<path d="M3 9V6a1 1 0 0 1 1-1h3"/><path d="M15 5h3a1 1 0 0 1 1 1v3"/>' +
        '<path d="M3 15v3a1 1 0 0 1 1 1h3"/><path d="M15 19h3a1 1 0 0 1 1-1v-3"/>' +
        '<rect x="7" y="7" width="4" height="4"/><rect x="13" y="7" width="4" height="4"/>' +
        '<rect x="7" y="13" width="4" height="4"/><rect x="13" y="13" width="4" height="4"/></svg>' +
        '<p>Enter content on the left to preview your QR code.</p></div>';
      if (metaBar) metaBar.hidden = true;
      if (payloadWrap) payloadWrap.hidden = true;
      setExportEnabled(false);
    }

    function getOptions() {
      return {
        fg: isValidHex(fgPicker.value) ? fgPicker.value.toUpperCase() : '#0F172A',
        bg: isValidHex(bgPicker.value) ? bgPicker.value.toUpperCase() : '#FFFFFF',
        size: parseInt(sizeRange.value, 10) || 512,
        margin: parseInt(marginRange.value, 10),
        level: levelSelect.value || 'M',
        logo: uploadedLogo,
        logoSize: parseInt(logoSizeRange.value, 10) || 20
      };
    }

    function updateContrastCheck() {
      var opts = getOptions();
      var ratio = contrastRatio(opts.fg, opts.bg);
      if (contrastRatioText) contrastRatioText.textContent = ratio.toFixed(1) + ':1';
      if (contrastWarn) contrastWarn.hidden = ratio >= 3.0;
    }

    function buildPayload(strict) {
      var val = function (id) { var el = $('#' + id); return el ? el.value.trim() : ''; };
      switch (currentType) {
        case 'url': {
          var rawUrl = val('gUrl');
          if (!rawUrl) return strict ? { error: 'Please enter a website URL.' } : { text: '' };
          if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl)) rawUrl = 'https://' + rawUrl;
          try {
            var parsed = new URL(rawUrl);
            if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
              return { error: 'Only http:// and https:// URLs are supported.' };
            }
            if (!parsed.hostname || parsed.hostname.indexOf('.') === -1 && parsed.hostname !== 'localhost') {
              return strict ? { error: 'Please enter a valid domain name (e.g. https://example.com).' } : { text: '' };
            }
            return { text: parsed.href };
          } catch (e) {
            return strict ? { error: 'Please enter a valid URL (e.g. https://example.com).' } : { text: '' };
          }
        }
        case 'text': {
          var txt = val('gText');
          if (!txt) return strict ? { error: 'Please enter some text.' } : { text: '' };
          return { text: txt };
        }
        case 'wifi': {
          var ssid = val('gWifiSSID');
          if (!ssid) return strict ? { error: 'Please enter the Wi-Fi network name (SSID).' } : { text: '' };
          var enc = $('#gWifiEnc').value || 'WPA';
          var pass = $('#gWifiPass').value || '';
          var hidden = $('#gWifiHidden').checked;
          if (enc !== 'nopass' && !pass && strict) {
            return { error: 'Enter a Wi-Fi password or set security to None (Open network).' };
          }
          var pField = enc === 'nopass' ? '' : ';P:' + escapeWifiValue(pass);
          var hField = hidden ? ';H:true' : '';
          return { text: 'WIFI:T:' + enc + ';S:' + escapeWifiValue(ssid) + pField + hField + ';;' };
        }
        case 'vcard': {
          var first = val('gVCardFirst');
          var last = val('gVCardLast');
          var org = val('gVCardOrg');
          var title = val('gVCardTitle');
          var phone = val('gVCardPhone');
          var email = val('gVCardEmail');
          var site = val('gVCardWebsite');
          var addr = val('gVCardAddress');
          if (!first && !last && !org && !email && !phone) {
            return strict ? { error: 'Please enter at least a name, email, or phone number.' } : { text: '' };
          }
          if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return strict ? { error: 'Please enter a valid email address for the contact.' } : { text: '' };
          }
          var lines = ['BEGIN:VCARD', 'VERSION:3.0'];
          lines.push('N:' + escapeVCardValue(last) + ';' + escapeVCardValue(first) + ';;;');
          lines.push('FN:' + escapeVCardValue((first + ' ' + last).trim() || org));
          if (org) lines.push('ORG:' + escapeVCardValue(org));
          if (title) lines.push('TITLE:' + escapeVCardValue(title));
          if (phone) lines.push('TEL;TYPE=CELL:' + phone);
          if (email) lines.push('EMAIL:' + email);
          if (site) lines.push('URL:' + site);
          if (addr) lines.push('ADR:;;' + escapeVCardValue(addr) + ';;;;');
          lines.push('END:VCARD');
          return { text: lines.join('\n') };
        }
        case 'email': {
          var to = val('gEmailTo');
          if (!to) return strict ? { error: 'Please enter a recipient email address.' } : { text: '' };
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
            return strict ? { error: 'Please enter a valid email address.' } : { text: '' };
          }
          var params = [];
          var sub = val('gEmailSub');
          var body = val('gEmailBody');
          if (sub) params.push('subject=' + encodeURIComponent(sub));
          if (body) params.push('body=' + encodeURIComponent(body));
          return { text: 'mailto:' + to + (params.length ? '?' + params.join('&') : '') };
        }
        case 'phone': {
          var ph = val('gPhone');
          if (!ph) return strict ? { error: 'Please enter a phone number.' } : { text: '' };
          var digits = ph.replace(/\D/g, '');
          if (digits.length < 5) return strict ? { error: 'Please enter a valid phone number.' } : { text: '' };
          return { text: 'tel:' + ph.replace(/\s+/g, '') };
        }
        case 'sms': {
          var sph = val('gSmsPhone');
          if (!sph) return strict ? { error: 'Please enter a recipient phone number.' } : { text: '' };
          if (sph.replace(/\D/g, '').length < 5) return strict ? { error: 'Please enter a valid phone number.' } : { text: '' };
          var sbody = val('gSmsBody');
          return { text: 'SMSTO:' + sph.replace(/\s+/g, '') + (sbody ? ':' + sbody : '') };
        }
        case 'social': {
          var platform = $('#gSocialType').value;
          var input = val('gSocialUrl');
          if (!input) return strict ? { error: 'Please enter a profile URL or handle.' } : { text: '' };
          if (/^https?:\/\//i.test(input)) return { text: input };
          var handle = input.replace(/^@/, '');
          var map = {
            github: 'https://github.com/' + handle,
            linkedin: 'https://linkedin.com/in/' + handle,
            instagram: 'https://instagram.com/' + handle,
            twitter: 'https://x.com/' + handle,
            youtube: 'https://youtube.com/@' + handle,
            whatsapp: 'https://wa.me/' + input.replace(/\D/g, ''),
            facebook: 'https://facebook.com/' + handle
          };
          return { text: map[platform] || ('https://' + handle) };
        }
        case 'location': {
          var latStr = val('gLocLat');
          var lngStr = val('gLocLng');
          if (!latStr || !lngStr) return strict ? { error: 'Please enter both latitude and longitude.' } : { text: '' };
          var lat = parseFloat(latStr);
          var lng = parseFloat(lngStr);
          if (!isFinite(lat) || lat < -90 || lat > 90) return { error: 'Latitude must be between -90 and 90.' };
          if (!isFinite(lng) || lng < -180 || lng > 180) return { error: 'Longitude must be between -180 and 180.' };
          var place = val('gLocPlace');
          var geo = 'geo:' + lat + ',' + lng;
          if (place) geo += '?q=' + encodeURIComponent(lat + ',' + lng + '(' + place + ')');
          return { text: geo };
        }
        case 'event': {
          var evTitle = val('gEventTitle');
          if (!evTitle) return strict ? { error: 'Please enter an event title.' } : { text: '' };
          var evLoc = val('gEventLocation');
          var evStartRaw = val('gEventStart');
          var evEndRaw = val('gEventEnd');
          var evDesc = val('gEventDesc');
          if (evStartRaw && evEndRaw && new Date(evEndRaw) < new Date(evStartRaw)) {
            return { error: 'Event end time cannot be earlier than start time.' };
          }
          var evLines = ['BEGIN:VEVENT', 'SUMMARY:' + evTitle];
          if (evLoc) evLines.push('LOCATION:' + evLoc);
          if (evStartRaw) evLines.push('DTSTART:' + evStartRaw.replace(/[-:]/g, '') + '00');
          if (evEndRaw) evLines.push('DTEND:' + evEndRaw.replace(/[-:]/g, '') + '00');
          if (evDesc) evLines.push('DESCRIPTION:' + evDesc);
          evLines.push('END:VEVENT');
          return { text: evLines.join('\n') };
        }
        case 'payment': {
          var method = $('#gPayType').value;
          if (method === 'upi') {
            var upi = val('gPayUPI');
            if (!upi) return strict ? { error: 'Please enter a UPI ID (e.g. name@bank).' } : { text: '' };
            var upiUri = 'upi://pay?pa=' + encodeURIComponent(upi);
            var amt = val('gPayAmount');
            var note = val('gPayNote');
            if (amt) upiUri += '&am=' + encodeURIComponent(amt);
            if (note) upiUri += '&tn=' + encodeURIComponent(note);
            return { text: upiUri };
          } else if (method === 'paypal') {
            var pp = val('gPayPalHandle').replace(/^@/, '');
            if (!pp) return strict ? { error: 'Please enter your PayPal.me username.' } : { text: '' };
            return { text: 'https://paypal.me/' + encodeURIComponent(pp) };
          } else {
            var btc = val('gBitcoinAddr');
            if (!btc) return strict ? { error: 'Please enter a Bitcoin address.' } : { text: '' };
            var btcAmt = val('gBitcoinAmount');
            return { text: 'bitcoin:' + btc + (btcAmt ? '?amount=' + encodeURIComponent(btcAmt) : '') };
          }
        }
        default:
          return { text: '' };
      }
    }

    function renderQR(strict, saveToHistory) {
      var res = buildPayload(strict);
      if (res.error) {
        if (strict) {
          setError(res.error);
          Toast.show(res.error, 'error');
        } else {
          setError('');
        }
        return;
      }
      setError('');
      if (!res.text) {
        showEmptyPreview();
        return;
      }

      var opts = getOptions();
      QREngine.renderCanvas({
        text: res.text,
        size: opts.size,
        margin: opts.margin,
        fg: opts.fg,
        bg: opts.bg,
        level: opts.level,
        logo: opts.logo,
        logoSize: opts.logoSize
      }).then(function (out) {
        currentPayload = res.text;
        currentCanvas = out.canvas;
        stage.innerHTML = '';
        stage.appendChild(out.canvas);
        if (metaBar) {
          metaBar.hidden = false;
          $('#genMetaType').textContent = currentType.toUpperCase();
          $('#genMetaSize').textContent = opts.size + '×' + opts.size;
          $('#genMetaChars').textContent = res.text.length + ' chars';
        }
        if (payloadWrap && payloadPre) {
          payloadPre.textContent = res.text;
          payloadWrap.hidden = false;
        }
        setExportEnabled(true);

        if (saveToHistory) {
          History.add({
            type: currentType,
            content: res.text,
            kind: 'generated',
            fg: opts.fg,
            bg: opts.bg,
            level: opts.level
          });
          Toast.show('QR code generated' + (Prefs.isSaveHistoryEnabled() ? ' & saved' : ''), 'success');
        }
      }).catch(function (err) {
        setError(err.message || 'Content may be too long for the selected error correction level.');
        Toast.show('Could not generate QR code', 'error');
      });
    }

    var debouncedLiveRender = debounce(function () {
      if (liveToggle && liveToggle.checked) renderQR(false, false);
    }, 200);

    /* Tab & Category switching */
    var tabs = $$('.type-tab');
    var panels = $$('.panel');
    function selectType(type) {
      currentType = type;
      setError('');
      tabs.forEach(function (t) {
        var active = t.getAttribute('data-type') === type;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      panels.forEach(function (p) {
        var active = p.id === 'panel-' + type;
        p.classList.toggle('active', active);
        p.hidden = !active;
      });
      debouncedLiveRender();
    }

    tabs.forEach(function (tab, idx) {
      tab.addEventListener('click', function () { selectType(tab.getAttribute('data-type')); });
      tab.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          var visible = tabs.filter(function (t) { return !t.hidden; });
          var cur = visible.indexOf(tab);
          var next = visible[(cur + (e.key === 'ArrowRight' ? 1 : -1) + visible.length) % visible.length];
          if (next) { next.focus(); selectType(next.getAttribute('data-type')); }
        }
      });
    });

    $$('.cat-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $$('.cat-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var cat = btn.getAttribute('data-category');
        var firstVisible = null;
        tabs.forEach(function (t) {
          var show = cat === 'all' || t.getAttribute('data-cat') === cat;
          t.hidden = !show;
          if (show && !firstVisible) firstVisible = t;
        });
        var activeTab = tabs.find(function (t) { return t.getAttribute('data-type') === currentType; });
        if (activeTab && activeTab.hidden && firstVisible) {
          selectType(firstVisible.getAttribute('data-type'));
        }
      });
    });

    /* Color picker + hex + presets */
    function syncColorPair(picker, hexIn) {
      picker.addEventListener('input', function () {
        hexIn.value = picker.value.toUpperCase();
        updateContrastCheck();
        debouncedLiveRender();
      });
      hexIn.addEventListener('input', function () {
        var v = hexIn.value.trim();
        if (v && v[0] !== '#') v = '#' + v;
        if (isValidHex(v)) {
          picker.value = v;
          updateContrastCheck();
          debouncedLiveRender();
        }
      });
    }
    syncColorPair(fgPicker, fgHex);
    syncColorPair(bgPicker, bgHex);

    $$('.preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $$('.preset-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var fg = btn.getAttribute('data-fg');
        var bg = btn.getAttribute('data-bg');
        fgPicker.value = fg;
        fgHex.value = fg;
        bgPicker.value = bg;
        bgHex.value = bg;
        updateContrastCheck();
        debouncedLiveRender();
      });
    });

    sizeRange.addEventListener('input', function () {
      sizeLabel.textContent = sizeRange.value;
      debouncedLiveRender();
    });
    marginRange.addEventListener('input', function () {
      marginLabel.textContent = marginRange.value;
      debouncedLiveRender();
    });
    levelSelect.addEventListener('change', debouncedLiveRender);
    logoSizeRange.addEventListener('input', function () {
      logoSizeLabel.textContent = logoSizeRange.value;
      debouncedLiveRender();
    });

    /* Live input listeners across all panels */
    $$('#generate .panel input, #generate .panel textarea, #generate .panel select').forEach(function (el) {
      el.addEventListener('input', debouncedLiveRender);
      el.addEventListener('change', debouncedLiveRender);
    });

    /* Text counter */
    var gText = $('#gText');
    var gTextCount = $('#gTextCount');
    if (gText && gTextCount) {
      gText.addEventListener('input', function () {
        gTextCount.textContent = gText.value.length + ' / 1000';
      });
    }

    /* Wi-Fi password toggle */
    var togglePass = $('#togglePass');
    var gWifiPass = $('#gWifiPass');
    if (togglePass && gWifiPass) {
      togglePass.addEventListener('click', function () {
        var show = gWifiPass.type === 'password';
        gWifiPass.type = show ? 'text' : 'password';
        togglePass.textContent = show ? 'Hide' : 'Show';
        togglePass.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      });
    }

    /* Payment method switcher */
    var payType = $('#gPayType');
    if (payType) {
      payType.addEventListener('change', function () {
        $('#payUPI').hidden = payType.value !== 'upi';
        $('#payPayPal').hidden = payType.value !== 'paypal';
        $('#payBitcoin').hidden = payType.value !== 'bitcoin';
        debouncedLiveRender();
      });
    }

    /* Logo upload */
    if (logoInput) {
      logoInput.addEventListener('change', function (e) {
        var file = e.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
          Toast.show('Please choose a valid image file.', 'error');
          return;
        }
        if (file.size > 2 * 1024 * 1024) {
          Toast.show('Logo image must be under 2 MB.', 'error');
          return;
        }
        var reader = new FileReader();
        reader.onload = function (ev) {
          uploadedLogo = ev.target.result;
          if (logoName) logoName.textContent = file.name.slice(0, 18);
          if (logoRemove) logoRemove.hidden = false;
          if (levelSelect.value === 'L' || levelSelect.value === 'M') {
            levelSelect.value = 'H';
            Toast.show('Error correction raised to High (30%) for logo reliability', 'info');
          }
          debouncedLiveRender();
        };
        reader.readAsDataURL(file);
      });
    }
    if (logoRemove) {
      logoRemove.addEventListener('click', function () {
        uploadedLogo = null;
        if (logoInput) logoInput.value = '';
        if (logoName) logoName.textContent = 'Upload logo';
        logoRemove.hidden = true;
        debouncedLiveRender();
      });
    }

    /* Main buttons */
    $('#generateBtn').addEventListener('click', function () { renderQR(true, true); });
    $('#regenerateBtn').addEventListener('click', function () {
      renderQR(true, false);
      if (currentPayload) Toast.show('QR code regenerated', 'info');
    });
    $('#clearGenBtn').addEventListener('click', function () {
      var panel = $('#panel-' + currentType);
      if (panel) {
        $$('input, textarea', panel).forEach(function (inp) {
          if (inp.type === 'checkbox') inp.checked = false;
          else inp.value = '';
        });
      }
      if (gTextCount) gTextCount.textContent = '0 / 1000';
      setError('');
      showEmptyPreview();
      Toast.show('Cleared current form', 'info');
    });

    /* Exports */
    dlPNG.addEventListener('click', function () {
      if (!currentCanvas) return;
      QREngine.downloadCanvasPNG(currentCanvas, 'scanify-' + currentType + '.png');
      Toast.show('PNG downloaded (' + getOptions().size + 'px)', 'success');
    });

    dlSVG.addEventListener('click', function () {
      if (!currentPayload) return;
      try {
        var opts = getOptions();
        var svg = QREngine.buildSVG({
          text: currentPayload,
          size: opts.size,
          margin: opts.margin,
          fg: opts.fg,
          bg: opts.bg,
          level: opts.level,
          logo: opts.logo,
          logoSize: opts.logoSize
        });
        QREngine.downloadSVGString(svg, 'scanify-' + currentType + '.svg');
        Toast.show('Vector SVG downloaded', 'success');
      } catch (e) {
        Toast.show('Could not export SVG', 'error');
      }
    });

    copyImgBtn.addEventListener('click', function () {
      if (!currentCanvas) return;
      if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
        Toast.show('Image clipboard is not supported in this browser. Use Download PNG instead.', 'info');
        return;
      }
      currentCanvas.toBlob(function (blob) {
        if (!blob) {
          Toast.show('Could not prepare image for clipboard', 'error');
          return;
        }
        navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
          .then(function () { Toast.show('QR image copied to clipboard', 'success'); })
          .catch(function () { Toast.show('Clipboard permission blocked. Use Download PNG instead.', 'error'); });
      }, 'image/png');
    });

    copyTextBtn.addEventListener('click', function () {
      if (!currentPayload) return;
      copyText(currentPayload)
        .then(function () { Toast.show('QR payload copied', 'success'); })
        .catch(function () { Toast.show('Could not copy payload', 'error'); });
    });

    updateContrastCheck();

    return {
      loadText: function (text) {
        $$('.cat-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-category') === 'all'); });
        tabs.forEach(function (t) { t.hidden = false; });
        selectType('text');
        if (gText) {
          gText.value = text;
          if (gTextCount) gTextCount.textContent = text.length + ' / 1000';
        }
        renderQR(true, false);
        var genSec = $('#generate');
        if (genSec) genSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
  })();

  /* ── QR Scanner Module ─────────────────────── */
  (function () {
    var idleView = $('#scanIdle');
    var loadingView = $('#scanLoading');
    var loadingText = $('#scanLoadingText');
    var activeView = $('#scanActive');
    var errorBox = $('#scanError');
    var dropzone = $('#scanDropzone');
    var startBtn = $('#startScanBtn');
    var stopBtn = $('#stopScanBtn');
    var switchBtn = $('#switchCamBtn');
    var uploadInput = $('#uploadQRInput');
    var video = $('#camVideo');
    var camCanvas = $('#camCanvas');

    var resultEmpty = $('#scanResultEmpty');
    var resultFilled = $('#scanResult');
    var resultTypeLabel = $('#resultTypeLabel');
    var resultSummary = $('#resultSummary');
    var resultText = $('#resultText');
    var resOpen = $('#resOpen');
    var resCopy = $('#resCopy');
    var resShare = $('#resShare');
    var resUseInGen = $('#resUseInGen');
    var resScanAgain = $('#resScanAgain');

    if (!startBtn) return;

    var stream = null;
    var rafId = null;
    var lastFrameAt = 0;
    var facingMode = 'environment';
    var videoDevices = [];
    var activeDeviceIdx = 0;
    var decodedValue = '';
    var decodedType = 'text';

    function setScanError(msg) {
      if (!errorBox) return;
      if (msg) {
        errorBox.textContent = msg;
        errorBox.hidden = false;
      } else {
        errorBox.textContent = '';
        errorBox.hidden = true;
      }
    }

    function setScanState(state) {
      idleView.hidden = state !== 'idle';
      loadingView.hidden = state !== 'loading';
      activeView.hidden = state !== 'active';
    }

    function stopCamera() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (stream) {
        stream.getTracks().forEach(function (track) { track.stop(); });
        stream = null;
      }
      if (video) video.srcObject = null;
      setScanState('idle');
    }

    function handleDecoded(text) {
      stopCamera();
      decodedValue = text;
      decodedType = detectContentType(text);

      resultEmpty.hidden = true;
      resultFilled.hidden = false;
      resultTypeLabel.textContent = decodedType.toUpperCase();
      resultText.value = text;

      var rows = parseSummary(text, decodedType);
      resultSummary.innerHTML = '';
      if (rows.length) {
        rows.forEach(function (pair) {
          var row = document.createElement('div');
          row.className = 'result-summary-row';
          var k = document.createElement('span');
          k.textContent = pair[0];
          var v = document.createElement('span');
          v.textContent = pair[1];
          row.appendChild(k);
          row.appendChild(v);
          resultSummary.appendChild(row);
        });
        resultSummary.hidden = false;
      } else {
        resultSummary.hidden = true;
      }

      var canOpen = decodedType === 'url' || decodedType === 'email' || decodedType === 'phone';
      resOpen.hidden = !canOpen;
      resOpen.textContent = decodedType === 'url' ? 'Open Link' : decodedType === 'email' ? 'Compose Email' : 'Call Number';
      resShare.hidden = !navigator.share;

      History.add({
        type: decodedType,
        content: text,
        kind: 'scanned'
      });

      Toast.show('QR code decoded successfully', 'success');
    }

    function scanTick(timestamp) {
      if (!stream) return;
      rafId = requestAnimationFrame(scanTick);
      if (timestamp - lastFrameAt < 140) return;
      lastFrameAt = timestamp;

      if (!video || video.readyState < 2 || !video.videoWidth) return;
      var w = video.videoWidth;
      var h = video.videoHeight;
      var scale = Math.min(1, 720 / Math.max(w, h));
      var dw = Math.max(1, Math.round(w * scale));
      var dh = Math.max(1, Math.round(h * scale));
      camCanvas.width = dw;
      camCanvas.height = dh;
      var ctx = camCanvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, dw, dh);
      var imgData = ctx.getImageData(0, 0, dw, dh);

      if (typeof jsQR !== 'undefined') {
        var found = jsQR(imgData.data, dw, dh, { inversionAttempts: 'attemptBoth' });
        if (found && found.data) {
          handleDecoded(found.data);
        }
      }
    }

    function startCamera(useDeviceId) {
      setScanError('');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        var hint = window.isSecureContext
          ? 'Camera scanning is not supported in this browser. Please upload an image instead.'
          : 'Camera access requires HTTPS (or localhost). You can still upload a QR code image.';
        setScanError(hint);
        Toast.show(hint, 'error');
        return;
      }

      setScanState('loading');
      loadingText.textContent = 'Requesting camera permission…';

      var videoConstraints = useDeviceId
        ? { deviceId: { exact: useDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
        : { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } };

      navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false })
        .then(function (mediaStream) {
          stream = mediaStream;
          video.srcObject = mediaStream;
          return video.play();
        })
        .then(function () {
          setScanState('active');
          lastFrameAt = 0;
          rafId = requestAnimationFrame(scanTick);
          if (navigator.mediaDevices.enumerateDevices) {
            navigator.mediaDevices.enumerateDevices().then(function (devs) {
              videoDevices = devs.filter(function (d) { return d.kind === 'videoinput'; });
              if (switchBtn) switchBtn.hidden = videoDevices.length < 2;
            }).catch(function () {});
          }
        })
        .catch(function (err) {
          stopCamera();
          var msg = 'Could not access the camera. Try uploading an image instead.';
          if (err && err.name === 'NotAllowedError') {
            msg = 'Camera permission was denied. Allow camera access in browser settings or upload an image.';
          } else if (err && err.name === 'NotFoundError') {
            msg = 'No camera device was found. Please upload a QR code image.';
          } else if (err && err.name === 'NotReadableError') {
            msg = 'Camera is currently in use by another application.';
          }
          setScanError(msg);
          Toast.show(msg, 'error');
        });
    }

    function decodeImageWithScale(img, maxDim) {
      var nw = img.naturalWidth || img.width;
      var nh = img.naturalHeight || img.height;
      var scale = maxDim ? Math.min(1, maxDim / Math.max(nw, nh)) : 1;
      var w = Math.max(1, Math.round(nw * scale));
      var h = Math.max(1, Math.round(nh * scale));
      var c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      var ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      var data = ctx.getImageData(0, 0, w, h);
      return jsQR(data.data, w, h, { inversionAttempts: 'attemptBoth' });
    }

    function scanImageFile(file) {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setScanError('Please select a valid image file (PNG, JPG, WebP, etc.).');
        return;
      }
      if (typeof jsQR === 'undefined') {
        setScanError('QR scanner library is still loading. Please try again.');
        return;
      }
      setScanError('');
      setScanState('loading');
      loadingText.textContent = 'Scanning image…';

      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var found = decodeImageWithScale(img, 1200) || decodeImageWithScale(img, 0);
        setScanState('idle');
        if (found && found.data) {
          handleDecoded(found.data);
        } else {
          var msg = 'No QR code detected in this image. Try a sharper, well-lit image with full border visibility.';
          setScanError(msg);
          Toast.show('No QR code found in image', 'error');
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        setScanState('idle');
        setScanError('Could not read this image file.');
        Toast.show('Invalid image file', 'error');
      };
      img.src = url;
    }

    startBtn.addEventListener('click', function () { startCamera(null); });
    stopBtn.addEventListener('click', stopCamera);
    if (switchBtn) {
      switchBtn.addEventListener('click', function () {
        if (videoDevices.length < 2) return;
        activeDeviceIdx = (activeDeviceIdx + 1) % videoDevices.length;
        var nextId = videoDevices[activeDeviceIdx].deviceId;
        stopCamera();
        startCamera(nextId);
      });
    }

    uploadInput.addEventListener('change', function (e) {
      scanImageFile(e.target.files[0]);
      uploadInput.value = '';
    });

    if (dropzone) {
      ['dragenter', 'dragover'].forEach(function (ev) {
        dropzone.addEventListener(ev, function (e) {
          e.preventDefault();
          dropzone.classList.add('dragover');
        });
      });
      ['dragleave', 'drop'].forEach(function (ev) {
        dropzone.addEventListener(ev, function (e) {
          e.preventDefault();
          dropzone.classList.remove('dragover');
        });
      });
      dropzone.addEventListener('drop', function (e) {
        var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) scanImageFile(file);
      });
    }

    resOpen.addEventListener('click', function () {
      if (!decodedValue) return;
      if (decodedType === 'url') {
        var safeUrl = safeHttpUrl(decodedValue);
        if (!safeUrl) {
          Toast.show('Blocked unsupported URL protocol', 'error');
          return;
        }
        ConfirmModal.open({
          title: 'Open external link?',
          body: 'Only open links from QR codes you trust. This will open in a new tab:',
          code: safeUrl,
          confirmText: 'Open Link',
          onConfirm: function () {
            window.open(safeUrl, '_blank', 'noopener,noreferrer');
          }
        });
      } else if (decodedType === 'email' || decodedType === 'phone') {
        ConfirmModal.open({
          title: decodedType === 'email' ? 'Open email app?' : 'Dial phone number?',
          body: 'Confirm you want to proceed with:',
          code: decodedValue,
          confirmText: 'Continue',
          onConfirm: function () {
            window.location.href = decodedValue;
          }
        });
      }
    });

    resCopy.addEventListener('click', function () {
      if (!decodedValue) return;
      copyText(decodedValue)
        .then(function () { Toast.show('Scanned content copied', 'success'); })
        .catch(function () { Toast.show('Could not copy content', 'error'); });
    });

    resShare.addEventListener('click', function () {
      if (!decodedValue || !navigator.share) return;
      navigator.share({ title: 'Scanify QR Result', text: decodedValue }).catch(function () {});
    });

    resUseInGen.addEventListener('click', function () {
      if (!decodedValue || !Generator || !Generator.loadText) return;
      Generator.loadText(decodedValue);
      Toast.show('Loaded into generator', 'info');
    });

    resScanAgain.addEventListener('click', function () {
      decodedValue = '';
      resultFilled.hidden = true;
      resultEmpty.hidden = false;
      setScanError('');
    });

    /* Release camera when tab is hidden or page unloads */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && stream) stopCamera();
    });
    window.addEventListener('beforeunload', stopCamera);
  })();

  /* ── Navigation, Drawer & Sticky Header ────── */
  (function () {
    var header = $('#siteHeader');
    var hamburger = $('#hamburger');
    var drawer = $('#drawer');
    var overlay = $('#drawerOverlay');
    var closeBtn = $('#drawerClose');

    window.addEventListener('scroll', function () {
      if (header) header.classList.toggle('scrolled', window.scrollY > 8);
    }, { passive: true });

    function openDrawer() {
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
      hamburger.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
    }
    function closeDrawer() {
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
      hamburger.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    }

    if (hamburger) hamburger.addEventListener('click', openDrawer);
    if (overlay) overlay.addEventListener('click', closeDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    $$('.drawer-link').forEach(function (link) { link.addEventListener('click', closeDrawer); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (ConfirmModal.isOpen()) ConfirmModal.close();
        else if (PreviewModal.isOpen()) PreviewModal.close();
        else if (drawer && drawer.classList.contains('open')) closeDrawer();
      }
    });

    /* Active nav highlight on scroll */
    var sections = $$('main section[id]');
    var navLinks = $$('.nav-link, .drawer-link');
    if ('IntersectionObserver' in window && sections.length) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var href = '#' + entry.target.id;
          navLinks.forEach(function (a) {
            a.classList.toggle('active', a.getAttribute('href') === href);
          });
        });
      }, { rootMargin: '-30% 0px -60% 0px' });
      sections.forEach(function (sec) { io.observe(sec); });
    }
  })();

  /* ── PWA Install & Service Worker ──────────── */
  (function () {
    var deferredPrompt = null;
    var installBtn = $('#installBtn');
    var settingsInstallBtn = $('#settingsInstallBtn');

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      if (installBtn) installBtn.hidden = false;
    });

    function triggerInstall() {
      if (!deferredPrompt) {
        Toast.show('To install, use your browser menu → Install app or Add to Home Screen.', 'info');
        return;
      }
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function (choice) {
        if (choice.outcome === 'accepted') Toast.show('Scanify installed', 'success');
        deferredPrompt = null;
        if (installBtn) installBtn.hidden = true;
      });
    }

    if (installBtn) installBtn.addEventListener('click', triggerInstall);
    if (settingsInstallBtn) settingsInstallBtn.addEventListener('click', triggerInstall);

    window.addEventListener('appinstalled', function () {
      if (installBtn) installBtn.hidden = true;
      Toast.show('Scanify installed successfully', 'success');
    });

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
      });
    }
  })();

  /* ── Footer Year ───────────────────────────── */
  var yearEl = $('#footerYear');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
