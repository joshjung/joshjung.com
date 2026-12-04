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

  // ---------- Gallery ----------
  var gallery = document.getElementById('gallery');
  if (!gallery) return;

  // The home page sets data-featured so it only shows photos flagged "featured".
  var featuredOnly = gallery.hasAttribute('data-featured');
  var photos = [];
  var current = -1;
  var dialog, lbImg, lbCaption;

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
      photos = data.filter(function (p) {
        return featuredOnly ? p.featured : p.enabled;
      });
      if (!photos.length) { status('No photos yet.'); return; }
      render();
    })
    .catch(function () { status('Sorry, the photos could not be loaded.'); });

  function render() {
    var frag = document.createDocumentFragment();

    photos.forEach(function (p, i) {
      var fig = document.createElement('figure');
      fig.className = 'photo';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-label', 'View larger: ' + (p.title || p.alt || 'photo ' + (i + 1)));
      btn.addEventListener('click', function () { open(i); });

      var img = document.createElement('img');
      img.src = p.src;
      if (p.srcset) {
        img.srcset = p.srcset;
        img.sizes = p.sizes || SIZES;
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
      fig.appendChild(btn);

      if (p.title) {
        var cap = document.createElement('figcaption');
        cap.textContent = p.title;
        fig.appendChild(cap);
      }
      frag.appendChild(fig);
    });

    gallery.appendChild(frag);
  }

  // ---------- Lightbox ----------
  function build() {
    if (dialog) return;
    dialog = document.createElement('dialog');
    dialog.className = 'lightbox';
    dialog.setAttribute('aria-label', 'Photo viewer');
    dialog.innerHTML =
      '<img alt="">' +
      '<button class="lb-close" type="button" aria-label="Close">&times;</button>' +
      '<button class="lb-prev" type="button" aria-label="Previous photo">&#8249;</button>' +
      '<button class="lb-next" type="button" aria-label="Next photo">&#8250;</button>' +
      '<div class="lb-caption"></div>';
    lbImg = dialog.querySelector('img');
    lbCaption = dialog.querySelector('.lb-caption');

    dialog.querySelector('.lb-close').addEventListener('click', function () { dialog.close(); });
    dialog.querySelector('.lb-prev').addEventListener('click', function () { show(current - 1); });
    dialog.querySelector('.lb-next').addEventListener('click', function () { show(current + 1); });
    lbImg.addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') show(current - 1);
      else if (e.key === 'ArrowRight') show(current + 1);
    });
    document.body.appendChild(dialog);
  }

  function show(i) {
    if (!photos.length) return;
    current = (i + photos.length) % photos.length;
    var p = photos[current];
    // Use the optional "full" URL for the lightbox, otherwise the main image.
    lbImg.src = p.full || p.src;
    lbImg.alt = p.alt || p.title || '';
    lbCaption.textContent = p.title || '';

    // Warm the cache for the neighbours.
    [current + 1, current - 1].forEach(function (n) {
      var q = photos[(n + photos.length) % photos.length];
      new Image().src = q.full || q.src;
    });
  }

  function open(i) {
    if (typeof HTMLDialogElement === 'undefined') {
      window.open(photos[i].full || photos[i].src, '_blank');
      return;
    }
    build();
    show(i);
    dialog.showModal();
  }
})();
