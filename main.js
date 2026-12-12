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

/* Lightbox for project gallery images (only runs on project pages) */
(function () {
  const lb = document.querySelector('.lightbox');
  if (!lb) return;
  const lbImg = lb.querySelector('img');
  document.querySelectorAll('.project-gallery img, .project-cover img').forEach(img => {
    img.addEventListener('click', () => {
      lbImg.src = img.src;
      lb.classList.add('open');
    });
  });
  lb.addEventListener('click', () => lb.classList.remove('open'));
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
