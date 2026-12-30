/* Black hero (index.html): hardware-decoded 60fps looping video of the terminal plate (img/hero_loop*.mp4).
   Instant first paint via .hposter; swaps cleanly to the video once playing (zero double-image fade).
   Pauses automatically off-screen or in background tabs; prefers-reduced-motion keeps the still poster. */
(() => {
  const vid = document.querySelector('video.hloop'), poster = document.querySelector('.hposter');
  if (!vid || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const mq = matchMedia('(max-width:734px)');
  const V = '20261217-v1';
  const box = vid.parentElement;
  let seen = true, curSrc = '';

  vid.muted = true;
  vid.defaultMuted = true;
  vid.playsInline = true;
  vid.loop = true;
  vid.defaultPlaybackRate = 0.55;
  vid.playbackRate = 0.55;

  const tryPlay = () => {
    if (!seen || document.hidden) {
      if (!vid.paused) vid.pause();
      return;
    }
    const p = vid.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  };

  const reveal = () => {
    if (vid.readyState < 2 || vid.classList.contains('on')) return;
    vid.classList.add('on');
    if (poster) poster.style.visibility = 'hidden';
  };

  const loadForViewport = () => {
    const next = (mq.matches ? 'img/hero_loop_m.mp4?v=' : 'img/hero_loop.mp4?v=') + V;
    if (next === curSrc) return;
    curSrc = next;
    vid.classList.remove('on');
    if (poster) poster.style.visibility = '';
    vid.src = next;
    vid.load();
    tryPlay();
  };

  vid.addEventListener('playing', reveal);
  vid.addEventListener('canplay', tryPlay);
  vid.addEventListener('timeupdate', () => {
    if (vid.currentTime > 0) reveal();
  });

  if (typeof mq.addEventListener === 'function') mq.addEventListener('change', loadForViewport);
  else if (typeof mq.addListener === 'function') mq.addListener(loadForViewport);

  if (typeof IntersectionObserver === 'function' && box) {
    new IntersectionObserver(entries => {
      seen = entries[0].isIntersecting;
      tryPlay();
    }).observe(box);
  }
  document.addEventListener('visibilitychange', tryPlay);

  loadForViewport();
  window.__heroVideo = vid;
})();
