/* Looks that are not a piano at all: every note is a thing that arrives and lands exactly on its onset.
 * Each look is a pure function of (T, notes), so scrubbing, live playback and offline render match.
 * xylophone, raindrops, leaffall, birdwire, bubblepop, constellation, windchime */
(function (R) {
  'use strict';
  const U = R.util;
  const { TAU, clamp, lerp, rgbOf, css, mixC, WHITE, BLACK, stopAt, hash, lowerBound, staticLayer } = U;
  const { layoutFor } = R.MIDI_INTERNAL.H;
  const natLook = (id, name, o) => R.registerLook(Object.assign({ id, name, kind: 'midi', bands: 40, fx: 'none', font: 'sans', glow: false, tag: 'scene' }, o));

  /* ---------- shared helpers ---------- */
  const timing = (F) => ({ T: F.t - (F.S.midiOffset || 0) / 1000, Lk: clamp(F.S.fall || 3, 1, 8) });
  function each(F, T, back, fwd, fn) {
    const { midi, S } = F, notes = midi.notes;
    for (let i = lowerBound(notes, T - back - midi.maxDur - 0.1, (n) => n.t0); i < notes.length; i++) {
      const n = notes[i];
      if (n.t0 > T + fwd) break;
      if (n.drum && !S.drums) continue;
      fn(n, i);
    }
  }
  const ncol = (F, n) => (F.S.colorBy === 'pitch' ? stopAt(F.pal.stops, (n.pitch % 12) / 11) : rgbOf(F.pal.colors[(n.ci || 0) % F.pal.colors.length]));
  const t1e = (n) => Math.max(n.t1, n.t0 + 0.12);
  const pkey = (p) => p.id + p.bg.join() + p.stops.join();
  function glow(ctx, x, y, r, col, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, css(col, a)); g.addColorStop(1, css(col, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  /* cached backdrop: palette gradient (paper tones for light looks) plus a look-specific decoration */
  function backdrop(F, id, extra) {
    const { ctx, W, H, pal, look } = F;
    staticLayer(ctx, 'nat-' + id + ':' + pkey(pal) + (look.light ? 'L' : 'D') + Math.round(W) + 'x' + Math.round(H), W, H, (g, w, h) => {
      const c0 = rgbOf(look.light ? pal.paper : pal.bg[0]), c1 = rgbOf(look.light ? pal.paperDeep : pal.bg[1]);
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, css(c0, 1)); gr.addColorStop(1, css(c1, 1));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      if (extra) extra(g, w, h, c0, c1);
    });
  }
  const pitchU = (lay, n) => clamp((n.pitch - lay.lo) / Math.max(1, lay.hi - lay.lo), 0, 1);
  const ink = (F) => rgbOf(F.look.light ? F.pal.ink : '#f6f4fb');

  /* ====================================================== xylophone */
  function xylophone(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H);
    backdrop(F, 'xylo', (g, w, h) => { g.fillStyle = 'rgba(60,35,10,0.16)'; g.fillRect(0, h * 0.9, w, h * 0.1); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, h * 0.9, w, Math.max(1, h * 0.004)); });
    const lay = layoutFor(midi, W, S, 'chromatic'), n = lay.hi - lay.lo + 1;
    const x0 = W * 0.05, bw = (W * 0.9) / n, cy = H * 0.7, lenOf = (u) => lerp(H * 0.4, H * 0.15, u);
    const xcOf = (p) => x0 + (p - lay.lo + 0.5) * bw, uOf = (p) => (p - lay.lo) / Math.max(1, lay.hi - lay.lo);
    const age = new Float32Array(128).fill(9), snd = new Uint8Array(128), col = new Array(128);
    each(F, T, 0.9, 0, (nt) => {
      if (nt.t0 > T) return;
      const a = T - nt.t0;
      if (a < age[nt.pitch]) { age[nt.pitch] = a; col[nt.pitch] = ncol(F, nt); snd[nt.pitch] = t1e(nt) > T ? 1 : 0; }
    });
    // rails run through the nodal points of the bars
    const wood = rgbOf(pal.light ? pal.paperDeep : pal.bg[1]), rail = css(mixC(rgbOf('#7a4a24'), wood, 0.25), 1);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = rail; ctx.lineWidth = Math.max(4, m * 0.012);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      for (let p = lay.lo; p <= lay.hi; p++) { const x = xcOf(p), y = cy + s * lenOf(uOf(p)) * 0.3; if (p === lay.lo) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let p = lay.lo; p <= lay.hi; p++) {
      const u = uOf(p), len = lenOf(u), xc = xcOf(p), a = age[p];
      const bounce = a < 0.5 ? Math.exp(-a * 9) * Math.sin(a * 60) * m * 0.004 : 0;
      let c = mixC(stopAt(pal.stops, u), rgbOf(pal.colors[Math.floor(u * 5.99)]), 0.4);
      if (a < 0.9 || snd[p]) { const k = snd[p] ? 0.55 : Math.exp(-a * 3.2) * 0.55; c = mixC(c, col[p] ? mixC(col[p], WHITE, 0.5) : WHITE, k); }
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(xc - bw * 0.42 + 2, cy - len / 2 + 5 + bounce, bw * 0.84, len);
      ctx.fillStyle = css(c, 1); ctx.fillRect(xc - bw * 0.42, cy - len / 2 + bounce, bw * 0.84, len);
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(xc - bw * 0.42, cy - len / 2 + bounce, Math.max(1, bw * 0.16), len);
      ctx.fillStyle = 'rgba(40,25,10,0.55)';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(xc, cy + s * len * 0.3 + bounce, Math.max(1.2, bw * 0.09), 0, TAU); ctx.fill(); }
    }
    // mallets: fall onto the bar, strike, lift away
    ctx.lineCap = 'round';
    each(F, T, 0.6, Lk, (nt) => {
      const a = T - nt.t0;
      if (a > 0.55) return;
      const u = uOf(nt.pitch), xc = xcOf(nt.pitch), rh = clamp(bw * 0.55, m * 0.012, m * 0.026), ty = cy - lenOf(u) / 2 - rh;
      let y, al = 1;
      if (a < 0) { const q = clamp((T - (nt.t0 - Lk)) / Lk, 0, 1); y = lerp(-0.1 * H, ty, Math.pow(q, 1.7)); al = clamp(q * 5, 0, 1); } else { y = ty - m * 0.14 * Math.pow(a / 0.55, 0.7); al = 1 - a / 0.55; }
      const c = ncol(F, nt), tilt = m * 0.05, sl = H * 0.16;
      ctx.globalAlpha = al;
      ctx.strokeStyle = 'rgba(110,70,35,0.95)'; ctx.lineWidth = Math.max(2, rh * 0.3);
      ctx.beginPath(); ctx.moveTo(xc, y); ctx.lineTo(xc + tilt, y - sl); ctx.stroke();
      ctx.fillStyle = css(c, 1); ctx.beginPath(); ctx.arc(xc, y, rh, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(xc - rh * 0.3, y - rh * 0.3, rh * 0.32, 0, TAU); ctx.fill();
      if (a >= 0 && a < 0.3) { ctx.strokeStyle = css(mixC(c, WHITE, 0.4), 1 - a / 0.3); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(xc, ty + rh, rh * (1 + a * 7), Math.PI, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1;
    });
  }

  /* ====================================================== raindrops */
  function raindrops(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H), yh = H * 0.62;
    backdrop(F, 'rain', (g, w, h, c0, c1) => {
      const wg = g.createLinearGradient(0, yh, 0, h);
      wg.addColorStop(0, css(mixC(c1, WHITE, 0.14), 1)); wg.addColorStop(1, css(mixC(c1, BLACK, 0.25), 1));
      g.fillStyle = wg; g.fillRect(0, yh, w, h - yh);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, yh, w, Math.max(1, h * 0.003));
      g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1;
      for (let i = 0; i < 46; i++) { const x = hash(i * 3.7) * w, y = hash(i * 5.1) * yh * 0.95, l = 14 + hash(i * 7.3) * 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * 0.15, y + l); g.stroke(); }
    });
    const lay = layoutFor(midi, W, S, 'chromatic');
    each(F, T, 2.4, Lk, (n, i) => {
      const u = pitchU(lay, n), x = lerp(W * 0.07, W * 0.93, u), dep = hash(i * 1.93 + n.pitch), yi = lerp(yh + (H - yh) * 0.12, H * 0.94, dep), f = 0.55 + 0.75 * dep;
      const a = T - n.t0, c = ncol(F, n), vel = n.vel / 127;
      if (a < 0) {
        const q = clamp((T - (n.t0 - Lk)) / Lk, 0, 1), y = lerp(-0.04 * H, yi, Math.pow(q, 1.5));
        ctx.strokeStyle = css(mixC(c, WHITE, 0.35), 0.35 * q); ctx.lineWidth = Math.max(1.5, m * 0.004);
        ctx.beginPath(); ctx.moveTo(x, y - m * 0.07 * q); ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = css(mixC(c, WHITE, 0.2), 0.95); ctx.beginPath(); ctx.arc(x, y, Math.max(2.5, m * (0.006 + 0.008 * vel)), 0, TAU); ctx.fill();
        return;
      }
      const life = 1.9;
      if (a > life) return;
      const rmax = m * (0.05 + 0.1 * vel) * f * (n.drum ? 1.3 : 1);
      ctx.lineWidth = Math.max(1, m * 0.004 * f);
      for (let k = 0; k < 3; k++) {
        const ak = a - k * 0.13;
        if (ak <= 0) continue;
        const r = rmax * (1 - Math.exp(-ak / 0.55)) * (1 - 0.18 * k), al = (1 - ak / life) * (1 - k * 0.28);
        ctx.strokeStyle = css(mixC(c, WHITE, 0.3 + 0.2 * k), clamp(al, 0, 1));
        ctx.beginPath(); ctx.ellipse(x, yi, r, r * 0.3, 0, 0, TAU); ctx.stroke();
      }
      if (a < 0.4) { // splash
        ctx.fillStyle = css(mixC(c, WHITE, 0.5), 1 - a / 0.4);
        for (let k = 0; k < 6; k++) { const ang = -Math.PI * (0.18 + 0.64 * k / 5), v = m * (0.22 + 0.14 * hash(i * 9 + k)) * f, px = x + Math.cos(ang) * v * a, py = yi + Math.sin(ang) * v * a + 0.5 * m * 1.8 * a * a; ctx.beginPath(); ctx.arc(px, py, Math.max(1.2, m * 0.0035), 0, TAU); ctx.fill(); }
      }
      if (T < t1e(n)) glow(ctx, x, yi, rmax * 0.5, mixC(c, WHITE, 0.3), 0.25);
    });
  }

  /* ====================================================== falling leaves */
  function leaf(ctx, s) {
    ctx.beginPath(); ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.85, -s * 0.35, 0, s); ctx.quadraticCurveTo(-s * 0.85, -s * 0.35, 0, -s); ctx.closePath();
  }
  function leaffall(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H), gy = H * 0.86;
    backdrop(F, 'leaf', (g, w, h) => {
      g.fillStyle = 'rgba(70,40,20,0.10)';
      for (let i = 0; i < 6; i++) { const x = w * (0.06 + 0.17 * i + 0.03 * hash(i * 3.3)), tw = w * (0.012 + 0.012 * hash(i * 7.7)); g.fillRect(x, 0, tw, gy); }
      g.fillStyle = 'rgba(70,40,20,0.22)'; g.fillRect(0, gy + h * 0.045, w, h);
      g.fillStyle = 'rgba(70,40,20,0.12)'; g.fillRect(0, gy + h * 0.02, w, h * 0.03);
    });
    const lay = layoutFor(midi, W, S, 'chromatic');
    each(F, T, 4, Lk, (n, i) => {
      const u = pitchU(lay, n), xt = lerp(W * 0.07, W * 0.93, u), yi = gy + H * 0.07 * hash(i * 2.3 + 1), a = T - n.t0, end = t1e(n);
      const c = ncol(F, n), s = m * 0.03 * (0.8 + 0.5 * n.vel / 127), rest = (hash(i * 4.1) - 0.5) * 1.6, ph = hash(i * 6.7) * TAU;
      let x, y, ang, al = 1, sz = s;
      if (a < 0) {
        const q = clamp((T - (n.t0 - Lk)) / Lk, 0, 1), sw = Math.pow(1 - q, 0.7);
        x = xt + Math.sin(q * TAU * 2.3 + ph) * W * 0.07 * sw; y = lerp(-0.06 * H, yi, Math.pow(q, 0.95));
        ang = rest + Math.cos(q * TAU * 2.3 + ph) * 1.0 * sw; al = clamp(q * 6, 0, 1);
      } else {
        x = xt; y = yi; ang = rest;
        const out = T - end - 0.5; if (out > 0) al = clamp(1 - out / 2.2, 0, 1);
        if (a < end - n.t0 + 0.05) sz = s * (1 + 0.12 * Math.sin(a * 14));
      }
      if (al <= 0.01) return;
      const lit = a >= 0 && T < end;
      ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y); ctx.rotate(ang); ctx.scale(1, 0.62 + (a < 0 ? 0.38 * Math.abs(Math.cos(ang * 2)) : 0));
      ctx.fillStyle = css(lit ? mixC(c, WHITE, 0.4) : c, 1); leaf(ctx, sz); ctx.fill();
      ctx.strokeStyle = css(mixC(c, BLACK, 0.45), 0.8); ctx.lineWidth = Math.max(1, m * 0.003);
      ctx.beginPath(); ctx.moveTo(0, -sz * 0.9); ctx.lineTo(0, sz * 1.25); ctx.stroke();
      ctx.restore();
      if (a >= 0 && a < 0.4) { ctx.strokeStyle = css(mixC(c, WHITE, 0.3), (1 - a / 0.4) * 0.8); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(xt, yi, s * (1 + a * 6), s * (0.3 + a * 1.8), 0, 0, TAU); ctx.stroke(); }
    });
  }

  /* ====================================================== birds on wires */
  function bird(ctx, x, y, s, f, col, tilt, flap, beak, chirp, T) {
    const dark = mixC(col, BLACK, 0.3), belly = mixC(col, WHITE, 0.6);
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(f, 1);
    ctx.fillStyle = css(dark, 1); ctx.beginPath(); ctx.moveTo(-s * 0.8, -s * 0.1); ctx.lineTo(-s * 1.9, -s * 0.4); ctx.lineTo(-s * 1.7, s * 0.15); ctx.closePath(); ctx.fill();
    ctx.fillStyle = css(col, 1); ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.72, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = css(belly, 1); ctx.beginPath(); ctx.ellipse(s * 0.12, s * 0.2, s * 0.7, s * 0.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = css(col, 1); ctx.beginPath(); ctx.arc(s * 0.85, -s * 0.55, s * 0.5, 0, TAU); ctx.fill();
    const o = beak * s * 0.3;
    ctx.fillStyle = '#f4b73f';
    ctx.beginPath(); ctx.moveTo(s * 1.25, -s * 0.72); ctx.lineTo(s * 1.9, -s * 0.58 - o * 0.5); ctx.lineTo(s * 1.28, -s * 0.52); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * 1.28, -s * 0.5); ctx.lineTo(s * 1.8, -s * 0.4 + o); ctx.lineTo(s * 1.25, -s * 0.36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b1620'; ctx.beginPath(); ctx.arc(s * 1.02, -s * 0.66, Math.max(1, s * 0.09), 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(-s * 0.05, -s * 0.15); ctx.rotate(flap);
    ctx.fillStyle = css(dark, 1); ctx.beginPath();
    if (flap === 0) ctx.ellipse(-s * 0.15, s * 0.1, s * 0.62, s * 0.3, 0.2, 0, TAU); else ctx.ellipse(0, -s * 0.55, s * 0.3, s * 0.85, 0, 0, TAU);
    ctx.fill(); ctx.restore();
    if (chirp) {
      const ph = (T * 5) % 1;
      ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.5, s * 0.1);
      for (let k = 0; k < 3; k++) { ctx.strokeStyle = css(belly, clamp((1 - ph) * (0.9 - 0.22 * k), 0, 1)); ctx.beginPath(); ctx.arc(s * 1.9, -s * 0.6, s * (0.45 + 0.38 * k + 0.3 * ph), -0.7, 0.7); ctx.stroke(); }
    }
    ctx.restore();
  }
  function birdwire(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H);
    const wireY = (j, x) => H * (0.2 + 0.17 * j) + Math.sin((Math.PI * x) / W) * H * 0.014;
    backdrop(F, 'bird', (g, w, h) => {
      g.fillStyle = 'rgba(60,40,30,0.30)'; g.fillRect(w * 0.012, 0, w * 0.014, h); g.fillRect(w * 0.974, 0, w * 0.014, h);
      g.strokeStyle = 'rgba(40,30,30,0.6)'; g.lineWidth = Math.max(1.5, h * 0.003);
      for (let j = 0; j < 4; j++) { g.beginPath(); for (let x = 0; x <= w; x += w / 40) { const y = h * (0.2 + 0.17 * j) + Math.sin((Math.PI * x) / w) * h * 0.014; if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
    });
    const lay = layoutFor(midi, W, S, 'chromatic'), fl = clamp(Lk * 0.4, 0.6, 1.6), away = 0.8;
    each(F, T, away + 0.3, fl, (n, i) => {
      const end = t1e(n) + 0.12;
      if (T > end + away || T < n.t0 - fl) return;
      const u = pitchU(lay, n), j = 3 - Math.floor(u * 3.999), xb = (u * 4) % 1, x = lerp(W * 0.1, W * 0.9, xb);
      const s = m * 0.027 * (0.85 + 0.35 * n.vel / 127), wy = wireY(j, x) - s * 0.92, side = hash(i * 3.1) < 0.5 ? -1 : 1, f = -side, col = ncol(F, n);
      const sx = x + side * W * 0.55, sy = wy - H * (0.2 + 0.3 * hash(i * 5.3)), ex = x - side * W * 0.5, ey = wy - H * 0.5;
      if (T < n.t0) {
        const q = clamp((T - (n.t0 - fl)) / fl, 0, 1), e = 1 - (1 - q) * (1 - q);
        bird(ctx, lerp(sx, x, e), lerp(sy, wy, e) - Math.sin(q * Math.PI) * H * 0.04, s, f, col, 0.3 * f * (1 - q), Math.sin(T * 34 + i) * 0.9 - 0.1, 0, 0, T);
      } else if (T <= end) {
        const open = T < t1e(n) ? 0.5 + 0.5 * Math.sin(T * 40 + i) : 0, hop = T - n.t0 < 0.12 ? Math.sin(((T - n.t0) / 0.12) * Math.PI) * s * 0.25 : 0;
        bird(ctx, x, wy - hop, s, f, col, 0, 0, open, T < t1e(n), T);
      } else {
        const q = clamp((T - end) / away, 0, 1), e = q * q;
        ctx.globalAlpha = clamp(1.4 - q * 1.4, 0, 1);
        bird(ctx, lerp(x, ex, e), lerp(wy, ey, e), s, f, col, -0.4 * f, Math.sin(T * 34 + i) * 0.9 - 0.1, 0, 0, T);
        ctx.globalAlpha = 1;
      }
    });
  }

  /* ====================================================== bubbles */
  function bubblepop(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H), ys = H * 0.14;
    backdrop(F, 'bubble', (g, w, h, c0, c1) => {
      g.fillStyle = css(mixC(c0, WHITE, 0.2), 0.5); g.fillRect(0, 0, w, ys);
      for (let i = 0; i < 5; i++) { const x = w * (0.1 + 0.2 * i), g2 = g.createLinearGradient(0, ys, 0, h * 0.8); g2.addColorStop(0, 'rgba(255,255,255,0.10)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = g2; g.beginPath(); g.moveTo(x, ys); g.lineTo(x + w * 0.07, ys); g.lineTo(x - w * 0.12, h * 0.8); g.lineTo(x - w * 0.2, h * 0.8); g.closePath(); g.fill(); }
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1.5, m * 0.004); ctx.beginPath();
    for (let x = 0; x <= W; x += W / 60) { const y = ys + Math.sin(x * 0.02 + F.t * 1.2) * m * 0.004; if (x) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.stroke();
    const lay = layoutFor(midi, W, S, 'chromatic');
    each(F, T, 1.4, Lk, (n, i) => {
      const xt = lerp(W * 0.07, W * 0.93, pitchU(lay, n)), r = m * (0.02 + 0.032 * n.vel / 127), a = T - n.t0, c = ncol(F, n), ph = hash(i * 8.1) * TAU;
      if (a < 0) {
        const q = clamp((T - (n.t0 - Lk)) / Lk, 0, 1), x = xt + Math.sin(q * TAU * 2.5 + ph) * W * 0.03 * (1 - q * 0.8), y = lerp(H + r, ys + r * 0.4, q), rr = r * (0.6 + 0.4 * q);
        ctx.fillStyle = css(c, 0.2); ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
        ctx.strokeStyle = css(mixC(c, WHITE, 0.4), 0.85); ctx.lineWidth = Math.max(1.5, m * 0.004); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(x, y, rr * 0.68, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
        return;
      }
      if (a < 0.5) { // pop
        ctx.strokeStyle = css(mixC(c, WHITE, 0.5), 1 - a / 0.5); ctx.lineWidth = Math.max(1.5, m * 0.004);
        ctx.beginPath(); ctx.arc(xt, ys + r * 0.4, r * (1 + 4 * a / 0.5), 0, TAU); ctx.stroke();
        ctx.fillStyle = css(mixC(c, WHITE, 0.6), 1 - a / 0.5);
        for (let k = 0; k < 7; k++) { const ang = -Math.PI * (0.1 + 0.8 * k / 6), v = m * (0.3 + 0.2 * hash(i * 11 + k)); ctx.beginPath(); ctx.arc(xt + Math.cos(ang) * v * a, ys + Math.sin(ang) * v * a + 0.5 * m * 2 * a * a, Math.max(1.3, m * 0.004), 0, TAU); ctx.fill(); }
      }
      if (a < 1.4) { ctx.strokeStyle = css(mixC(c, WHITE, 0.3), (1 - a / 1.4) * 0.7); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(xt, ys, m * (0.02 + 0.1 * a), m * (0.006 + 0.025 * a), 0, 0, TAU); ctx.stroke(); }
      if (T < t1e(n)) glow(ctx, xt, ys, r * 1.8, mixC(c, WHITE, 0.4), 0.35);
    });
  }

  /* ====================================================== constellation */
  function star4(ctx, x, y, r, k) {
    ctx.beginPath();
    for (let q = 0; q < 8; q++) { const ang = (q * Math.PI) / 4 - Math.PI / 2, rr = q % 2 ? r * k : r; if (q) ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); else ctx.moveTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); }
    ctx.closePath();
  }
  function constellation(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H);
    backdrop(F, 'const', (g, w, h) => { for (let i = 0; i < 140; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.1 + 0.35 * hash(i * 2.9)).toFixed(2) + ')'; const r = 0.5 + 1.4 * hash(i * 4.3); g.fillRect(hash(i * 1.7) * w, hash(i * 3.1) * h, r, r); } });
    const lay = layoutFor(midi, W, S, 'chromatic'), life = 5, pts = [];
    each(F, T, life, Lk, (n, i) => {
      const u = pitchU(lay, n), x = lerp(W * 0.08, W * 0.92, u), y = H * (0.14 + 0.64 * ((((n.ci || 0) % 4) / 3) * 0.6 + hash(i * 1.37) * 0.4));
      pts.push({ n, i, x, y, c: ncol(F, n), a: T - n.t0, fade: T > t1e(n) ? clamp(1 - (T - t1e(n)) / life, 0, 1) : 1 });
    });
    // lines between successive stars, drawn out just after each onset
    ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, m * 0.0025);
    let prev = null;
    for (const p of pts) {
      if (prev && p.n.t0 - prev.n.t0 > 0.02) {
        if (p.a >= 0 && p.fade > 0 && prev.fade > 0) {
          const g = clamp(p.a / 0.3, 0, 1), al = 0.35 * Math.min(p.fade, prev.fade);
          ctx.strokeStyle = css(mixC(p.c, WHITE, 0.4), al);
          ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(lerp(prev.x, p.x, g), lerp(prev.y, p.y, g)); ctx.stroke();
        }
        prev = p;
      } else if (!prev) prev = p;
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const p of pts) {
      const r = m * (0.008 + 0.012 * p.n.vel / 127);
      if (p.a < 0) { // approach ring
        const q = clamp((T - (p.n.t0 - Lk)) / Lk, 0, 1);
        ctx.fillStyle = css(p.c, 0.35 * q); ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.6, 0, TAU); ctx.fill();
        ctx.strokeStyle = css(mixC(p.c, WHITE, 0.3), 0.55 * q); ctx.lineWidth = Math.max(1, m * 0.003);
        ctx.beginPath(); ctx.arc(p.x, p.y, r * (1 + 4.5 * (1 - q)), 0, TAU); ctx.stroke();
        continue;
      }
      if (p.fade <= 0) continue;
      const flare = Math.exp(-p.a / 0.22), live = T < t1e(p.n) ? 1 : 0, b = (0.45 + 0.55 * live + flare) * p.fade;
      glow(ctx, p.x, p.y, r * (4 + 6 * flare), p.c, clamp(0.5 * b, 0, 1));
      ctx.fillStyle = css(mixC(p.c, WHITE, 0.7), clamp(b, 0, 1)); star4(ctx, p.x, p.y, r * (1.2 + 1.4 * flare), 0.28); ctx.fill();
    }
    ctx.restore();
  }

  /* ====================================================== wind chimes */
  function windchime(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H);
    const beamY = H * 0.16, cord = H * 0.05;
    backdrop(F, 'chime');
    const lay = layoutFor(midi, W, S, 'chromatic'), cnt = lay.hi - lay.lo + 1, x0 = W * 0.05, bw = (W * 0.9) / cnt;
    const uOf = (p) => (p - lay.lo) / Math.max(1, lay.hi - lay.lo), xcOf = (p) => x0 + (p - lay.lo + 0.5) * bw, lenOf = (u) => lerp(H * 0.5, H * 0.16, u);
    const age = new Float32Array(128).fill(99), vel = new Float32Array(128), col = new Array(128), snd = new Uint8Array(128);
    each(F, T, 3.2, 0, (n) => {
      if (n.t0 > T) return;
      const a = T - n.t0;
      if (a < age[n.pitch]) { age[n.pitch] = a; vel[n.pitch] = n.vel / 127; col[n.pitch] = ncol(F, n); snd[n.pitch] = t1e(n) > T ? 1 : 0; }
    });
    ctx.strokeStyle = 'rgba(40,30,20,0.55)'; ctx.lineWidth = Math.max(1, m * 0.002); ctx.lineCap = 'butt';
    const tw = clamp(bw * 0.55, 3, m * 0.03);
    for (let p = lay.lo; p <= lay.hi; p++) {
      const u = uOf(p), xc = xcOf(p), len = lenOf(u), a = age[p];
      ctx.beginPath(); ctx.moveTo(xc, beamY); ctx.lineTo(xc, beamY + cord); ctx.stroke();
      const th = a < 3.2 ? clamp(bw / len * 1.6, 0.03, 0.12) * (0.5 + vel[p]) * Math.exp(-a / 1.1) * Math.sin(a * 8.5 + p) : 0;
      let c = mixC(rgbOf(pal.stops[0]), rgbOf(pal.stops[2]), u * 0.8); c = mixC(c, rgbOf(pal.paper), 0.25);
      if (a < 1.6 || snd[p]) c = mixC(c, mixC(col[p] || WHITE, WHITE, 0.45), snd[p] ? 0.8 : Math.exp(-a * 2.2) * 0.8);
      ctx.save(); ctx.translate(xc, beamY + cord); ctx.rotate(th);
      ctx.fillStyle = css(c, 1); ctx.fillRect(-tw / 2, 0, tw, len);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-tw / 2, 0, Math.max(1, tw * 0.22), len);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-tw / 2, len - Math.max(2, tw * 0.25), tw, Math.max(2, tw * 0.25));
      ctx.restore();
    }
    const bg = ctx.createLinearGradient(0, beamY - m * 0.014, 0, beamY + m * 0.014);
    bg.addColorStop(0, 'rgb(150,100,60)'); bg.addColorStop(1, 'rgb(90,56,30)');
    ctx.fillStyle = bg; ctx.fillRect(W * 0.02, beamY - m * 0.014, W * 0.96, m * 0.028);
    // gusts of wind arriving at each chime
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    each(F, T, 0.5, Lk, (n, i) => {
      const a = T - n.t0, xc = xcOf(n.pitch), u = uOf(n.pitch), y = beamY + cord + lenOf(u) * 0.66, c = ncol(F, n);
      if (a < 0) {
        const q = clamp((T - (n.t0 - Lk)) / Lk, 0, 1), side = hash(i * 2.7) < 0.5 ? -1 : 1;
        for (let k = 0; k < 5; k++) { const qq = q - k * 0.03; if (qq < 0) break; const e = Math.pow(qq, 1.5); glow(ctx, xc + side * W * 0.42 * (1 - e), y + Math.sin(qq * 9 + i) * H * 0.012, m * (0.016 - k * 0.002), mixC(c, WHITE, 0.4), 0.8 - k * 0.15); }
      } else if (a < 0.5) {
        ctx.strokeStyle = css(mixC(c, WHITE, 0.4), 1 - a / 0.5); ctx.lineWidth = Math.max(1.5, m * 0.003);
        ctx.beginPath(); ctx.arc(xc, y, m * (0.01 + 0.05 * a / 0.5), 0, TAU); ctx.stroke();
      }
    });
    ctx.restore();
  }

  /* ====================================================== lily-pad frogs */
  function frog(ctx, x, y, s, f, col, tilt, stretch, sac, T) {
    const belly = mixC(col, WHITE, 0.55), dark = mixC(col, BLACK, 0.35);
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(f, 1);
    ctx.strokeStyle = css(dark, 1); ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, s * 0.28);
    ctx.beginPath(); ctx.moveTo(-s * 0.5, s * 0.1); ctx.lineTo(-s * (0.9 + 0.9 * stretch), s * (0.35 + 0.1 * stretch)); ctx.lineTo(-s * (0.5 + 1.5 * stretch), s * (0.75 - 0.2 * stretch)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.6, s * 0.15); ctx.lineTo(s * (0.9 + 0.5 * stretch), s * 0.5); ctx.stroke();
    ctx.fillStyle = css(col, 1); ctx.beginPath(); ctx.ellipse(0, 0, s * (1 + 0.15 * stretch), s * (0.72 - 0.1 * stretch), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = css(belly, 1); ctx.beginPath(); ctx.ellipse(s * 0.1, s * 0.22, s * 0.7, s * 0.34, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = css(col, 1); for (const dx of [0.45, 0.85]) { ctx.beginPath(); ctx.arc(s * dx, -s * 0.62, s * 0.3, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#fff'; for (const dx of [0.45, 0.85]) { ctx.beginPath(); ctx.arc(s * dx, -s * 0.66, s * 0.17, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#10140f'; for (const dx of [0.5, 0.9]) { ctx.beginPath(); ctx.arc(s * dx, -s * 0.66, s * 0.08, 0, TAU); ctx.fill(); }
    if (sac) { ctx.fillStyle = css(belly, 0.95); ctx.beginPath(); ctx.ellipse(s * 1.0, s * 0.18, s * 0.28 * (0.6 + 0.5 * Math.abs(Math.sin(T * 26))), s * 0.24 * (0.6 + 0.5 * Math.abs(Math.sin(T * 26))), 0, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function frogs(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H);
    backdrop(F, 'frog', (g, w, h, c0, c1) => {
      g.fillStyle = css(mixC(c1, rgbOf('#1c6b4a'), 0.3), 0.55); g.fillRect(0, 0, w, h);
      for (let i = 0; i < 18; i++) { const x = hash(i * 3.3) * w, y = h * (0.1 + 0.85 * hash(i * 5.1)), r = m * (0.04 + 0.04 * hash(i * 7.9)); g.fillStyle = 'rgba(30,110,70,0.35)'; g.beginPath(); g.ellipse(x, y, r, r * 0.55, 0, 0, TAU); g.fill(); }
    });
    const lay = layoutFor(midi, W, S, 'chromatic'), fl = clamp(Lk * 0.4, 0.5, 1.4), away = 0.55;
    each(F, T, away + 0.8, fl, (n, i) => {
      const end = t1e(n) + 0.1;
      if (T < n.t0 - fl || T > end + away + 0.8) return;
      const x = lerp(W * 0.08, W * 0.92, pitchU(lay, n)), y = H * (0.28 + 0.6 * hash(i * 2.3)), pr = m * 0.065, s = m * 0.032 * (0.8 + 0.4 * n.vel / 127), c = ncol(F, n), side = hash(i * 3.1) < 0.5 ? -1 : 1;
      const padA = clamp((T - (n.t0 - fl)) / 0.3, 0, 1) * clamp(1 - (T - end - away) / 0.8, 0, 1);
      ctx.fillStyle = css(rgbOf('#2f9a5b'), 0.95 * padA); ctx.beginPath(); ctx.ellipse(x, y, pr, pr * 0.55, 0, 0.3, TAU - 0.3); ctx.lineTo(x, y); ctx.fill();
      ctx.strokeStyle = 'rgba(10,60,30,' + (0.5 * padA).toFixed(2) + ')'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + pr * 0.9, y + pr * 0.1); ctx.stroke();
      const a = T - n.t0;
      if (a >= 0 && a < 1.3) { ctx.strokeStyle = css(rgbOf('#bfeee0'), (1 - a / 1.3) * 0.6); ctx.lineWidth = 1.5; for (let k = 0; k < 2; k++) { const ak = a - k * 0.18; if (ak > 0) { ctx.beginPath(); ctx.ellipse(x, y + pr * 0.1, pr * (1.1 + 1.4 * ak), pr * (0.6 + 0.8 * ak), 0, 0, TAU); ctx.stroke(); } } }
      if (T < n.t0) {
        const q = clamp((T - (n.t0 - fl)) / fl, 0, 1), sx = x + side * W * 0.5, sy = y + H * 0.1;
        frog(ctx, lerp(sx, x, q), lerp(sy, y, q) - Math.sin(q * Math.PI) * H * 0.28 - s * 0.7, s, -side, c, side * (0.9 - 1.8 * q) * -0.5, 1 - q * 0.6, false, T);
      } else if (T <= end) {
        const sq = a < 0.12 ? Math.sin((a / 0.12) * Math.PI) * 0.12 : 0;
        frog(ctx, x, y - s * (0.55 - sq), s, -side, c, 0, 0, T < t1e(n), T);
      } else {
        const q = clamp((T - end) / away, 0, 1);
        ctx.globalAlpha = clamp(1.3 - q * 1.3, 0, 1);
        frog(ctx, x - side * -W * 0.45 * q * q, y - s * 0.55 - Math.sin(q * Math.PI) * H * 0.22, s, -side, c, -side * 0.5 * q, 1, false, T);
        ctx.globalAlpha = 1;
      }
    });
  }

  /* ====================================================== dominoes */
  function dominoes(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H), hitY = H * 0.8, speed = (hitY - H * 0.05) / Lk;
    backdrop(F, 'domino', (g, w, h, c0, c1) => {
      g.fillStyle = css(mixC(c1, rgbOf('#0d5a3c'), 0.5), 1); g.fillRect(0, 0, w, h);
      const vg = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, Math.hypot(w, h) * 0.55); vg.addColorStop(0, 'rgba(255,255,255,0.07)'); vg.addColorStop(1, 'rgba(0,0,0,0.45)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h * 0.8 - 6, w, 12); g.fillStyle = 'rgba(90,55,25,0.9)'; g.fillRect(0, h * 0.8 + 4, w, h * 0.03); g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(0, h * 0.8 + 4, w, 2);
    });
    const lay = layoutFor(midi, W, S, 'chromatic'), cnt = lay.hi - lay.lo + 1, x0 = W * 0.05, cw = (W * 0.9) / cnt, dw = clamp(cw * 0.85, 6, m * 0.05), dh = dw * 1.9;
    const pip = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
    each(F, T, 1.8, Lk, (n, i) => {
      const x = x0 + (n.pitch - lay.lo + 0.5) * cw, a = T - n.t0, c = ncol(F, n), end = t1e(n);
      let y = hitY - (n.t0 - T) * speed, h = dh, al = 1, lift = 0;
      if (a >= 0) { y = hitY; const p = clamp(a / 0.22, 0, 1); h = dh * (1 - 0.45 * p * p); lift = Math.sin(p * Math.PI) * dw * 0.3; al = clamp(1 - (T - end - 0.4) / 1.2, 0, 1); }
      if (al <= 0) return;
      ctx.globalAlpha = al; ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - dw / 2 + 3, y - h / 2 + 4, dw, h);
      ctx.fillStyle = a >= 0 && T < end ? css(mixC(c, WHITE, 0.75), 1) : '#f1ead8'; ctx.fillRect(x - dw / 2, y - h / 2 - lift, dw, h);
      ctx.strokeStyle = css(c, 1); ctx.lineWidth = Math.max(2, dw * 0.1); ctx.strokeRect(x - dw / 2, y - h / 2 - lift, dw, h);
      ctx.fillStyle = '#2a2420'; ctx.fillRect(x - dw * 0.38, y - lift - 0.5, dw * 0.76, 1.2);
      const pr = Math.max(1.2, dw * 0.09), k = 1 + Math.floor(n.vel / 22), yy = y - lift;
      for (let q = 0; q < Math.min(k, 6); q++) { const col = q % 2, row = Math.floor(q / 2); pip(x + (col ? 1 : -1) * dw * 0.2, yy - h * 0.38 + row * h * 0.12, pr); }
      for (let q = 0; q < Math.min(7 - k > 0 ? 7 - k : 1, 6); q++) { const col = q % 2, row = Math.floor(q / 2); pip(x + (col ? 1 : -1) * dw * 0.2, yy + h * 0.14 + row * h * 0.12, pr); }
      ctx.globalAlpha = 1;
      if (a >= 0 && a < 0.35) { ctx.strokeStyle = css(mixC(c, WHITE, 0.5), 1 - a / 0.35); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, dw * (0.6 + 2.2 * a), Math.PI, TAU); ctx.stroke(); }
    });
  }

  /* ====================================================== fireflies */
  function fireflies(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H);
    backdrop(F, 'ffly', (g, w, h) => {
      g.fillStyle = 'rgba(255,255,230,0.9)'; g.beginPath(); g.arc(w * 0.8, h * 0.16, m * 0.04, 0, TAU); g.fill();
      g.fillStyle = '#05080a'; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 6) g.lineTo(x, h * 0.9 - hash(Math.floor(x / 6) * 1.3) * h * 0.06 - Math.abs(Math.sin(x * 0.01)) * h * 0.03);
      g.lineTo(w, h); g.closePath(); g.fill();
    });
    const lay = layoutFor(midi, W, S, 'chromatic'), fl = clamp(Lk * 0.7, 0.8, 2.2);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    each(F, T, 2.2, fl, (n, i) => {
      const end = t1e(n), a = T - n.t0;
      if (T < n.t0 - fl || T > end + 1.4) return;
      const x = lerp(W * 0.07, W * 0.93, pitchU(lay, n)), y = H * (0.2 + 0.58 * hash(i * 1.9)), c = mixC(ncol(F, n), rgbOf('#e8ff7a'), 0.4), ph = hash(i * 6.3) * TAU;
      let px, py, br;
      if (a < 0) { const q = clamp((T - (n.t0 - fl)) / fl, 0, 1), e = 1 - Math.pow(1 - q, 2); px = lerp(x + (hash(i * 4.1) - 0.5) * W * 0.5, x, e) + Math.sin(q * TAU * 2 + ph) * m * 0.03 * (1 - q); py = lerp(y + (hash(i * 8.7) - 0.3) * H * 0.4, y, e) + Math.cos(q * TAU * 1.6 + ph) * m * 0.025 * (1 - q); br = 0.15 + 0.3 * q * (0.6 + 0.4 * Math.sin(T * 14 + ph)); }
      else if (T <= end) { px = x + Math.sin(T * 2 + ph) * m * 0.006; py = y + Math.cos(T * 2.3 + ph) * m * 0.006; br = 0.75 + 0.25 * Math.sin(T * 18 + ph) + 0.6 * Math.exp(-a / 0.15); }
      else { const q = T - end; px = x + Math.sin(q * 2 + ph) * m * 0.03 * q; py = y - q * m * 0.05; br = clamp(1 - q / 1.4, 0, 1) * 0.6; }
      glowAt2(ctx, px, py, m * (0.03 + 0.04 * br), c, clamp(br, 0, 1));
      ctx.fillStyle = css(mixC(c, WHITE, 0.7), clamp(br + 0.2, 0, 1)); ctx.beginPath(); ctx.arc(px, py, Math.max(1.5, m * 0.004), 0, TAU); ctx.fill();
      if (a >= 0 && a < 0.5) { ctx.strokeStyle = css(c, (1 - a / 0.5) * 0.7); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, m * (0.01 + 0.07 * a / 0.5), 0, TAU); ctx.stroke(); }
    });
    ctx.restore();
  }
  const glowAt2 = glow;

  /* ====================================================== zen garden */
  function zengarden(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H), ink = rgbOf(pal.ink);
    backdrop(F, 'zen', (g, w, h) => {
      g.strokeStyle = 'rgba(90,70,40,0.13)'; g.lineWidth = 1.2;
      for (let y = h * 0.1; y < h; y += h * 0.022) { g.beginPath(); for (let x = 0; x <= w; x += 12) { const yy = y + Math.sin(x * 0.012 + y * 0.05) * 2.5; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); } g.stroke(); }
    });
    const lay = layoutFor(midi, W, S, 'chromatic');
    each(F, T, 4.5, Lk, (n, i) => {
      const x = lerp(W * 0.08, W * 0.92, pitchU(lay, n)), dep = hash(i * 1.93 + n.pitch), yi = H * (0.3 + 0.6 * dep), f = 0.6 + 0.7 * dep, a = T - n.t0, end = t1e(n), c = ncol(F, n);
      const sr = m * (0.012 + 0.02 * n.vel / 127) * f, rmax = m * (0.05 + 0.08 * n.vel / 127) * f;
      if (a >= 0) { // raked rings stay in the sand and slowly smooth out
        const al = clamp(1 - a / 4, 0, 1) * 0.6, grow = 1 - Math.exp(-a / 0.35);
        ctx.strokeStyle = css(mixC(ink, c, 0.25), al); ctx.lineWidth = Math.max(1, m * 0.0028 * f);
        for (let k = 1; k <= 5; k++) { ctx.beginPath(); ctx.ellipse(x, yi + sr * 0.3, (sr * 1.3 + (rmax - sr) * (k / 5)) * grow, (sr * 1.3 + (rmax - sr) * (k / 5)) * grow * 0.5, 0, 0, TAU); ctx.stroke(); }
      }
      let y = yi, sc = 1, al = 1;
      if (a < 0) { const q = clamp((T - (n.t0 - Lk)) / Lk, 0, 1), e = q * q; y = lerp(-0.1 * H, yi, e); sc = lerp(1.7, 1, e); al = clamp(q * 5, 0, 1); ctx.fillStyle = 'rgba(40,30,15,' + (0.25 * e).toFixed(2) + ')'; ctx.beginPath(); ctx.ellipse(x + sr * 0.3, yi + sr * 0.5, sr * 1.1 * e, sr * 0.5 * e, 0, 0, TAU); ctx.fill(); }
      else { const out = T - end - 0.6; if (out > 0) al = clamp(1 - out / 1.0, 0, 1); if (a < 0.25) sc = 1 + 0.1 * Math.sin((a / 0.25) * Math.PI); ctx.fillStyle = 'rgba(40,30,15,' + (0.28 * al).toFixed(2) + ')'; ctx.beginPath(); ctx.ellipse(x + sr * 0.3, yi + sr * 0.55, sr * 1.15, sr * 0.5, 0, 0, TAU); ctx.fill(); }
      if (al <= 0.01) return;
      ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y); ctx.scale(sc, sc);
      const g = ctx.createRadialGradient(-sr * 0.3, -sr * 0.35, sr * 0.1, 0, 0, sr * 1.1); g.addColorStop(0, css(mixC(c, rgbOf('#d9d6cf'), 0.65), 1)); g.addColorStop(1, css(mixC(c, rgbOf('#3a3835'), 0.65), 1));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, sr, sr * 0.78, 0.15, 0, TAU); ctx.fill(); ctx.restore();
    });
  }

  R.NATURE_H = { timing, each, ncol, t1e, glow, backdrop, pitchU, ink };

  /* ====================================================== registration */
  natLook('xylophone', 'Xylophone', { custom: xylophone, pal: 'candy', light: true, tag: 'scene', desc: 'Colour bars of a xylophone struck by falling mallets' });
  natLook('raindrops', 'Raindrops', { custom: raindrops, pal: 'tide', tag: 'scene', desc: 'Drops hit a pond and send out ripples' });
  natLook('leaffall', 'Falling Leaves', { custom: leaffall, pal: 'sunset', light: true, font: 'serif', tag: 'scene', desc: 'Leaves flutter down and settle on the ground, one per note' });
  natLook('birdwire', 'Birds on a Wire', { custom: birdwire, pal: 'sakura', light: true, font: 'hand', tag: 'scene', desc: 'Birds land on power lines and chirp the notes' });
  natLook('bubblepop', 'Bubbles', { custom: bubblepop, pal: 'ocean', tag: 'scene', desc: 'Bubbles rise and pop at the surface on every note' });
  natLook('constellation', 'Constellation', { custom: constellation, pal: 'vapor', tag: 'scene', desc: 'Stars ignite on each note and join into a constellation' });
  natLook('windchime', 'Wind Chimes', { custom: windchime, pal: 'gold', font: 'serif', tag: 'scene', desc: 'Gusts of wind swing hanging chimes' });
  natLook('frogs', 'Lily Pad Frogs', { custom: frogs, pal: 'forest', tag: 'scene', desc: 'Frogs leap onto lily pads and croak the notes' });
  natLook('dominoes', 'Dominoes', { custom: dominoes, pal: 'crimson', tag: 'scene', desc: 'Domino tiles drop onto the rail and tip over' });
  natLook('fireflies', 'Fireflies', { custom: fireflies, pal: 'toxic', tag: 'scene', desc: 'Fireflies drift in and light up on each note' });
  natLook('zengarden', 'Zen Garden', { custom: zengarden, pal: 'mono', light: true, font: 'serif', tag: 'plain', desc: 'Stones fall into raked sand and leave rings' });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
