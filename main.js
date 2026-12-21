/* Analytics (GoatCounter: no cookies, no cross-site tracking).
   Off until GOATCOUNTER_CODE is set to your site code, e.g. 'arnavv456'
   for https://arnavv456.goatcounter.com. */
const GOATCOUNTER_CODE = 'arnavv456';

function track(path, title) {
  const gc = window.goatcounter;
  if (gc && gc.count) gc.count({ path: path, title: title || path, event: true });
}

(function () {
  if (!GOATCOUNTER_CODE || location.hostname === 'localhost' || location.hostname === '127.0.0.1') return;
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = 'https://' + GOATCOUNTER_CODE + '.goatcounter.com/count';
  document.head.appendChild(s);

  // which contact routes get used
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (href.startsWith('mailto:')) {
      const subject = decodeURIComponent((href.split('subject=')[1] || 'email').split('&')[0]);
      track('contact/' + subject.replace(/^Quote request:?\s*/i, 'quote ').trim().toLowerCase().replace(/\s+/g, '-'), subject);
    } else if (/upwork\.com|linkedin\.com|github\.com/.test(href)) {
      track('outbound/' + new URL(href, location.href).hostname.replace(/^www\./, ''), href);
    } else if (/resume\.pdf$/.test(href)) {
      track('resume', 'Resume download');
    }
  });
})();

/* Mobile nav toggle */
(function () {
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');
  if (!toggle || !links) return;
  toggle.addEventListener('click', () => {
    const isOpen = links.classList.toggle('open');
    toggle.classList.toggle('open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
  });
  links.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
    links.classList.remove('open');
    toggle.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }));
})();

/* Project filter */
(function () {
  const btns  = document.querySelectorAll('.filter-btn');
  const cards = document.querySelectorAll('.project-card');
  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      btns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      cards.forEach(card => {
        const tags = (card.dataset.tags || '').split(' ');
        card.style.display = (f === 'all' || tags.includes(f)) ? '' : 'none';
      });
    });
  });
})();

/* Lightbox for project gallery images (only runs on project pages).
   Works with mouse, touch and keyboard: Tab to an image, Enter or Space to
   enlarge it, Escape (or the close button, or a click) to close it. Focus
   returns to the image you opened. */
(function () {
  const lb = document.querySelector('.lightbox');
  if (!lb) return;
  const lbImg = lb.querySelector('img');
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-modal', 'true');
  lb.setAttribute('aria-label', 'Enlarged image');

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'lightbox-close';
  close.setAttribute('aria-label', 'Close image');
  close.textContent = '×';
  lb.prepend(close);

  let opener = null;

  function open(img) {
    opener = img;
    lbImg.src = img.currentSrc || img.src;
    lbImg.alt = img.alt || '';
    lb.classList.add('open');
    document.body.style.overflow = 'hidden';
    close.focus();
  }
  function shut() {
    if (!lb.classList.contains('open')) return;
    lb.classList.remove('open');
    document.body.style.overflow = '';
    if (opener) opener.focus();
  }

  document.querySelectorAll('.project-gallery img, .project-cover img').forEach(img => {
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', 'Enlarge image' + (img.alt ? ': ' + img.alt : ''));
    img.addEventListener('click', () => open(img));
    img.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); }
    });
  });

  lb.addEventListener('click', shut);
  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') shut();
    // The close button is the only control inside, so keep focus on it.
    if (e.key === 'Tab') { e.preventDefault(); close.focus(); }
  });
})();

