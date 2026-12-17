/* MIDI looks, round 4 (1 of 2): musicbox, bumpers, stacker, launchpad, harp, bells, ribbons, sandpile, blossom, galaxy.
 * Pure functions of (T, notes): everything a note does is derived from its own t0/t1. */
(function (R) {
  'use strict';
  const K = R.KIT, { U, TAU, clamp, lerp, css, mixC, WHITE, BLACK, hash, rr, vel, theme, stopAt, ground, soft, midi } = K;
  const { layoutFor } = R.MIDI_INTERNAL.H;
  const { timing, each, ncol, t1e, pitchU } = R.NATURE_H;
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  /* note colour fitted to the ground so light/dark/vintage all stay legible */
  const nc = (F, n, th) => { let c = ncol(F, n); const l = U.lum(c); if (th.L && l > 0.5) c = mixC(c, BLACK, clamp((l - 0.5) * 1.5, 0, 0.7)); else if (!th.L && l < 0.35) c = mixC(c, WHITE, clamp((0.35 - l) * 1.5, 0, 0.6)); return c; };
  const lay = (F) => layoutFor(F.midi, F.W, F.S, 'chromatic');
  const pulse = (T, n, k) => (T >= n.t0 ? Math.exp(-(T - n.t0) * k) : 0);
  const on = (T, n) => T >= n.t0 && T < t1e(n);

  /* ------------------------------------------------------------ music box */
  midi('pincylinder', 'Pin Cylinder', {
    pal: 'gold', light: true, desc: 'A pinned cylinder turns against a steel comb: every pin that reaches a tooth plucks it and the tooth hums',
    custom(F) {
      const { ctx, W, H } = F, { T, Lk } = timing(F), th = ground(F, 'mbox'), m = Math.min(W, H), cx = W * 0.2, cw = W * 0.74, y0 = H * 0.16, y1 = H * 0.84, L = lay(F), vib = new Float32Array(48);
      ctx.fillStyle = css(mixC(th.a1, th.bg, 0.45), 1); rr(ctx, cx, y0 - 8, cw + W * 0.04, y1 - y0 + 16, 10); ctx.fill();
      ctx.fillStyle = css(mixC(th.a0, th.bg, 0.6), 1); rr(ctx, cx + 4, y0 - 4, cw + W * 0.04 - 8, y1 - y0 + 8, 8); ctx.fill();
      for (let k = 0; k < 24; k++) { ctx.fillStyle = css(th.fg, 0.05); ctx.fillRect(cx + 6 + ((k * 28 + T * 24) % (cw)), y0, 1.5, y1 - y0); }
      each(F, T, 0.9, Lk, (n) => {
        const dt = T - n.t0, u = pitchU(L, n), y = lerp(y1 - 6, y0 + 6, u), x = cx + (n.t0 - T) / Lk * cw + 0, c = nc(F, n, th);
        if (x < cx - 20 || x > cx + cw) return;
        if (x > cx) { ctx.fillStyle = css(mixC(c, BLACK, 0.25), 1); ctx.beginPath(); ctx.arc(x, y, Math.max(3, m * 0.011), 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.55); ctx.beginPath(); ctx.arc(x - m * 0.003, y - m * 0.003, Math.max(1, m * 0.004), 0, TAU); ctx.fill(); }
        if (dt >= 0 && dt < 1.6) { const k = Math.floor(u * 47.99); vib[k] = Math.max(vib[k], vel(n) * Math.exp(-dt * 3.2) * Math.cos(dt * 60)); }
      });
      const teeth = 48, cy = (i) => lerp(y1 - 6, y0 + 6, i / (teeth - 1));
      for (let i = 0; i < teeth; i++) { const y = cy(i) + vib[i] * m * 0.012, len = cx - W * 0.02 + 0, tw = lerp(W * 0.17, W * 0.07, i / (teeth - 1)); ctx.fillStyle = css(mixC(th.fg, th.bg, 0.35), 1); ctx.fillRect(cx - tw, y - 1.4, tw, 2.8); if (Math.abs(vib[i]) > 0.05) { ctx.fillStyle = css(th.a2, Math.min(1, Math.abs(vib[i]) * 1.2)); ctx.fillRect(cx - tw, y - 1.4, tw, 2.8); } }
      ctx.fillStyle = css(th.fg, 0.8); ctx.fillRect(cx - 2, y0 - 6, 4, y1 - y0 + 12);
    },
  });

  /* ------------------------------------------------------------ pinball bumpers */
  midi('bumpers', 'Pinball Bumpers', {
    pal: 'candy', desc: 'Twelve pop bumpers, one per pitch class: each note bounces the ball off its bumper with a flash and a score',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'bump'), m = Math.min(W, H), pos = (pc) => { const a = pc / 12 * TAU - Math.PI / 2, ring = pc % 2 ? 0.36 : 0.22; return [W / 2 + Math.cos(a) * W * 0.4 * (pc % 2 ? 1 : 0.55), H / 2 + Math.sin(a) * H * 0.4 * (pc % 2 ? 1 : 0.55) + 0 * ring]; };
      const hit = new Float32Array(12), lastN = new Array(12).fill(null);
      each(F, T, 1.2, 0.2, (n) => { const pc = n.pitch % 12, dt = T - n.t0; if (dt < -0.15 || dt > 1.2) return; const a = dt >= 0 ? Math.exp(-dt * 6) * vel(n) : 0; if (a >= hit[pc]) { hit[pc] = a; } lastN[pc] = n; });
      for (let pc = 0; pc < 12; pc++) {
        const [x, y] = pos(pc), c = stopAt(th, pc / 11), r = m * 0.06 * (1 + hit[pc] * 0.25);
        if (hit[pc] > 0.02) soft(ctx, x, y, r * 3.2, c, 0.7 * hit[pc]);
        ctx.fillStyle = css(mixC(c, th.bg, 0.65 - 0.5 * hit[pc]), 1); ctx.beginPath(); ctx.arc(x, y, r * 1.18, 0, TAU); ctx.fill();
        ctx.fillStyle = css(mixC(c, th.L ? BLACK : WHITE, 0.15 + 0.4 * hit[pc]), 1); ctx.beginPath(); ctx.arc(x, y, r * 0.86, 0, TAU); ctx.fill();
        ctx.fillStyle = css(th.bg, 0.9); ctx.font = '800 ' + Math.round(r * 0.7) + 'px ' + R.FONTS.sans; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(NAMES[pc], x, y + 1);
        if (hit[pc] > 0.15) { ctx.fillStyle = css(th.fg, hit[pc]); ctx.font = '700 ' + Math.round(m * 0.03) + 'px ' + R.FONTS.mono; ctx.fillText('+' + Math.round(100 * hit[pc] + 50), x, y - r * 1.5 - (1 - hit[pc]) * m * 0.05); }
      }
      let ball = null; each(F, T, 0.5, 0.5, (n) => { const dt = T - n.t0; if (dt > -0.5 && dt <= 0.5) { const [x, y] = pos(n.pitch % 12); if (dt < 0) { const [px, py] = pos((n.pitch + 5) % 12), s = (dt + 0.5) / 0.5; ball = [lerp(px, x, s), lerp(py, y, s) - Math.sin(s * Math.PI) * m * 0.08]; } else if (!ball) { ball = [x + dt * m * 0.2, y - m * 0.07 * dt * 4]; } } });
      if (ball) { ctx.fillStyle = css(th.fg, 1); ctx.beginPath(); ctx.arc(ball[0], ball[1], m * 0.014, 0, TAU); ctx.fill(); }
    },
  });

  /* ------------------------------------------------------------ stacker */
  midi('stacker', 'Block Stacker', {
    pal: 'cyber', desc: 'Notes drop blocks into twelve columns that pile up; old blocks crumble away so the towers breathe with the music',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'stack'), cw = W * 0.86 / 12, x0 = W * 0.07, bh = Math.min(H * 0.04, cw * 0.8), base = H * 0.92, life = 2.6, cols = Array.from({ length: 12 }, () => []);
      each(F, T, life, 0.4, (n) => { const dt = T - n.t0; if (dt < -0.4 || dt > life) return; cols[n.pitch % 12].push(n); });
      ctx.fillStyle = css(th.fg, 0.2); ctx.fillRect(x0 - 4, base, cw * 12 + 8, 3);
      cols.forEach((arr, pc) => {
        arr.sort((a, b) => a.t0 - b.t0); let h = 0; if (arr.length > 14) arr.splice(0, arr.length - 14);
        arr.forEach((n) => { const dt = T - n.t0, c = nc(F, n, th), x = x0 + pc * cw, landY = base - (h + 1) * bh; const fall = dt < 0 ? 1 - (dt + 0.4) / 0.4 : 0, y = dt < 0 ? lerp(-bh, landY, (dt + 0.4) / 0.4) : landY, a = clamp((life - dt) / 1.5, 0, 1);
          if (dt >= 0 || dt > -0.4) { const sq = dt >= 0 ? Math.exp(-dt * 12) * 0.2 : 0; ctx.fillStyle = css(c, 0.25 + 0.75 * a); rr(ctx, x + 2, y + 1 - sq * bh, cw - 4, bh - 2 + sq * bh, 3); ctx.fill(); ctx.fillStyle = css(WHITE, 0.2 * a); ctx.fillRect(x + 4, y + 2 - sq * bh, cw - 8, 2); if (dt >= 0 && dt < 0.25) soft(ctx, x + cw / 2, y + bh / 2, cw, c, 0.5 * (1 - dt / 0.25)); }
          if (dt >= 0) h++; });
      });
    },
  });

  /* ------------------------------------------------------------ launchpad */
  midi('padgrid', 'Pad Grid', {
    pal: 'neon', desc: 'An 8×8 grid controller: pads light in the note colour, flare on the hit and trail off, like a performance deck',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'pad'), L = lay(F), m = Math.min(W, H) * 0.9, g = m / 8, x0 = (W - m) / 2, y0 = (H - m) / 2 + H * 0.015, lit = new Array(64).fill(null);
      ctx.fillStyle = css(mixC(th.bg, th.L ? BLACK : WHITE, 0.08), 1); rr(ctx, x0 - g * 0.12, y0 - g * 0.12, m + g * 0.24, m + g * 0.24, g * 0.25); ctx.fill();
      each(F, T, 1.6, 0.05, (n) => { const dt = T - n.t0; if (dt < 0 || dt > 1.6) return; const col = n.pitch % 8, row = clamp(Math.floor(pitchU(L, n) * 7.999), 0, 7), k = row * 8 + col, a = on(T, n) ? 1 : Math.exp(-(T - t1e(n)) * 2.2) * 0.8 + 0.05; if (!lit[k] || lit[k].a < a) lit[k] = { a, c: nc(F, n, th), f: Math.exp(-dt * 9) }; });
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const x = x0 + c * g, y = y0 + (7 - r) * g, e = lit[r * 8 + c];
        ctx.fillStyle = css(mixC(th.bg, th.fg, 0.1), 1); rr(ctx, x + g * 0.07, y + g * 0.07, g * 0.86, g * 0.86, g * 0.14); ctx.fill();
        if (e) { soft(ctx, x + g / 2, y + g / 2, g * 1.2, e.c, 0.5 * e.a); ctx.fillStyle = css(mixC(e.c, WHITE, e.f * 0.6), 0.35 + 0.65 * e.a); rr(ctx, x + g * 0.07, y + g * 0.07, g * 0.86, g * 0.86, g * 0.14); ctx.fill(); }
      }
    },
  });

  /* ------------------------------------------------------------ harp */
  midi('stringwall', 'String Wall', {
    pal: 'tide', desc: 'A string for every pitch: plucked strings bow out in a decaying wave and glow, the rest stay taut',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'harp'), L = lay(F), ns = 40, x0 = W * 0.08, x1 = W * 0.92, yt = H * 0.1, yb = H * 0.92, act = new Array(ns).fill(null);
      each(F, T, 2.4, 0.05, (n) => { const dt = T - n.t0; if (dt < 0 || dt > 2.4) return; const k = clamp(Math.round(pitchU(L, n) * (ns - 1)), 0, ns - 1); if (!act[k] || act[k].dt > dt) act[k] = { dt, v: vel(n), c: nc(F, n, th) }; });
      for (let i = 0; i < ns; i++) {
        const u = i / (ns - 1), x = lerp(x0, x1, u), ys = lerp(yb - (yb - yt) * 0.15, yt + (yb - yt) * 0.2 * (1 - u), 0) , top = lerp(yt + (yb - yt) * 0.4, yt, 1 - u * 0.0) , a = act[i], top2 = lerp(yb * 0.55, yt, 1 - u);
        ctx.strokeStyle = css(a ? a.c : th.fg, a ? 0.95 : 0.22); ctx.lineWidth = a ? 2.2 : 1.2;
        ctx.beginPath(); const N = 36; for (let k = 0; k <= N; k++) { const s = k / N, y = lerp(top2, yb, s), d = a ? a.v * Math.exp(-a.dt * 2.8) * Math.sin(a.dt * 52 + i) * Math.sin(Math.PI * s) * W * 0.018 : 0; k ? ctx.lineTo(x + d, y) : ctx.moveTo(x + d, y); } ctx.stroke();
        if (a && a.dt < 0.6) soft(ctx, x, lerp(top2, yb, 0.5), W * 0.04, a.c, 0.5 * Math.exp(-a.dt * 4));
      }
      ctx.strokeStyle = css(th.a1, 0.6); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0 - 8, yb * 0.55 + 6); for (let i = 0; i < ns; i++) { const u = i / (ns - 1); ctx.lineTo(lerp(x0, x1, u), lerp(yb * 0.55, yt, 1 - u) - 6); } ctx.stroke();
      ctx.fillStyle = css(th.a1, 0.5); ctx.fillRect(x0 - 8, yb, x1 - x0 + 16, 8);
    },
  });

  /* ------------------------------------------------------------ bells */
  midi('bells', 'Hanging Bells', {
    pal: 'gold', light: true, desc: 'A rack of bells, one per pitch class: low notes ring big bells, each strike swings its bell and the clapper flashes',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'bells'), m = Math.min(W, H), st = new Array(12).fill(null);
      each(F, T, 3, 0.05, (n) => { const dt = T - n.t0; if (dt < 0 || dt > 3) return; const pc = n.pitch % 12; if (!st[pc] || st[pc].dt > dt) st[pc] = { dt, v: vel(n), oct: n.pitch / 12, c: nc(F, n, th) }; });
      ctx.fillStyle = css(mixC(th.a1, BLACK, 0.3), 1); ctx.fillRect(W * 0.03, H * 0.09, W * 0.94, m * 0.02);
      for (let pc = 0; pc < 12; pc++) {
        const x = W * (0.07 + 0.86 * pc / 11), sz = m * (0.05 + 0.02 * (1 - ((pc * 5) % 12) / 11)), s = st[pc], ang = s ? s.v * 0.5 * Math.exp(-s.dt * 1.4) * Math.cos(s.dt * 8.5) : 0, len = H * 0.1, c = stopAt(th, pc / 11);
        ctx.save(); ctx.translate(x, H * 0.1); ctx.rotate(ang); ctx.strokeStyle = css(th.fg, 0.6); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke();
        ctx.translate(0, len); if (s && s.dt < 0.8) soft(ctx, 0, sz * 1.6, sz * 3, c, 0.5 * Math.exp(-s.dt * 4));
        ctx.fillStyle = css(mixC(c, th.bg, 0.12), 1); ctx.beginPath(); ctx.moveTo(-sz * 0.3, 0); ctx.bezierCurveTo(-sz * 0.4, sz * 0.9, -sz, sz * 1.5, -sz * 1.1, sz * 2.1); ctx.lineTo(sz * 1.1, sz * 2.1); ctx.bezierCurveTo(sz, sz * 1.5, sz * 0.4, sz * 0.9, sz * 0.3, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = css(WHITE, 0.25); ctx.beginPath(); ctx.ellipse(-sz * 0.35, sz * 1.1, sz * 0.12, sz * 0.6, 0.15, 0, TAU); ctx.fill();
        ctx.fillStyle = css(th.fg, 0.7); ctx.fillRect(-sz * 1.1, sz * 2.0, sz * 2.2, sz * 0.12); ctx.beginPath(); ctx.arc(0, sz * 2.2 + (s ? Math.sin(s.dt * 14) * sz * 0.2 * Math.exp(-s.dt * 3) : 0), sz * 0.2, 0, TAU); ctx.fill(); ctx.restore();
        ctx.fillStyle = css(th.fg, 0.55); ctx.font = '700 ' + Math.round(m * 0.026) + 'px ' + R.FONTS.sans; ctx.textAlign = 'center'; ctx.fillText(NAMES[pc], x, H * 0.1 + len + sz * 2.2 + m * 0.07);
      }
    },
  });

  /* ------------------------------------------------------------ ribbons */
  midi('ribbons', 'Silk Ribbons', {
    pal: 'sunset', desc: 'Every note is a streamer of silk: it flies in on the beat, ripples as it travels and its length is the note length',
    custom(F) {
      const { ctx, W, H } = F, { T, Lk } = timing(F), th = ground(F, 'silk'), L = lay(F), m = Math.min(W, H), px = W * 0.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      each(F, T, 1.5, Lk, (n, i) => {
        const u = pitchU(L, n), y0 = lerp(H * 0.88, H * 0.12, u), xa = px + (n.t0 - T) / Lk * (W - px), xb = px + (t1e(n) - T) / Lk * (W - px), c = nc(F, n, th), v = vel(n), a = on(T, n) ? 1 : 0.75, ph = hash(i * 2.3) * TAU;
        const xs = Math.max(xa, -20), xe = Math.min(xb, W + 20); if (xe < -20 || xs > W + 20) return;
        const wave = (x) => y0 + Math.sin(x * 0.012 + T * 2.4 + ph) * m * 0.03 * (0.4 + v) + (xa < px ? 0 : 0), N = 18;
        for (const [wd, al] of [[m * 0.03 * (0.5 + v), 0.28], [m * 0.015 * (0.5 + v), 0.9]]) { ctx.strokeStyle = css(wd > m * 0.02 ? c : mixC(c, WHITE, 0.4), al * a); ctx.lineWidth = Math.max(2, wd); ctx.beginPath(); for (let k = 0; k <= N; k++) { const x = lerp(xs, Math.max(xs + 1, xe), k / N); k ? ctx.lineTo(x, wave(x)) : ctx.moveTo(x, wave(x)); } ctx.stroke(); }
        if (T >= n.t0 && T < n.t0 + 0.4) soft(ctx, px, wave(px), m * 0.1, c, 0.6 * (1 - (T - n.t0) / 0.4));
      });
      ctx.strokeStyle = css(th.fg, 0.2); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, H); ctx.stroke();
    },
  });

  /* ------------------------------------------------------------ sandpile */
  midi('sandpile', 'Sand Dunes', {
    pal: 'sepia', light: true, desc: 'Grains fall from above at the pitch of every note and settle into dunes that grow while the music plays and slump away when it stops',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'sand'), L = lay(F), m = Math.min(W, H), NB = 90, hgt = new Float32Array(NB), floor = H * 0.9; let any = false;
      const fall = [];
      each(F, T, 14, 0.7, (n, i) => { const dt = T - n.t0, u = pitchU(L, n), c = u * (NB - 1), v = vel(n); if (dt < -0.7) return; if (dt < 0) { fall.push([u, dt, n, i]); return; } const w = 4 + 3 * v, a = Math.exp(-dt / 5) * v * 0.45; for (let k = Math.max(0, Math.floor(c - w * 2)); k <= Math.min(NB - 1, Math.ceil(c + w * 2)); k++) hgt[k] += a * Math.exp(-((k - c) * (k - c)) / (w * w)) * 0.9; any = true; });
      for (let k = 1; k < NB - 1; k++) hgt[k] = (hgt[k - 1] + hgt[k] * 2 + hgt[k + 1]) / 4;
      const prof = (k) => floor - Math.min(hgt[k], 9) * H * 0.045 - 2;
      for (let layer = 0; layer < 3; layer++) { ctx.fillStyle = css(mixC(stopAt(th, layer / 2), th.bg, 0.35 + 0.15 * layer), 1); ctx.beginPath(); ctx.moveTo(0, H); for (let k = 0; k < NB; k++) ctx.lineTo(k / (NB - 1) * W, prof(k) + (2 - layer) * H * 0.012 * -1 + layer * H * 0.02); ctx.lineTo(W, H); ctx.fill(); }
      for (const [u, dt, n, i] of fall) { const c = nc(F, n, th), x = u * W, y = lerp(-10, prof(Math.round(u * (NB - 1))), (dt + 0.7) / 0.7); for (let g = 0; g < 7; g++) { ctx.fillStyle = css(c, 0.9); ctx.beginPath(); ctx.arc(x + (hash(i + g * 3.1) - 0.5) * m * 0.02, y - g * m * 0.016, Math.max(1.5, m * 0.004), 0, TAU); ctx.fill(); } }
    },
  });

  /* ------------------------------------------------------------ blossom */
  midi('blossom', 'Blossom', {
    pal: 'candy', light: true, desc: 'A flower opens for every note on a long stem, petals unfurling on the hit and drifting away after the note ends',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'bloom'), L = lay(F), m = Math.min(W, H), base = H * 0.96;
      each(F, T, 3.2, 0.2, (n, i) => {
        const dt = T - n.t0, de = T - t1e(n); if (dt < -0.15 || dt > 3.2 + (t1e(n) - n.t0)) return;
        const u = pitchU(L, n), x = lerp(W * 0.08, W * 0.92, u) + (hash(i * 1.7) - 0.5) * W * 0.03, hh = lerp(H * 0.25, H * 0.7, 0.35 + 0.65 * hash(i * 4.3)) * (0.7 + 0.3 * vel(n)), y = base - hh * ease(clamp((dt + 0.15) / 0.35, 0, 1)), c = nc(F, n, th), op = clamp(dt / 0.45, 0, 1), fade = de > 0 ? clamp(1 - de / 2.2, 0, 1) : 1, r = m * (0.03 + 0.05 * vel(n)) * (0.4 + 0.6 * op), np = 5 + Math.floor(hash(i * 9.1) * 4), sw = Math.sin(T * 1.3 + i) * 0.04;
        ctx.strokeStyle = css(mixC(th.a1, th.bg, 0.2), 0.6 * fade); ctx.lineWidth = Math.max(1.5, m * 0.004); ctx.beginPath(); ctx.moveTo(x - hh * sw * 0.0, base); ctx.quadraticCurveTo(x + hh * 0.1 * Math.sin(i), base - hh * 0.5, x, y); ctx.stroke();
        for (let p = 0; p < np; p++) { const a = p / np * TAU + i + (de > 0 ? de * 0.6 : 0), dr = de > 0 ? de * m * 0.05 : 0, px2 = x + Math.cos(a) * r * 0.65 + (de > 0 ? Math.sin(i + p) * dr : 0), py2 = y + Math.sin(a) * r * 0.65 + (de > 0 ? dr * 1.2 : 0); ctx.save(); ctx.translate(px2, py2); ctx.rotate(a); ctx.fillStyle = css(mixC(c, th.bg, 0.08 + 0.1 * (p % 2)), 0.9 * fade); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.65, r * 0.38, 0, 0, TAU); ctx.fill(); ctx.restore(); }
        ctx.fillStyle = css(th.a2, fade); ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, TAU); ctx.fill();
        if (dt >= 0 && dt < 0.5) soft(ctx, x, y, r * 3, c, 0.45 * (1 - dt / 0.5));
      });
      function ease(x) { return 1 - Math.pow(1 - x, 3); }
    },
  });

  /* ------------------------------------------------------------ galaxy */
  midi('galaxy', 'Spiral Galaxy', {
    pal: 'cosmic', desc: 'A slowly turning spiral where every note ignites a star on the arm: low notes near the core, high notes at the rim',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'galx'), L = lay(F), m = Math.min(W, H), cx = W / 2, cy = H / 2, rot = T * 0.06, R0 = m * 0.46;
      for (let a = 0; a < 3; a++) for (let k = 0; k < 70; k++) { const s = k / 69, ang = a * TAU / 3 + s * 5.2 + rot, r = s * R0, x = cx + Math.cos(ang) * r * 1.25, y = cy + Math.sin(ang) * r * 0.78; soft(ctx, x, y, m * (0.03 + 0.03 * s), stopAt(th, s), 0.1 * (1 - s * 0.5)); }
      soft(ctx, cx, cy, m * 0.14, mixC(th.a0, WHITE, 0.5), 0.5);
      each(F, T, 4, 0.05, (n, i) => {
        const dt = T - n.t0; if (dt < 0 || dt > 4) return; const u = pitchU(L, n), arm = (n.pitch % 3), s = 0.1 + 0.9 * u, ang = arm * TAU / 3 + s * 5.2 + rot + (hash(i * 3.3) - 0.5) * 0.35, r = s * R0 + (hash(i * 1.1) - 0.5) * m * 0.03, x = cx + Math.cos(ang) * r * 1.25, y = cy + Math.sin(ang) * r * 0.78, c = nc(F, n, th), a = on(T, n) ? 1 : Math.exp(-(T - t1e(n)) * 1.1), fl = Math.exp(-dt * 6);
        soft(ctx, x, y, m * (0.03 + 0.06 * vel(n)) * (1 + fl), c, 0.7 * a); ctx.fillStyle = css(mixC(c, WHITE, 0.6 + 0.4 * fl), a); ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, m * 0.005 * (1 + fl)), 0, TAU); ctx.fill();
        if (fl > 0.05) { ctx.strokeStyle = css(c, fl * 0.7); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, m * 0.04 * (1 - fl) + 4, 0, TAU); ctx.stroke(); }
      });
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
