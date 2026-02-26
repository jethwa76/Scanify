/* ════════════════════════════════════════
   SCANIFY — app.js
   All features: Theme, Particles, QR Gen, Scanner, History, Settings, PWA
   ════════════════════════════════════════ */

(function () {
  'use strict';

  /* ─── HELPERS ─────────────────────────── */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.from((ctx || document).querySelectorAll(sel)); }
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn.bind(this, arguments[0]), ms); }; }

  /* ─── THEME ────────────────────────────── */
  var ThemeModule = (function () {
    var root = document.documentElement;
    var saved = localStorage.getItem('scfy-theme');
    var sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    var current = saved || sys;

    function apply(t) {
      current = t;
      root.setAttribute('data-theme', t);
      localStorage.setItem('scfy-theme', t);
      var sun = $('#iconSun'), moon = $('#iconMoon');
      if (sun) sun.style.display = t === 'dark' ? 'none' : 'block';
      if (moon) moon.style.display = t === 'dark' ? 'block' : 'none';
      var stToggle = $('#settingsThemeToggle');
      if (stToggle) stToggle.setAttribute('aria-checked', t === 'dark' ? 'true' : 'false');
    }

    apply(current);

    var btn = $('#themeBtn');
    if (btn) btn.addEventListener('click', function () { apply(current === 'dark' ? 'light' : 'dark'); });

    var stToggle = $('#settingsThemeToggle');
    if (stToggle) stToggle.addEventListener('click', function () { apply(current === 'dark' ? 'light' : 'dark'); });

    return { get: function () { return current; } };
  })();

  /* ─── CURSOR GLOW ──────────────────────── */
  (function () {
    var glow = $('#cursorGlow');
    if (!glow) return;
    var cx = 0, cy = 0, tx = window.innerWidth / 2, ty = window.innerHeight / 2;
    document.addEventListener('mousemove', function (e) { tx = e.clientX; ty = e.clientY; });
    function lerp(a, b, t) { return a + (b - a) * t; }
    (function loop() {
      cx = lerp(cx, tx, 0.08); cy = lerp(cy, ty, 0.08);
      glow.style.left = cx + 'px'; glow.style.top = cy + 'px';
      requestAnimationFrame(loop);
    })();
  })();

  /* ─── PARTICLES ────────────────────────── */
  (function () {
    var canvas = $('#particleCanvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var W, H, pts = [];
    var N = 55;

    function rnd(a, b) { return a + Math.random() * (b - a); }
    function resize() {
      W = canvas.width = canvas.offsetWidth;
      H = canvas.height = canvas.offsetHeight;
    }
    function mkPt() {
      return { x: rnd(0, W), y: rnd(0, H), vx: rnd(-0.15, 0.15), vy: rnd(-0.2, -0.04), r: rnd(0.5, 1.8), a: rnd(0.2, 0.6), c: Math.random() > 0.5 ? '94,234,212' : '124,58,237' };
    }
    function init() { resize(); pts = []; for (var i = 0; i < N; i++) pts.push(mkPt()); }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      var mul = dark ? 1 : 0.3;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        p.x += p.vx; p.y += p.vy;
        if (p.y < -5) { p.y = H + 5; p.x = rnd(0, W); }
        if (p.x < -5) p.x = W + 5;
        if (p.x > W + 5) p.x = -5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(' + p.c + ',' + (p.a * mul) + ')'; ctx.fill();
        for (var j = i + 1; j < pts.length; j++) {
          var q = pts[j];
          var dx = p.x - q.x, dy = p.y - q.y, dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 90) {
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = 'rgba(94,234,212,' + ((1 - dist / 90) * 0.07 * mul) + ')';
            ctx.lineWidth = 0.7; ctx.stroke();
          }
        }
      }
      requestAnimationFrame(draw);
    }

    window.addEventListener('resize', debounce(init, 200));
    init(); draw();
  })();

  /* ─── STICKY HEADER ────────────────────── */
  (function () {
    var header = $('#siteHeader');
    if (!header) return;
    window.addEventListener('scroll', function () {
      header.classList.toggle('scrolled', window.scrollY > 20);
    });
  })();

  /* ─── MOBILE DRAWER ────────────────────── */
  (function () {
    var hamburger = $('#hamburger');
    var drawer = $('#drawer');
    var overlay = $('#drawerOverlay');
    var closeBtn = $('#drawerClose');
    if (!hamburger || !drawer) return;

    function openDrawer() {
      drawer.classList.add('open');
      hamburger.classList.add('open');
      hamburger.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
    }
    function closeDrawer() {
      drawer.classList.remove('open');
      hamburger.classList.remove('open');
      hamburger.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    }

    hamburger.addEventListener('click', openDrawer);
    if (overlay) overlay.addEventListener('click', closeDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

    $$('.drawer-link').forEach(function (link) {
      link.addEventListener('click', closeDrawer);
    });
  })();

  /* ─── TOAST ────────────────────────────── */
  var Toast = (function () {
    var container = $('#toastContainer');
    var icons = {
      success: '✓',
      error: '✕',
      info: 'ℹ'
    };
    function show(msg, type, dur) {
      if (!container) return;
      type = type || 'info'; dur = dur || 3200;
      var t = document.createElement('div');
      t.className = 'toast toast-' + type;
      t.setAttribute('role', 'alert');
      t.innerHTML = '<span style="font-weight:700;font-size:14px">' + (icons[type] || icons.info) + '</span><span>' + msg + '</span>';
      container.appendChild(t);
      var rm = function () { t.classList.add('out'); t.addEventListener('animationend', function () { t.remove(); }, { once: true }); };
      setTimeout(rm, dur);
      t.addEventListener('click', rm);
    }
    return { show: show };
  })();

  /* ─── CONFETTI ──────────────────────────── */
  var Confetti = (function () {
    var wrap = $('#confettiWrap');
    var colors = ['#5EEAD4', '#7C3AED', '#06B6D4', '#F59E0B', '#10B981', '#F97316', '#EC4899'];
    function burst() {
      if (!wrap) return;
      for (var i = 0; i < 45; i++) {
        var bit = document.createElement('div');
        bit.className = 'confetti-bit';
        var x = Math.random() * 100;
        var delay = Math.random() * 0.5;
        var dur = 1.4 + Math.random() * 1;
        var sz = 5 + Math.random() * 8;
        var color = colors[Math.floor(Math.random() * colors.length)];
        bit.style.cssText = 'left:' + x + '%;background:' + color + ';width:' + sz + 'px;height:' + sz + 'px;border-radius:' + (Math.random() > 0.5 ? '50%' : '2px') + ';animation:confettiFall ' + dur + 's ease-in ' + delay + 's forwards;transform:rotate(' + Math.floor(Math.random() * 360) + 'deg)';
        wrap.appendChild(bit);
        bit.addEventListener('animationend', function () { this.remove(); }.bind(bit), { once: true });
      }
    }
    return { burst: burst };
  })();

  /* ─── QR GENERATION UTIL ───────────────── */
  function makeQR(container, text, opts, logoData, logoSize) {
    if (!container || !text || !text.trim()) return false;
    container.innerHTML = '';
    opts = opts || {};
    var w = opts.width || 220;
    var h = opts.height || 220;
    var fg = opts.fg || '#000000';
    var bg = opts.bg || '#FFFFFF';
    var lvl = opts.level || 'M';

    if (typeof QRCode === 'undefined') {
      console.warn('QRCode library not loaded');
      return false;
    }

    var levelMap = { L: QRCode.CorrectLevel.L, M: QRCode.CorrectLevel.M, Q: QRCode.CorrectLevel.Q, H: QRCode.CorrectLevel.H };

    try {
      var qrContainer = document.createElement('div');
      container.appendChild(qrContainer);
      
      new QRCode(qrContainer, {
        text: text,
        width: w,
        height: h,
        colorDark: fg,
        colorLight: bg,
        correctLevel: levelMap[lvl] || QRCode.CorrectLevel.M
      });
      
      if (logoData) {
        // Robustly wait for the QR element (canvas or img) to appear, then draw logo.
        (function waitAndPlace(attemptsLeft) {
          attemptsLeft = typeof attemptsLeft === 'number' ? attemptsLeft : 12; // ~1.2s max
          var canvas = container.querySelector('canvas');
          var img = container.querySelector('img');

          if (canvas) {
            // Remove any duplicate img elements to prevent double QR display
            if (img) { img.remove(); }
            try {
              var ctx = canvas.getContext('2d');
              // Pass container so we can replace canvas after logo is drawn
              drawLogoOnCanvas(ctx, container, canvas, w, h, bg, logoData, logoSize);
            } catch (e) { console.warn('Error drawing logo on canvas', e); }
            return;
          }

          if (img) {
            // If QR rendered as <img>, convert to canvas to composite logo
            var conv = function() {
              try {
                var canvas2 = document.createElement('canvas');
                canvas2.width = w; canvas2.height = h;
                var ctx2 = canvas2.getContext('2d');
                ctx2.drawImage(img, 0, 0, w, h);
                // Remove original img to prevent duplicate QR display
                img.remove();
                container.appendChild(canvas2);
                // Now draw logo on the new canvas
                drawLogoOnCanvas(ctx2, container, canvas2, w, h, bg, logoData, logoSize);
              } catch (e) { console.warn('Failed converting QR <img> to canvas', e); }
            };

            if (img.complete && img.naturalWidth > 0) {
              conv();
            } else {
              img.onload = conv;
              img.onerror = function() { console.warn('Failed to load QR image for conversion'); };
            }
            return;
          }

          if (attemptsLeft > 0) {
            setTimeout(function() { waitAndPlace(attemptsLeft - 1); }, 100);
          } else {
            console.warn('Timed out waiting for QR element to render');
          }
        })();
      }
      
      return true;
    } catch (e) {
      console.error('QR error:', e);
      return false;
    }
  }
  
  function drawLogoOnCanvas(ctx, container, canvas, w, h, bg, logoData, logoSize) {
    if (!logoData || !ctx) return;

    // Ensure sensible numeric logoSize (percentage of QR). Default to 20%.
    var pct = parseFloat(logoSize);
    if (!isFinite(pct) || pct <= 0) pct = 20;
    pct = Math.max(6, Math.min(40, pct));

    var logoImg = new Image();
    // Allow drawing cross-origin images when CORS permits (for remote URLs)
    try { logoImg.crossOrigin = 'anonymous'; } catch (e) {}

    logoImg.onload = function() {
        // Calculate logo size based on percentage of QR size
        var logoW = w * (pct / 100);
        // Maintain aspect ratio
        var logoH = (logoImg.height / logoImg.width) * logoW;

        // Center the logo horizontally and vertically using exact pixel values
        var x = Math.floor((w - logoW) / 2);
        var y = Math.floor((h - logoH) / 2);

        // Draw a white background box behind the logo for better visibility
        ctx.fillStyle = bg || '#FFFFFF';
        ctx.fillRect(x, y, logoW, logoH);

        // Draw the logo
        try {
          ctx.drawImage(logoImg, x, y, logoW, logoH);
          
          // Force a re-render by replacing the canvas element
          // This ensures the browser displays the updated canvas with logo
          if (canvas && container) {
            var newCanvas = document.createElement('canvas');
            newCanvas.width = canvas.width;
            newCanvas.height = canvas.height;
            var newCtx = newCanvas.getContext('2d');
            newCtx.drawImage(canvas, 0, 0);
            
            // Replace old canvas with new one to trigger display update
            canvas.parentNode.replaceChild(newCanvas, canvas);
            
            // Add a small animation to show the QR is ready
            container.style.opacity = '0.99';
            setTimeout(function() {
              container.style.opacity = '';
            }, 50);
          }
        } catch (e) {
          console.warn('Failed to draw logo on canvas', e);
        }
    };

    // Handle logo loading errors
    logoImg.onerror = function() {
      console.warn('Failed to load logo image');
    };

    logoImg.src = logoData;
  }

  /* ─── HERO QR PREVIEW ──────────────────── */
  (function () {
    var container = $('#heroQR');
    var input = $('#heroInput');
    var dlBtn = $('#heroDownloadBtn');
    if (!container) return;

    var examples = [
      'https://scanify.app',
      'https://github.com/scanify',
      'WIFI:S:GuestNetwork;T:WPA;P:welcome123;;',
      'mailto:hello@scanify.app?subject=Hello!',
      'tel:+15550001234',
    ];
    var idx = 0;
    var cycleTimer = null;
    var lastText = '';

    function render(text) {
      if (text === lastText) return;
      lastText = text;
      if (typeof QRCode === 'undefined') return;
      var ok = makeQR(container, text, { width: 192, height: 192, fg: '#0B1220', bg: '#FFFFFF' });
      if (ok) {
        container.style.animation = 'none';
        requestAnimationFrame(function () {
          container.style.animation = '';
        });
      }
    }

    function startCycle() {
      clearInterval(cycleTimer);
      cycleTimer = setInterval(function () {
        idx = (idx + 1) % examples.length;
        render(examples[idx]);
      }, 3000);
    }

    var initTimer = setInterval(function () {
      if (typeof QRCode !== 'undefined') {
        clearInterval(initTimer);
        render(examples[0]);
        startCycle();
      }
    }, 100);

    if (input) {
      input.addEventListener('input', debounce(function (e) {
        var val = e.target.value.trim();
        clearInterval(cycleTimer);
        if (val) {
          render(val);
        } else {
          startCycle();
        }
      }, 280));
    }

    if (dlBtn) {
      dlBtn.addEventListener('click', function () {
        var canvas = container.querySelector('canvas');
        if (!canvas) { Toast.show('Generate a QR first', 'error'); return; }
        var a = document.createElement('a');
        a.download = 'scanify-qr.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
        Toast.show('QR downloaded!', 'success');
      });
    }
  })();

  /* ─── GENERATOR ─────────────────────────── */
  (function () {
    var genQREl = $('#genQR');
    var genMeta = $('#genMeta');
    if (!genQREl) return;

    var currentType = 'url';

    var tabs = $$('.type-tab');
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        tabs.forEach(function (t) { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
        tab.classList.add('active'); tab.setAttribute('aria-selected', 'true');
        currentType = tab.getAttribute('data-type');
        $$('.panel').forEach(function (p) { p.classList.remove('active'); });
        var panel = $('#panel-' + currentType);
        if (panel) panel.classList.add('active');
      });
    });

    var fgIn = $('#gFgColor'), bgIn = $('#gBgColor'), fgLbl = $('#gFgLabel'), bgLbl = $('#gBgLabel');
    var sizeIn = $('#gSize'), sizeLbl = $('#gSizeLabel');
    var errIn = $('#gErrorLevel');

    if (fgIn) fgIn.addEventListener('input', function () { if (fgLbl) fgLbl.textContent = fgIn.value.toUpperCase(); });
    if (bgIn) bgIn.addEventListener('input', function () { if (bgLbl) bgLbl.textContent = bgIn.value.toUpperCase(); });
    if (sizeIn) sizeIn.addEventListener('input', function () { if (sizeLbl) sizeLbl.textContent = sizeIn.value; });
    
    var logoSizeIn = $('#gLogoSize');
    var logoSizeLbl = $('#gLogoSizeLabel');
    if (logoSizeIn) logoSizeIn.addEventListener('input', function () { if (logoSizeLbl) logoSizeLbl.textContent = logoSizeIn.value; });

    var togglePassBtn = $('#togglePass'), wifiPassIn = $('#gWifiPass');
    if (togglePassBtn && wifiPassIn) {
      togglePassBtn.addEventListener('click', function () {
        wifiPassIn.type = wifiPassIn.type === 'password' ? 'text' : 'password';
      });
    }

    var payTypeSelect = $('#gPayType');
    if (payTypeSelect) {
      payTypeSelect.addEventListener('change', function () {
        var payType = payTypeSelect.value;
        var payUPI = $('#payUPI'), payPayPal = $('#payPayPal'), payBitcoin = $('#payBitcoin');
        if (payUPI) payUPI.style.display = payType === 'upi' ? 'flex' : 'none';
        if (payPayPal) payPayPal.style.display = payType === 'paypal' ? 'flex' : 'none';
        if (payBitcoin) payBitcoin.style.display = payType === 'bitcoin' ? 'flex' : 'none';
      });
    }

    var logoInput = $('#gLogoInput'), logoName = $('#gLogoName'), logoRemove = $('#gLogoRemove');
    var uploadedLogo = null;
    if (logoInput) {
      logoInput.addEventListener('change', function (e) {
        var file = e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function (evt) {
          uploadedLogo = evt.target.result;
          if (logoName) logoName.textContent = file.name.slice(0, 20);
          if (logoRemove) logoRemove.style.display = 'inline-flex';
        };
        reader.readAsDataURL(file);
      });
    }
    if (logoRemove) {
      logoRemove.addEventListener('click', function () {
        uploadedLogo = null;
        if (logoInput) logoInput.value = '';
        if (logoName) logoName.textContent = 'Choose Logo';
        logoRemove.style.display = 'none';
      });
    }

    function getContent() {
      switch (currentType) {
        case 'url': {
          var v = ($('#gUrl') || {}).value || '';
          v = v.trim();
          if (!v) return '';
          if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
          return v;
        }
        case 'text': return (($('#gText') || {}).value || '').trim();
        case 'email': {
          var to = (($('#gEmailTo') || {}).value || '').trim();
          if (!to) return '';
          var sub = (($('#gEmailSub') || {}).value || '').trim();
          var body = (($('#gEmailBody') || {}).value || '').trim();
          return 'mailto:' + to + '?subject=' + encodeURIComponent(sub) + '&body=' + encodeURIComponent(body);
        }
        case 'wifi': {
          var ssid = (($('#gWifiSSID') || {}).value || '').trim();
          if (!ssid) return '';
          var pass = (($('#gWifiPass') || {}).value || '');
          var enc = (($('#gWifiEnc') || {}).value || '');
          return 'WIFI:S:' + ssid + ';T:' + enc + ';P:' + pass + ';;';
        }
        case 'phone': {
          var ph = (($('#gPhone') || {}).value || '').trim();
          return ph ? 'tel:' + ph : '';
        }
        case 'vcard': {
          var first = (($('#gVCardFirst') || {}).value || '').trim();
          var last = (($('#gVCardLast') || {}).value || '').trim();
          var org = (($('#gVCardOrg') || {}).value || '').trim();
          var title = (($('#gVCardTitle') || {}).value || '').trim();
          var phone = (($('#gVCardPhone') || {}).value || '').trim();
          var email = (($('#gVCardEmail') || {}).value || '').trim();
          var website = (($('#gVCardWebsite') || {}).value || '').trim();
          var address = (($('#gVCardAddress') || {}).value || '').trim();
          if (!first && !last && !email) return '';
          var vcard = 'BEGIN:VCARD\nVERSION:3.0';
          if (first || last) vcard += '\nN:' + last + ';' + first + ';;;';
          if (first || last) vcard += '\nFN:' + first + ' ' + last;
          if (org) vcard += '\nORG:' + org;
          if (title) vcard += '\nTITLE:' + title;
          if (phone) vcard += '\nTEL;TYPE=CELL:' + phone;
          if (email) vcard += '\nEMAIL:' + email;
          if (website) vcard += '\nURL:' + website;
          if (address) vcard += '\nADR:;;' + address + ';;;;';
          vcard += '\nEND:VCARD';
          return vcard;
        }
        case 'event': {
          var evtTitle = (($('#gEventTitle') || {}).value || '').trim();
          var evtLoc = (($('#gEventLocation') || {}).value || '').trim();
          var evtStart = (($('#gEventStart') || {}).value || '').replace(/-|:|T/g, '');
          var evtEnd = (($('#gEventEnd') || {}).value || '').replace(/-|:|T/g, '');
          var evtDesc = (($('#gEventDesc') || {}).value || '').trim();
          if (!evtTitle) return '';
          var ical = 'BEGIN:VEVENT\nSUMMARY:' + evtTitle;
          if (evtLoc) ical += '\nLOCATION:' + evtLoc;
          if (evtStart) ical += '\nDTSTART:' + evtStart + '00';
          if (evtEnd) ical += '\nDTEND:' + evtEnd + '00';
          if (evtDesc) ical += '\nDESCRIPTION:' + evtDesc;
          ical += '\nEND:VEVENT';
          return ical;
        }
        case 'payment': {
          var payType = (($('#gPayType') || {}).value || 'upi');
          if (payType === 'upi') {
            var upiId = (($('#gPayUPI') || {}).value || '').trim();
            var payAmt = (($('#gPayAmount') || {}).value || '').trim();
            var payNote = (($('#gPayNote') || {}).value || '').trim();
            if (!upiId) return '';
            var upi = 'upi://pay?pa=' + encodeURIComponent(upiId);
            if (payAmt) upi += '&am=' + encodeURIComponent(payAmt);
            if (payNote) upi += '&tn=' + encodeURIComponent(payNote);
            return upi;
          } else if (payType === 'paypal') {
            var ppEmail = (($('#gPayPalEmail') || {}).value || '').trim();
            return ppEmail ? 'https://paypal.me/' + ppEmail.replace('@', '') : '';
          } else if (payType === 'bitcoin') {
            var btAddr = (($('#gBitcoinAddr') || {}).value || '').trim();
            var btAmt = (($('#gBitcoinAmount') || {}).value || '').trim();
            if (!btAddr) return '';
            var btc = 'bitcoin:' + btAddr;
            if (btAmt) btc += '?amount=' + btAmt;
            return btc;
          }
          return '';
        }
        case 'social': {
          var socType = (($('#gSocialType') || {}).value || 'instagram');
          var socUrl = (($('#gSocialUrl') || {}).value || '').trim();
          if (!socUrl) return '';
          if (!/^https?:\/\//i.test(socUrl)) socUrl = 'https://' + socUrl;
          if (socType === 'instagram' && !socUrl.includes('instagram.com')) {
            socUrl = 'https://instagram.com/' + socUrl.replace(/^@/, '');
          } else if (socType === 'twitter' && !socUrl.includes('twitter.com') && !socUrl.includes('x.com')) {
            socUrl = 'https://twitter.com/' + socUrl.replace(/^@/, '');
          } else if (socType === 'whatsapp' && !socUrl.includes('wa.me')) {
            var waNum = socUrl.replace(/\D/g, '');
            socUrl = 'https://wa.me/' + waNum;
          }
          return socUrl;
        }
        case 'location': {
          var lat = (($('#gLocLat') || {}).value || '').trim();
          var lng = (($('#gLocLng') || {}).value || '').trim();
          var place = (($('#gLocPlace') || {}).value || '').trim();
          if (!lat || !lng) return '';
          var geo = 'geo:' + lat + ',' + lng;
          if (place) geo += '?q=' + encodeURIComponent(lat + ',' + lng + '(' + place + ')');
          return geo;
        }
        case 'sms': {
          var smsPhone = (($('#gSmsPhone') || {}).value || '').trim();
          var smsBody = (($('#gSmsBody') || {}).value || '').trim();
          if (!smsPhone) return '';
          var sms = 'smsto:' + smsPhone;
          if (smsBody) sms += ':' + smsBody;
          return sms;
        }
        default: return '';
      }
    }

    var generateBtn = $('#generateBtn'), dlPNG = $('#dlPNG'), dlSVG = $('#dlSVG');

    function generate() {
      var text = getContent();
      if (!text) { Toast.show('Please fill in the required fields', 'error'); return; }
      var size = parseInt((sizeIn || { value: '256' }).value);
      var fg = (fgIn || { value: '#000000' }).value;
      var bg = (bgIn || { value: '#FFFFFF' }).value;
      var lvl = (errIn || { value: 'M' }).value;

      genQREl.innerHTML = '';
      genQREl.classList.remove('has-qr');

      var logoSizeVal = 20;
      var logoSizeInput = $('#gLogoSize');
      if (logoSizeInput) logoSizeVal = parseInt(logoSizeInput.value);
      var ok = makeQR(genQREl, text, { width: Math.min(size, 250), height: Math.min(size, 250), fg: fg, bg: bg, level: lvl }, uploadedLogo, logoSizeVal || 20);

      if (ok) {
        requestAnimationFrame(function () { genQREl.classList.add('has-qr'); });
        if (genMeta) {
          genMeta.style.display = 'flex';
          var mt = $('#genMetaType'), ms = $('#genMetaSize'), mc = $('#genMetaChars');
          if (mt) mt.textContent = currentType.toUpperCase();
          if (ms) ms.textContent = size + '×' + size;
          if (mc) mc.textContent = text.length + ' chars';
        }
        if (dlPNG) dlPNG.disabled = false;
        if (dlSVG) dlSVG.disabled = false;
        History.add({ type: currentType, content: text, kind: 'generated' });
        Toast.show('QR code generated!', 'success');
        Confetti.burst();
      } else {
        Toast.show('Error generating QR. Try shorter content.', 'error');
      }
    }

    if (generateBtn) generateBtn.addEventListener('click', generate);

    if (dlPNG) {
      dlPNG.addEventListener('click', function () {
        var canvas = genQREl.querySelector('canvas');
        if (!canvas) { Toast.show('Generate a QR first', 'error'); return; }
        var a = document.createElement('a');
        a.download = 'scanify-' + currentType + '.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
        Toast.show('PNG downloaded!', 'success');
      });
    }

    if (dlSVG) {
      dlSVG.addEventListener('click', function () {
        var canvas = genQREl.querySelector('canvas');
        if (!canvas) { Toast.show('Generate a QR first', 'error'); return; }
        var size = parseInt((sizeIn || { value: '256' }).value);
        var imgData = canvas.toDataURL('image/png');
        var svg = '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '"><image href="' + imgData + '" width="' + size + '" height="' + size + '"/></svg>';
        var blob = new Blob([svg], { type: 'image/svg+xml' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.download = 'scanify-' + currentType + '.svg';
        a.href = url; a.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
        Toast.show('SVG downloaded!', 'success');
      });
    }
  })();

  /* ─── SCANNER ───────────────────────────── */
  (function () {
    var scanIdle = $('#scanIdle');
    var scanActive = $('#scanActive');
    var scanResult = $('#scanResult');
    var startBtn = $('#startScanBtn');
    var stopBtn = $('#stopScanBtn');
    var uploadInput = $('#uploadQRInput');
    var video = $('#camVideo');
    var canvasEl = $('#camCanvas');

    if (!startBtn) return;

    var stream = null;
    var scanTimer = null;
    var lastResult = null;

    function detectType(text) {
      if (/^https?:\/\//i.test(text)) return 'URL';
      if (/^mailto:/i.test(text)) return 'Email';
      if (/^tel:/i.test(text)) return 'Phone';
      if (/^WIFI:/i.test(text)) return 'WiFi';
      if (/^smsto:/i.test(text)) return 'SMS';
      if (/^BEGIN:VCARD/i.test(text)) return 'vCard';
      if (/^BEGIN:VEVENT/i.test(text)) return 'Event';
      if (/^upi:\/\//i.test(text)) return 'UPI';
      if (/^bitcoin:/i.test(text)) return 'Bitcoin';
      if (/^geo:/i.test(text)) return 'Location';
      return 'Text';
    }

    function showResult(text) {
      lastResult = text;
      stopCamera();

      if (scanIdle) scanIdle.style.display = 'flex';
      if (scanResult) scanResult.style.display = 'block';

      var type = detectType(text);
      var typeLabel = $('#resultTypeLabel');
      var textLabel = $('#resultText');
      if (typeLabel) typeLabel.textContent = type;
      if (textLabel) textLabel.textContent = text;

      var resOpen = $('#resOpen');
      if (resOpen) resOpen.style.display = (type === 'URL' || type === 'Email' || type === 'Phone') ? '' : 'none';

      History.add({ type: type.toLowerCase(), content: text, kind: 'scanned' });
      Confetti.burst();
      Toast.show('QR Code detected!', 'success');
    }

    function stopCamera() {
      clearInterval(scanTimer);
      if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
      if (video) video.srcObject = null;
      if (scanActive) scanActive.style.display = 'none';
    }

    function tryDecode() {
      if (!video || !canvasEl || video.readyState < 2 || video.videoWidth === 0) return;
      var W = video.videoWidth, H = video.videoHeight;
      canvasEl.width = W; canvasEl.height = H;
      var ctx = canvasEl.getContext('2d');
      ctx.drawImage(video, 0, 0, W, H);
      var imgData = ctx.getImageData(0, 0, W, H);

      if (typeof jsQR !== 'undefined') {
        var code = jsQR(imgData.data, W, H, { inversionAttempts: 'dontInvert' });
        if (code && code.data) { showResult(code.data); }
      }
    }

    startBtn.addEventListener('click', function () {
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } })
        .then(function (s) {
          stream = s;
          if (video) { video.srcObject = s; video.play(); }
          if (scanIdle) scanIdle.style.display = 'none';
          if (scanActive) scanActive.style.display = 'flex';
          if (scanResult) scanResult.style.display = 'none';
          scanTimer = setInterval(tryDecode, 250);
        })
        .catch(function (err) {
          var msg = err.name === 'NotAllowedError' ? 'Camera permission denied.' :
                    err.name === 'NotFoundError' ? 'No camera found on this device.' :
                    'Could not access camera. Try uploading an image.';
          Toast.show(msg, 'error');
        });
    });

    if (stopBtn) {
      stopBtn.addEventListener('click', function () {
        stopCamera();
        if (scanIdle) scanIdle.style.display = 'flex';
      });
    }

    if (uploadInput) {
      uploadInput.addEventListener('change', function (e) {
        var file = e.target.files[0];
        if (!file) return;
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
          var tempCanvas = document.createElement('canvas');
          tempCanvas.width = img.naturalWidth; tempCanvas.height = img.naturalHeight;
          var ctx2 = tempCanvas.getContext('2d');
          ctx2.drawImage(img, 0, 0);
          var imgData = ctx2.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
          URL.revokeObjectURL(url);

          if (typeof jsQR !== 'undefined') {
            var code = jsQR(imgData.data, tempCanvas.width, tempCanvas.height, { inversionAttempts: 'attemptBoth' });
            if (code && code.data) {
              showResult(code.data);
            } else {
              Toast.show('No QR code found in image. Try a clearer photo.', 'error');
            }
          } else {
            Toast.show('QR scanner library not loaded.', 'error');
          }
        };
        img.onerror = function () { Toast.show('Could not read image file.', 'error'); };
        img.src = url;
        uploadInput.value = '';
      });
    }

    var resOpen = $('#resOpen'), resCopy = $('#resCopy'), resShare = $('#resShare'), resSave = $('#resSave'), resScanAgain = $('#resScanAgain');

    if (resOpen) {
      resOpen.addEventListener('click', function () {
        if (!lastResult) return;
        var type = detectType(lastResult);
        if (type === 'URL') {
          if (confirm('Open this URL?\n\n' + lastResult)) {
            window.open(lastResult, '_blank', 'noopener,noreferrer');
          }
        } else {
          window.open(lastResult, '_blank', 'noopener,noreferrer');
        }
      });
    }

    if (resCopy) {
      resCopy.addEventListener('click', function () {
        if (!lastResult) return;
        if (navigator.clipboard) {
          navigator.clipboard.writeText(lastResult).then(function () { Toast.show('Copied!', 'success'); }).catch(function () { fallbackCopy(lastResult); });
        } else { fallbackCopy(lastResult); }
      });
    }

    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); Toast.show('Copied!', 'success'); } catch (e) { Toast.show('Could not copy', 'error'); }
      document.body.removeChild(ta);
    }

    if (resShare) {
      resShare.addEventListener('click', function () {
        if (!lastResult) return;
        if (navigator.share) {
          navigator.share({ title: 'Scanned QR', text: lastResult }).catch(function () { });
        } else { Toast.show('Share not supported in this browser', 'info'); }
      });
    }

    if (resSave) {
      resSave.addEventListener('click', function () {
        if (!lastResult) return;
        History.add({ type: detectType(lastResult).toLowerCase(), content: lastResult, kind: 'scanned' });
        Toast.show('Saved to history!', 'success');
      });
    }

    if (resScanAgain) {
      resScanAgain.addEventListener('click', function () {
        lastResult = null;
        if (scanResult) scanResult.style.display = 'none';
        if (scanIdle) scanIdle.style.display = 'flex';
      });
    }
  })();

  /* ─── HISTORY ───────────────────────────── */
  var History = (function () {
    var KEY = 'scfy-history';
    var items = [];
    var filter = 'all';
    var searchQ = '';
    var isGrid = false;

    var listEl = $('#histList');
    var emptyEl = $('#histEmpty');

    function load() {
      try { items = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { items = []; }
    }

    function save() {
      localStorage.setItem(KEY, JSON.stringify(items));
      updateStorage();
    }

    function add(item) {
      load();
      var recent = items.find(function (i) { return i.content === item.content && Date.now() - i.ts < 5000; });
      if (recent) return;
      items.unshift({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2),
        type: item.type || 'text',
        content: item.content,
        kind: item.kind || 'generated',
        ts: Date.now(),
        starred: false
      });
      if (items.length > 200) items = items.slice(0, 200);
      save();
      render();
    }

    function remove(id) {
      items = items.filter(function (i) { return i.id !== id; });
      save(); render();
    }

    function toggleStar(id) {
      var item = items.find(function (i) { return i.id === id; });
      if (item) { item.starred = !item.starred; save(); render(); }
    }

    function getFiltered() {
      var res = items.slice();
      if (filter === 'starred') res = res.filter(function (i) { return i.starred; });
      else if (filter !== 'all') res = res.filter(function (i) { return i.kind === filter; });
      if (searchQ) {
        var q = searchQ.toLowerCase();
        res = res.filter(function (i) { return i.content.toLowerCase().indexOf(q) !== -1 || i.type.toLowerCase().indexOf(q) !== -1; });
      }
      return res;
    }

    function timeAgo(ts) {
      var diff = Date.now() - ts;
      if (diff < 60000) return 'Just now';
      if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
      if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
      return new Date(ts).toLocaleDateString();
    }

    var typeColors = { url: '#5EEAD4', text: '#94A3B8', email: '#06B6D4', phone: '#7C3AED', wifi: '#F59E0B', sms: '#10B981', vcard: '#EC4899', event: '#8B5CF6', payment: '#F59E0B', social: '#06B6D4', location: '#10B981' };

    function render() {
      if (!listEl) return;
      var filtered = getFiltered();
      listEl.innerHTML = '';

      if (filtered.length === 0) {
        if (emptyEl) emptyEl.style.display = 'flex';
        return;
      }
      if (emptyEl) emptyEl.style.display = 'none';

      listEl.className = 'hist-list' + (isGrid ? ' grid' : '');

      filtered.forEach(function (item) {
        var col = typeColors[item.type] || '#94A3B8';
        var trunc = item.content.length > 64 ? item.content.slice(0, 64) + '…' : item.content;
        var el = document.createElement('article');
        el.className = 'hist-item';
        el.setAttribute('role', 'listitem');
        el.innerHTML =
          '<div class="hist-thumb" aria-hidden="true">' +
            '<svg width="44" height="44" viewBox="0 0 44 44" fill="none">' +
              '<rect x="4" y="4" width="14" height="14" rx="2" fill="' + col + '" opacity=".25"/>' +
              '<rect x="7" y="7" width="8" height="8" rx="1" fill="' + col + '" opacity=".6"/>' +
              '<rect x="26" y="4" width="14" height="14" rx="2" fill="' + col + '" opacity=".25"/>' +
              '<rect x="29" y="7" width="8" height="8" rx="1" fill="' + col + '" opacity=".6"/>' +
              '<rect x="4" y="26" width="14" height="14" rx="2" fill="' + col + '" opacity=".25"/>' +
              '<rect x="7" y="29" width="8" height="8" rx="1" fill="' + col + '" opacity=".6"/>' +
              '<rect x="26" y="26" width="6" height="6" rx="1" fill="' + col + '" opacity=".6"/>' +
              '<rect x="34" y="26" width="6" height="6" rx="1" fill="' + col + '" opacity=".6"/>' +
              '<rect x="26" y="34" width="6" height="6" rx="1" fill="' + col + '" opacity=".6"/>' +
              '<rect x="34" y="34" width="6" height="6" rx="1" fill="' + col + '" opacity=".6"/>' +
            '</svg>' +
          '</div>' +
          '<div class="hist-info">' +
            '<div class="hist-title">' + escapeHTML(trunc) + '</div>' +
            '<div class="hist-meta">' +
              '<span class="hist-type-tag">' + item.type.toUpperCase() + '</span>' +
              '<span>' + (item.kind === 'generated' ? '⚡ Generated' : '📷 Scanned') + '</span>' +
              '<span>' + timeAgo(item.ts) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="hist-actions">' +
            '<button class="h-btn ' + (item.starred ? 'starred' : '') + '" data-action="star" data-id="' + item.id + '" title="' + (item.starred ? 'Unstar' : 'Star') + '" aria-label="' + (item.starred ? 'Unstar' : 'Star') + '">' +
              '<svg width="13" height="13" viewBox="0 0 24 24" fill="' + (item.starred ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>' +
            '</button>' +
            '<button class="h-btn" data-action="copy" data-id="' + item.id + '" title="Copy" aria-label="Copy">' +
              '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>' +
            '</button>' +
            '<button class="h-btn" data-action="delete" data-id="' + item.id + '" title="Delete" aria-label="Delete">' +
              '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>' +
            '</button>' +
          '</div>';

        listEl.appendChild(el);
      });

      listEl.onclick = function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var action = btn.getAttribute('data-action');
        var id = btn.getAttribute('data-id');
        var item = items.find(function (i) { return i.id === id; });
        if (!item) return;

        if (action === 'star') { toggleStar(id); }
        else if (action === 'delete') { remove(id); Toast.show('Removed', 'info'); }
        else if (action === 'copy') {
          if (navigator.clipboard) {
            navigator.clipboard.writeText(item.content).then(function () { Toast.show('Copied!', 'success'); }).catch(function () { Toast.show('Could not copy', 'error'); });
          }
        }
      };
    }

    function escapeHTML(str) {
      return str.replace(/&/g, '&amp;').replace(/</g, '<').replace(/>/g, '>').replace(/"/g, '"');
    }

    function updateStorage() {
      var el = $('#storageDisplay');
      if (!el) return;
      try {
        var bytes = new Blob([localStorage.getItem(KEY) || '']).size;
        el.textContent = bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB';
      } catch (e) { el.textContent = '—'; }
    }

    var searchEl = $('#histSearch');
    if (searchEl) {
      searchEl.addEventListener('input', debounce(function (e) {
        searchQ = e.target.value; render();
      }, 200));
    }

    $$('.chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        $$('.chip').forEach(function (c) { c.classList.remove('active'); });
        chip.classList.add('active');
        filter = chip.getAttribute('data-filter');
        render();
      });
    });

    var viewListBtn = $('#viewListBtn'), viewGridBtn = $('#viewGridBtn');
    if (viewListBtn) viewListBtn.addEventListener('click', function () {
      isGrid = false;
      viewListBtn.classList.add('active'); viewListBtn.setAttribute('aria-pressed', 'true');
      if (viewGridBtn) { viewGridBtn.classList.remove('active'); viewGridBtn.setAttribute('aria-pressed', 'false'); }
      render();
    });
    if (viewGridBtn) viewGridBtn.addEventListener('click', function () {
      isGrid = true;
      viewGridBtn.classList.add('active'); viewGridBtn.setAttribute('aria-pressed', 'true');
      if (viewListBtn) { viewListBtn.classList.remove('active'); viewListBtn.setAttribute('aria-pressed', 'false'); }
      render();
    });

    var clearBtn = $('#clearHistoryBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        if (confirm('Delete ALL QR history? This cannot be undone.')) {
          items = []; save(); render(); Toast.show('History cleared', 'info');
        }
      });
    }

    load();
    render();
    updateStorage();

    return { add: add };
  })();

  /* ─── SETTINGS TOGGLES ──────────────────── */
  (function () {
    function makeToggle(id, storageKey, defaultVal) {
      var btn = $('#' + id);
      if (!btn) return;
      var val = localStorage.getItem(storageKey);
      var checked = val !== null ? val === 'true' : !!defaultVal;
      btn.setAttribute('aria-checked', checked ? 'true' : 'false');
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('aria-checked') !== 'true';
        btn.setAttribute('aria-checked', next ? 'true' : 'false');
        localStorage.setItem(storageKey, next ? 'true' : 'false');
      });
    }

    makeToggle('reduceMotionToggle', 'scfy-reduce-motion', false);
    makeToggle('saveHistoryToggle', 'scfy-save-history', true);
  })();

  /* ─── PWA INSTALL ───────────────────────── */
  (function () {
    var deferred = null;
    var btns = [
      $('#installBtn'),
      $('#settingsInstallBtn')
    ].filter(Boolean);

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault(); deferred = e;
      var ib = $('#installBtn');
      if (ib) ib.style.display = 'inline-flex';
    });

    function install() {
      if (!deferred) { Toast.show('Already installed or not supported in this browser', 'info'); return; }
      deferred.prompt();
      deferred.userChoice.then(function (res) {
        if (res.outcome === 'accepted') Toast.show('Scanify installed!', 'success');
        deferred = null;
        var ib = $('#installBtn');
        if (ib) ib.style.display = 'none';
      });
    }

    btns.forEach(function (btn) { btn.addEventListener('click', install); });

    window.addEventListener('appinstalled', function () {
      Toast.show('Scanify installed successfully!', 'success');
      var ib = $('#installBtn');
      if (ib) ib.style.display = 'none';
    });
  })();

  /* ─── NAV ACTIVE / SMOOTH SCROLL ───────── */
  (function () {
    $$('a[href^="#"]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        var href = link.getAttribute('href');
        var target = document.querySelector(href);
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        updateActiveNav(href);
      });
    });

    function updateActiveNav(href) {
      $$('.nav-a, .drawer-link').forEach(function (a) { a.classList.remove('active'); });
      $$('.nav-a[href="' + href + '"], .drawer-link[href="' + href + '"]').forEach(function (a) { a.classList.add('active'); });
    }

    var sections = $$('section[id]');
    var navMap = { home: '#home', features: '#features', generate: '#generate', scan: '#scan', history: '#history', settings: '#settings' };
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          var id = entry.target.id;
          var href = navMap[id] || ('#' + id);
          updateActiveNav(href);
        }
      });
    }, { threshold: 0.3 });

    sections.forEach(function (s) { io.observe(s); });
  })();

  /* ─── REVEAL ANIMATIONS ─────────────────── */
  (function () {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    $$('.reveal').forEach(function (el) { io.observe(el); });

    setTimeout(function () {
      $$('.feat-card, .settings-card').forEach(function (el, i) {
        if (!el.classList.contains('reveal')) {
          el.classList.add('reveal');
          el.style.setProperty('--delay', (i % 3 * 0.1) + 's');
          io.observe(el);
        }
      });
    }, 100);
  })();

  /* ─── HERO ENTRANCE ─────────────────────── */
  (function () {
    var els = ['.badge', '.hero-h1', '.hero-p', '.hero-btns', '.trust-row'];
    els.forEach(function (sel, i) {
      var el = $(sel);
      if (!el) return;
      el.style.cssText = 'opacity:0;transform:translateY(22px);transition:opacity .65s cubic-bezier(.33,1,.68,1) ' + (i * 0.1 + 0.1) + 's,transform .65s cubic-bezier(.33,1,.68,1) ' + (i * 0.1 + 0.1) + 's';
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          el.style.opacity = '1'; el.style.transform = 'translateY(0)';
        });
      });
    });

    var visual = $('.hero-visual');
    if (visual) {
      visual.style.cssText = 'opacity:0;transform:translateY(28px) scale(.97);transition:opacity .75s cubic-bezier(.33,1,.68,1) .35s,transform .75s cubic-bezier(.33,1,.68,1) .35s';
      requestAnimationFrame(function () { requestAnimationFrame(function () { visual.style.opacity = '1'; visual.style.transform = 'none'; }); });
    }
  })();

    console.log('%c🔲 Scanify%c v1.0', 'font-weight:700;font-size:14px', 'font-size:12px');
  })();
