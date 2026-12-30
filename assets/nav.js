/* Shared English navigation. Keep one disclosure open at a time. */
(() => {
  const nav = document.getElementById('nav');
  if (!nav) return;
  const menu = nav.querySelector('.menu');
  const lang = nav.querySelector('.lang-dd');
  const groups = [...nav.querySelectorAll('.nav-group')];
  const mobile = matchMedia('(max-width:900px)');
  const hover = matchMedia('(hover:hover)');
  const dark = [...document.querySelectorAll('[data-nav="dark"]')];
  const updateTone = () => nav.classList.toggle('on-dark', dark.some(section => {
    const rect = section.getBoundingClientRect();
    return rect.top <= 24 && rect.bottom > 24;
  }));
  if (dark.length) {
    addEventListener('scroll', updateTone, { passive: true });
    addEventListener('resize', updateTone);
    updateTone();
  }

  let active = null;
  let pinned = false;
  function show(group, pin = false) {
    active = group;
    pinned = pin;
    if (group) lang.open = false;
    groups.forEach(item => {
      item.querySelector('button').setAttribute('aria-expanded', String(item === group));
      item.querySelector('.nav-panel').hidden = item !== group;
    });
  }
  function drawer(open) {
    show(null);
    if (open) lang.open = false;
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
  }
  menu.addEventListener('click', event => {
    const open = !nav.classList.contains('open');
    drawer(open);
    if (open && event.detail === 0) groups[0].querySelector('button').focus();
  });
  lang.addEventListener('toggle', () => { if (lang.open) drawer(false); });
  mobile.addEventListener('change', () => { drawer(false); lang.open = false; });
  groups.forEach(group => {
    const button = group.querySelector('button');
    const links = [...group.querySelectorAll('a')];
    group.addEventListener('pointerenter', event => {
      if (!mobile.matches && hover.matches && event.pointerType === 'mouse' && active !== group) show(group);
    });
    group.addEventListener('pointerleave', () => {
      if (active === group && !pinned && !group.contains(document.activeElement)) show(null);
    });
    button.addEventListener('click', () => {
      if (active === group && pinned) show(null);
      else show(group, true);
    });
    group.addEventListener('keydown', event => {
      const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      show(group, true);
      const index = links.indexOf(event.target);
      const next = index < 0 ? (step > 0 ? 0 : links.length - 1) : (index + step + links.length) % links.length;
      links[next].focus();
    });
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (lang.open) {
      lang.open = false;
      lang.querySelector('summary').focus();
    } else if (active) {
      const trigger = active.querySelector('button');
      show(null);
      trigger.focus();
    } else if (nav.classList.contains('open')) {
      drawer(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!nav.contains(event.target)) drawer(false);
    else if (active && !active.contains(event.target)) show(null);
    if (!lang.contains(event.target)) lang.open = false;
  });
  document.addEventListener('click', event => {
    if (!lang.contains(event.target)) lang.open = false;
    if (!nav.contains(event.target) || event.target.closest('a')) drawer(false);
    else if (!event.target.closest('.nav-group')) show(null);
  });
})();
