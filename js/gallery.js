(function () {
  'use strict';

  // Set this to the URL of the online book once it is published.
  // While empty, the banner links to deliverance-star.html and the "Read" button stays hidden.
  var BOOK_URL = '';

  var PHOTOS_URL = 'data/photos.json';
  var SIZES = '(min-width: 1600px) 1568px, 100vw';

  // ---------- Book links ----------
  if (BOOK_URL) {
    document.querySelectorAll('[data-book-link]').forEach(function (a) { a.href = BOOK_URL; });
    document.querySelectorAll('[data-book-read]').forEach(function (a) {
      a.href = BOOK_URL;
      a.hidden = false;
    });
  }

  // ---------- Back to top ----------
  // A small button fixed to the top of the screen. It appears once the page has been scrolled
  // a little, and scrolls back to the top when clicked (smoothly, unless motion is turned off).
  (function () {
    var SHOW_AFTER = 400; // px scrolled before the button appears
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'to-top';
    btn.textContent = 'Back to top';
    btn.addEventListener('click', function () { window.scrollTo({ top: 0 }); });
    document.body.appendChild(btn);

    var ticking = false;
    function update() {
      ticking = false;
      btn.classList.toggle('is-visible', window.scrollY > SHOW_AFTER);
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    update();
  })();

  // ---------- Gallery ----------
  var gallery = document.getElementById('gallery');
  if (!gallery) return;

  // The home page sets data-featured so it only shows photos flagged "featured".
  var featuredOnly = gallery.hasAttribute('data-featured');
  // Only the photography page has a thumbnail rail (<aside id="thumbs">).
  var thumbs = featuredOnly ? null : document.getElementById('thumbs');
  // Only the photography page has a filter bar (<div id="filters">).
  var filters = featuredOnly ? null : document.getElementById('filters');
  var figs = [];
  var all = [];    // every photo this page can show
  var photos = []; // the ones showing now, after filtering
  var thumbObserver = null;
  var upgradeObserver = null;
  var current = -1;
  var dialog, zImg;

  function status(text) {
    var p = document.createElement('span');
    p.className = 'gallery-status';
    p.textContent = text;
    gallery.appendChild(p);
  }

  fetch(PHOTOS_URL)
    .then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    })
    .then(function (data) {
      // Home page (data-featured): photos with "featured": true.
      // Photography page: photos with "enabled": true. The two flags are independent.
      all = photos = data.filter(function (p) {
        return featuredOnly ? p.featured : p.enabled;
      });
      if (!photos.length) { status('No photos yet.'); return; }
      if (filters) buildFilters();
      render();
      if (!featuredOnly) {
        jumpToHash();
        window.addEventListener('hashchange', jumpToHash);
      }
    })
    .catch(function () { status('Sorry, the photos could not be loaded.'); });

  // Stable ID from the photo's filename without "-large" or extension (e.g. "P1139760"),
  // so links like photography.html#P1139760 keep working even if photos are reordered.
  function photoId(p) {
    return p.src.split('/').pop().replace(/-large(?=\.[^.]+$)/i, '').replace(/\.[^.]+$/, '');
  }

  function setHash(p) {
    if (featuredOnly || !p) return;
    var hash = '#' + encodeURIComponent(photoId(p));
    if (window.location.hash !== hash && window.history && window.history.replaceState) {
      window.history.replaceState(null, '', hash);
    }
  }

  function jumpToHash() {
    var raw = window.location.hash.replace(/^#/, '');
    if (!raw) return;
    var id;
    try { id = decodeURIComponent(raw); } catch (e) { id = raw; }
    var el = document.getElementById(id);
    if (!el && filters && all.some(function (p) { return photoId(p) === id; })) {
      // Photo is hidden by an active filter; reset filters so the direct link still works.
      KINDS.forEach(function (k) { chosen[k] = ''; });
      photos = all;
      filters.querySelectorAll('button').forEach(function (b) {
        b.setAttribute('aria-pressed', String(!b.getAttribute('data-value')));
      });
      render();
      el = document.getElementById(id);
    }
    if (el) el.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  // ---------- Filter bar (photography page) ----------
  // Rows of buttons for categories, locations, and collections, built from the "categories",
  // "location", and "collection" fields in photos.json. One of each can be on at a time, and they combine.
  var KINDS = ['category', 'location', 'collection'];
  var chosen = { category: '', location: '', collection: '' }; // '' means All

  function tagsOf(p, kind) {
    if (kind === 'category') return p.categories || [];
    if (kind === 'location') return p.location ? [p.location] : [];
    return p.collection ? [p.collection] : [];
  }

  function matches(p) {
    return KINDS.every(function (kind) {
      return !chosen[kind] || tagsOf(p, kind).indexOf(chosen[kind]) >= 0;
    });
  }

  function buildFilters() {
    addFilterRow('category', 'Categories');
    addFilterRow('location', 'Locations');
    addFilterRow('collection', 'Collections');
    if (!filters.children.length) return;
    filters.hidden = false;

    // The bar's height varies with the screen width. The CSS uses it to keep photos and the
    // "Back to top" button clear of the bar.
    function measure() {
      document.documentElement.style.setProperty('--filters-h', filters.offsetHeight + 'px');
    }
    measure();
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(filters);
    else window.addEventListener('resize', measure);

    // On mobile (styled at max-width: 600px), hide the filter bar while scrolling down and
    // show it again as soon as the user scrolls back up.
    var lastY = window.scrollY;
    var hideTick = false;
    function updateBar() {
      hideTick = false;
      var y = Math.max(0, window.scrollY);
      var dy = y - lastY;
      if (y <= 10 || dy < -6) {
        document.body.classList.remove('filters-hidden');
      } else if (dy > 6 && filters.getBoundingClientRect().top <= 1) {
        document.body.classList.add('filters-hidden');
      }
      lastY = y;
    }
    window.addEventListener('scroll', function () {
      if (!hideTick) { hideTick = true; window.requestAnimationFrame(updateBar); }
    }, { passive: true });
  }

  function addFilterRow(kind, label) {
    var counts = {};
    all.forEach(function (p) {
      tagsOf(p, kind).forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
    });
    // Most photos first, then alphabetical.
    var names = Object.keys(counts).sort(function (a, b) {
      return counts[b] - counts[a] || a.localeCompare(b);
    });
    if (!names.length) return;

    var row = document.createElement('div');
    row.className = 'filter-row';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', label);
    [''].concat(names).forEach(function (name) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = name || 'All ' + label.toLowerCase();
      b.setAttribute('data-kind', kind);
      b.setAttribute('data-value', name);
      b.setAttribute('aria-pressed', String(!name));
      b.addEventListener('click', function () { choose(kind, name); });
      row.appendChild(b);
    });
    filters.appendChild(row);
  }

  function choose(kind, name) {
    if (chosen[kind] === name) return;
    chosen[kind] = name;
    // If nothing matches the combined choices, keep the new one and reset the others to All.
    if (!all.some(matches)) {
      KINDS.forEach(function (k) { if (k !== kind) chosen[k] = ''; });
    }
    photos = all.filter(matches);

    filters.querySelectorAll('button').forEach(function (b) {
      var on = chosen[b.getAttribute('data-kind')] === b.getAttribute('data-value');
      b.setAttribute('aria-pressed', String(on));
    });
    render();

    // If the page was scrolled into the photos, start the new set from its first photo.
    var top = gallery.getBoundingClientRect().top + window.scrollY - filters.offsetHeight - 16;
    if (window.scrollY > top) window.scrollTo({ top: top, behavior: 'instant' });
  }

  // Lower-resolution preview URL: the optional "medium" field, else "-large.jpg" swapped for "-medium.jpg".
  function mediumUrl(p) {
    return p.medium || p.src.replace(/-large(\.jpe?g)$/i, '-medium$1');
  }

  function render() {
    if (upgradeObserver) { upgradeObserver.disconnect(); upgradeObserver = null; }
    var frag = document.createDocumentFragment();
    gallery.textContent = '';
    figs = [];

    var canUpgrade = 'IntersectionObserver' in window;
    var toUpgrade = [];

    photos.forEach(function (p, i) {
      var fig = document.createElement('figure');
      fig.className = 'photo';
      if (!featuredOnly) fig.id = photoId(p);
      if (p.width && p.height) {
        fig.style.setProperty('--ratio', (p.width / p.height).toFixed(4));
      }
      figs.push(fig);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'View larger: ' + (p.title || p.alt || 'photo ' + (i + 1)));
      btn.addEventListener('click', function (ev) { open(i, ev); });

      var img = document.createElement('img');
      var med = mediumUrl(p);
      if (canUpgrade && !p.srcset && med !== p.src) {
        img.src = med;
        img.setAttribute('data-full-src', p.src);
        toUpgrade.push(img);
      } else {
        img.src = p.src;
        if (p.srcset) {
          img.srcset = p.srcset;
          img.sizes = p.sizes || SIZES;
        }
      }
      img.alt = p.alt || p.title || '';
      if (p.width && p.height) {
        img.width = p.width;
        img.height = p.height;
        img.style.aspectRatio = p.width + ' / ' + p.height;
      }
      img.decoding = 'async';
      if (i === 0) {
        img.fetchPriority = 'high';
      } else {
        img.loading = 'lazy';
      }

      btn.appendChild(img);

      var name = document.createElement('span');
      name.className = 'photo-name';
      name.setAttribute('aria-hidden', 'true');
      name.textContent = p.src.split('/').pop().replace(/-large(\.jpe?g)$/i, '$1');
      btn.appendChild(name);

      fig.appendChild(btn);

      if (p.title) {
        var cap = document.createElement('figcaption');
        cap.textContent = p.title;
        fig.appendChild(cap);
      }
      frag.appendChild(fig);
    });

    gallery.appendChild(frag);

    // Load -large once a photo is at least 25% visible in the viewport. It is laid on top of the
    // -medium copy, which stays in place: changing the src of a visible image makes it flicker.
    if (toUpgrade.length) {
      upgradeObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting || e.intersectionRatio < 0.25) return;
          var img = e.target;
          var fullSrc = img.getAttribute('data-full-src');
          upgradeObserver.unobserve(img);
          if (!fullSrc) return;
          img.removeAttribute('data-full-src');
          var large = new Image();
          large.className = 'photo-large';
          large.alt = ''; // the -medium image underneath already carries the description
          large.decoding = 'async';
          function reveal() { if (img.isConnected) img.parentNode.appendChild(large); }
          large.onload = function () {
            // Decode before showing it. If decode() fails or is missing, show it anyway.
            if (large.decode) large.decode().then(reveal, reveal);
            else reveal();
          };
          large.src = fullSrc;
        });
      }, { threshold: 0.25 });
      toUpgrade.forEach(function (img) { upgradeObserver.observe(img); });
    }

    if (thumbs) buildThumbs();
  }

  // ---------- Thumbnail rail (photography page) ----------
  // Thumbnail URL: the optional "thumb" field, else "-large.jpg" in src swapped for "-tn.jpg",
  // else src itself.
  function thumbUrl(p) {
    return p.thumb || p.src.replace(/-large(\.jpe?g)$/i, '-tn$1');
  }

  function buildThumbs() {
    if (thumbObserver) thumbObserver.disconnect();
    thumbs.textContent = '';
    thumbs.scrollTop = 0;
    var frag = document.createDocumentFragment();
    var btns = [];

    photos.forEach(function (p, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', 'Go to ' + (p.title || p.alt || 'photo ' + (i + 1)));
      // The photos reserve their space up front (width/height), so this lands in the right place
      // even though the images further down haven't loaded yet. Jump directly if the photo is
      // more than a screen away so we don't scroll past (and trigger loading for) every photo in between.
      b.addEventListener('click', function () {
        setHash(p);
        var dist = Math.abs(figs[i].getBoundingClientRect().top);
        figs[i].scrollIntoView({
          block: 'start',
          behavior: dist > window.innerHeight ? 'instant' : 'auto'
        });
      });

      var img = document.createElement('img');
      img.src = thumbUrl(p);
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      if (p.width && p.height) {
        img.width = 96;
        img.height = Math.round(96 * p.height / p.width);
      }

      b.appendChild(img);
      frag.appendChild(b);
      btns.push(b);
    });
    thumbs.appendChild(frag);

    // Highlight the thumbnail of the photo currently in view.
    if (!('IntersectionObserver' in window)) return;
    var active = -1;
    thumbObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var i = figs.indexOf(e.target);
        if (i < 0 || i === active) return;
        if (active >= 0) btns[active].removeAttribute('aria-current');
        active = i;
        btns[i].setAttribute('aria-current', 'true');

        // Keep the active thumbnail visible inside the rail, without scrolling the page itself.
        var top = btns[i].offsetTop;
        var bottom = top + btns[i].offsetHeight;
        if (top < thumbs.scrollTop) thumbs.scrollTop = top - 8;
        else if (bottom > thumbs.scrollTop + thumbs.clientHeight) {
          thumbs.scrollTop = bottom - thumbs.clientHeight + 8;
        }
      });
    }, { rootMargin: '-40% 0px -55% 0px' }); // a thin band near the middle of the screen
    figs.forEach(function (f) { thumbObserver.observe(f); });
  }

  // ---------- Zoom view ----------
  // Clicking a photo shows it at full size (1 image pixel = 1 screen pixel). Click and drag to pan
  // around the photo; click without dragging (or press Esc) to close.
  var zx = 0, zy = 0;         // current image offset in px
  var startFx = 0.5, startFy = 0.5; // initial fractional focus when a photo opens
  var needsInit = true;
  var dragging = false, moved = false;
  var dragX = 0, dragY = 0, origX = 0, origY = 0;

  function clamp01(n) { return n < 0 ? 0 : n > 1 ? 1 : n; }

  function clampPos() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var w = zImg.naturalWidth, h = zImg.naturalHeight;
    if (!w || !h) return;
    zx = w > vw ? Math.min(0, Math.max(vw - w, zx)) : (vw - w) / 2;
    zy = h > vh ? Math.min(0, Math.max(vh - h, zy)) : (vh - h) / 2;
  }

  function place() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var w = zImg.naturalWidth, h = zImg.naturalHeight;
    if (!w || !h) return;
    if (needsInit) {
      zx = w > vw ? -(w - vw) * startFx : (vw - w) / 2;
      zy = h > vh ? -(h - vh) * startFy : (vh - h) / 2;
      needsInit = false;
    } else {
      clampPos();
    }
    zImg.style.transform = 'translate3d(' + zx + 'px,' + zy + 'px,0)';
  }

  function build() {
    if (dialog) return;
    dialog = document.createElement('dialog');
    dialog.className = 'lightbox';
    dialog.setAttribute('aria-label', 'Zoomed photo. Click and drag to pan, click to close.');
    dialog.innerHTML = '<img alt=""><div class="zoom-loading">Loading</div><button type="button" class="zoom-close">Close</button>';
    zImg = dialog.querySelector('img');
    var zClose = dialog.querySelector('.zoom-close');

    zClose.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    zClose.addEventListener('click', function (e) {
      e.stopPropagation();
      dialog.close();
    });

    zImg.addEventListener('load', function () {
      dialog.classList.remove('is-loading');
      place();
    });

    dialog.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dragging = true;
      moved = false;
      dragX = e.clientX;
      dragY = e.clientY;
      origX = zx;
      origY = zy;
      dialog.classList.add('is-dragging');
      if (dialog.setPointerCapture) dialog.setPointerCapture(e.pointerId);
    });

    dialog.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - dragX;
      var dy = e.clientY - dragY;
      if (!moved && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) moved = true;
      if (moved) {
        zx = origX + dx;
        zy = origY + dy;
        place();
      }
    });

    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      dialog.classList.remove('is-dragging');
      if (dialog.releasePointerCapture && e && e.pointerId != null) {
        try { dialog.releasePointerCapture(e.pointerId); } catch (err) {}
      }
    }
    dialog.addEventListener('pointerup', endDrag);
    dialog.addEventListener('pointercancel', endDrag);

    dialog.addEventListener('click', function () {
      if (moved) { moved = false; return; }
      dialog.close();
    });
    dialog.addEventListener('wheel', function (e) { e.preventDefault(); }, { passive: false }); // don't scroll the page behind
    dialog.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { startFx = startFy = 0.5; show(current - 1); }
      else if (e.key === 'ArrowRight') { startFx = startFy = 0.5; show(current + 1); }
    });
    dialog.addEventListener('close', function () {
      dragging = false;
      moved = false;
      dialog.classList.remove('is-dragging');
    });
    window.addEventListener('resize', function () { if (dialog.open) place(); });
    document.body.appendChild(dialog);
  }

  function show(i) {
    if (!photos.length) return;
    current = (i + photos.length) % photos.length;
    var p = photos[current];
    setHash(p);
    needsInit = true;
    // Use the optional "full" URL for the zoom view, otherwise the main image.
    var url = p.full || p.src;
    dialog.classList.add('is-loading');
    zImg.alt = p.alt || p.title || '';
    zImg.src = url;
    if (zImg.complete && zImg.naturalWidth) { // already cached
      dialog.classList.remove('is-loading');
      place();
    }
  }

  function open(i, ev) {
    if (typeof HTMLDialogElement === 'undefined') {
      window.open(photos[i].full || photos[i].src, '_blank');
      return;
    }
    build();

    // Start by looking at the part of the photo that was clicked (the middle, for keyboard clicks).
    var r = ev && ev.currentTarget && ev.currentTarget.getBoundingClientRect();
    if (r && r.width && (ev.clientX || ev.clientY)) {
      startFx = clamp01((ev.clientX - r.left) / r.width);
      startFy = clamp01((ev.clientY - r.top) / r.height);
    } else {
      startFx = startFy = 0.5;
    }

    show(i);
    dialog.showModal();
    place();
  }
})();
