/*
 * Scene looks and plain looks for the MIDI engine.
 *
 * Scenes put something alive on top of the keyboard: avatars and cats that walk and leap between the keys,
 * a ball that bounces from note to note, a harp whose strings ring, a music-box comb. Every actor position is a
 * pure function of (T, the note list), so live playback, scrubbing and the offline render draw identical frames.
 * The plain looks (sketchbook, dot matrix, piano roll, Swiss print, risograph, record player) avoid glow entirely.
 */
(function (R) {
  'use strict';
  const U = R.util;
  const { TAU, clamp, lerp, rgbOf, css, mixC, WHITE, BLACK, stopAt, rrx, hash, lowerBound, staticLayer } = U;
  const { NOTE, FX, BG, SKIN, ACT, H } = R.MIDI_INTERNAL;
  const { vgrad, glowAt, vignette, orientOf, layoutFor } = H;
  const FONTS = R.FONTS, paintLogo = R.paintLogo;
  const pk = (p) => p.id + p.bg.join() + p.stops.join();
  /* near-neutral stock: only a whisper of the palette so Swiss and riso paper stay clean */
  const stock = (p, k) => css(mixC(rgbOf('#f5f4ef'), rgbOf(p.stops[1]), k), 1);
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const midiLook = (id, name, o) => R.registerLook(Object.assign({ id, name, kind: 'midi', bands: 40, keys: 'piano', skin: 'ivory', fx: 'sparks', font: 'sans' }, o));

  /* ================================================================ key skins */

  SKIN.sketch = (p) => ({ w0: null, b0: css(rgbOf(p.ink), 0.82), base: p.paper, line: css(rgbOf(p.ink), 0.9), label: css(rgbOf(p.ink), 0.6), outline: true, solidBlack: true });
  SKIN.flat = () => ({ w0: '#e9e9ee', w1: '#d3d3da', b0: '#2b2c31', b1: '#1b1c20', base: '#111215', edge: 'rgba(0,0,0,.35)' });
  SKIN.swiss = (p) => ({ w0: null, b0: p.ink, base: stock(p, 0.03), line: p.ink, label: css(rgbOf(p.ink), 0.7), outline: true, solidBlack: true, thin: true });

  /* ===================================================================== fx */

  FX.puff = function (F, h) {
    const { ctx, sc } = F, k = h.age / h.life;
    const ink = F.look.light ? rgbOf(F.pal.ink) : WHITE;
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * h.w * (0.5 + k * 1.2), r = (3 + 8 * k) * sc * (0.8 + 0.4 * h.vel);
      ctx.fillStyle = css(ink, (1 - k) * 0.22);
      ctx.beginPath(); ctx.arc(h.x + dx, h.y - 3 * sc - k * 14 * sc, r, 0, TAU); ctx.fill();
    }
  };

  /* a string that rings: standing wave anchored at the bottom, decaying */
  FX.pluck = function (F, h) {
    const { ctx, sc } = F, k = h.age / h.life, len = F.hitY;
    const amp = h.w * 0.9 * (0.4 + 0.6 * h.vel) * Math.exp(-h.age * 5);
    if (amp < 0.15) return;
    const w1 = Math.cos(h.age * 55), steps = 22;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = css(mixC(h.c, WHITE, 0.45), (1 - k) * (pass ? 0.9 : 0.22));
      ctx.lineWidth = (pass ? 1.4 : 4.5) * sc;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps, y = h.y - u * len;
        const x = h.x + amp * (Math.sin(Math.PI * u) * w1 + 0.25 * Math.sin(2 * Math.PI * u) * Math.cos(h.age * 110));
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  };

  FX.doodle = function (F, h) {
    const { ctx, sc } = F, k = h.age / h.life;
    ctx.lineWidth = Math.max(1, 1.3 * sc); ctx.lineCap = 'round';
    ctx.strokeStyle = css(mixC(h.c, rgbOf(F.pal.ink), 0.35), (1 - k) * 0.9);
    for (let i = 0; i < 3; i++) {
      const x = h.x + (hash(h.seed + i) - 0.5) * h.w * 3 + Math.sin(h.age * 5 + i) * 3 * sc;
      const y = h.y - (8 + k * 70 * (0.6 + hash(h.seed + i * 3))) * sc, s = (3 + 3 * hash(h.seed + i * 7)) * sc;
      ctx.beginPath();
      if (i % 2 === 0) {
        ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.moveTo(x, y - s); ctx.lineTo(x, y + s);
        ctx.moveTo(x - s * 0.7, y - s * 0.7); ctx.lineTo(x + s * 0.7, y + s * 0.7);
        ctx.moveTo(x - s * 0.7, y + s * 0.7); ctx.lineTo(x + s * 0.7, y - s * 0.7);
      } else {
        ctx.ellipse(x, y, s * 0.6, s * 0.45, -0.4, 0, TAU);
        ctx.moveTo(x + s * 0.55, y - s * 0.2); ctx.lineTo(x + s * 0.55, y - s * 2.2);
        ctx.quadraticCurveTo(x + s * 1.6, y - s * 1.6, x + s * 1.2, y - s * 0.8);
      }
      ctx.stroke();
    }
  };

  /* ============================================================ note shapes */

  /* graphite outline (double stroke, overshooting corners) over colour-pencil hatching */
  NOTE.sketch = function (F, n, r, c, st) {
    const { ctx, sc, pal } = F, { x, y, w, h } = r;
    const seed = n.t0 * 29 + n.pitch;
    let k = 0;
    const j = (m) => (hash(seed + (k++) * 1.37 + (m || 0)) - 0.5) * 2.2 * sc;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.strokeStyle = css(c, st.active ? 0.85 : 0.6);
    ctx.lineWidth = Math.max(1, 1.3 * sc);
    const gap = (st.active ? 4.2 : 6.2) * sc;
    ctx.beginPath();
    for (let yy = y - w; yy < y + h; yy += gap) { ctx.moveTo(x - 1, yy + w + 1 + j() * 0.3); ctx.lineTo(x + w + 1, yy + j() * 0.3); }
    if (st.active) for (let yy = y - w; yy < y + h; yy += gap * 1.6) { ctx.moveTo(x + w + 1, yy + w + 1); ctx.lineTo(x - 1, yy); }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = css(rgbOf(pal.ink), 0.82);
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.lineWidth = Math.max(1, (pass ? 1 : 1.5) * sc);
      ctx.beginPath();
      const ov = 3 * sc;
      const seg = (x0, y0, x1, y1) => {
        ctx.moveTo(x0 + j(), y0 + j());
        ctx.quadraticCurveTo((x0 + x1) / 2 + j() * 1.4, (y0 + y1) / 2 + j() * 1.4, x1 + j(), y1 + j());
      };
      seg(x - ov, y, x + w + ov, y); seg(x + w, y - ov, x + w, y + h + ov);
      seg(x + w + ov, y + h, x - ov, y + h); seg(x, y + h + ov, x, y - ov);
      ctx.stroke();
    }
  };

  /* round LEDs on the fixed panel grid; a note lights the cells it covers */
  NOTE.led = function (F, n, r, c, st) {
    const { ctx } = F, cell = F.lay.ww, hitY = F.hitY, cx = r.x + r.w / 2;
    const j0 = Math.max(0, Math.ceil((hitY - (r.y + r.h)) / cell - 0.5));
    const j1 = Math.max(j0, Math.floor((hitY - r.y) / cell - 0.5));
    const rad = Math.max(1.5, cell * 0.36), last = Math.min(j1, j0 + 70);
    ctx.fillStyle = css(c, 0.62);
    ctx.beginPath();
    for (let j = j0 + 1; j <= last; j++) { const yy = hitY - (j + 0.5) * cell; ctx.moveTo(cx + rad, yy); ctx.arc(cx, yy, rad, 0, TAU); }
    ctx.fill();
    const yh = hitY - (j0 + 0.5) * cell;
    ctx.fillStyle = css(mixC(c, WHITE, st.active ? 0.55 : 0.3), 1);
    ctx.beginPath(); ctx.arc(cx, yh, rad, 0, TAU); ctx.fill();
  };

  NOTE.flat = function (F, n, r, c, st) {
    const { ctx, sc } = F;
    const col = st.active ? mixC(c, WHITE, 0.22) : c;
    rrx(ctx, r.x, r.y, r.w, r.h, 2 * sc, 2 * sc);
    ctx.fillStyle = css(col, st.active ? 1 : 0.92); ctx.fill();
    ctx.strokeStyle = css(mixC(c, BLACK, 0.5), 0.9); ctx.lineWidth = Math.max(1, sc); ctx.stroke();
    if (r.h > 6 * sc) { ctx.fillStyle = css(WHITE, 0.2); ctx.fillRect(r.x + 1, r.y + 1, Math.min(3 * sc, r.w * 0.2), r.h - 2); }
  };

  /* solid ink bar; the playing note turns to the accent colour */
  NOTE.ink = function (F, n, r, c, st) {
    const { ctx, sc, pal } = F;
    ctx.fillStyle = css(rgbOf(st.active ? pal.stops[1] : pal.ink), 1);
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = stock(pal, 0.03);
    ctx.fillRect(r.x, r.y + r.h - 3 * sc, r.w, Math.max(1, 1.1 * sc));
  };

  NOTE.pill = function (F, n, r, c, st) {
    const { ctx, sc } = F;
    rrx(ctx, r.x, r.y, r.w, r.h, r.w / 2, r.w / 2);
    ctx.fillStyle = css(st.active ? mixC(c, WHITE, 0.18) : c, 0.95); ctx.fill();
    ctx.strokeStyle = css(mixC(c, BLACK, 0.4), 0.55); ctx.lineWidth = Math.max(1, sc); ctx.stroke();
    if (r.h > r.w) { ctx.fillStyle = css(WHITE, 0.3); ctx.fillRect(r.x + r.w * 0.22, r.y + r.w * 0.4, Math.max(1, r.w * 0.12), Math.max(0, r.h - r.w * 0.8)); }
  };

  /* toy brick with a stud on top */
  NOTE.brick = function (F, n, r, c, st) {
    const { ctx, sc } = F, { x, y, w, h } = r, cx = x + w / 2;
    const col = st.active ? mixC(c, WHITE, 0.15) : c;
    const sw = Math.max(3, w * 0.58), sh = Math.max(2, w * 0.22);
    ctx.fillStyle = css(mixC(col, BLACK, 0.12), 1);
    rrx(ctx, cx - sw / 2, y - sh * 0.9, sw, sh * 1.8, sh * 0.8, sh * 0.8); ctx.fill();
    rrx(ctx, x, y, w, h, 3 * sc, 3 * sc);
    ctx.fillStyle = css(col, 1); ctx.fill();
    ctx.strokeStyle = css(mixC(c, BLACK, 0.55), 0.8); ctx.lineWidth = Math.max(1, sc); ctx.stroke();
    ctx.fillStyle = css(WHITE, 0.4); ctx.fillRect(x + 2 * sc, y + 1.5 * sc, Math.max(0, w - 4 * sc), Math.max(1, 2 * sc));
    ctx.fillStyle = css(BLACK, 0.16); ctx.fillRect(x + 1, y + h - 3 * sc, Math.max(0, w - 2), 3 * sc - 1);
  };

  NOTE.pin = function (F, n, r, c, st) {
    const { ctx, sc } = F, rad = Math.max(2.5 * sc, Math.min(r.w * 0.42, 8 * sc));
    const cx = r.x + r.w / 2, cy = r.y + r.h - rad;
    if (r.h > rad * 2.4) {
      ctx.strokeStyle = css(mixC(c, BLACK, 0.2), 0.5); ctx.lineWidth = Math.max(1.2, 2 * sc);
      ctx.beginPath(); ctx.moveTo(cx, r.y); ctx.lineTo(cx, cy - rad); ctx.stroke();
    }
    const g = ctx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.35, rad * 0.1, cx, cy, rad);
    g.addColorStop(0, css(mixC(c, WHITE, st.active ? 0.95 : 0.8), 1)); g.addColorStop(1, css(mixC(c, BLACK, 0.25), 1));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.fill();
    ctx.strokeStyle = css(BLACK, 0.35); ctx.lineWidth = Math.max(1, sc); ctx.stroke();
  };

  NOTE.bead = function (F, n, r, c, st) {
    const { ctx, sc } = F, rad = Math.max(2.5 * sc, Math.min(r.w * 0.42, 9 * sc));
    const cx = r.x + r.w / 2, cy = r.y + r.h - rad;
    if (r.h > rad * 2) {
      ctx.strokeStyle = css(mixC(c, WHITE, 0.3), 0.5); ctx.lineWidth = Math.max(1, 1.6 * sc);
      ctx.beginPath(); ctx.moveTo(cx, r.y); ctx.lineTo(cx, cy); ctx.stroke();
    }
    const g = ctx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, rad * 0.1, cx, cy, rad);
    g.addColorStop(0, css(mixC(c, WHITE, 0.85), 1)); g.addColorStop(1, css(c, 1));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rad * (st.active ? 1.12 : 1), 0, TAU); ctx.fill();
  };

  /* risograph: halftone dots in one ink over a flat, slightly misregistered second ink (multiply overprint) */
  NOTE.halftone = function (F, n, r, c, st) {
    const { ctx, sc } = F, { x, y, w, h } = r;
    const jx = 1.8 * sc;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = css(mixC(c, WHITE, 0.55), 0.85);
    ctx.fillRect(x + jx, y - jx * 0.6, w, h);
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const cols = Math.max(1, Math.round(w / Math.max(5, 8 * sc))), cd = w / cols, rows = Math.min(80, Math.ceil(h / cd));
    ctx.beginPath();
    for (let j = 0; j < rows; j++) {
      const yy = y + h - (j + 0.5) * cd, rad = cd * (0.2 + 0.3 * (1 - j / Math.max(1, rows))) * (st.active ? 1.18 : 1);
      for (let i = 0; i < cols; i++) { const xx = x + (i + 0.5 + (j & 1 ? 0.5 : 0)) * cd; ctx.moveTo(xx + rad, yy); ctx.arc(xx, yy, rad, 0, TAU); }
    }
    ctx.fillStyle = css(mixC(c, BLACK, 0.08), 0.95); ctx.fill();
    ctx.restore();
  };

  /* ============================================================ backgrounds */

  BG.plain = function (F) {
    const { ctx, VW, VH, pal, sc } = F;
    vgrad(F, pal.bg[0], pal.bg[1]);
    staticLayer(ctx, 'bg-plain:' + pk(pal) + Math.round(sc * 10), VW, VH, (g, W, Hh) => {
      g.fillStyle = 'rgba(255,255,255,0.055)';
      const s = 32 * sc;
      for (let y = s / 2; y < Hh; y += s) for (let x = s / 2; x < W; x += s) { g.beginPath(); g.arc(x, y, Math.max(1, sc * 1.1), 0, TAU); g.fill(); }
    });
  };

  BG.studio = function (F) {
    const { VW, VH, pal } = F;
    vgrad(F, css(mixC(rgbOf(pal.bg[0]), rgbOf(pal.bg[1]), 0.5), 1), pal.bg[1]);
    glowAt(F, VW / 2, VH * 0.5, Math.max(VW, VH) * 0.7, rgbOf(pal.stops[2]), 0.06);
  };

  BG.sketchbook = function (F) {
    const { ctx, VW, VH, pal, sc } = F;
    staticLayer(ctx, 'bg-sk:' + pk(pal) + (F.o.vertical ? 'v' : 'h') + Math.round(sc * 10), VW, VH, (g, W, Hh) => {
      g.fillStyle = pal.paper; g.fillRect(0, 0, W, Hh);
      const n = (W * Hh) / 900;
      for (let i = 0; i < n; i++) {
        g.fillStyle = hash(i * 1.3) > 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.35)';
        g.fillRect(hash(i) * W, hash(i + 0.5) * Hh, 1 + hash(i + 2) * 1.5, 1 + hash(i + 3) * 1.5);
      }
      const cell = Math.max(16, 24 * sc);
      g.lineWidth = 1;
      for (let x = 0, i = 0; x < W; x += cell, i++) { g.strokeStyle = i % 4 ? 'rgba(90,110,140,0.14)' : 'rgba(90,110,140,0.26)'; g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, Hh); g.stroke(); }
      for (let y = 0, i = 0; y < Hh; y += cell, i++) { g.strokeStyle = i % 4 ? 'rgba(90,110,140,0.14)' : 'rgba(90,110,140,0.26)'; g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
      // doodles in the margins
      g.strokeStyle = 'rgba(60,60,70,0.32)'; g.lineWidth = Math.max(1, 1.2 * sc); g.lineCap = 'round';
      for (let i = 0; i < 10; i++) {
        const side = i % 2, x = (side ? 0.93 : 0.025) * W + hash(i + 4) * 0.04 * W, y = (0.06 + 0.88 * hash(i + 9)) * Hh, s = (6 + 8 * hash(i + 15)) * sc;
        g.beginPath();
        if (i % 3 === 0) { g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); g.moveTo(x - s * 0.7, y - s * 0.7); g.lineTo(x + s * 0.7, y + s * 0.7); g.moveTo(x - s * 0.7, y + s * 0.7); g.lineTo(x + s * 0.7, y - s * 0.7); }
        else if (i % 3 === 1) { g.moveTo(x - s, y); g.quadraticCurveTo(x - s * 0.4, y - s, x, y); g.quadraticCurveTo(x + s * 0.4, y + s, x + s, y); }
        else g.arc(x, y, s * 0.7, 0, TAU * 0.85);
        g.stroke();
      }
      vignette(g, W, Hh, 0.08);
    });
  };

  /* panel of unlit LEDs on the same grid the notes light */
  BG.dots = function (F) {
    const { ctx, VW, VH, pal, sc, lay, hitY } = F;
    ctx.fillStyle = css(mixC(rgbOf(pal.bg[0]), BLACK, 0.35), 1);
    ctx.fillRect(0, 0, VW, VH);
    const cell = lay.ww;
    staticLayer(ctx, 'bg-dots:' + pk(pal) + Math.round(VW) + ':' + Math.round(cell * 10) + ':' + Math.round(hitY), VW, VH, (g) => {
      g.fillStyle = 'rgba(255,255,255,0.07)';
      const rad = Math.max(1.4, cell * 0.3);
      g.beginPath();
      for (let p = lay.lo; p <= lay.hi; p++) {
        const k = lay.keys[p], cx = k.x + k.w / 2;
        for (let yy = hitY - cell / 2; yy > -cell; yy -= cell) { g.moveTo(cx + rad, yy); g.arc(cx, yy, rad, 0, TAU); }
      }
      g.fill();
      void sc;
    });
  };

  /* DAW-style grid: black-key rows shaded, octave lines */
  BG.daw = function (F) {
    const { ctx, VW, VH, pal, lay, hitY, sc } = F;
    staticLayer(ctx, 'bg-daw:' + pk(pal) + Math.round(VW) + ':' + Math.round(hitY) + ':' + lay.key, VW, VH, (g, W, Hh) => {
      g.fillStyle = css(mixC(rgbOf(pal.bg[0]), rgbOf(pal.bg[1]), 0.4), 1); g.fillRect(0, 0, W, Hh);
      for (let p = lay.lo; p <= lay.hi; p++) {
        const k = lay.keys[p];
        if (k.black) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(k.x, 0, k.w, hitY); }
        else { g.fillStyle = 'rgba(255,255,255,0.035)'; g.fillRect(k.x, 0, 1, hitY); }
        if (p % 12 === 0) { g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(k.x, 0, Math.max(1, sc), hitY); }
      }
    });
  };

  BG.plainpaper = function (F) {
    const { ctx, VW, VH, pal } = F;
    staticLayer(ctx, 'bg-pp:' + pk(pal), VW, VH, (g, W, Hh) => { g.fillStyle = stock(pal, 0.03); g.fillRect(0, 0, W, Hh); vignette(g, W, Hh, 0.05); });
  };

  /* risograph stock: grain and registration marks */
  BG.riso = function (F) {
    const { ctx, VW, VH, pal, sc } = F;
    staticLayer(ctx, 'bg-riso:' + pk(pal) + Math.round(sc * 10), VW, VH, (g, W, Hh) => {
      g.fillStyle = stock(pal, 0.07); g.fillRect(0, 0, W, Hh);
      const n = (W * Hh) / 500;
      for (let i = 0; i < n; i++) {
        g.fillStyle = hash(i * 2.1) > 0.45 ? 'rgba(60,40,30,0.06)' : 'rgba(255,255,255,0.3)';
        g.fillRect(hash(i + 7) * W, hash(i + 8) * Hh, 1 + hash(i + 2) * 1.2, 1 + hash(i + 3) * 1.2);
      }
      g.strokeStyle = 'rgba(30,30,40,0.5)'; g.lineWidth = Math.max(1, sc);
      for (const [x, y] of [[0.035, 0.05], [0.965, 0.05], [0.035, 0.95], [0.965, 0.95]]) {
        const cx = x * W, cy = y * Hh, s = 8 * sc;
        g.beginPath(); g.arc(cx, cy, s * 0.6, 0, TAU); g.moveTo(cx - s, cy); g.lineTo(cx + s, cy); g.moveTo(cx, cy - s); g.lineTo(cx, cy + s); g.stroke();
      }
      vignette(g, W, Hh, 0.1);
    });
  };

  BG.toybox = function (F) {
    const { ctx, VW, VH, pal, t, sc } = F;
    vgrad(F, css(mixC(WHITE, rgbOf(pal.stops[1]), 0.24), 1), css(mixC(WHITE, rgbOf(pal.stops[0]), 0.3), 1));
    for (let i = 0; i < 5; i++) {
      const x = (((hash(i) * 1.4 + t * (0.004 + 0.003 * hash(i + 4))) % 1.3) - 0.15) * VW;
      const y = VH * (0.08 + 0.5 * hash(i + 9)), w = (90 + 120 * hash(i + 2)) * sc, h = w * 0.3;
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      rrx(ctx, x, y, w, h, h * 0.35, h * 0.35); ctx.fill();
      rrx(ctx, x + w * 0.2, y - h * 0.5, w * 0.5, h * 0.8, h * 0.3, h * 0.3); ctx.fill();
    }
  };

  BG.parlor = function (F) {
    const { ctx, VW, VH, pal, sc } = F;
    staticLayer(ctx, 'bg-parlor:' + pk(pal) + (F.o.vertical ? 'v' : 'h') + Math.round(sc * 10), VW, VH, (g, W, Hh) => {
      g.fillStyle = pal.paper; g.fillRect(0, 0, W, Hh);
      const sw = Math.max(26 * sc, W / 24);
      for (let x = 0; x < W; x += sw * 2) { g.fillStyle = css(rgbOf(pal.paperDeep), 0.5); g.fillRect(x, 0, sw, Hh); }
      g.lineWidth = Math.max(2, 5 * sc);
      for (const [x, y, w, h, c] of [[0.1, 0.12, 0.13, 0.2, 0], [0.8, 0.08, 0.1, 0.16, 2], [0.62, 0.22, 0.07, 0.11, 1]]) {
        g.fillStyle = css(rgbOf(pal.stops[c]), 0.28); g.fillRect(x * W, y * Hh, w * W, h * Hh);
        g.strokeStyle = 'rgba(90,58,34,0.6)'; g.strokeRect(x * W, y * Hh, w * W, h * Hh);
      }
      vignette(g, W, Hh, 0.16);
    });
  };

  BG.harp = function (F) {
    const { ctx, VW, pal, sc, lay, hitY } = F;
    vgrad(F, pal.bg[0], pal.bg[1]);
    glowAt(F, VW / 2, 0, hitY * 0.95, rgbOf(pal.stops[1]), 0.08);
    ctx.lineWidth = Math.max(1, 1.1 * sc);
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = css(rgbOf(pal.stops[pass ? 1 : 0]), pass ? 0.5 : 0.2);
      ctx.beginPath();
      for (let p = lay.lo; p <= lay.hi; p++) {
        if ((p % 12 === 0) !== (pass === 1)) continue;
        const k = lay.keys[p], x = k.x + k.w / 2;
        ctx.moveTo(x, 0); ctx.lineTo(x, hitY);
      }
      ctx.stroke();
    }
  };

  BG.woodbox = function (F) {
    const { ctx, VW, VH, pal, sc } = F;
    staticLayer(ctx, 'bg-wood:' + pk(pal) + (F.o.vertical ? 'v' : 'h') + Math.round(sc * 10), VW, VH, (g, W, Hh) => {
      const gr = g.createLinearGradient(0, 0, 0, Hh);
      gr.addColorStop(0, css(mixC(rgbOf(pal.bg[1]), WHITE, 0.06), 1)); gr.addColorStop(1, pal.bg[0]);
      g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
      g.lineWidth = 1;
      for (let i = 0; i < W / 3; i++) {
        const x = hash(i) * W, w = 0.6 + 2.2 * hash(i + 3);
        g.strokeStyle = hash(i + 5) > 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,230,190,0.05)';
        g.beginPath(); g.moveTo(x, 0);
        for (let y = 0; y <= Hh; y += Hh / 6) g.lineTo(x + Math.sin(y * 0.01 + i) * w * 2, y);
        g.stroke();
      }
      for (const [x, y] of [[14, 14], [W - 14, 14], [14, Hh - 14], [W - 14, Hh - 14]]) {
        const s = 6 * sc, gg = g.createRadialGradient(x - s * 0.3, y - s * 0.3, 0, x, y, s);
        gg.addColorStop(0, css(mixC(rgbOf(pal.stops[0]), WHITE, 0.5), 1)); gg.addColorStop(1, css(rgbOf(pal.stops[2]), 1));
        g.fillStyle = gg; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
      }
      vignette(g, W, Hh, 0.3);
    });
  };

  /* ================================================================ actors */

  /* chord-merged note lists: one for the ball, three register bands for the walkers */
  /* the name of the MIDI track a note group came from, when the file has one */
  function trackName(m, ci) {
    const n = m.notes.find((x) => !x.drum && x.ci === ci);
    if (!n || !m.tracks) return '';
    const t = m.tracks.find((x) => x.index === n.track) || (m.tracks.some((x) => x.index != null) ? null : m.tracks[n.track]);
    return t && t.name ? String(t.name).slice(0, 14) : '';
  }

  /* characters follow the register (low / middle / high) or the MIDI tracks; 'auto' picks tracks when the file has several */
  function bandLists(F) {
    const m = F.midi, S = F.S;
    const mode = S.actors === 'register' ? 'register' : S.actors === 'track' || m.groups >= 2 ? 'track' : 'register';
    const key = (S.drums ? 1 : 0) + ':' + m.notes.length + ':' + mode;
    if (m._scn && m._scn.key === key) return m._scn;
    const ps = [];
    for (const n of m.notes) if (!(n.drum && !S.drums)) ps.push(n.pitch);
    ps.sort((a, b) => a - b);
    const q1 = ps.length ? ps[Math.floor(ps.length / 3)] : 60, q2 = ps.length ? ps[Math.floor((ps.length * 2) / 3)] : 72;
    let ids = null;
    if (mode === 'track') {
      const cnt = new Map();
      for (const n of m.notes) if (!n.drum) cnt.set(n.ci, (cnt.get(n.ci) || 0) + 1);
      ids = [...cnt.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 3).map((e) => e[0]).sort((a, b) => a - b);
    }
    const bands = [[], [], []], lastB = [null, null, null], all = [];
    let lastA = null;
    for (const n of m.notes) {
      if (n.drum && !S.drums) continue;
      let b;
      if (ids) { if (n.drum) continue; b = ids.indexOf(n.ci); }
      else b = n.pitch < q1 ? 0 : n.pitch < q2 ? 1 : 2;
      if (b < 0) { if (lastA && n.t0 - lastA.t < 0.045) { if (n.pitch > lastA.p) lastA.p = n.pitch; } else { lastA = { t: n.t0, t1: n.t1, p: n.pitch }; all.push(lastA); } continue; }
      const cur = lastB[b];
      if (cur && n.t0 - cur.t < 0.045) { if (n.pitch > cur.p) cur.p = n.pitch; }
      else { const e = { t: n.t0, t1: n.t1, p: n.pitch }; bands[b].push(e); lastB[b] = e; }
      if (lastA && n.t0 - lastA.t < 0.045) { if (n.pitch > lastA.p) lastA.p = n.pitch; }
      else { lastA = { t: n.t0, t1: n.t1, p: n.pitch }; all.push(lastA); }
    }
    return (m._scn = { key, bands, all, ids, names: ids ? ids.map((c) => trackName(m, c)) : null });
  }

  const keyX = (lay, e, dflt) => { const k = lay.keys[e.p]; return k ? k.x + k.w / 2 : dflt; };

  /* where a walker is at time T: stands on a key, then leaps or walks to the next one, landing exactly on its onset */
  function walkState(list, T, lay, defX, spd, Hc, arcK) {
    const out = { x: defX, h: 0, walk: false, ph: 0, jump: 0, face: 1, sq: 0, moving: false };
    if (!list.length) return out;
    const i = lowerBound(list, T + 1e-6, (e) => e.t) - 1;
    const a = i >= 0 ? list[i] : null, b = list[i + 1] || null;
    const from = a ? keyX(lay, a, defX) : defX, aT = a ? a.t : -1e9;
    out.x = from;
    if (a) {
      out.sq = Math.exp(-(T - a.t) / 0.07);
      const prev = list[i - 1];
      out.face = prev ? Math.sign(from - keyX(lay, prev, defX)) || 1 : from >= defX ? 1 : -1;
    }
    if (b) {
      const bx = keyX(lay, b, defX), dx = bx - from, dist = Math.abs(dx);
      const D = clamp(dist / spd, 0.14, 0.9);
      const depart = Math.min(Math.max(b.t - D, aT + 0.08), b.t - Math.min(0.06, (b.t - aT) * 0.5));
      if (T >= depart) {
        const Dp = Math.max(0.02, b.t - depart), p = clamp((T - depart) / Dp, 0, 1), v = dist / Dp;
        out.jump = clamp((v - spd * 0.9) / (spd * 0.9), 0, 1);
        out.x = from + dx * (out.jump > 0.5 ? p : p * p * (3 - 2 * p));
        out.face = Math.sign(dx) || out.face;
        out.moving = true; out.sq = 0;
        out.walk = out.jump < 0.5 && dist > 2;
        out.ph = (dist * p) / (Hc * 0.6);
        out.h = Math.sin(Math.PI * p) * clamp(dist * 0.32, Hc * 0.22, Hc * arcK) * out.jump + Math.abs(Math.sin(out.ph * Math.PI)) * 0.05 * Hc * (1 - out.jump) * (out.walk ? 1 : 0);
      }
    }
    return out;
  }

  /* a toy avatar: blocky head, torso, arms, legs; origin at the feet */
  function drawBlocky(F, u, col, st, i, T) {
    const { ctx, sc } = F;
    const skin = css(mixC(col, WHITE, 0.55), 1), pants = css(mixC(col, BLACK, 0.5), 1), shirt = css(col, 1), dark = css(mixC(col, BLACK, 0.62), 1);
    const lw = Math.max(1, sc * 1.1);
    ctx.lineWidth = lw; ctx.strokeStyle = css(mixC(col, BLACK, 0.72), 0.95); ctx.lineJoin = 'round';
    const sw = st.walk ? Math.sin(st.ph * TAU) : 0, jump = st.jump;
    const box = (x, y, w, h, fill, r) => { rrx(ctx, x, y, w, h, r, r); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
    for (const s of [-1, 1]) {
      const lift = jump > 0.3 ? 0.8 * u : Math.max(0, s * sw) * 0.9 * u;
      box(s * u - 0.95 * u + s * jump * 0.4 * u, -3 * u, 1.9 * u, 3 * u - lift, pants, 0.25 * u);
    }
    box(-2 * u, -7 * u, 4 * u, 4 * u, shirt, 0.3 * u);
    ctx.fillStyle = css(WHITE, 0.25); ctx.fillRect(-2 * u + lw, -5.4 * u, 4 * u - 2 * lw, 0.7 * u);
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(s * 2.55 * u, -6.8 * u);
      ctx.rotate(-s * (0.12 + 2.1 * jump) + (st.walk ? s * sw * 0.55 : Math.sin(T * 2 + i + s) * 0.06));
      box(-0.55 * u, 0, 1.1 * u, 3.4 * u, skin, 0.25 * u);
      ctx.restore();
    }
    box(-1.6 * u, -10.1 * u, 3.2 * u, 3 * u, skin, 0.5 * u);
    if (i === 0) box(-1.7 * u, -10.5 * u, 3.4 * u, 1.1 * u, dark, 0.3 * u);
    else if (i === 1) { box(-0.25 * u, -11.5 * u, 0.5 * u, 1.3 * u, dark, 0.1 * u); box(-0.55 * u, -12.2 * u, 1.1 * u, 0.8 * u, shirt, 0.3 * u); }
    else box(-1.65 * u, -10.4 * u, 3.3 * u, 0.95 * u, dark, 0.25 * u);
    const blink = (T * 0.37 + i * 0.31) % 1 < 0.04;
    ctx.fillStyle = '#1b1b24'; ctx.strokeStyle = '#1b1b24';
    for (const s of [-1, 1]) {
      const ex = s * 0.7 * u + st.face * 0.22 * u;
      if (blink) { ctx.lineWidth = Math.max(1, 0.2 * u); ctx.beginPath(); ctx.moveTo(ex - 0.25 * u, -8.9 * u); ctx.lineTo(ex + 0.25 * u, -8.9 * u); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(ex, -8.9 * u, 0.28 * u, 0, TAU); ctx.fill(); }
    }
    ctx.lineWidth = Math.max(1, 0.2 * u);
    ctx.beginPath();
    if (jump > 0.4) { ctx.ellipse(st.face * 0.15 * u, -8 * u, 0.45 * u, 0.35 * u, 0, 0, TAU); ctx.fill(); }
    else { ctx.arc(st.face * 0.15 * u, -8.3 * u, 0.6 * u, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
  }

  /* a cat in profile facing +x; origin at the paws */
  function drawCat(F, v, col, st, i, T) {
    const { ctx, sc } = F;
    const body = css(col, 1), dark = css(mixC(col, BLACK, 0.4), 1), light = css(mixC(col, WHITE, 0.3), 1), edge = css(mixC(col, BLACK, 0.7), 0.9);
    const sw = st.walk ? Math.sin(st.ph * TAU) : 0, jump = st.jump;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const leg = (x, ph, fill) => {
      const lift = jump > 0.3 ? 0 : Math.max(0, ph) * 1.1 * v;
      const reach = jump > 0.3 ? (x > 0 ? 1.2 : -1.2) * v * jump : ph * 0.55 * v;
      ctx.strokeStyle = fill; ctx.lineWidth = 0.95 * v;
      ctx.beginPath(); ctx.moveTo(x * v, -2.7 * v); ctx.lineTo(x * v + reach, -lift - 0.2 * v); ctx.stroke();
    };
    leg(2.1, -sw, dark); leg(-2.2, sw, dark);
    // tail
    const tx = -5.2 * v + Math.sin(T * 3 + i) * 0.8 * v - jump * 1.4 * v, ty = -8.4 * v + Math.cos(T * 2.3 + i) * 0.4 * v;
    ctx.strokeStyle = body; ctx.lineWidth = 0.9 * v;
    ctx.beginPath(); ctx.moveTo(-3.2 * v, -4.1 * v); ctx.quadraticCurveTo(-5.6 * v, -4.2 * v, tx, ty); ctx.stroke();
    // body
    ctx.lineWidth = Math.max(1, sc);
    ctx.beginPath(); ctx.ellipse(0, -3.7 * v, 3.5 * v * (1 + 0.14 * jump), 1.75 * v, 0, 0, TAU);
    ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = edge; ctx.stroke();
    ctx.fillStyle = light; ctx.beginPath(); ctx.ellipse(0.4 * v, -3.0 * v, 2.2 * v, 0.7 * v, 0, 0, TAU); ctx.fill();
    if (i === 1) { ctx.strokeStyle = css(BLACK, 0.22); ctx.lineWidth = 0.5 * v; ctx.beginPath(); for (let s = -2; s <= 2; s++) { ctx.moveTo(s * 1.1 * v, -5.4 * v); ctx.lineTo(s * 1.1 * v + 0.2 * v, -4.0 * v); } ctx.stroke(); }
    leg(1.4, sw, body); leg(-1.5, -sw, body);
    // head
    ctx.fillStyle = body; ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1, sc);
    ctx.beginPath(); ctx.arc(4.4 * v, -5.0 * v, 1.55 * v, 0, TAU); ctx.fill(); ctx.stroke();
    for (const [a, b, c2, d] of [[3.4, 6.4, 3.6, 8.0], [4.6, 6.6, 5.4, 8.0]]) {
      ctx.beginPath(); ctx.moveTo(a * v, -b * v); ctx.lineTo((a + 0.3) * v, -d * v); ctx.lineTo((c2 + 1.0) * v, -(b + 0.1) * v); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    const blink = (T * 0.31 + i * 0.27) % 1 < 0.04;
    if (blink) { ctx.lineWidth = Math.max(1, 0.2 * v); ctx.beginPath(); ctx.moveTo(4.6 * v, -5.35 * v); ctx.lineTo(5.3 * v, -5.35 * v); ctx.stroke(); }
    else { ctx.fillStyle = '#d7e86a'; ctx.beginPath(); ctx.ellipse(5.0 * v, -5.35 * v, 0.42 * v, 0.34 * v, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#16151a'; ctx.fillRect(4.95 * v, -5.65 * v, 0.14 * v, 0.6 * v); }
    ctx.fillStyle = '#e58f9a'; ctx.beginPath(); ctx.moveTo(5.8 * v, -4.9 * v); ctx.lineTo(6.2 * v, -4.9 * v); ctx.lineTo(6.0 * v, -4.6 * v); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = css(WHITE, 0.55); ctx.lineWidth = Math.max(1, 0.12 * v);
    ctx.beginPath(); ctx.moveTo(5.7 * v, -4.7 * v); ctx.lineTo(7.1 * v, -5.0 * v); ctx.moveTo(5.7 * v, -4.5 * v); ctx.lineTo(7.0 * v, -4.4 * v); ctx.stroke();
  }

  function walkers(F, E, kind) {
    const { ctx, sc, VW, VH, pal, beat } = F, { lay, hitY, kbH, T } = E;
    const sc2 = bandLists(F), lists = sc2.bands;
    const blocks = kind === 'blocks';
    const Hc = clamp(VH * (blocks ? 0.17 : 0.135), 34 * sc, 110 * sc);
    const spd = VW * 0.32, standY = kbH > 0 ? hitY + Math.min(kbH * 0.1, 7 * sc) : hitY;
    const cols = blocks ? [0, 1, 2].map((i) => rgbOf(pal.colors[(sc2.ids ? sc2.ids[i] || 0 : i) % pal.colors.length])) : [rgbOf('#2a2630'), rgbOf('#e0883a'), rgbOf('#a9a9b5')];
    const pulse = beat && beat.pulse ? beat.pulse : 0;
    for (let i = 0; i < 3; i++) {
      if (!lists[i].length) continue;
      const st = walkState(lists[i], T, lay, VW * (0.2 + 0.3 * i), spd, Hc, blocks ? 1 : 0.8);
      const bob = st.moving ? 0 : pulse * 0.04 * Hc;
      const y = standY - st.h - bob;
      const sh = 1 - clamp(st.h / (Hc * 1.6), 0, 0.6);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(st.x, standY, Hc * (blocks ? 0.24 : 0.36) * sh, Hc * 0.05 * sh, 0, 0, TAU); ctx.fill();
      ctx.save();
      ctx.translate(st.x, y);
      ctx.scale(1 + 0.1 * st.sq, 1 - 0.16 * st.sq);
      if (blocks) drawBlocky(F, Hc / 10, cols[i], st, i, T);
      else { ctx.scale(st.face, 1); drawCat(F, (Hc * 1.25) / 10, cols[i], st, i, T); }
      ctx.restore();
      const nm = sc2.names && sc2.names[i];
      if (nm) H.vtext(F, nm, st.x, y - Hc * (blocks ? 1.28 : 1.0) - 6 * sc, '700 ' + Math.max(11, 14 * sc) + 'px ' + FONTS.sans, css(rgbOf(pal.ink), 0.85), 'center', 'alphabetic');
    }
  }
  ACT.blocks = (F, E) => walkers(F, E, 'blocks');
  ACT.cats = (F, E) => walkers(F, E, 'cats');

  /* a ball that lands exactly on each onset; faint dotted arcs preview the next bounces */
  ACT.ball = function (F, E) {
    const { ctx, sc, VW, pal } = F, { lay, hitY, kbH, T } = E;
    const hits = bandLists(F).all;
    if (!hits.length) return;
    const rad = clamp(lay.ww * 0.9, 10 * sc, 22 * sc), baseY = hitY - rad;
    const at = (Tq) => {
      let i = lowerBound(hits, Tq + 1e-6, (e) => e.t) - 1;
      const b = hits[i + 1];
      let a = hits[i];
      if (!b) return { x: a ? keyX(lay, a, VW / 2) : VW / 2, y: baseY, p: 1, sq: a ? Math.exp(-(Tq - a.t) / 0.06) : 0, air: false };
      if (!a) a = { t: b.t - 0.8, p: b.p };
      const gap = b.t - a.t, d = Math.min(gap, 0.9), depart = b.t - d;
      const ax = keyX(lay, a, VW / 2), bx = keyX(lay, b, VW / 2);
      const sq = Tq >= a.t ? Math.exp(-(Tq - a.t) / 0.06) : 0;
      if (Tq < depart) return { x: ax, y: baseY, p: 0, sq, air: false };
      const p = clamp((Tq - depart) / d, 0, 1), arc = hitY * clamp(0.08 + 0.55 * d, 0.06, 0.58);
      return { x: lerp(ax, bx, p), y: baseY - arc * 4 * p * (1 - p), p, sq, air: true, d, b };
    };
    const base = rgbOf(pal.stops[0]);
    // preview of upcoming bounces
    const i0 = lowerBound(hits, T + 1e-6, (e) => e.t) - 1;
    ctx.fillStyle = css(mixC(base, WHITE, 0.3), 1);
    for (let j = 1; j <= 4; j++) {
      const b = hits[i0 + j];
      if (!b || b.t > T + 4) break;
      const a = hits[i0 + j - 1], d = Math.min(b.t - (a ? a.t : b.t - 0.8), 0.9);
      ctx.globalAlpha = 0.4 * (1 - (j - 1) * 0.2);
      ctx.beginPath();
      for (let s = 1; s < 12; s++) { const q = at(b.t - d + (d * s) / 12); ctx.moveTo(q.x + 1.7 * sc, q.y + rad); ctx.arc(q.x, q.y + rad, 1.7 * sc, 0, TAU); }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // trail
    for (let k = 8; k >= 1; k--) {
      const q = at(T - k * 0.02);
      ctx.fillStyle = css(base, 0.2 * (1 - k / 9));
      ctx.beginPath(); ctx.arc(q.x, q.y, rad * (1 - k * 0.07), 0, TAU); ctx.fill();
    }
    const s = at(T), air = clamp((baseY - s.y) / hitY, 0, 1);
    if (kbH > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(s.x, hitY + 2 * sc, rad * (1.25 - 0.7 * air * 3), rad * 0.22, 0, 0, TAU); ctx.fill();
    }
    ctx.save();
    ctx.translate(s.x, s.y + rad);
    ctx.scale(1 + 0.2 * s.sq, 1 - 0.32 * s.sq + (s.air ? 0.1 * Math.abs(Math.cos(Math.PI * s.p)) : 0));
    const g = ctx.createRadialGradient(-rad * 0.35, -rad * 1.35, rad * 0.1, 0, -rad, rad * 1.15);
    g.addColorStop(0, css(mixC(base, WHITE, 0.75), 1)); g.addColorStop(0.55, css(base, 1)); g.addColorStop(1, css(mixC(base, BLACK, 0.4), 1));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -rad, rad, 0, TAU); ctx.fill();
    ctx.restore();
  };

  /* steel comb: teeth hang from a bar and shiver when a pin plucks them */
  ACT.comb = function (F, E) {
    const { ctx, sc, VW, pal } = F, { lay, hitY, kbH, T, down, notes } = E;
    const barH = Math.max(6 * sc, kbH * 0.16);
    const g = ctx.createLinearGradient(0, hitY, 0, hitY + barH);
    g.addColorStop(0, css(mixC(rgbOf(pal.stops[0]), WHITE, 0.4), 1)); g.addColorStop(1, css(rgbOf(pal.stops[2]), 1));
    ctx.fillStyle = css(mixC(rgbOf(pal.bg[0]), BLACK, 0.35), 1); ctx.fillRect(0, hitY, VW, kbH);
    ctx.fillStyle = g; ctx.fillRect(0, hitY, VW, barH);
    const age = new Float32Array(128).fill(9);
    for (let i = lowerBound(notes, T - 0.8, (n) => n.t0); i < notes.length; i++) {
      const n = notes[i];
      if (n.t0 > T) break;
      if (n.drum && !F.S.drums) continue;
      const a = T - n.t0;
      if (a < age[n.pitch]) age[n.pitch] = a;
    }
    const span = Math.max(1, lay.hi - lay.lo);
    for (let p = lay.lo; p <= lay.hi; p++) {
      const k = lay.keys[p], u = (p - lay.lo) / span, len = (0.95 - 0.55 * u) * (kbH - barH) - 3 * sc;
      const xc = k.x + k.w / 2, tw = Math.max(2, k.w * 0.62), a = age[p];
      const d = a < 0.8 ? tw * 1.1 * Math.exp(-a * 6) * Math.sin(a * 52) : 0, y0 = hitY + barH, dn = down[p];
      ctx.fillStyle = dn ? css(mixC(dn.c, WHITE, 0.5), 1) : css(mixC(rgbOf(pal.stops[0]), rgbOf(pal.stops[2]), clamp(u, 0, 1) * 0.6), 1);
      ctx.beginPath();
      ctx.moveTo(xc - tw / 2, y0); ctx.lineTo(xc + tw / 2, y0);
      ctx.lineTo(xc + tw * 0.34 + d, y0 + len); ctx.lineTo(xc - tw * 0.34 + d, y0 + len);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(xc - tw * 0.3 + d * 0.5, y0, Math.max(1, tw * 0.14), len);
    }
  };

  /* =========================================================== record player */

  function record(F) {
    const { ctx, W, H: Hh, S, t, midi, pal, an, sc } = F;
    F.VW = W; F.VH = Hh; F.o = orientOf('down', W, Hh);
    const T = t - (S.midiOffset || 0) / 1000, Lk = clamp(S.fall || 3, 1, 8);
    BG.studio(F);
    const cx = W / 2, cy = Hh * 0.52, R = Math.min(W, Hh) * 0.44 * (1 + 0.006 * an.pulse), R0 = R * 0.3, rIn = R0 * 1.22, rOut = R * 0.96;
    const om = 2.8 / Lk, spin = T * om, a0 = -Math.PI / 2;
    // disc
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(cx + R * 0.04, cy + R * 0.06, R * 1.02, R * 1.02, 0, 0, TAU); ctx.fill();
    const dg = ctx.createRadialGradient(cx, cy, R0, cx, cy, R);
    dg.addColorStop(0, '#1d1d20'); dg.addColorStop(1, '#0b0b0d');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    staticLayer(ctx, 'rec-grooves:' + Math.round(W) + 'x' + Math.round(Hh) + ':' + Math.round(R), W, Hh, (g) => {
      g.lineWidth = 1;
      for (let r = rIn; r < R * 0.985; r += Math.max(2.2, R * 0.012)) {
        g.strokeStyle = hash(r) > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.02)';
        g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
      }
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(cx, cy, R * 0.985, 0, TAU); g.stroke();
    });
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (const s of [0.6, 3.74]) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, s - 0.28, s + 0.28); ctx.closePath(); ctx.fill(); }
    // notes cut into the groove area
    const lay = layoutFor(midi, W, S, 'chromatic'), span = Math.max(1, lay.hi - lay.lo);
    const lw = clamp(((rOut - rIn) / (span + 1)) * 0.78, 2 * sc, 10 * sc), fadeS = 1.6;
    const notes = midi.notes;
    ctx.lineCap = 'round';
    for (let i = lowerBound(notes, T - fadeS - midi.maxDur - 0.1, (n) => n.t0); i < notes.length; i++) {
      const n = notes[i];
      if (n.t0 > T + Lk) break;
      if (n.drum && !S.drums) continue;
      const t1e = Math.max(n.t1, n.t0 + 0.09);
      if (t1e < T - fadeS) continue;
      const r = rIn + ((n.pitch - lay.lo) / span) * (rOut - rIn);
      const c = S.colorBy === 'pitch' ? stopAt(pal.stops, (n.pitch % 12) / 11) : rgbOf(pal.colors[n.ci % pal.colors.length]);
      const act = n.t0 <= T && t1e > T;
      const aHead = a0 - (n.t0 - T) * om, aTail = a0 - (t1e - T) * om;
      const fade = n.t1 < T ? clamp(1 - (T - Math.max(n.t1, n.t0 + 0.09)) / fadeS, 0, 1) : 1;
      ctx.lineWidth = act ? lw * 1.25 : lw;
      ctx.strokeStyle = act ? css(mixC(c, WHITE, 0.6), 1) : css(mixC(c, WHITE, 0.3), (n.t0 > T ? 0.88 : 0.55) * fade);
      ctx.beginPath(); ctx.arc(cx, cy, r, aTail, aHead); ctx.stroke();
    }
    // label
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(spin);
    ctx.fillStyle = css(mixC(rgbOf(pal.stops[0]), rgbOf(pal.paper), 0.35), 1);
    ctx.beginPath(); ctx.arc(0, 0, R0, 0, TAU); ctx.fill();
    ctx.strokeStyle = css(rgbOf(pal.ink), 0.5); ctx.lineWidth = Math.max(1, sc);
    ctx.beginPath(); ctx.arc(0, 0, R0 * 0.86, 0, TAU); ctx.stroke();
    if (S.logo && S.logo.img) paintLogo(F, 0, 0, R0 * 1.72, 1, 'round'); // cover art as the label
    else {
      const label = ((S.title || '').trim() || 'SIDE A').toUpperCase().slice(0, 16);
      ctx.font = '700 ' + Math.max(8, R0 * 0.17) + 'px ' + FONTS.mono;
      ctx.fillStyle = css(rgbOf(pal.ink), 0.9); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, -R0 * 0.38);
      ctx.font = '600 ' + Math.max(7, R0 * 0.12) + 'px ' + FONTS.mono;
      ctx.fillText('33⅓ RPM', 0, R0 * 0.42);
      ctx.fillStyle = css(rgbOf(pal.ink), 0.9); ctx.beginPath(); ctx.arc(R0 * 0.62, 0, Math.max(1.5, R0 * 0.035), 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = css(rgbOf(pal.bg[0]), 1);
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, R0 * 0.07), 0, TAU); ctx.fill();
    // playhead band and tonearm
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = Math.max(1, 1.4 * sc);
    ctx.beginPath(); ctx.moveTo(cx, cy - rIn + 6 * sc); ctx.lineTo(cx, cy - rOut - 8 * sc); ctx.stroke();
    const prog = midi.duration > 0 ? clamp(T / midi.duration, 0, 1) : 0, rt = lerp(rOut, rIn, prog);
    const px = cx + R * 1.12, py = cy - R * 0.88, tx = cx, ty = cy - rt;
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 4 * sc; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px + 3 * sc, py + 4 * sc); ctx.lineTo(tx + 3 * sc, ty + 4 * sc); ctx.stroke();
    ctx.strokeStyle = '#d4d4da'; ctx.lineWidth = 3.4 * sc;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = '#bdbdc6'; ctx.beginPath(); ctx.arc(px, py, 9 * sc, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a2a30'; ctx.beginPath(); ctx.arc(px, py, 3.5 * sc, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(Math.atan2(ty - py, tx - px));
    ctx.fillStyle = '#2a2a30'; rrx(ctx, -2 * sc, -4 * sc, 14 * sc, 8 * sc, 2 * sc, 2 * sc); ctx.fill();
    ctx.restore();
  }

  /* ================================================================== looks */

  midiLook('blockies', 'Block Pals', { bg: 'toybox', note: 'brick', fx: 'puff', fxLife: 0.5, skin: 'ivory', pal: 'candy', light: true, glow: false, act: 'blocks', tag: 'scene', desc: 'Toy avatars hop across the keys and stomp each note' });
  midiLook('cats', 'Piano Cats', { bg: 'parlor', note: 'pill', fx: 'puff', fxLife: 0.5, skin: 'ivory', pal: 'sunset', light: true, font: 'hand', glow: false, act: 'cats', tag: 'scene', desc: 'Cats stroll over the keys, one for each register' });
  midiLook('bounce', 'Bouncing Ball', { bg: 'plain', note: 'pill', fx: 'ring', skin: 'flat', pal: 'tide', glow: false, keys: 'lanes', act: 'ball', tag: 'scene', desc: 'A ball hops from note to note and shows where it lands next' });
  midiLook('harp', 'Harp', { bg: 'harp', note: 'bead', fx: 'pluck', fxLife: 1.1, keys: 'strip', skin: 'darkneon', pal: 'gold', font: 'serif', tag: 'scene', desc: 'Beads fall onto strings that ring when plucked' });
  midiLook('musicbox', 'Music Box', { bg: 'woodbox', note: 'pin', fx: 'none', keys: 'none', reserve: 0.24, act: 'comb', pal: 'sepia', font: 'type', glow: false, tag: 'scene', desc: 'Brass pins pluck a steel comb' });
  midiLook('record', 'Record Player', { custom: record, bg: 'studio', pal: 'mono', font: 'mono', tag: 'scene', desc: 'Notes cut into a spinning record under the needle' });
  midiLook('sketchbook', 'Sketchbook', { bg: 'sketchbook', note: 'sketch', fx: 'doodle', fxLife: 0.8, skin: 'sketch', pal: 'sunset', light: true, font: 'hand', glow: false, tag: 'plain', desc: 'Pencil outlines, colour hatching and doodles on graph paper' });
  midiLook('dotmatrix', 'Dot Matrix', { bg: 'dots', note: 'led', fx: 'none', keys: 'strip', skin: 'mono', pal: 'amber', font: 'pixel', glow: false, tag: 'plain', desc: 'A panel of round LEDs lighting up' });
  midiLook('pianoroll', 'Piano Roll', { bg: 'daw', note: 'flat', fx: 'none', skin: 'flat', pal: 'mono', glow: false, tag: 'plain', desc: 'Flat DAW-style notes on a quiet grid' });
  midiLook('swiss', 'Swiss Print', { bg: 'plainpaper', note: 'ink', fx: 'none', skin: 'swiss', pal: 'crimson', light: true, glow: false, tag: 'plain', desc: 'Black bars on white, one red accent' });
  midiLook('riso', 'Risograph', { bg: 'riso', note: 'halftone', fx: 'confetti', skin: 'paper', pal: 'riso', light: true, glow: false, tag: 'plain', desc: 'Halftone dots in two overprinted inks' });

  // tag the original looks so the gallery can filter them
  const TAGS = { neon: 'glow', glass: 'glow', drops: 'glow', paper: 'plain', vintage: 'plain', terminal: 'plain', cyber: 'glow', synthwave: 'glow', pixel: 'glow', blueprint: 'plain', jelly: 'glow', gem: 'glow', chalk: 'plain', tubes: 'glow', lcd: 'plain', matrix: 'glow', fireworks: 'scene', launchpad: 'glow', ink: 'plain', orbit: 'scene' };
  for (const id in TAGS) if (R.LOOKS[id]) R.LOOKS[id].tag = TAGS[id];
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
