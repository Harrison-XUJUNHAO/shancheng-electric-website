/* Progressive enhancement for #where and #explode:
   injects restrained, keyboard-operable Replay / Skip controls and honours
   prefers-reduced-motion without touching other sections or forms. */
(() => {
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => mqReduce.matches;

  function scrollToY(y) {
    window.scrollTo({ top: Math.max(0, y), behavior: reduced() ? 'instant' : 'smooth' });
    if (reduced() && typeof window.__settle === 'function') {
      requestAnimationFrame(() => window.__settle());
    }
  }

  function focusSection(el) {
    const hadTab = el.hasAttribute('tabindex');
    if (!hadTab) {
      el.setAttribute('tabindex', '-1');
      el.addEventListener('blur', () => el.removeAttribute('tabindex'), { once: true });
    }
    el.focus({ preventScroll: true });
  }

  function mountControls(opts) {
    const { host, scrollRoot, skipId, skipLabel, replayLabel } = opts;
    if (!host || !scrollRoot || host.querySelector('.motion-bar')) return null;

    const bar = document.createElement('div');
    bar.className = 'motion-bar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Animation controls');

    const replay = document.createElement('button');
    replay.type = 'button';
    replay.className = 'motion-ctl motion-replay';
    replay.textContent = 'Replay';
    replay.setAttribute('aria-label', replayLabel);
    replay.setAttribute('aria-disabled', 'true');

    const skip = document.createElement('a');
    skip.className = 'motion-ctl motion-skip';
    skip.href = '#' + skipId;
    skip.textContent = 'Skip ↓';
    skip.setAttribute('aria-label', skipLabel);

    bar.append(replay, skip);
    host.appendChild(bar);

    const getOriginTop = () => scrollRoot.getBoundingClientRect().top + window.scrollY;

    const syncReplayState = () => {
      const top = getOriginTop();
      const atStart = window.scrollY <= top + 12;
      replay.setAttribute('aria-disabled', atStart ? 'true' : 'false');
    };

    replay.addEventListener('click', () => {
      const top = getOriginTop();
      if (window.scrollY <= top + 4) return;
      scrollToY(top);
    });

    skip.addEventListener('click', e => {
      const target = document.getElementById(skipId);
      if (!target) return;
      e.preventDefault();
      const nav = document.getElementById('nav');
      const offset = nav ? nav.offsetHeight : 48;
      const y = target.getBoundingClientRect().top + window.scrollY - offset;
      scrollToY(y);
      focusSection(target);
    });

    return syncReplayState;
  }

  function init() {
    const syncs = [];

    const whereCopy = document.querySelector('#where .where-copy');
    const whereTrack = document.querySelector('#where .where-track');
    const syncWhere = mountControls({
      host: whereCopy,
      scrollRoot: whereTrack,
      skipId: 'explode',
      skipLabel: 'Skip transformer location diagram to exploded view',
      replayLabel: 'Replay transformer location sequence from the beginning',
    });
    if (syncWhere) syncs.push(syncWhere);

    const explodeStage = document.querySelector('#explode .stage');
    const explodeSec = document.getElementById('explode');
    const syncExplode = mountControls({
      host: explodeStage,
      scrollRoot: explodeSec,
      skipId: 'specs',
      skipLabel: 'Skip exploded view to specifications and dimensions',
      replayLabel: 'Replay exploded terminal box sequence from the beginning',
    });
    if (syncExplode) syncs.push(syncExplode);

    if (!syncs.length) return;

    let ticking = false;
    const update = () => {
      ticking = false;
      for (const fn of syncs) fn();
    };
    const ask = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask, { passive: true });
    update();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
