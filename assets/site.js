/* Shancheng Electric preview site — shared behaviour (all pages) */
(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* reveal: .reveal blocks fade in once scrolled into view */
  const rv = $$('.reveal');
  if (!('IntersectionObserver' in window)) rv.forEach(r => r.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    rv.forEach(r => io.observe(r));
  }

  /* lightbox: any [data-zoom] opens big (data-zoom = large image, else its <img>); ‹ › walk its [data-gallery] group */
  const zooms = $$('[data-zoom]');
  if (!zooms.length) return;
  const box = document.createElement('div');
  box.className = 'lbx'; box.setAttribute('aria-label', 'Image viewer'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.innerHTML = '<img alt=""><p></p><button class="x" aria-label="Close">×</button><button class="pv" aria-label="Previous">‹</button><button class="nx" aria-label="Next">›</button>';
  document.body.appendChild(box);
  const img = box.querySelector('img'), cap = box.querySelector('p');
  let group = [], n = 0;
  const show = i => {
    n = (i + group.length) % group.length;
    const d = group[n];
    img.src = d.dataset.zoom || d.querySelector('img').src;
    cap.textContent = (d.dataset.cap || d.innerText.trim().replace(/\s*\n\s*/g, ' · ')) + (group.length > 1 ? `  (${n + 1}/${group.length})` : '');
    img.alt = cap.textContent;
    box.classList.toggle('single', group.length < 2);
    box.classList.add('on');
  };
  let trigger;
  const close = () => {
    box.classList.remove('on');
    trigger?.focus({preventScroll:true});
  };
  zooms.forEach(d => {
    if (d.hidden) return; // additional gallery pages have no standalone trigger
    if (!d.matches('a,button')) {
      d.tabIndex = 0;
      d.setAttribute('role', 'button');
      d.setAttribute('aria-label', d.dataset.cap || d.getAttribute('alt') || d.querySelector('img')?.alt || 'View image');
      d.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); d.click(); }
      });
    }
    d.addEventListener('click', () => {
      trigger = d;
      const g = d.closest('[data-gallery]');
      group = g ? $$('[data-zoom]', g) : [d];
      show(group.indexOf(d));
      box.querySelector('.x').focus({preventScroll:true});
    });
  });
  box.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const buttons = $$('button', box).filter(b => b.offsetWidth);
    const index = buttons.indexOf(document.activeElement);
    e.preventDefault();
    buttons[(index + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
  });

  box.querySelector('.x').onclick = close;
  box.querySelector('.pv').onclick = e => { e.stopPropagation(); show(n - 1); };
  box.querySelector('.nx').onclick = e => { e.stopPropagation(); show(n + 1); };
  box.addEventListener('click', e => { if (e.target === box) close(); });
  addEventListener('keydown', e => {
    if (!box.classList.contains('on')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(n - 1);
    if (e.key === 'ArrowRight') show(n + 1);
  });
})();

/* test cards: ‹ › buttons scroll the strip by one card, disabled at either end */
(() => {
  const strip = document.querySelector('.tcards');
  if (!strip) return;
  const [prev, next] = document.querySelectorAll('.tnav button');
  const step = () => (strip.firstElementChild?.offsetWidth || 340) + 20;
  const sync = () => { prev.disabled = strip.scrollLeft < 4; next.disabled = strip.scrollLeft + strip.clientWidth > strip.scrollWidth - 4; };
  document.querySelectorAll('.tnav button').forEach(b => b.addEventListener('click', () => strip.scrollBy({ left: step() * +b.dataset.t, behavior: 'smooth' })));
  strip.addEventListener('scroll', sync, { passive: true }); addEventListener('resize', sync); sync();
})();

/* Keep earlier catalogue links and QR codes usable after the homepage move. */
(() => {
  const bar = document.querySelector('.mobile-actions');
  if (!bar) return;
  const destinations = new Map([
    ['#factory', 'about.html#factory'],
    ['#cases', 'cases/abb.html'],
    ['#tests', 'products/terminal-plates.html#tests'],
    ['#why', 'products/terminal-plates.html#why'],
    ['#certified', 'quality.html']
  ]);
  const redirect = () => {
    const target = destinations.get(location.hash);
    if (target) location.replace(target);
  };
  redirect();
  addEventListener('hashchange', redirect);
  const hero = document.getElementById('top');
  const quote = document.getElementById('quote');
  const explode = document.getElementById('explode');
  const sync = () => {
    const inExplode = explode && explode.getBoundingClientRect().top <= innerHeight &&
      explode.getBoundingClientRect().bottom > 48;
    bar.hidden = hero.getBoundingClientRect().bottom > 48 ||
      quote.getBoundingClientRect().top <= innerHeight ||
      !!inExplode;
  };
  addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync);
  addEventListener('pageshow', sync);
  sync();
})();