/* Project cover - lazy-load interactive 3D view on demand */
(function () {
  const covers = document.querySelectorAll('.project-cover--toggle');
  if (!covers.length) return;

  let modelViewerReady = null;
  function loadModelViewer() {
    if (!modelViewerReady) {
      modelViewerReady = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.type = 'module';
        // Resolve against the document, not this script's own URL - dynamic
        // import() bases relative paths on the importing script's location,
        // which breaks once the site is served from a subpath (GitHub Pages).
        script.src = new URL('../assets/vendor/model-viewer.min.js', document.baseURI).href;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Failed to load model-viewer'));
        document.head.appendChild(script);
      });
    }
    return modelViewerReady;
  }

  const LABEL_3D = '<span class="project-3d-toggle-icon">⟳</span> View in 3D';
  const LABEL_PHOTO = '<span class="project-3d-toggle-icon">⟳</span> View photo';

  covers.forEach(cover => {
    const btn = cover.querySelector('.project-3d-toggle');
    const img = cover.querySelector('img');
    if (!btn || !img) return;

    let mv = null;
    let hint = null;
    let showing3D = false;

    btn.addEventListener('click', async () => {
      if (!mv) {
        btn.disabled = true;
        btn.textContent = 'Loading…';
        await loadModelViewer();

        mv = document.createElement('model-viewer');
        mv.setAttribute('src', cover.dataset.modelSrc);
        mv.setAttribute('alt', cover.dataset.modelAlt || '');
        mv.setAttribute('camera-controls', '');
        mv.setAttribute('disable-pan', '');
        mv.setAttribute('auto-rotate', '');
        mv.setAttribute('auto-rotate-delay', '0');
        mv.setAttribute('rotation-per-second', '16deg');
        mv.setAttribute('shadow-intensity', '0.9');
        mv.setAttribute('shadow-softness', '0.8');
        mv.setAttribute('exposure', '1.1');
        mv.setAttribute('camera-orbit', '35deg 58deg auto');
        mv.setAttribute('field-of-view', '30deg');
        mv.setAttribute('min-camera-orbit', 'auto 20deg auto');
        mv.setAttribute('max-camera-orbit', 'auto 85deg auto');
        mv.setAttribute('interaction-prompt', 'none');
        img.after(mv);

        hint = document.createElement('p');
        hint.className = 'project-cover-hint';
        hint.textContent = 'Drag to rotate · scroll to zoom';
        cover.after(hint);

        btn.disabled = false;
      }

      showing3D = !showing3D;
      img.style.display = showing3D ? 'none' : '';
      mv.style.display = showing3D ? '' : 'none';
      hint.style.display = showing3D ? '' : 'none';
      btn.innerHTML = showing3D ? LABEL_PHOTO : LABEL_3D;
    });
  });
})();

/* Service cards - open details in a dialog; #service-<id> links open one directly */
(function () {
  const dialogs = document.querySelectorAll('.service-dialog');
  if (!dialogs.length || typeof HTMLDialogElement !== 'function') return;

  function open(id) {
    const d = document.getElementById('service-' + id);
    if (!d || d.open) return;
    d.showModal();
    history.replaceState(null, '', '#service-' + id);
    track('service/' + id, 'Service details: ' + id);
  }

  document.querySelectorAll('.service-open').forEach(btn => {
    btn.addEventListener('click', () => open(btn.dataset.service));
  });

  dialogs.forEach(d => {
    d.querySelector('.service-close').addEventListener('click', () => d.close());
    // click on the backdrop closes
    d.addEventListener('click', e => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) d.close();
    });
    d.addEventListener('close', () => {
      if (location.hash === '#' + d.id) history.replaceState(null, '', '#services');
    });
  });

  function fromHash() {
    const m = location.hash.match(/^#service-([\w-]+)$/);
    if (!m) return;
    dialogs.forEach(d => { if (d.open && d.id !== 'service-' + m[1]) d.close(); });
    document.getElementById('services')?.scrollIntoView();
    open(m[1]);
  }
  window.addEventListener('hashchange', fromHash);
  fromHash();
})();

/* Hero board: a still image shows first. The 3D viewer (about 1.3 MB with the
   model) loads once the page has finished loading and the browser is idle, or
   straight away if someone taps the board. With Data Saver or reduced motion
   turned on, it waits for a tap. */
(function () {
  const box = document.querySelector('.hero-model[data-model-src]');
  if (!box) return;
  let started = false;

  function start() {
    if (started) return;
    started = true;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const script = document.createElement('script');
    script.type = 'module';
    script.src = new URL(box.dataset.viewerSrc, document.baseURI).href;
    document.head.appendChild(script);

    const mv = document.createElement('model-viewer');
    const attrs = {
      src: box.dataset.modelSrc,
      alt: box.querySelector('img')?.alt || '',
      'camera-controls': '', 'disable-pan': '',
      'shadow-intensity': '0.9', 'shadow-softness': '0.8', exposure: '1.1',
      'camera-orbit': '35deg 58deg auto', 'field-of-view': '30deg',
      'min-camera-orbit': 'auto 20deg auto', 'max-camera-orbit': 'auto 85deg auto',
      'interaction-prompt': 'none',
    };
    if (!reduceMotion) Object.assign(attrs, { 'auto-rotate': '', 'auto-rotate-delay': '0', 'rotation-per-second': '16deg' });
    for (const [k, v] of Object.entries(attrs)) mv.setAttribute(k, v);
    // Swap only once the model has rendered; if anything fails, the still image stays.
    mv.addEventListener('load', () => box.classList.add('is-3d'), { once: true });
    box.appendChild(mv);
  }

  box.addEventListener('pointerdown', start, { once: true });

  const saveData = navigator.connection && navigator.connection.saveData;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (saveData || reduceMotion) return;

  const whenIdle = window.requestIdleCallback || (cb => setTimeout(cb, 1200));
  const afterLoad = () => whenIdle(start, { timeout: 3000 });
  if (document.readyState === 'complete') afterLoad();
  else window.addEventListener('load', afterLoad, { once: true });
})();
