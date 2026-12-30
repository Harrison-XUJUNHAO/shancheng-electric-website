/* "Where it lives": line drawing of an oil-filled power transformer, zooming on scroll
   from the whole unit -> bushing CT turret -> terminal plate between oil and air.
   Markup: <section class="where"><div class="where-track"><div class="where-stage">
   .where-copy > .where-step x3 + .where-dots ; .where-art[data-where] </div></div></section> */
(() => {
  const art = document.querySelector('[data-where]');
  if (!art) return;

  /* ---- frame-sequence version (Blender render -> window.WHERE_SEQ) ----
     { frames, width, height, path, mobilePath, mobileFrames, mobileWidth, mobileHeight, pattern ("frame_000.webp" or "{000}"/"###"),
       background, stages: [{ id, range:[a,b] }] (also [a,…] or [[a,b],…]) → which .where-step / dot is on,
       labels: [{ id, title, spec, side, at, until, anchors:[[x,y]|null per frame], mobileAnchors }] }   anchors in frame px.
     Frames are the web copies made by _script/make_web_seq.py (img/where_seq/, img/where_seq_m/);
     drawing reuses the explode player's frameStore: off-thread decode, redraw only when the frame changes.
     Without where.js (or if it fails to load) the SVG line drawing below is used; .where-art keeps a <noscript> still. */
  const WS = window.WHERE_SEQ;
  if (WS && WS.frames && typeof frameStore === 'function') return whereSeq(WS);

  function whereSeq(S) {
    const _ROOT = /\/(products|cases|guides)\//.test(location.pathname) ? '../' : '';
    const WEB = { desk: [_ROOT + 'img/where_seq/', 1920], mob: [_ROOT + 'img/where_seq_m/', 720] }, V = '20261215-where1';
    const clamp = v => Math.min(1, Math.max(0, v));
    const mob = matchMedia('(max-width:734px)').matches && !!S.mobilePath, [dir, webW] = WEB[mob ? 'mob' : 'desk'];
    const N = (mob && S.mobileFrames) || S.frames, fw = (mob && S.mobileWidth) || S.width, fh = (mob && S.mobileHeight) || S.height;
    const pat = S.pattern || 'frame_{000}.webp';
    const num = i => /\{0+\}|#/.test(pat) ? pat.replace(/\{(0+)\}|(#+)/, (m, z, h) => String(i).padStart((z || h).length, '0'))
      : pat.replace(/\d+(?=\.\w+$)/, d => String(i).padStart(d.length, '0'));                      // "frame_000.webp" = example name
    const track = art.closest('.where-track');
    const steps = [...document.querySelectorAll('.where-step')], dots = [...document.querySelectorAll('.where-dots i')];
    document.getElementById('where')?.classList.add('seqmode');
    art.classList.add('seq'); if (S.background) art.style.background = S.background;
    art.innerHTML = '<canvas></canvas><div class="wtags"></div>';
    const cv = art.firstChild, ctx = cv.getContext('2d'), tags = art.lastChild;
    let W = 0, H = 0, dpr = 1, geo = null;
    const resize = () => {
      const w = art.clientWidth, h = art.clientHeight, d = Math.min(devicePixelRatio || 1, mob ? 1.5 : 2);
      if (geo && w === W && h === H && d === dpr) return false;
      W = w; H = h; dpr = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      const lo = Math.min(W / fw, H / fh), hi = Math.max(W / fw, H / fh);
      const s = hi / lo < 1.1 ? hi : lo;                                                    // fill the box when that crops < 10 %, else contain (ground = box colour)
      geo = { s, ox: (W - fw * s) / 2, oy: (H - fh * s) / 2 };
      return true;
    };
    resize();
    let cur = 0, target = 0, raf = 0, last = 0, drawnK = -1, stage = -1, top = 0, run = 1;
    const store = frameStore({
      n: N, src: i => dir + num(i) + '?v=' + V,
      scale: Math.min(1, fw * geo.s * dpr * 1.05 / webW), budgetMB: mob ? 80 : 240,
      onReady: () => { drawnK = -1; paint(cur); },
    });
    const starts = (S.stages || [0, .3, .7]).map(v => Array.isArray(v) ? v[0] : typeof v === 'object' ? (v.range ? v.range[0] : v.at ?? v.start ?? v.from ?? 0) : v);
    const stageAt = p => { let s = 0; starts.forEach((a, i) => { if (p >= a) s = i; }); return Math.min(s, steps.length - 1); };
    const labels = (S.labels || []).map(l => {
      const e = document.createElement('div');
      e.className = 'wtag' + (l.side === 'left' || l.side < 0 ? ' l' : '') + (l.id === 'terminal_plate' ? ' key' : '');
      const key = l.id === 'terminal_plate', below = mob && key;                          // phone: the key caption sits centred under its dot
      if (below) e.classList.add('below');
      e.innerHTML = `<i></i><div class="c"><b>${l.title}</b>${l.spec && (key || !mob) ? `<span>${l.spec}</span>` : ''}</div>`; tags.appendChild(e);
      return { e, a: (mob && l.mobileAnchors) || l.anchors || [], at: l.at ?? 0, until: l.until ?? 1, op: -1, left: e.classList.contains('l'), below, tw: 0, dx: 0 };
    });
    function paint(p) {
      if (resize()) drawnK = -1;
      const k0 = Math.round(p * (N - 1)), hit = store.nearest(k0);
      store.want(k0);
      if (hit && hit[0] !== drawnK) {
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.drawImage(hit[1], geo.ox * dpr, geo.oy * dpr, fw * geo.s * dpr, fh * geo.s * dpr); drawnK = hit[0];
      }
      for (const l of labels) {                                                            // transform + opacity only
        const t = p * (l.a.length - 1), i0 = Math.floor(t), a0 = l.a[i0], a1 = l.a[Math.min(l.a.length - 1, i0 + 1)] || a0;
        const fin = l.at <= 0 ? 1 : clamp((p - l.at) / .04), fout = l.until >= 1 ? 1 : clamp((l.until - p) / .04);
        const op = a0 ? Math.round(fin * fout * 20) / 20 : 0;
        if (op !== l.op) { l.op = op; l.e.style.opacity = op; }
        if (op > 0) {
          const f = t - i0, x = geo.ox + (a0[0] + (a1[0] - a0[0]) * f) * geo.s, y = geo.oy + (a0[1] + (a1[1] - a0[1]) * f) * geo.s;
          l.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
          /* keep the caption inside the box: slide the text (not the dot) back in; text width is measured once */
          const tw = l.tw || (l.tw = l.e.lastChild.offsetWidth + 22);
          const dx = Math.round(l.below ? Math.min(Math.max(0, tw / 2 + 8 - x), W - 8 - x - tw / 2)
            : l.left ? Math.max(0, tw + 8 - x) : Math.min(0, W - 8 - x - tw));
          if (dx !== l.dx) { l.dx = dx; l.e.style.setProperty('--dx', dx + 'px'); }
        }
      }
      const s = stageAt(p);
      if (s !== stage) { stage = s; steps.forEach((e, i) => e.classList.toggle('on', i === s)); dots.forEach((e, i) => e.classList.toggle('on', i === s)); }
    }
    function tick(t) {
      const dt = last ? Math.min(64, t - last) : 16.7; last = t;
      cur += (target - cur) * (1 - Math.pow(.8, dt / 16.7));
      if (Math.abs(target - cur) < .0004) cur = target;
      paint(cur);
      raf = cur !== target ? requestAnimationFrame(tick) : (last = 0);
    }
    const measure = () => { top = track.getBoundingClientRect().top + scrollY; run = Math.max(1, track.offsetHeight - innerHeight); };
    const onScroll = () => { target = clamp((scrollY - top) / run / .9); if (!raf) raf = requestAnimationFrame(tick); };   // cut-away holds for the last 10 %
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', () => { measure(); onScroll(); });
    new ResizeObserver(() => { measure(); onScroll(); }).observe(document.body);
    measure(); onScroll(); cur = target; paint(cur);
  }


  // sheds of a porcelain bushing centred on cx, from flange (y0) up to the cap (y1)
  const bushing = (cx, y0, y1) => {
    const pts = [[14, y0]];                 // [half-width, y] up the left edge; mirrored for the right
    for (let y = y0, i = 0; y - 8 >= y1; y -= 8, i++) pts.push([i % 2 ? 17 : 22, y - 4], [13, y - 8]);
    const l = pts.map(([w, y], i) => `${i ? 'L' : 'M'}${cx - w} ${y}`).join(' ');
    const right = pts.slice().reverse().map(([w, y]) => ` L${cx + w} ${y}`).join('');
    return `<path class="ln fillw" d="${l}${right} Z"/>
      <rect class="ln fillw" x="${cx - 9}" y="${y1 - 12}" width="18" height="12" rx="2"/>
      <path class="ln" d="M${cx} ${y1 - 12} V${y1 - 24}"/>
      <rect class="ln fillw" x="${cx - 36}" y="262" width="72" height="6" rx="1"/>`;
  };
  const turret = cx => `<rect class="ln fillw" x="${cx - 30}" y="268" width="60" height="56"/>`;
  const fins = Array.from({ length: 8 }, (_, i) => `<rect class="ln fillw" x="${780 + i * 14}" y="360" width="8" height="240" rx="2"/>`).join('');
  const ribs = [310, 370, 430, 490, 550, 610, 670].map(x => `<path class="ln thin" d="M${x} 342 V618"/>`).join('');

  art.innerHTML = `<svg viewBox="100 40 820 586" preserveAspectRatio="xMidYMid meet" role="img"
    aria-label="Oil-filled power transformer: the CT terminal box is bolted to the side flange of the bushing CT turret, between transformer oil and air">
    <path class="ln thin" d="M120 640 H900"/>
    <path class="ln" d="M750 372 H780 M750 588 H780"/>${fins}
    <rect class="ln fillw" x="240" y="628" width="520" height="12" rx="2"/>
    <rect class="ln fillw" x="250" y="330" width="500" height="298" rx="4"/>${ribs}
    <rect class="ln fillw" x="244" y="322" width="512" height="9" rx="2"/>
    <path class="ln" d="M290 250 V322 M364 250 V322 M327 250 V322"/>
    <rect class="ln fillw" x="262" y="200" width="130" height="50" rx="25"/>
    <rect class="ln fillw" x="690" y="420" width="50" height="80" rx="3"/><path class="ln thin" d="M698 432 H732 M698 440 H724"/>
    ${turret(470)}${bushing(470, 262, 92)}
    ${turret(670)}${bushing(670, 262, 92)}
    <g class="mid">
      <path class="ln fillw" d="M540 324 V268 H600 V279 M600 315 V324"/>
      ${bushing(570, 262, 92)}
      <g class="lay" data-l="cut">
        <rect class="oil" x="541" y="269" width="58.5" height="54"/>
        <path class="ln" d="M570 268 V323"/>
        <rect class="ct" x="548" y="284" width="12" height="22" rx="1.5"/><rect class="ct" x="580" y="284" width="12" height="22" rx="1.5"/>
        <path class="wire" d="M592 289 C596 289 595 288 599 288 M592 295 H599 M592 301 C596 301 595 302 599 302"/>
      </g>
      <rect class="ln fillw" x="600" y="279" width="3" height="36"/>
      <rect x="603" y="282" width="3" height="30" fill="#3a3a3c"/>
      <path class="brass" d="M599 288 H611 M599 295 H611 M599 302 H611"/>
      <rect x="606" y="279" width="22" height="36" rx="3" fill="#eaf3fe" fill-opacity=".55" stroke="#0071e3" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
      <g class="lay" data-l="cut"><path class="wire" d="M611 288 C616 288 616 300 615 315 M611 295 C614 295 617 302 617 315 M611 302 C613 302 619 306 619 315"/></g>
      <rect class="ln fillw" x="613" y="315" width="8" height="5" rx="1"/>
      <path class="cable" d="M617 320 V322 Q617 326 621 326 H711 Q715 326 715 332 V420"/>
      <g class="lay" data-l="pulse"><circle class="pulse" cx="617" cy="297" r="14"/></g>
    </g>
    <g class="lay halo" data-l="l0" font-size="14">
      <text x="327" y="188" text-anchor="middle">Conservator</text>
      <text x="700" y="112">HV bushings</text>
      <text x="836" y="348" text-anchor="middle">Radiators</text>
      <text x="300" y="480">Tank — full of oil</text>
      <text x="715" y="520" text-anchor="middle">Control cabinet</text>
      <path class="hl-l" d="M630 292 L716 254"/><text class="b" x="720" y="252" font-size="15">Our CT terminal box</text>
    </g>
    <g class="lay" data-l="l1" font-size="4.2">
      <text class="k" x="597" y="236">HV bushing</text>
      <text x="536" y="282" text-anchor="end">Bushing CTs</text><path class="ln thin" d="M537 281 L548 288"/>
      <text x="536" y="318" text-anchor="end">CT turret</text>
      <text x="570" y="320.5" text-anchor="middle" font-size="3.2">transformer oil</text>
      <text class="b" x="632" y="290">Terminal box</text>
      <text x="632" y="295" font-size="3.4">on the turret flange</text>
    </g>
    <g class="lay" data-l="l2" font-size="1.9">
      <text class="k" x="568" y="275">OIL SIDE</text>
      <text x="568" y="277.4" font-size="1.5">CT secondary leads, hot oil</text>
      <text class="k" x="638" y="275" text-anchor="end">AIR SIDE</text>
      <text x="638" y="277.4" font-size="1.5" text-anchor="end">cable to the control cabinet</text>
      <path class="hl-l" d="M599.6 317.2 L603.6 311.5"/>
      <text class="b" x="599" y="318.6" text-anchor="end" font-size="1.7">Terminal plate — the seal</text>
      <text x="622.6" y="318.6" font-size="1.4">cable gland</text>
    </g>
  </svg>`;

  const svg = art.firstElementChild, track = art.closest('.where-track');
  const steps = [...document.querySelectorAll('.where-step')], dots = [...document.querySelectorAll('.where-dots i')];
  const lay = n => [...svg.querySelectorAll(`[data-l="${n}"]`)];
  const L = { cut: lay('cut'), pulse: lay('pulse'), l0: lay('l0'), l1: lay('l1'), l2: lay('l2') };
  const V = [[100, 40, 820, 586], [480, 222, 180, 128.6], [565, 271.5, 76, 54.3]];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * (3 - 2 * t);
  const ramp = (p, a, b) => ease(clamp((p - a) / (b - a)));
  const view = (a, b, t) => {             // centre moves linearly, size geometrically = steady zoom feel
    const w = a[2] * Math.pow(b[2] / a[2], t), h = a[3] * Math.pow(b[3] / a[3], t);
    const cx = a[0] + a[2] / 2 + (b[0] + b[2] / 2 - a[0] - a[2] / 2) * t, cy = a[1] + a[3] / 2 + (b[1] + b[3] / 2 - a[1] - a[3] / 2) * t;
    return `${cx - w / 2} ${cy - h / 2} ${w} ${h}`;
  };
  const op = (els, v) => els.forEach(e => (e.style.opacity = v));
  let cur = -1, ticking = false;
  const draw = () => {
    ticking = false;
    const r = track.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, r.height - innerHeight));
    const t1 = ramp(p, .22, .42), t2 = ramp(p, .62, .8);
    svg.setAttribute('viewBox', t2 > 0 ? view(V[1], V[2], t2) : view(V[0], V[1], t1));
    op(L.l0, 1 - ramp(p, .16, .28)); op(L.pulse, 1 - ramp(p, .5, .62));
    op(L.cut, ramp(p, .24, .4)); op(L.l1, ramp(p, .38, .46) * (1 - ramp(p, .6, .67))); op(L.l2, ramp(p, .76, .84));
    const s = [0, 1, steps.length - 1][p < .3 ? 0 : p < .7 ? 1 : 2];   // line drawing has 3 views: skip the frame-only "terminal box" step
    if (s !== cur) { cur = s; steps.forEach((e, i) => e.classList.toggle('on', i === s)); dots.forEach((e, i) => e.classList.toggle('on', i === s)); }
  };
  const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(draw); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); draw();
})();
