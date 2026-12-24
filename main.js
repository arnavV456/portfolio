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
      btns.forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      cards.forEach(card => {
        const tags = (card.dataset.tags || '').split(' ');
        card.style.display = (f === 'all' || tags.includes(f)) ? '' : 'none';
      });
    });
  });
})();

/* Pictures on project pages enlarge when clicked. Works with mouse, touch and
   keyboard: Tab to an image, Enter or Space to enlarge it, Escape (or the close
   button, or a click) to close it. Focus returns to the image you opened. */
(function () {
  const pictures = document.querySelectorAll('.project-figure img, .build-grid img, .project-cover img');
  if (!pictures.length) return;
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  const lbImg = document.createElement('img');
  lbImg.alt = '';
  lb.append(lbImg);
  document.body.append(lb);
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

  pictures.forEach(img => {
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

/* Looping videos get a pause button. With reduced motion turned on they start
   paused, showing their first picture. */
(function () {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.video-box').forEach(box => {
    const video = box.querySelector('video');
    const btn = box.querySelector('.video-toggle');
    if (!video || !btn) return;
    const sync = () => {
      btn.classList.toggle('paused', video.paused);
      btn.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video');
    };
    video.addEventListener('play', sync);
    video.addEventListener('pause', sync);
    btn.addEventListener('click', () => { video.paused ? video.play() : video.pause(); });
    if (still) { video.autoplay = false; video.pause(); }
    btn.hidden = false;
    sync();
  });
})();

/* Copy button next to the email address */
(function () {
  document.querySelectorAll('.copy-btn').forEach(btn => {
    const source = document.getElementById(btn.dataset.copy);
    if (!source) return;
    let timer;
    btn.addEventListener('click', async () => {
      let ok = true;
      try {
        await navigator.clipboard.writeText(source.textContent.trim());
      } catch (_) {
        // no clipboard access: select the address so it can be copied by hand
        getSelection().selectAllChildren(source);
        ok = false;
      }
      btn.textContent = ok ? 'Copied' : 'Selected';
      track('contact/copy-email', 'Copied the email address');
      clearTimeout(timer);
      timer = setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
    });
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
        mv.setAttribute('exposure', '1.05');
        mv.setAttribute('camera-orbit', '-28deg 52deg auto');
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
      'disable-zoom': '',   // the wheel must scroll the page, not zoom the board
      'shadow-intensity': '0.9', 'shadow-softness': '0.8', exposure: '1.05',
      'camera-orbit': '-28deg 52deg 96%', 'field-of-view': '30deg',
      'min-camera-orbit': 'auto 20deg auto', 'max-camera-orbit': 'auto 85deg auto',
      'interaction-prompt': 'none',
    };
    if (!reduceMotion) Object.assign(attrs, { 'auto-rotate': '', 'auto-rotate-delay': '0', 'rotation-per-second': '16deg' });
    for (const [k, v] of Object.entries(attrs)) mv.setAttribute(k, v);
    // Swap only once the model has rendered; if anything fails, the still image stays.
    mv.addEventListener('load', () => box.classList.add('is-3d'), { once: true });
    box.appendChild(mv);
    if (!reduceMotion) tipWithScroll(mv);
  }

  // As the hero scrolls away the board tips up to face you, from the angled
  // view to nearly straight down. A drag still works: only the tilt follows
  // the scroll, and only while you are scrolling.
  function tipWithScroll(mv) {
    const FROM = 52, TO = 22;   // degrees from straight above
    let queued = false;
    function update() {
      queued = false;
      if (!mv.getCameraOrbit || box.getBoundingClientRect().bottom < 0) return;
      const p = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.7)));
      const tilt = FROM + (TO - FROM) * p;
      mv.cameraOrbit = mv.getCameraOrbit().theta + 'rad ' + tilt + 'deg ' + (96 + 6 * p) + '%';   // ease back a little so it never crops from above
    }
    window.addEventListener('scroll', () => {
      if (!queued) { queued = true; requestAnimationFrame(update); }
    }, { passive: true });
    mv.addEventListener('load', () => { if (scrollY > 0) update(); }, { once: true });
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

/* Nav: mark the section you are in */
(function () {
  const links = [...document.querySelectorAll('.nav-links a[href^="#"]')];
  const sections = [...document.querySelectorAll('main > section[id]')];
  if (!links.length || !sections.length || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      const link = links.find(a => a.hash === '#' + e.target.id);
      if (!link) return;
      if (e.isIntersecting) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }, { rootMargin: '-45% 0px -55% 0px' });
  sections.forEach(s => io.observe(s));
})();

/* Project stack: tabbing back to a panel that is covered by a later one
   scrolls it into the open, so keyboard focus is never hidden. */
(function () {
  const stack = document.querySelector('.stack');
  if (!stack) return;
  const items = [...stack.children];
  stack.addEventListener('focusin', e => {
    if (!e.target.matches(':focus-visible')) return;
    const i = items.indexOf(e.target.closest('.stack-item'));
    if (i < 0 || getComputedStyle(items[i]).position !== 'sticky') return;
    let y = stack.getBoundingClientRect().top + scrollY;
    for (let k = 0; k < i; k++) y += items[k].offsetHeight + parseFloat(getComputedStyle(items[k + 1]).marginTop);
    window.scrollTo({ top: y - parseFloat(getComputedStyle(items[i]).top) });
  });
})();

/* Page transitions: name the picture of the project being opened (or being
   left, on the way back) so the browser can morph it into the cover image. */
(function () {
  function nameThumb(url) {
    if (!url) return null;
    const path = new URL(url).pathname;
    const card = [...document.querySelectorAll('a.panel, a.project-card')].find(a => a.pathname === path);
    const img = card && card.querySelector('img');
    if (img) img.style.viewTransitionName = 'cover';
    return img;
  }
  async function during(transition, url) {
    if (!transition) return;
    const img = nameThumb(url);
    if (!img) return;
    try { await transition.finished; } catch (_) { /* skipped */ }
    img.style.viewTransitionName = '';
  }
  window.addEventListener('pageswap', e => during(e.viewTransition, e.activation && e.activation.entry.url));
  window.addEventListener('pagereveal', e => {
    const from = window.navigation && navigation.activation && navigation.activation.from;
    during(e.viewTransition, from && from.url);
  });
})();
