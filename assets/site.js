/* Shancheng Electric preview site — shared behaviour (all pages) */
(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* nav: dark glass over [data-nav="dark"] sections; mobile menu toggle */
  const nav = document.getElementById('nav'), darks = $$('[data-nav="dark"]');
  const navTone = () => nav.classList.toggle('on-dark', darks.some(d => { const b = d.getBoundingClientRect(); return b.top <= 24 && b.bottom > 24; }));
  if (darks.length) { addEventListener('scroll', navTone, { passive: true }); navTone(); }
  const menu = nav.querySelector('.menu');
  if (menu) {
    const setMenu = open => {
      nav.classList.toggle('open', open);
      menu.setAttribute('aria-expanded', String(open));
    };
    menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
    document.addEventListener('click', e => {
      if (nav.classList.contains('open') && (!nav.contains(e.target) || e.target.closest('a'))) setMenu(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
    });
    matchMedia('(max-width:900px)').addEventListener('change', () => setMenu(false));
  }


  /* reveal: .reveal blocks fade in once scrolled into view */
  const rv = $$('.reveal');
  if (!('IntersectionObserver' in window)) rv.forEach(r => r.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    rv.forEach(r => io.observe(r));
  }

  /* contracts: one card per window.CONTRACTS entry (assets/contracts.js); every page of a contract is a [data-zoom] in that card's gallery */
  const crow = document.querySelector('[data-contracts]');
  if (crow && window.CONTRACTS) {
    const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    crow.innerHTML = CONTRACTS.map(c => {
      const pages = (c.pages || []).map(x => typeof x === 'string' ? { src: x } : x), cap = `${c.type} · ${c.client} · ${c.year}`;
      if (!pages.length) return '';
      const cover = c.cover ? (typeof c.cover === 'string' ? { src: c.cover } : c.cover) : null;
      const first = cover || pages[0], rest = cover ? pages : pages.slice(1);
      const firstCap = cover ? `${cap} · cover & seals` : `${cap}${pages.length > 1 ? ' · page 1' : ''}`;
      const extra = rest.map((x, k) => `<i hidden data-zoom="${esc(x.large || x.src)}" data-cap="${esc(cap)} · page ${cover ? k + 1 : k + 2}"></i>`).join('');
      return `<figure class="doc" data-gallery><div class="pg" data-zoom="${esc(first.large || first.src)}" data-cap="${esc(firstCap)}">`
        + `<img src="${esc(first.src)}" alt="Redacted ${esc(c.type.toLowerCase())}, ${esc(c.client)}" loading="lazy" decoding="async">`
        + (pages.length > 1 ? `<em>${pages.length} pages</em>` : '') + `</div>${extra}`
        + `<figcaption><b>${esc(c.client)}</b>${esc(c.type)} · ${esc(c.year)}${c.scope ? ' · ' + esc(c.scope) : ''}</figcaption></figure>`;
    }).join('');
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

document.addEventListener('click',e=>{document.querySelectorAll('details.lang-dd[open]').forEach(d=>{if(!d.contains(e.target))d.removeAttribute('open');});},true);
document.querySelectorAll('details.lang-dd').forEach(d=>{d.addEventListener('toggle',()=>{if(d.open){const n=document.getElementById('nav');if(n){n.classList.remove('open');const m=n.querySelector('.menu');if(m)m.setAttribute('aria-expanded','false');}}});});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('details.lang-dd[open]').forEach(d=>{d.removeAttribute('open');const s=d.querySelector('summary');if(s)s.focus();});});
