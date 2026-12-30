/* =====================================================================
   EXPLODED VIEW CONFIG — layered transparent PNGs
   ---------------------------------------------------------------------
   Each layer is one transparent PNG rendered with the SAME camera and canvas
   size, showing that part at its ASSEMBLED position. Array order = stacking
   order (first = back). Paste 3d/layers.json into `layers`
   (file:// pages cannot fetch JSON), or let that folder provide layers.js:
     window.EXPLODE_LAYERS = { canvas:{w,h}, layers:[...] }
   Layer fields:
     file   PNG name, relative to `base`
     dir    screen direction of the move [x, y] (y down), e.g. [0,-1] = up
     dist   distance at full explode, in canvas px
     t      [start, end] scroll progress (0–1) of the move
     label  optional { t1, t2, anchor:[x,y] canvas px (assembled), side:-1|1, at }
   While `layers` is empty, the drawn SVG stand-in below is used.
   ===================================================================== */
const _ASSET_ROOT = /\/(products|cases|guides)\//.test(location.pathname) ? '../' : '';
const EXPLODE = {
  base: _ASSET_ROOT + '3d/',
  canvas: { w: 1920, h: 1080 },
  layers: [],
  /* camera: visible window [centreX, centreY, height] in canvas px, at progress 0 and 1 */
  camera: { from: [960, 560, 760], to: [960, 470, 1080], t: [.02, .4] },
};
if (window.EXPLODE_LAYERS) Object.assign(EXPLODE, window.EXPLODE_LAYERS, { base: EXPLODE.base });

