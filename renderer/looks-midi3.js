/* MIDI looks, round 3: machines and surfaces that the notes play.
 * highway, plinko, abacus, inkbrush, highrise.
 * Each look is a pure function of (T, notes): a note's whole life is computed from its own t0/t1,
 * so scrubbing, live playback and offline render match. Tone-aware through look.light. */
(function (R) {
  'use strict';
  const U = R.util;
  const { TAU, clamp, lerp, rgbOf, css, mixC, WHITE, BLACK, stopAt, hash, staticLayer } = U;
  const { layoutFor } = R.MIDI_INTERNAL.H;
  const { timing, each, ncol, t1e, glow, backdrop, pitchU } = R.NATURE_H;
  const rr = (c, x, y, w, h, r) => U.rrx(c, x, y, w, h, r, r);
  const mLook = (id, name, o) => R.registerLook(Object.assign({ id, name, kind: 'midi', bands: 40, fx: 'none', font: 'sans', glow: false, tag: 'scene' }, o));
  const fgOf = (F) => rgbOf(F.look.light ? F.pal.ink : '#f6f4fb');
  const vel = (n) => clamp((n.vel > 1 ? n.vel / 127 : n.vel) || 0.7, 0.25, 1);
  const ease = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

  /* ===================================================== rhythm highway */
  function highway(F) {
    const { ctx, W, H, pal, S } = F, { T, Lk } = timing(F), m = Math.min(W, H), th = !!F.look.light;
    backdrop(F, 'hwy');
    const hy = H * 0.2, by = H * 0.84, cx = W / 2, wB = Math.min(W * 0.8, H * 0.78), wT = wB * 0.2, lay = layoutFor(F.midi, W, S, 'chromatic');
    const lane = (n) => clamp(Math.floor(pitchU(lay, n) * 3.999), 0, 3);
    const colL = [0, 1, 2, 3].map((i) => (i < 3 ? rgbOf(pal.stops[i]) : mixC(rgbOf(pal.stops[0]), rgbOf(pal.stops[2]), 0.5)));
    const X = (l, s) => cx + (l - 1.5) / 4 * lerp(wT, wB, s) , Y = (s) => hy + (by - hy) * Math.pow(s, 1.5);
    // road
    ctx.fillStyle = th ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)'; ctx.beginPath(); ctx.moveTo(cx - wT / 2, hy); ctx.lineTo(cx + wT / 2, hy); ctx.lineTo(cx + wB / 2, by + 20); ctx.lineTo(cx - wB / 2, by + 20); ctx.fill();
    ctx.strokeStyle = css(fgOf(F), 0.2); ctx.lineWidth = Math.max(1, m * 0.002);
    for (let l = 0; l <= 4; l++) { ctx.beginPath(); ctx.moveTo(X(l - 0.0 + 0, 0) - (0), hy); ctx.moveTo(cx + (l - 2) / 4 * wT, hy); ctx.lineTo(cx + (l - 2) / 4 * wB, by + 20); ctx.stroke(); }
    const bs = (F.beat && F.beat.spb) || 0.5;
    for (let k = 0; k < 14; k++) { const s = ((k - ((T / bs) % 1)) / 13); if (s < 0 || s > 1) continue; const y = Y(s), w = lerp(wT, wB, s); ctx.strokeStyle = css(fgOf(F), 0.05 + 0.1 * s); ctx.beginPath(); ctx.moveTo(cx - w / 2, y); ctx.lineTo(cx + w / 2, y); ctx.stroke(); }
    const hits = [0, 0, 0, 0], hc = [null, null, null, null];
    each(F, T, 0.4, Lk, (n) => {
      const l = lane(n), z0 = (n.t0 - T) / Lk, z1 = (t1e(n) - T) / Lk, c = colL[l];
      if (n.t0 <= T && T - n.t0 < 0.3) { const a = 1 - (T - n.t0) / 0.3; if (a > hits[l]) { hits[l] = a; hc[l] = c; } }
      const sA = clamp(1 - z0, 0, 1.15), sB = clamp(1 - z1, 0, 1.15);
      if (sA < 0 || z0 > 1) return;
      const xA = X(l + 0.5 + 1.5 - 1.5 - 0, 0) * 0; const xc = (s) => cx + ((l + 0.5) - 2) / 4 * lerp(wT, wB, clamp(s, 0, 1)), wn = (s) => lerp(wT, wB, clamp(s, 0, 1)) / 4 * 0.78;
      const a = z0 < 0 ? 0.0 : 1; const ys = Y(clamp(sA, 0, 1)), ye = Y(clamp(sB, 0, 1));
      if (t1e(n) - n.t0 > 0.2 && sB < sA) { ctx.fillStyle = css(c, 0.45); ctx.beginPath(); ctx.moveTo(xc(sA) - wn(sA) * 0.3, ys); ctx.lineTo(xc(sA) + wn(sA) * 0.3, ys); ctx.lineTo(xc(sB) + wn(sB) * 0.3, ye); ctx.lineTo(xc(sB) - wn(sB) * 0.3, ye); ctx.fill(); }
      if (z0 >= -0.02) {
        const s = clamp(sA, 0, 1), h = Math.max(4, m * 0.03 * (0.4 + s)), w = wn(s);
        ctx.fillStyle = css(mixC(c, WHITE, 0.25), a * (0.35 + 0.65 * s)); rr(ctx, xc(s) - w / 2, ys - h / 2, w, h, h / 2); ctx.fill();
        ctx.fillStyle = css(WHITE, 0.45 * s); ctx.fillRect(xc(s) - w * 0.4, ys - h * 0.35, w * 0.8, Math.max(1, h * 0.18));
      }
    });
    for (let l = 0; l < 4; l++) {
      const w = wB / 4 * 0.78, x = cx + (l - 1.5) / 4 * wB, c = colL[l];
      if (hits[l] > 0) glow(ctx, x, by, w * (0.7 + 0.5 * hits[l]), mixC(c, WHITE, 0.3), 0.5 * hits[l]);
      ctx.strokeStyle = css(c, 0.9); ctx.lineWidth = Math.max(2, m * 0.005); rr(ctx, x - w / 2, by - m * 0.02, w, m * 0.04, m * 0.02); ctx.stroke();
      if (hits[l] > 0) { ctx.fillStyle = css(c, 0.7 * hits[l]); rr(ctx, x - w / 2, by - m * 0.02, w, m * 0.04, m * 0.02); ctx.fill(); }
    }
    ctx.strokeStyle = css(fgOf(F), 0.8); ctx.lineWidth = Math.max(2, m * 0.004); ctx.beginPath(); ctx.moveTo(cx - wB / 2, by); ctx.lineTo(cx + wB / 2, by); ctx.stroke();
  }
  mLook('highway', 'Rhythm Highway', { custom: highway, pal: 'cyber', tag: 'scene', desc: 'Four lanes in perspective: notes rush down the road and burst on the strike line' });

  /* ===================================================== plinko */
  function plinko(F) {
    const { ctx, W, H, pal, S, midi } = F, { T, Lk } = timing(F), m = Math.min(W, H), th = !!F.look.light;
    const NB = 24, bx0 = W * 0.1, bw = (W * 0.8) / NB, top = H * 0.16, bot = H * 0.84, pegRows = 9;
    backdrop(F, 'plinko', (g, w, h, c0) => {
      for (let r = 0; r < pegRows; r++) for (let i = 0; i <= NB; i++) { if (r % 2 && i === NB) continue; const x = bx0 + (i + (r % 2 ? 0.5 : 0)) * bw, y = top + (bot - top - H * 0.1) * (r + 0.5) / pegRows; g.fillStyle = th ? 'rgba(40,30,20,0.35)' : 'rgba(255,255,255,0.3)'; g.beginPath(); g.arc(x, y, Math.max(1.5, bw * 0.09), 0, TAU); g.fill(); }
      g.fillStyle = th ? 'rgba(40,30,20,0.12)' : 'rgba(255,255,255,0.08)'; g.fillRect(bx0, bot - H * 0.08, w * 0.8, H * 0.08);
      for (let i = 0; i <= NB; i++) { g.fillStyle = th ? 'rgba(40,30,20,0.4)' : 'rgba(255,255,255,0.3)'; g.fillRect(bx0 + i * bw - 0.75, bot - H * 0.08, 1.5, H * 0.08); }
    });
    const lay = layoutFor(midi, W, S, 'chromatic'), binOf = (n) => clamp(Math.floor(pitchU(lay, n) * (NB - 0.001)), 0, NB - 1), rg = bot - H * 0.1;
    const lit = new Float32Array(NB).fill(9), litC = new Array(NB);
    each(F, T, 0.9, Lk, (n, i) => {
      const b = binOf(n), tau = 1 - (n.t0 - T) / Lk, xBin = bx0 + (b + 0.5) * bw;
      if (tau >= 1) { const a = T - n.t0; if (a < lit[b]) { lit[b] = a; litC[b] = ncol(F, n); } return; }
      if (tau <= 0) return;
      const sway = Math.sin(tau * 11 + hash(i) * 6) * bw * 1.6 * (1 - tau) * (1 - tau), x0 = xBin + (hash(i * 1.7) - 0.5) * bw * 8;
      const x = lerp(x0, xBin, ease(tau)) + sway, y = top + (rg - top) * tau * tau, r = Math.max(3, bw * (0.2 + 0.12 * vel(n)));
      const c = ncol(F, n); ctx.fillStyle = css(mixC(c, WHITE, 0.3), 1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.28, 0, TAU); ctx.fill();
    });
    for (let b = 0; b < NB; b++) {
      const a = lit[b]; if (a > 0.7) continue; const c = litC[b], k = 1 - a / 0.7, x = bx0 + (b + 0.5) * bw;
      ctx.fillStyle = css(c, 0.75 * k); ctx.fillRect(bx0 + b * bw + 1, bot - H * 0.08, bw - 2, H * 0.08);
      glow(ctx, x, rg + H * 0.02, bw * (1.2 + 1.2 * (1 - k)), mixC(c, WHITE, 0.4), 0.45 * k);
      ctx.fillStyle = css(mixC(c, WHITE, 0.4), k); ctx.beginPath(); ctx.arc(x, rg - (1 - k) * H * 0.05 - bw * 0.2, Math.max(2, bw * 0.28 * k), 0, TAU); ctx.fill();
    }
  }
  mLook('plinko', 'Plinko', { custom: plinko, pal: 'candy', tag: 'scene', desc: 'Balls tumble through pegs and drop into the slot of their pitch exactly on the beat' });

  /* ===================================================== abacus */
  function abacus(F) {
    const { ctx, W, H, pal } = F, { T } = timing(F), m = Math.min(W, H), th = !!F.look.light;
    backdrop(F, 'abacus', (g, w, h) => { g.fillStyle = th ? 'rgba(90,55,25,0.18)' : 'rgba(255,255,255,0.05)'; g.fillRect(w * 0.07, h * 0.16, w * 0.86, h * 0.68); g.strokeStyle = th ? 'rgba(90,55,25,0.6)' : 'rgba(255,255,255,0.3)'; g.lineWidth = Math.max(3, h * 0.012); g.strokeRect(w * 0.07, h * 0.16, w * 0.86, h * 0.68); });
    const rows = 12, nb = 12, x0 = W * 0.1, x1 = W * 0.9, y0 = H * 0.2, y1 = H * 0.8, rh = (y1 - y0) / rows, bwid = Math.min((x1 - x0) / (nb + 2.2), rh * 1.6), travel = (x1 - x0) - nb * bwid;
    const state = new Float32Array(rows * nb).fill(-1), col = new Array(rows * nb), start = new Float32Array(rows * nb);
    each(F, T, 4, 0, (n, i) => {
      if (n.t0 > T) return;
      const r = n.pitch % 12, b = Math.floor(hash(i * 3.17) * nb), k = r * nb + b;
      if (n.t0 >= start[k] || state[k] < 0) { start[k] = n.t0; state[k] = t1e(n); col[k] = ncol(F, n); }
    });
    for (let r = 0; r < rows; r++) {
      const cy = y0 + (r + 0.5) * rh;
      ctx.strokeStyle = th ? 'rgba(60,35,15,0.7)' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(1.5, m * 0.004); ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.stroke();
      for (let b = 0; b < nb; b++) {
        const k = r * nb + b; let s = 0;
        if (state[k] >= 0) { const a = T - start[k], hold = state[k] + 0.5, back = T - hold; s = back > 0 ? 1 - ease(back / 0.35) : ease(a / 0.12); }
        const x = x0 + b * bwid + s * travel + bwid / 2, c = state[k] >= 0 && s > 0.02 ? col[k] : null, base = rgbOf(pal.stops[(r % 3)]), cc = c ? mixC(mixC(base, c, 0.6), WHITE, 0.1) : mixC(mixC(base, th ? rgbOf('#8a5a2b') : BLACK, 0.55), WHITE, 0);
        ctx.fillStyle = css(cc, 1); ctx.beginPath(); ctx.ellipse(x, cy, bwid * 0.5, rh * 0.38, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.ellipse(x - bwid * 0.1, cy - rh * 0.1, bwid * 0.28, rh * 0.1, 0, 0, TAU); ctx.fill();
        if (c && s > 0.9) glow(ctx, x, cy, bwid * 0.9, mixC(c, WHITE, 0.3), 0.25);
      }
    }
  }
  mLook('abacus', 'Abacus', { custom: abacus, pal: 'sepia', light: true, tag: 'scene', desc: 'Twelve rods, one per pitch class: beads slide across on every note and slip back after' });

  /* ===================================================== ink brush */
  function inkbrush(F) {
    const { ctx, W, H, pal, S, midi } = F, { T, Lk } = timing(F), m = Math.min(W, H), th = !!F.look.light;
    backdrop(F, 'ink', (g, w, h) => {
      for (let i = 0; i < 260; i++) { g.fillStyle = th ? 'rgba(120,90,50,' + (0.02 + 0.05 * hash(i * 1.7)).toFixed(3) + ')' : 'rgba(255,255,255,' + (0.015 + 0.03 * hash(i * 1.7)).toFixed(3) + ')'; g.fillRect(hash(i * 2.3) * w, hash(i * 4.1) * h, 1 + hash(i * 7.7) * 22, 1); }
    });
    const lay = layoutFor(midi, W, S, 'chromatic'), px = W * 0.3, span = W * 0.62, yTop = H * 0.18, yBot = H * 0.8, fg = fgOf(F);
    ctx.strokeStyle = css(fg, 0.25); ctx.lineWidth = Math.max(1, m * 0.002); ctx.beginPath(); ctx.moveTo(px, H * 0.12); ctx.lineTo(px, H * 0.88); ctx.stroke();
    each(F, T, Lk * 0.5, Lk * 0.85, (n, i) => {
      const u = pitchU(lay, n), y = lerp(yBot, yTop, u) + (hash(i * 2.3) - 0.5) * H * 0.012;
      const xs = px + (n.t0 - T) / Lk * span, xe = px + (t1e(n) - T) / Lk * span, len = Math.max(m * 0.04, xe - xs), thick = m * (0.012 + 0.022 * vel(n)), c = ncol(F, n);
      const age = T - n.t0, fut = n.t0 > T, fade = clamp(1 - Math.max(0, age - 1) / (Lk * 0.45), 0, 1), a = (fut ? 0.35 : 0.9) * fade;
      if (a <= 0.01) return;
      const ink = th ? mixC(rgbOf(pal.ink), c, 0.1) : mixC(WHITE, c, 0.3);
      ctx.fillStyle = css(ink, a); ctx.beginPath();
      const N = 14;
      for (let k = 0; k <= N; k++) { const s = k / N, w = thick * (Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.85 + 0.08)), 0.6) * (1 - 0.45 * s) + 0.1), x = xs + len * s, yy = y + Math.sin(s * 5 + i) * thick * 0.18; k ? ctx.lineTo(x, yy - w / 2) : ctx.moveTo(x, yy - w / 2); }
      for (let k = N; k >= 0; k--) { const s = k / N, w = thick * (Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.85 + 0.08)), 0.6) * (1 - 0.45 * s) + 0.1), x = xs + len * s, yy = y + Math.sin(s * 5 + i) * thick * 0.18; ctx.lineTo(x, yy + w / 2); }
      ctx.closePath(); ctx.fill();
      if (age >= 0 && age < 0.5) { const k = 1 - age / 0.5; ctx.fillStyle = css(ink, a * 0.5 * k); ctx.beginPath(); ctx.arc(xs, y, thick * (0.8 + 1.1 * (1 - k)), 0, TAU); ctx.fill(); }
      ctx.fillStyle = css(th ? rgbOf(pal.paper) : rgbOf(pal.bg[0]), 0.5 * a); for (let k = 0; k < 3; k++) ctx.fillRect(xs + len * hash(i * 3.3 + k), y - thick * 0.3 + hash(i + k * 7) * thick * 0.5, Math.max(1, len * 0.04), Math.max(1, thick * 0.08));
    });
    const sz = m * 0.075, sx = W * 0.86, sy = H * 0.84; ctx.fillStyle = css(rgbOf(th ? '#b3261e' : '#e0463c'), 0.9); rr(ctx, sx, sy, sz, sz, sz * 0.12); ctx.fill();
    ctx.fillStyle = css(th ? rgbOf(pal.paper) : rgbOf(pal.bg[0]), 1); ctx.font = '700 ' + Math.round(sz * 0.62) + 'px ' + R.FONTS.serif; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♪', sx + sz / 2, sy + sz * 0.53);
  }
  mLook('inkbrush', 'Ink Brush', { custom: inkbrush, pal: 'mono', light: true, font: 'serif', tag: 'scene', desc: 'Every note is a brush stroke on rice paper: pressure swells, the tail dries out, and a red seal sits in the corner' });

  /* ===================================================== high-rise */
  function highrise(F) {
    const { ctx, W, H, pal, S, midi } = F, { T } = timing(F), m = Math.min(W, H);
    const rows = 16, cols = 24;
    backdrop(F, 'rise', (g, w, h, c0) => {
      for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.1 + 0.4 * hash(i * 2.9)).toFixed(2) + ')'; const r = 0.6 + hash(i * 4.3) * 1.2; g.fillRect(hash(i * 1.7) * w, hash(i * 3.1) * h * 0.5, r, r); }
      g.fillStyle = 'rgba(0,0,0,0.5)';
      const bx = [0, 0.18, 0.42, 0.62, 0.8], bh = [0.55, 0.78, 0.6, 0.85, 0.5];
      bx.forEach((x, i) => { g.fillRect(x * w, h * (1 - bh[i] * 0.78), w * (i === 4 ? 0.2 : 0.22), h); });
    });
    const x0 = W * 0.05, x1 = W * 0.95, wcw = (x1 - x0) / cols, y1 = H * 0.96, ph = H * 0.78, wch = ph / rows, lay = layoutFor(midi, W, S, 'chromatic');
    const key = (c, r) => r * cols + c, on = new Float32Array(rows * cols).fill(-9), col = new Array(rows * cols);
    each(F, T, 3, 0, (n, i) => {
      if (n.t0 > T) return;
      const c = clamp(Math.floor(pitchU(lay, n) * (cols - 0.001)), 0, cols - 1), r = Math.floor(hash(i * 5.1) * rows), k = key(c, r), end = t1e(n);
      const age = T - end; if (age < 2.2 && (on[k] < -5 || end > on[k])) { on[k] = end; col[k] = ncol(F, n); }
    });
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const k = key(c, r), x = x0 + c * wcw + wcw * 0.18, y = y1 - (r + 1) * wch + wch * 0.18, ww = wcw * 0.64, hh = wch * 0.64;
      ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fillRect(x, y, ww, hh);
      if (on[k] > -5) { const left = T - on[k]; const a = left < 0 ? 1 : Math.max(0, 1 - left / 2.2); if (a > 0.02) { const cc = mixC(col[k], rgbOf('#ffe9a8'), 0.45); if (a > 0.5) glow(ctx, x + ww / 2, y + hh / 2, wcw * 1.2, cc, 0.3 * a); ctx.fillStyle = css(cc, a); ctx.fillRect(x, y, ww, hh); } }
    }
    const mx = W * 0.84, my = H * 0.12, mr = m * 0.045; ctx.fillStyle = 'rgba(255,245,220,0.9)'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
    ctx.fillStyle = css(rgbOf(pal.bg[0]), 0.95); ctx.beginPath(); ctx.arc(mx + mr * 0.4, my - mr * 0.1, mr * 0.9, 0, TAU); ctx.fill();
  }
  mLook('highrise', 'High-Rise', { custom: highrise, pal: 'tide', tag: 'scene', desc: 'A night skyline: windows light across the towers as notes play and fade back to dark' });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