/* ================= iso drawing kit ================= */
const NS = 'http://www.w3.org/2000/svg';
const TAU = Math.PI * 2, PITCH = 24 * Math.PI / 180, SP = Math.sin(PITCH), CP = Math.cos(PITCH), R2 = Math.SQRT1_2;
/* camera: 45° yaw, 24° pitch (flatter than isometric, closer to a product shot) */
const P = (x, y, z) => [(x - z) * R2, (x + z) * R2 * SP - y * CP];
const clamp = v => Math.min(1, Math.max(0, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const win = (p, a, b) => ease(clamp((p - a) / (b - a)));
const d2 = a => 'M' + a.map(q => q[0].toFixed(2) + ',' + q[1].toFixed(2)).join('L') + 'Z';
const pl = a => a.map(q => q[0].toFixed(2) + ',' + q[1].toFixed(2)).join(' ');
function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
/* circle in 3D: centre c, in-plane unit vectors u, v */
function circle(c, r, u = [1, 0, 0], v = [0, 0, 1], n = 64, t0 = 0, t1 = TAU) {
  const a = [];
  for (let k = 0; k < n; k++) {
    const t = t0 + (t1 - t0) * k / (t1 - t0 === TAU ? n : n - 1), cs = Math.cos(t) * r, sn = Math.sin(t) * r;
    a.push([c[0] + u[0] * cs + v[0] * sn, c[1] + u[1] * cs + v[1] * sn, c[2] + u[2] * cs + v[2] * sn]);
  }
  return a;
}
const proj = a => a.map(q => P(...q));
function hull(p) {
  p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const mix = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); const ch = s => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };

/* materials: side = horizontal sweep (metal sheen), top = diagonal */
const MATS = {
  epoxy: { side: ['#030304', '#55555b', '#1c1c1f', '#020202'], top: ['#45454b', '#0b0b0d'], flat: ['#050506', '#3a3a3e'] },
  brass: { side: ['#7a5b22', '#f6e2a4', '#cba45a', '#64481a'], top: ['#fff0c4', '#c79c4f'], flat: ['#7a5b22', '#f3d996'] },
  nickel: { side: ['#5b6168', '#ffffff', '#aab2bb', '#4a4f55'], top: ['#ffffff', '#c2c8cf'], flat: ['#646b73', '#eef1f4'] },
  rubber: { side: ['#050505', '#3e3e42', '#1b1b1d', '#050505'], top: ['#48484d', '#121214'], flat: ['#0a0a0b', '#3a3a3e'] },
  alu: { side: ['#5f6a58', '#d3dccb', '#a9b59f', '#56604f'], top: ['#dfe6d8', '#a3ae98'], flat: ['#5f6a58', '#cfd8c6'] },   /* pale grey-green paint, ≈ RAL 7032 */
  steel: { side: ['#4f545a', '#c7ccd1', '#979da4', '#43474c'], top: ['#dde1e5', '#a3a9b0'], flat: ['#4f545a', '#c7ccd1'] },
  cavity: { side: ['#0b0b0c', '#26272a', '#0b0b0c'], top: ['#2d2e31', '#08080a'] },
};

function kit(svg) {
  const id = svg.id || (svg.id = 'm' + Math.random().toString(36).slice(2, 7));
  const defs = el('defs', {}, svg);
  const grad = (name, stops, attrs) => {
    const g = el('linearGradient', { id: `${id}-${name}`, ...attrs }, defs);
    const offs = stops.length === 4 ? [0, .34, .62, 1] : stops.map((_, k) => k / (stops.length - 1));
    stops.forEach((c, k) => el('stop', { offset: offs[k], 'stop-color': c }, g));
  };
  for (const m in MATS) {
    grad(m + 's', MATS[m].side, { x1: 0, y1: 0, x2: 1, y2: 0 });
    grad(m + 't', MATS[m].top, { x1: 0, y1: 0, x2: 1, y2: 1 });
  }
  const blur = el('filter', { id: `${id}-blur`, x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
  el('feGaussianBlur', { stdDeviation: 9 }, blur);
  const url = n => `url(#${id}-${n})`;
  const front = (c, r) => proj(circle(c, r, [1, 0, 0], [0, 0, 1], 40, -Math.PI / 4, Math.PI * .75));

  /* vertical cylinder; hole = inner radius shown as dark cavity on the top face */
  function cyl(g, cx, cz, r, y0, y1, m, o = {}) {
    const bot = proj(circle([cx, y0, cz], r)), top = proj(circle([cx, y1, cz], r));
    el('path', { d: d2(hull(bot.concat(top))), fill: url(m + 's'), stroke: 'rgba(0,0,0,.28)', 'stroke-width': .3 }, g);
    if (o.hole) {
      const inner = proj(circle([cx, y1, cz], o.hole));
      el('path', { d: d2(top) + d2(inner.reverse()), fill: url(m + 't'), 'fill-rule': 'evenodd', stroke: 'rgba(0,0,0,.25)', 'stroke-width': .3 }, g);
      if (!o.see) el('path', { d: d2(inner), fill: url('cavityt') }, g);
    } else el('path', { d: d2(top), fill: url(m + 't'), stroke: 'rgba(0,0,0,.22)', 'stroke-width': .3 }, g);
    if (!o.noRim) el('polyline', { points: pl(front([cx, y1, cz], r)), fill: 'none', stroke: 'rgba(255,255,255,.7)', 'stroke-width': o.rimW || .5 }, g);
  }
  /* hexagonal nut, flat-shaded faces */
  function hex(g, cx, cz, R, y0, y1, m) {
    const v = k => { const a = k * Math.PI / 3 + Math.PI / 6; return [cx + R * Math.cos(a), cz + R * Math.sin(a)]; };
    const [lo, hi] = MATS[m].flat;
    for (let k = 0; k < 6; k++) {
      const mid = k * Math.PI / 3 + Math.PI / 3, nx = Math.cos(mid), nz = Math.sin(mid);
      if (nx + nz <= 0) continue;
      const b = clamp(.25 + .75 * Math.max(0, nx * -.25 + nz * .97));
      const [a1, a2] = [v(k), v(k + 1)];
      el('path', { d: d2(proj([[a1[0], y0, a1[1]], [a2[0], y0, a2[1]], [a2[0], y1, a2[1]], [a1[0], y1, a1[1]]])), fill: mix(lo, hi, b), stroke: 'rgba(0,0,0,.3)', 'stroke-width': .25 }, g);
    }
    el('path', { d: d2(proj([0, 1, 2, 3, 4, 5].map(k => { const q = v(k); return [q[0], y1, q[1]]; }))), fill: url(m + 't'), stroke: 'rgba(0,0,0,.3)', 'stroke-width': .25 }, g);
  }
  /* cylinder along any horizontal axis (cable glands) */
  function axial(g, base, u, r, s0, s1, m, cap) {
    const v1 = [0, 1, 0], v2 = [-u[2], 0, u[0]];
    const at = s => [base[0] + u[0] * s, base[1], base[2] + u[2] * s];
    const a = proj(circle(at(s0), r, v1, v2, 40)), b = proj(circle(at(s1), r, v1, v2, 40));
    el('path', { d: d2(hull(a.concat(b))), fill: url(m + 's'), stroke: 'rgba(0,0,0,.3)', 'stroke-width': .3 }, g);
    el('path', { d: d2(b), fill: cap || url(m + 't'), stroke: 'rgba(0,0,0,.3)', 'stroke-width': .3 }, g);
  }
  /* text lying on a horizontal face, reading left-to-right on screen */
  function flatText(g, str, x, y, z, size, fill, weight = 600) {
    const [sx, sy] = P(x, y, z);
    el('text', { x: 0, y: 0, 'font-size': size, 'font-weight': weight, fill, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'letter-spacing': size * .08, transform: `translate(${sx.toFixed(2)},${sy.toFixed(2)}) scale(1,${SP.toFixed(4)})` }, g).textContent = str;
  }
  return { cyl, hex, axial, flatText, url, front };
}


/* ================= shared stage for modes S and A: one canvas + HTML labels moved only with transforms ================= */
function makeStage(mode) {
  const box = document.getElementById('xv'), art = document.getElementById('xart');
  box.style.display = 'block';
  document.getElementById('explodeSvg').style.display = 'none';
  document.getElementById('xlbl').style.display = 'none';
  art.innerHTML = '<canvas class="xcv"></canvas><div class="xtags"></div>';
  const cv = art.firstChild, ctx = cv.getContext('2d'), tags = art.lastChild;
  const list = mode === 'mob' ? document.getElementById('partList') : null;
  const st = { cv, ctx, mode, W: 0, H: 0, dpr: 1, items: [] };
  st.resize = () => {
    const w = box.clientWidth, h = box.clientHeight, d = Math.min(devicePixelRatio || 1, mode === 'mob' ? 1.5 : 2);   // DPR capped: sharper buys nothing past this
    if (w === st.W && h === st.H && d === st.dpr) return false;
    st.W = w; st.H = h; st.dpr = d;
    cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    return true;
  };
  /* items: [{t1, t2}] in display order (mobile numbering) */
  st.setLabels = items => {
    tags.innerHTML = ''; if (list) list.innerHTML = listHTML(items);
    st.items = items.map((it, n) => {
      const mk = (cls, html) => { const e = document.createElement('div'); e.className = cls; if (html != null) e.innerHTML = html; tags.appendChild(e); return e; };
      return mode === 'desk'
        ? { line: mk('xl'), dot: mk('xd'), text: mk('xt', `<b>${it.t1}</b><span>${it.t2 || ''}</span>`), op: -1 }
        : { badge: mk('xb', n + 1), op: -1 };
    });
  };
  /* caption x for label n: beside the part, but the whole caption stays on screen */
  const labelX = (p, n, side) => {
    const it = st.items[n], tw = it.tw || (it.tw = it.text.offsetWidth);
    return Math.min(st.W - 12 - (side > 0 ? tw : 0), Math.max(12 + (side < 0 ? tw : 0), p.x != null ? p.x : p.q[0] + side * p.gap));
  };
  /* pts[n] = {q:[x,y] screen px, side, gap, op}; desktop text sits beside the part, de-overlapped per side */
  st.placeLabels = pts => {
    if (mode === 'desk') {
      const GAP = 46, top = 24, bot = st.H - 24;
      for (const side of [-1, 1]) {
        const col = pts.map((p, n) => ({ p, n })).filter(o => o.p && o.p.side === side).sort((a, b) => a.p.q[1] - b.p.q[1]);
        const ys = []; let last = -1e9;                                   // push down to keep GAP, then back up from the bottom edge
        col.forEach(({ p }, k) => { ys[k] = last = Math.max(p.q[1], last + GAP, top); });
        for (let k = col.length - 1, lim = bot; k >= 0; k--, lim -= GAP) ys[k] = Math.min(ys[k], lim);
        const ends = col.map(({ p, n }, k) => [labelX(p, n, side), ys[k]]);
        untangle(col.map(o => o.p.q), ends);
        col.forEach(({ p, n }, k) => {
          const it = st.items[n], [x, y] = ends[k];
          const dx = x - side * 6 - p.q[0], dy = y - p.q[1];
          it.dot.style.transform = `translate(${p.q[0].toFixed(1)}px,${p.q[1].toFixed(1)}px)`;
          /* transforms only (a 1 px line scaled to length): nothing here triggers layout */
          it.line.style.transform = `translate(${p.q[0].toFixed(1)}px,${p.q[1].toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(4)}rad) scaleX(${Math.hypot(dx, dy).toFixed(1)})`;
          it.text.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)${side < 0 ? ' translateX(-100%)' : ''}`;
          if (it.side !== side) { it.side = side; it.text.style.textAlign = side < 0 ? 'right' : 'left'; }
        });
      }
    } else pts.forEach((p, n) => { if (p) st.items[n].badge.style.transform = `translate(${p.q[0].toFixed(1)}px,${p.q[1].toFixed(1)}px)`; });
    pts.forEach((p, n) => {
      const it = st.items[n], op = p ? Math.round(p.op * 20) / 20 : 0;
      if (op === it.op) return; it.op = op;
      for (const e of [it.line, it.dot, it.text, it.badge]) if (e) e.style.opacity = op;
      if (list && list.children[n]) list.children[n].style.opacity = Math.max(.25, op);
    });
  };
  st.resize();
  return st;
}
/* leader lines a[k]→e[k]: while two cross, swap their caption slots (each swap shortens the total, so it ends) */
function untangle(a, e) {
  const cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const cross = (p1, p2, q1, q2) => cr(p1, p2, q1) * cr(p1, p2, q2) < 0 && cr(q1, q2, p1) * cr(q1, q2, p2) < 0;
  for (let pass = 0, hit = true; hit && pass < 20; pass++) {
    hit = false;
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++)
      if (cross(a[i], e[i], a[j], e[j])) { const y = e[i][1]; e[i][1] = e[j][1]; e[j][1] = y; hit = true; }
  }
}
const listHTML = items => items.map((l, n) => `<li style="opacity:.25"><i>${n + 1}</i><div>${l.t1}<span>${l.t2 || ''}</span></div></li>`).join('');
const labelOp = (p, at, until) => clamp((p - (at ?? .55) + .03) / .07) * (until == null || until >= 1 ? 1 : clamp((until - p) / .04));   // fade in at `at`, out by `until`

/* ================= exploded view S (main): pre-rendered frame sequence, window.EXPLODE_SEQ =================
   { frames, width, height, path, mobilePath, mobileFrames, labels:[{ id, title, spec, anchors:[[x,y] per frame] }] }
   path: folder (frame_000.webp…) or pattern with ###; relative paths resolve from EXPLODE.base.
   Optional: mobileWidth/mobileHeight, label.mobileAnchors, label.side (-1|1), label.at (fade-in progress), label.gap (px). */
let seqGen = 0;
/* wording fixes on top of seq.js, per the product master sheet: the B1 cover is knob-locked and chain-retained, not hinged */
const LABEL_FIX = { cover: { spec: 'Locking knob · stainless-steel chain' }, o_ring: { spec: 'No oil leak at 0.2 MPa, 100 °C' } };
/* v9: the close-up at the end of the render is not used: only the explode part (desktop frames 0–59, phone 0–29).
   seq.js label timings are fractions of the full 90-frame run, so they are re-scaled to the shorter one; labels listed in DROP are not shown */
const SEQ_CUT = { desk: 60, mob: 30 }, DROP = new Set(['anti_loosening_spring']);
/* bump when the frames are re-rendered: frame URLs carry it so browser/server caches refetch */
const SEQ_V = '20261215-web';
/* web copies of the render (made by _script/make_web_seq.py: 1600 / 720 wide, edge feather baked in);
   anchors and geometry stay in the original render's pixel space (seq.js width/height) */
const WEB_SEQ = { desk: _ASSET_ROOT + 'img/seq/', mob: _ASSET_ROOT + 'img/seq_m/' };

/* ================= frame store: shared by the explode and the where players =================
   Downloads every frame (ends first, then bisection, frames near `want` jump the queue, ≤6 in flight, 2 retries),
   decodes each OFF the main thread into a display-sized ImageBitmap and keeps them all if they fit `budgetMB`,
   otherwise a window around `want`. Drawing never touches an undecoded <img>, so no decode jank on scroll.
   frameStore({ n, src(i), scale, budgetMB, onReady(i) }) → { nearest(i) → [k, bitmap] | null, want(i), dispose() } */
function frameStore(o) {
  const N = o.n, MAXQ = 6, bm = Array(N).fill(null), fails = Array(N).fill(0), busy = new Set();
  let want = 0, dead = false, bytes = 0, keep = N;
  const order = [0, N - 1];
  for (const q = [[0, N - 1]]; q.length;) { const [a, b] = q.shift(); if (b - a < 2) continue; const m = (a + b) >> 1; order.push(m); q.push([a, m], [m, b]); }
  const dist = (i, j) => { const d = Math.abs(i - j); return o.loop ? Math.min(d, N - d) : d; };   // loop: frame N-1 sits next to 0
  const inWin = i => keep >= N || dist(i, want) <= keep >> 1;
  const free = i => i >= 0 && i < N && !bm[i] && !busy.has(i) && fails[i] <= 2 && inWin(i);
  function next() {
    const at = i => o.loop ? (i + N) % N : i;
    for (let d = 0; d <= 3; d++) { if (free(at(want + d))) return at(want + d); if (!o.loop && free(want - d)) return want - d; }
    if (o.loop) for (let d = 4; d <= keep >> 1; d++) if (free(at(want + d))) return at(want + d);                   // loop plays forward: fetch ahead
    return order.find(free) ?? -1;
  }
  function load(i) {
    busy.add(i);
    const im = new Image(); im.decoding = 'async';
    im.src = o.src(i) + (fails[i] ? '&retry=' + fails[i] : '');
    im.decode()
      .then(() => createImageBitmap(im, { resizeWidth: Math.max(1, Math.round(im.naturalWidth * o.scale)), resizeHeight: Math.max(1, Math.round(im.naturalHeight * o.scale)), resizeQuality: 'high' }))
      .then(b => {
        busy.delete(i);
        if (dead) return b.close();
        if (!bytes) { bytes = b.width * b.height * 4; keep = Math.max(8, Math.floor(o.budgetMB * 1e6 / bytes)); }
        bm[i] = b; evict(); o.onReady(i); pump();
      }, () => { busy.delete(i); if (!dead && ++fails[i] <= 2) setTimeout(pump, 700 * fails[i]); else pump(); });
  }
  function evict() {
    if (keep >= N) return;
    for (let i = 0; i < N; i++) if (bm[i] && !inWin(i) && dist(i, want) > (keep >> 1) + 2) { bm[i].close(); bm[i] = null; }
  }
  function pump() { while (!dead && busy.size < MAXQ) { const i = next(); if (i < 0) return; load(i); } }
  pump();
  return {
    nearest(i) { for (let d = 0; d < N; d++) { if (bm[i - d]) return [i - d, bm[i - d]]; if (bm[i + d]) return [i + d, bm[i + d]]; } return null; },
    want(i) { if (i === want) return; want = i; if (keep < N) { evict(); pump(); } },
    dispose() { dead = true; bm.forEach(b => b && b.close()); },
    kept() { const n = bm.filter(Boolean).length; return { frames: n, MB: Math.round(n * bytes / 1e6) }; },   // for checks: decoded bitmaps held
  };
}

/* ================= exploded view S (main): pre-rendered frame sequence, window.EXPLODE_SEQ =================
   { frames, width, height, path, mobilePath, mobileFrames, mobileWidth, mobileHeight, labels:[{ id, title, spec, anchors:[[x,y] per frame] }] }
   Frames come from WEB_SEQ (same pictures, smaller, feathered); labels use mobileAnchors on phones.
   Optional: label.side (-1|1 or "left"/"right"), label.at / label.until (fade progress), label.gap (px), segments.closeup. */
let seqStore = null;
function buildSeq(mode) {
  const S = window.EXPLODE_SEQ, st = makeStage(mode);
  const mob = mode === 'mob' && !!S.mobilePath, N = Math.min((mob && S.mobileFrames) || S.frames, SEQ_CUT[mob ? 'mob' : 'desk']);
  const tk = (S.frames - 1) / (Math.min(S.frames, SEQ_CUT.desk) - 1), rt = v => v == null ? v : Math.min(1, v * tk);   // re-time to the cut
  const fw = (mob && S.mobileWidth) || S.width, fh = (mob && S.mobileHeight) || S.height;
  const pat = S.pattern || 'frame_{000}.webp';
  const num = (t, i) => t.replace(/\{(0+)\}|(#+)/, (m, z, h) => String(i).padStart((z || h).length, '0'));
  const src = i => WEB_SEQ[mob ? 'mob' : 'desk'] + num(pat, i) + '?v=' + SEQ_V;
  document.querySelector('.stage').classList.add('seq');                                             // frames are rendered on pure black
  const gen = ++seqGen, poster = document.getElementById('xposter');
  let lastP = 0, drawnK = -1, drawnGeo = '', geo = null;

  const sideOf = v => v === 'left' || v < 0 ? -1 : v === 'right' || v > 0 ? 1 : 0;                  // seq.js writes "left"/"right"
  const labels = (S.labels || []).filter(l => !DROP.has(l.id)).map(l => ({ ...l, ...LABEL_FIX[l.id] })).map(l => ({ t1: l.title, t2: l.spec, a: ((mob && l.mobileAnchors) || (!mob && l.anchors) || []).slice(0, N), side: sideOf(l.side), at: rt(l.at), until: rt(l.until), gap: l.gap }));
  /* desktop: the explode crops to the product box (the render leaves black margins); the close-up eases back to the whole frame */
  const close0 = 2;                                                                                  // no close-up segment any more (v9)
  const box = p => {
    if (mode !== 'desk') return [[0, 0, 1, 1], 1];
    const c = S.content || [.1, .07, .9, .935], t = clamp((p - close0) / .08), e = t * t * (3 - 2 * t);
    return [c.map((v, n) => v + ([0, 0, 1, 1][n] - v) * e), .68 + (.94 - .68) * e];
  };
  const fitGeo = p => {
    const [[x0, y0, x1, y1], kw] = box(p), cw = (x1 - x0) * fw, ch = (y1 - y0) * fh;
    const s = Math.min(st.W * kw / cw, st.H / ch);
    return { s, ox: st.W / 2 - (x0 * fw + cw / 2) * s, oy: st.H / 2 - (y0 * fh + ch / 2) * s, L: x0 * fw, R: x1 * fw };
  };
  /* bitmaps are decoded at the largest size the stage will ever show (over the whole scroll), never above the web frame */
  const webW = mob ? 720 : 1600, needW = Math.max(fitGeo(0).s, fitGeo(1).s) * fw * st.dpr;
  const scale = Math.min(1, needW * 1.05 / webW);
  if (seqStore) seqStore.dispose();
  const store = seqStore = frameStore({
    n: N, src, scale, budgetMB: mob ? 90 : 280,
    onReady: i => { if (gen === seqGen && (drawnK < 0 || Math.abs(i - want()) < Math.abs(drawnK - want()))) draw(lastP); },
  });
  const want = () => Math.round(lastP * (N - 1));
  st.setLabels(labels);
  st.needW = needW / scale;                                                                          // resize check: rebuild if the stage outgrows the bitmaps

  /* canvas: redraw only when the frame index or the geometry changes */
  function draw(p) {
    const k0 = Math.round(p * (N - 1)), hit = store.nearest(k0);
    store.want(k0);
    if (!hit) return;
    const [k, b] = hit, key = geo.s.toFixed(4) + ',' + geo.ox.toFixed(1) + ',' + geo.oy.toFixed(1);
    if (k === drawnK && key === drawnGeo) return;
    const { ctx, dpr } = st;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, st.cv.width, st.cv.height);
    ctx.drawImage(b, geo.ox * dpr, geo.oy * dpr, fw * geo.s * dpr, fh * geo.s * dpr);
    drawnK = k; drawnGeo = key;
    if (poster && poster.style.visibility !== 'hidden') poster.style.visibility = 'hidden';
  }
  function render(p) {
    const resized = st.resize();
    if (resized) { drawnK = -1; if (Math.max(fitGeo(0).s, fitGeo(1).s) * fw * st.dpr > st.needW * 1.2) { setup(); return; } }
    lastP = p; geo = fitGeo(p);
    draw(p);
    st.placeLabels(labels.map(l => {
      if (!l.a.length) return null;
      const t = p * (l.a.length - 1), i0 = Math.floor(t), i1 = Math.min(l.a.length - 1, i0 + 1), f = t - i0;
      const a0 = l.a[i0] || l.a[i1], a1 = l.a[i1] || a0;                                             // anchors are null once a label is gone
      const op = labelOp(p, l.at, l.until);
      if (!a0 || op <= 0) return null;
      const a = [a0[0] + (a1[0] - a0[0]) * f, a0[1] + (a1[1] - a0[1]) * f];
      const q = [geo.ox + a[0] * geo.s, geo.oy + a[1] * geo.s];
      const side = l.side || (a[0] < fw / 2 ? -1 : 1);
      return { q, side, x: geo.ox + (side < 0 ? geo.L - 20 : geo.R + 20) * geo.s, gap: l.gap || 56, op };
    }));
  }
  return render;
}

/* ================= exploded view A (fallback): layered PNGs =================
   Each layer is cropped to its part (assembled_bbox_px from layers.json) and downsampled ONCE to display size
   into a small offscreen canvas; every frame just draws those small bitmaps into one canvas. */
function buildLayers(mode) {
  const st = makeStage(mode), { w: CW, h: CH } = EXPLODE.canvas, L = EXPLODE.layers, cam0 = EXPLODE.camera;
  const off = (l, p) => { const k = l.t ? win(p, l.t[0], l.t[1]) : 0, d = (l.dist || 0) * k, v = l.dir || [0, 0]; return [v[0] * d, v[1] * d]; };
  const cam = p => {
    const k = win(p, cam0.t[0], cam0.t[1]), v = [0, 1, 2].map(i => cam0.from[i] + (cam0.to[i] - cam0.from[i]) * k);
    const s = Math.min(st.H / v[2], st.W / (v[2] * CW / CH));
    return { s, tx: st.W / 2 - v[0] * s, ty: st.H / 2 - v[1] * s };
  };
  const sMax = Math.max(cam(0).s, cam(1).s) * st.dpr;   // largest on-screen scale → resolution needed
  const pieces = L.map(l => {
    const b = l.assembled_bbox_px, pad = 6;
    const r = b ? [Math.max(0, b[0] - pad), Math.max(0, b[1] - pad), Math.min(CW, b[2] + pad), Math.min(CH, b[3] + pad)] : [0, 0, CW, CH];
    const pc = { l, x: r[0], y: r[1], w: r[2] - r[0], h: r[3] - r[1], bmp: null };
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, sMax), c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(pc.w * k)); c.height = Math.max(1, Math.ceil(pc.h * k));
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      g.drawImage(im, pc.x, pc.y, pc.w, pc.h, 0, 0, c.width, c.height);
      pc.bmp = c; im.src = ''; render(lastP, true);
    };
    im.src = EXPLODE.base + l.file;
    return pc;
  });
  const labelled = L.filter(l => l.label).sort((a, b) => (a.label.anchor[1] + a.dir[1] * a.dist) - (b.label.anchor[1] + b.dir[1] * b.dist));
  st.setLabels(labelled.map(l => l.label));
  let lastP = -1;
  function render(p, force) {
    const resized = st.resize();
    if (!force && !resized && p === lastP) return;
    lastP = p;
    const c = cam(p), { ctx, dpr } = st;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, st.cv.width, st.cv.height);
    ctx.setTransform(c.s * dpr, 0, 0, c.s * dpr, c.tx * dpr, c.ty * dpr);
    for (const pc of pieces) if (pc.bmp) { const [dx, dy] = off(pc.l, p); ctx.drawImage(pc.bmp, pc.x + dx, pc.y + dy, pc.w, pc.h); }
    st.placeLabels(labelled.map(l => {
      const [dx, dy] = off(l, p), a = l.label.anchor, b = l.assembled_bbox_px;
      const half = b ? (b[2] - b[0]) / 2 * c.s : 40;
      return { q: [c.tx + (a[0] + dx) * c.s, c.ty + (a[1] + dy) * c.s], side: l.label.side || 1, gap: half + 36, op: labelOp(p, l.label.at) };
    }));
  }
  return render;
}

/* ================= exploded view B: drawn SVG stand-in (used while EXPLODE.layers is empty) ================= */
const BOLT_R = 72.5;
function build(svg, o) {
  const N = o.n || 14, mode = o.mode || 'static', full = mode !== 'static';
  svg.innerHTML = '';
  const K = kit(svg);
  const root = el('g', {}, svg);
  const RING = 39, studs = [];
  for (let k = 0; k < N; k++) { const a = Math.PI * .75 + k * TAU / N; studs.push([RING * Math.cos(a), RING * Math.sin(a), 3.6]); }
  studs.push([0, 0, 5.5]);
  studs.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));   // back to front

  const L = {};
  ['flange', 'oring', 'studBot', 'board', 'studTop', 'nuts', 'tips', 'box', 'lid'].forEach(k => L[k] = el('g', {}, root));
  const parts = [];
  const add = (layer, type, draw) => { const g = el('g', {}, layer); draw(g); parts.push({ g, type }); };

  if (full) {
    add(L.flange, 'flange', g => {   // customer-supplied turret, shown as a ghost
      const ghost = (r, y0, y1) => {
        const bot = proj(circle([0, y0, 0], r)), top = proj(circle([0, y1, 0], r));
        el('path', { d: d2(hull(bot.concat(top))), fill: 'rgba(255,255,255,.04)', stroke: 'rgba(255,255,255,.5)', 'stroke-width': .5, 'stroke-dasharray': '2.4 1.8' }, g);
        el('path', { d: d2(top), fill: 'none', stroke: 'rgba(255,255,255,.5)', 'stroke-width': .5, 'stroke-dasharray': '2.4 1.8' }, g);
      };
      ghost(55, -40, -14); ghost(92.5, -14, 0);
      for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; el('path', { d: d2(proj(circle([BOLT_R * Math.cos(a), 0, BOLT_R * Math.sin(a)], 4.5, [1, 0, 0], [0, 0, 1], 24))), fill: 'none', stroke: 'rgba(255,255,255,.45)', 'stroke-width': .4 }, g); }
    });
    add(L.oring, 'oring', g => K.cyl(g, 0, 0, 63, -1, 4, 'rubber', { hole: 57, see: true, rimW: .35 }));
  }
  /* black epoxy plate + cast-in brass terminals */
  add(L.studBot, 'board', g => { if (full) studs.forEach(([x, z, r]) => K.cyl(g, x, z, r, -12, 6, 'brass', { noRim: true })); });
  add(L.board, 'board', g => {
    K.cyl(g, 0, 0, 85, 0, 24, 'epoxy');
    for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; el('path', { d: d2(proj(circle([BOLT_R * Math.cos(a), 24, BOLT_R * Math.sin(a)], 5, [1, 0, 0], [0, 0, 1], 24))), fill: '#000' }, g); }
    K.flatText(g, `BSZZ-${N + 1}B1`, 48, 24, 48, 6.2, 'rgba(255,255,255,.3)');
    K.cyl(g, 0, 0, 50, 24, 46, 'epoxy');
  });
  add(L.studTop, 'board', g => studs.forEach(([x, z, r]) => {
    K.cyl(g, x, z, r, 40, r > 5 ? 62 : 58, 'brass');
    [52, 54.5].forEach(y => el('polyline', { points: pl(K.front([x, y, z], r)), fill: 'none', stroke: 'rgba(80,55,15,.45)', 'stroke-width': .35 }, g));
  }));
  add(L.nuts, 'nuts', g => studs.forEach(([x, z, r]) => {
    K.cyl(g, x, z, r * 1.75, 46, 47.3, 'brass', { noRim: true, hole: r * 1.02 });
    K.hex(g, x, z, r * 1.42, 47.3, 51.5, 'brass');
  }));
  add(L.tips, 'board', g => studs.forEach(([x, z, r]) => K.cyl(g, x, z, r, 51.5, r > 5 ? 62 : 58, 'brass')));
  const tipsG = L.tips;

  if (full) {
    add(L.box, 'box', g => {
      K.cyl(g, 0, 0, 92.5, 24, 31, 'alu', { hole: 84 });
      K.cyl(g, 0, 0, 93.5, 31, 126, 'alu', { hole: 89 });
      for (const th of [-.38, .95]) {   // chrome cable glands
        const u = [Math.cos(th), 0, Math.sin(th)], base = [0, 76, 0];
        K.axial(g, base, u, 15, 92, 101, 'nickel');
        K.axial(g, base, u, 12, 101, 110, 'nickel');
        K.axial(g, base, u, 8, 110, 111.5, 'rubber', '#151517');
      }
      const ue = [Math.cos(.3), 0, Math.sin(.3)];   // M12 earth bolt
      K.axial(g, [0, 44, 0], ue, 8.5, 93, 96, 'steel'); K.axial(g, [0, 44, 0], ue, 7.5, 96, 103, 'steel');
    });
    add(L.lid, 'lid', g => {
      K.cyl(g, 0, 0, 96, 126, 132, 'alu');
      K.cyl(g, 0, 0, 88, 132, 135, 'alu', { rimW: .4 });
      K.flatText(g, 'SHANCHENG', 30, 135, 30, 9, 'rgba(40,50,35,.25)', 700);
      K.cyl(g, 0, 0, 12, 135, 137, 'rubber', { noRim: true });       // handle gasket
      K.cyl(g, 0, 0, 10, 137, 150, 'steel');                          // locking handle
    });
  }

  /* motion: vertical lifts (mm) and scroll windows */
  const MOV = {
    lid: [200, .04, .28], box: [130, .10, .36], nuts: [40, .26, .50],
    oring: [-50, .42, .64], flange: [-110, .46, .70], board: [0, 0, 1],
  };
  const lift = (type, p) => MOV[type][0] * win(p, MOV[type][1], MOV[type][2]);
  const CAM = { static: [1, 0, 0, 1, 0, 0], desk: [1.2, -8, 52, .58, -6, 49], mob: [.95, -9, 48, .55, -8, 58] }[mode];
  const cam = p => { const k = win(p, .02, .40); return [0, 1, 2].map(i => CAM[i] + (CAM[i + 3] - CAM[i]) * k); };
  if (mode === 'desk') svg.setAttribute('viewBox', '-360 -165 720 330');
  if (mode === 'mob') svg.setAttribute('viewBox', '-118 -165 236 330');

  const gl = [Math.cos(-.38) * 108, 76, Math.sin(-.38) * 108];
  const sr = studs.find(s => s[2] < 5 && s[0] - s[1] > 50) || studs[studs.length - 1];
  const nl = studs.find(s => s[2] < 5 && s[1] - s[0] > 50) || studs[0];
  const DATA = full ? [
    { type: 'lid', a: [-96 * .7071, 129, 96 * .7071], side: -1, at: .30, t1: 'Box cover + locking handle', t2: 'Pale grey-green · gasket-sealed', m: 'Gasket-sealed' },
    { type: 'box', a: gl, side: 1, at: .38, t1: 'Box body', t2: 'ø187 × 102 mm · chrome glands · M12 earth bolt', m: 'ø187, glands, M12 earth' },
    { type: 'nuts', a: [nl[0], 51.5, nl[1]], side: -1, at: .50, t1: 'Terminal nuts', t2: 'Brass · lock-tight', m: 'Brass, lock-tight' },
    { type: 'board', a: [sr[0], 58, sr[1]], side: 1, at: .52, t1: 'Brass terminals', t2: 'Cast into the epoxy · never loosen' },
    { type: 'board', a: [-85 * .7071, 14, 85 * .7071], side: -1, at: .70, t1: 'Epoxy terminal plate', t2: 'Black epoxy · 5 kV / 1 min · > 1000 MΩ', m: '5 kV, > 1000 MΩ' },
    { type: 'oring', a: [-63 * .7071, 1.5, 63 * .7071], side: -1, at: .66, t1: 'O-ring ø126 / ø114', t2: 'Oil-tight at 0.2 MPa, 100 °C', m: '0.2 MPa at 100 °C' },
    { type: 'flange', a: [92.5 * .7071, -7, -92.5 * .7071], side: 1, at: .72, t1: 'CT turret (customer-supplied)', t2: '8 × M8×45 bolts on ø145', m: 'Customer-supplied' },
  ] : [];
  const anchorAt = (d, p) => { const [s, tx, ty] = cam(p); const [x, y] = P(d.a[0], d.a[1] + lift(d.type, p), d.a[2]); return [x * s + tx, y * s + ty]; };
  const lbls = DATA.map((d, n) => {
    const g = el('g', { class: 'lbl', opacity: 0 }, svg), r = { d, g, n };
    if (mode === 'desk') { r.line = el('line', {}, g); r.dot = el('circle', { r: 1.5 }, g); r.y = anchorAt(d, 1)[1]; }
    else { r.badge = el('circle', { r: 6.2, class: 'badge' }, g); r.num = el('text', { class: 'num', 'text-anchor': 'middle' }, g); r.num.textContent = n + 1; }
    return r;
  });
  if (mode === 'desk') for (const side of [-1, 1]) {
    const col = lbls.filter(r => r.d.side === side).sort((a, b) => a.y - b.y);
    col.forEach((r, k) => { if (k) r.y = Math.max(r.y, col[k - 1].y + 36); });
    col.forEach(r => {
      const tx = side * 168, an = side < 0 ? 'end' : 'start';
      el('text', { class: 't1', x: tx, y: r.y + 3, 'text-anchor': an }, r.g).textContent = r.d.t1;
      el('text', { class: 't2', x: tx, y: r.y + 14, 'text-anchor': an }, r.g).textContent = r.d.t2;
      r.x0 = side * 162;
    });
  }
  if (o.list) o.list.innerHTML = DATA.map((d, n) => `<li style="opacity:.25"><i>${n + 1}</i><div>${d.t1}<span>${d.m || d.t2}</span></div></li>`).join('');

  function render(p) {
    const [s, tx, ty] = cam(p);
    root.setAttribute('transform', `translate(${tx.toFixed(2)},${ty.toFixed(2)}) scale(${s.toFixed(4)})`);
    for (const { g, type } of parts) g.setAttribute('transform', `translate(0,${(-lift(type, p)).toFixed(2)})`);
    tipsG.style.display = lift('nuts', p) > 9 ? 'none' : '';
    for (const r of lbls) {
      const op = clamp((p - r.d.at + .03) / .07);
      r.g.setAttribute('opacity', op.toFixed(3));
      if (o.list) o.list.children[r.n].style.opacity = Math.max(.25, op).toFixed(2);
      const [x, y] = anchorAt(r.d, p);
      if (r.line) {
        r.line.setAttribute('x1', r.x0); r.line.setAttribute('y1', r.y); r.line.setAttribute('x2', x); r.line.setAttribute('y2', y);
        r.dot.setAttribute('cx', x); r.dot.setAttribute('cy', y);
      } else {
        r.badge.setAttribute('cx', x); r.badge.setAttribute('cy', y);
        r.num.setAttribute('x', x); r.num.setAttribute('y', y + 2.4);
      }
    }
  }
  render(0);
  return render;
}

/* ================= wire up ================= */
const exSvg = document.getElementById('explodeSvg'), sec = document.getElementById('explode'), bar = document.getElementById('bar');
const mq = matchMedia('(max-width:734px)');
let explodeRender, cur = 0, target = 0, raf = 0, last = 0, secTop = 0, secRun = 1;
const EXPLODE_HOLD = .85;
function setup() {
  const mob = mq.matches, seq = !!(window.EXPLODE_SEQ && EXPLODE_SEQ.frames);
  document.querySelector('.stage').classList.toggle('seq', seq);
  if (!seq) { document.getElementById('xposter').style.display = 'none'; seqGen++; }
  if (!seq && !EXPLODE.layers.length) { exSvg.style.display = 'block'; document.getElementById('xv').style.display = 'none'; }
  explodeRender = window.EXPLODE_SEQ && EXPLODE_SEQ.frames ? buildSeq(mob ? 'mob' : 'desk')
    : EXPLODE.layers.length ? buildLayers(mob ? 'mob' : 'desk')
    : build(exSvg, { n: 14, mode: mob ? 'mob' : 'desk', list: mob ? document.getElementById('partList') : null });
  explodeRender(cur);
}
setup();
mq.addEventListener('change', setup);
const setBar = v => { bar.style.transform = `scaleX(${v.toFixed(4)})`; };
/* scroll → progress is eased with a frame-rate independent lerp (same feel at 60, 120 Hz or when frames drop) */
function tick(t) {
  const dt = last ? Math.min(64, t - last) : 16.7; last = t;
  cur += (target - cur) * (1 - Math.pow(1 - .2, dt / 16.7));
  if (Math.abs(target - cur) < .0004) cur = target;
  explodeRender(cur); setBar(cur);
  raf = cur !== target ? requestAnimationFrame(tick) : (last = 0);
}
/* section geometry is measured on load/resize only, so the scroll handler never reads layout */
function measure() { secTop = sec.getBoundingClientRect().top + scrollY; secRun = Math.max(1, sec.offsetHeight - innerHeight); }
function onScroll() {
  target = clamp((scrollY - secTop) / secRun / EXPLODE_HOLD);   // fully exploded at 85 % of the scroll, then a short hold
  if (!raf) raf = requestAnimationFrame(tick);
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { measure(); onScroll(); });
addEventListener('load', () => { measure(); onScroll(); });
new ResizeObserver(() => { measure(); onScroll(); }).observe(document.body);
measure(); onScroll();
window.__settle = () => { measure(); onScroll(); cur = target; explodeRender(cur); setBar(cur); };
window.__setup = setup;
