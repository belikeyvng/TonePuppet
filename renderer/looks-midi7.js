/* MIDI looks, round 6: robot puppets, from the TonePuppet mark.
 * tonepuppet, robotkeys, botchoir, dotroll, robotxylo, controlpanel, eyegrid, noteparade. Pure functions of (T, notes). Needs R.KIT.bot from looks-audio7.js. */
(function (R) {
  'use strict';
  const K = R.KIT, { U, TAU, clamp, lerp, css, mixC, WHITE, BLACK, hash, rr, vel, stopAt, ground, soft, midi, bot } = K;
  const { layoutFor } = R.MIDI_INTERNAL.H;
  const { timing, each, ncol, t1e, pitchU } = R.NATURE_H;
  const nc = (F, n, th) => { let c = ncol(F, n); const l = U.lum(c); if (th.L && l > 0.5) c = mixC(c, BLACK, clamp((l - 0.5) * 1.5, 0, 0.7)); else if (!th.L && l < 0.35) c = mixC(c, WHITE, clamp((0.35 - l) * 1.5, 0, 0.6)); return c; };
  const lay = (F) => layoutFor(F.midi, F.W, F.S, 'chromatic');
  const on = (T, n) => T >= n.t0 && T < t1e(n);
  const line = (c, x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
  const feat = (c) => (U.lum(c) > 0.45 ? mixC(c, BLACK, 0.86) : mixC(c, WHITE, 0.92));
  const blinkAt = (t, k) => { const p = (t + k * 1.7) % 3.3; return p < 0.16 ? Math.sin(p / 0.16 * Math.PI) : 0; };
  const act = (e) => (e ? (e.held ? 1 : Math.exp(-e.off * 3)) : 0);
  /* latest hit per bin: {dt, v, c, held, off} */
  function bins(F, th, T, count, keyFn, span) {
    const out = new Array(count).fill(null);
    each(F, T, span, 0.05, (n) => { const dt = T - n.t0; if (dt < 0 || dt > span + (t1e(n) - n.t0)) return; const k = keyFn(n); if (k < 0 || k >= count) return; const held = on(T, n), off = held ? 0 : T - t1e(n); if (!out[k] || out[k].dt > dt) out[k] = { dt, v: vel(n), c: nc(F, n, th), held, off, n }; });
    return out;
  }
  const latest = (b) => b.reduce((m, e) => (e && (!m || e.dt < m.dt) ? e : m), null);
  /* 5 mouth bars that wiggle while the bin is sounding */
  const talk = (e, T, i, n) => { const a = e ? act(e) * (0.4 + 0.6 * e.v) : 0; return Array.from({ length: n || 5 }, (_, k) => a * (0.35 + 0.65 * Math.abs(Math.sin(T * 13 + k * 1.7 + i * 2.1)))); };
  const dots = () => (g, w, h, th) => { const st = Math.min(w, h) / 22; g.fillStyle = css(th.fg, th.L ? 0.13 : 0.1); for (let y = st / 2; y < h; y += st) for (let x = st / 2; x < w; x += st) { g.beginPath(); g.arc(x, y, Math.max(1, st * 0.055), 0, TAU); g.fill(); } };

  /* ------------------------------------------------------------ TonePuppet */
  midi('tonepuppetm', 'TonePuppet', {
    pal: 'riso', light: true, desc: 'The TonePuppet mark itself: the robot hangs from its red crossbar, its five mouth bars follow the pitch range being played, and its eyes look toward each new note',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'tpm', dots()), L = lay(F), s = Math.min(W * 0.5, H * 0.74), b = bins(F, th, T, 5, (n) => clamp(Math.floor(pitchU(L, n) * 5), 0, 4), 1.2), last = latest(b);
      const hop = last ? Math.exp(-last.dt * 7) * last.v : 0, px = last ? (pitchU(L, last.n) - 0.5) * 2 : 0, tilt = last ? px * 0.06 * Math.exp(-last.dt * 1.5) : 0, cx = W / 2, barY = H * 0.09, rot = Math.sin(T * 1.3) * 0.03 + tilt * 0.6, yc = H * 0.56 - hop * s * 0.08;
      const red = th.a0, body = last ? mixC(th.a2, last.c, 0.35 * act(last)) : th.a2, edge = th.L ? mixC(th.fg, th.bg, 0.1) : null, barW = s * 1.12, bw = Math.max(5, s * 0.07), a = barW * 0.237, ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(rot), sr = Math.sin(rot), ty = -s * 0.41;
      each(F, T, 0.7, 0.05, (n) => { const dt = T - n.t0; if (dt < 0 || dt > 0.7) return; ctx.strokeStyle = css(nc(F, n, th), (1 - dt / 0.7) * 0.3 * vel(n)); ctx.lineWidth = Math.max(2, 5 * sc); ctx.beginPath(); ctx.arc(cx, yc, s * (0.55 + dt * 0.8), 0, TAU); ctx.stroke(); });
      ctx.fillStyle = css(th.fg, 0.13); ctx.beginPath(); ctx.ellipse(cx, H * 0.95, s * (0.4 - hop * 0.04), s * 0.04, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = css(th.fg, 0.8); ctx.lineWidth = Math.max(2, 2.4 * sc);
      for (const d of [-1, 1]) line(ctx, cx + ct * d * a, barY + st * d * a, cx + d * 0.265 * s * cr - ty * sr, yc + d * 0.265 * s * sr + ty * cr);
      ctx.save(); ctx.translate(cx, barY); ctx.rotate(tilt); ctx.fillStyle = css(red, 1); rr(ctx, -barW / 2, -bw / 2, barW, bw, bw / 2); ctx.fill(); if (edge) { ctx.strokeStyle = css(edge, 1); ctx.lineWidth = Math.max(1.5, 2 * sc); ctx.stroke(); } ctx.restore();
      bot(ctx, cx, yc, s, { c: body, edge, mouth: b.map((e) => (e ? act(e) * (0.3 + 0.7 * e.v) : 0)), look: [px * 0.9, last ? -0.3 * last.v : 0], blink: blinkAt(T, 0), rot, feat: th.L ? mixC(th.fg, th.bg, 0.05) : feat(body) });
    },
  });

  /* ------------------------------------------------------------ robot keys */
  midi('robotkeys', 'Robot Keys', {
    pal: 'cyber', desc: 'A robot whose mouth is a piano: two octaves of keys across its face press down in the note colour, and its eyes follow the latest note',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'rkey', dots()), K24 = 24, b = bins(F, th, T, K24, (n) => (n.pitch % 12) + 12 * (Math.floor(n.pitch / 12) % 2), 1.4), last = latest(b);
      const bw = Math.min(W * 0.78, H * 1.15), bh = bw * 0.7, cx = W / 2, cy = H * 0.5, body = mixC(th.a1, th.bg, th.L ? 0.05 : 0.0), f = feat(body), lx = last ? (last.n.pitch % 24 / 24 - 0.5) * 2 : 0;
      ctx.fillStyle = css(body, 1); rr(ctx, cx - bw / 2, cy - bh / 2, bw, bh, bw * 0.1); ctx.fill();
      ctx.strokeStyle = css(th.fg, 0.6); ctx.lineWidth = Math.max(3, bw * 0.01); line(ctx, cx, cy - bh / 2, cx, cy - bh * 0.62); ctx.fillStyle = css(th.a0, 1); ctx.beginPath(); ctx.arc(cx, cy - bh * 0.64, bw * 0.025, 0, TAU); ctx.fill(); if (last) soft(ctx, cx, cy - bh * 0.64, bw * 0.12, last.c, 0.5 * act(last));
      for (const d of [-1, 1]) { const ex = cx + d * bw * 0.2, ey = cy - bh * 0.26, r = bw * 0.07; ctx.fillStyle = css(f, 1); ctx.beginPath(); ctx.ellipse(ex, ey, r, Math.max(r * 0.2, r * (1 - blinkAt(T, 3))), 0, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.85); ctx.beginPath(); ctx.arc(ex + lx * r * 0.35 - r * 0.25, ey - r * 0.3, r * 0.22, 0, TAU); ctx.fill(); }
      const kw = bw * 0.84, kx = cx - kw / 2, ky = cy - bh * 0.02, kh = bh * 0.46, wk = [0, 2, 4, 5, 7, 9, 11], bk = [1, 3, 6, 8, 10], ww = kw / 14;
      ctx.fillStyle = css(mixC(f, body, 0.2), 1); rr(ctx, kx - ww * 0.25, ky - ww * 0.25, kw + ww * 0.5, kh + ww * 0.5, ww * 0.3); ctx.fill();
      for (let i = 0; i < 14; i++) { const k = wk[i % 7] + 12 * Math.floor(i / 7), e = b[k], a = act(e), dn = e ? a * 0.07 * kh : 0; ctx.fillStyle = css(e ? mixC(WHITE, e.c, 0.85 * a) : WHITE, 1); rr(ctx, kx + i * ww + ww * 0.04, ky, ww * 0.92, kh + dn * 0.2 - dn, ww * 0.12); ctx.fill(); }
      for (let i = 0; i < 14; i++) { const o = i % 7; if (o === 2 || o === 6) continue; const idx = [0, 1, 3, 4, 5][[0, 1, 3, 4, 5].indexOf(o)]; const k = bk[[0, 1, 3, 4, 5].indexOf(o)] + 12 * Math.floor(i / 7), e = b[k], a = act(e); ctx.fillStyle = css(e ? mixC(mixC(f, BLACK, 0.3), e.c, 0.9 * a) : mixC(f, BLACK, 0.3), 1); rr(ctx, kx + (i + 1) * ww - ww * 0.3, ky, ww * 0.6, kh * 0.62 - (e ? a * kh * 0.03 : 0), ww * 0.1); ctx.fill(); }
    },
  });

  /* ------------------------------------------------------------ bot choir */
  midi('botchoir', 'Bot Choir', {
    pal: 'orchid', desc: 'Six robots on risers, low to high: a note in a robot\'s range makes it pop up and sing with its mouth bars for as long as the note is held',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'bch', dots()), L = lay(F), N = 6, s = Math.min(W * 0.14, H * 0.3), b = bins(F, th, T, N, (n) => clamp(Math.floor(pitchU(L, n) * N), 0, N - 1), 1.5);
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), x = W * (0.1 + 0.16 * i), base = H * (0.78 - 0.08 * Math.sin(u * Math.PI)), e = b[i], a = act(e), rise = e ? (1 - Math.exp(-e.dt * 14)) * a : 0, c = e ? e.c : mixC(stopAt(th, u), th.bg, 0.5), y = base - s * 0.45 - rise * s * 0.4;
        ctx.fillStyle = css(mixC(th.fg, th.bg, 0.86), 1); rr(ctx, x - s * 0.6, base, s * 1.2, H - base, s * 0.12); ctx.fill();
        ctx.fillStyle = css(mixC(c, th.bg, 0.4), 1); rr(ctx, x - s * 0.34, base - s * 0.3, s * 0.68, s * 0.34, s * 0.08); ctx.fill();
        if (e && a > 0.2) soft(ctx, x, y, s, e.c, 0.45 * a);
        bot(ctx, x, y, s, { c, mouth: talk(e, T, i), look: [Math.sin(T * 0.8 + i) * 0.8, 0.3], blink: blinkAt(T, i), rot: e ? Math.sin(T * 9 + i) * 0.04 * a : 0 });
      }
    },
  });

  /* ------------------------------------------------------------ dot roll */
  midi('dotroll', 'Dot Roll', {
    pal: 'amber', desc: 'A dot-matrix piano roll in an LED panel: notes slide in from the right as lit dots, hit the playhead and drift off to the left, higher pitch = higher row',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'drl'), L = lay(F), m = Math.min(W, H), cols = 64, rows = 26, pw = W * 0.92, ph = H * 0.84, x0 = (W - pw) / 2, y0 = (H - ph) / 2, cw = pw / cols, ch = ph / rows, r = Math.min(cw, ch) * 0.34, span = 5, ph0 = 0.7, cT = span / cols;
      ctx.fillStyle = css(mixC(th.fg, th.bg, th.L ? 0.9 : 0.86), 1); rr(ctx, x0 - cw, y0 - ch, pw + cw * 2, ph + ch * 2, cw * 1.5); ctx.fill();
      ctx.fillStyle = css(th.fg, 0.1); for (let c = 0; c < cols; c++) for (let rw = 0; rw < rows; rw++) { ctx.beginPath(); ctx.arc(x0 + (c + 0.5) * cw, y0 + (rw + 0.5) * ch, r * 0.55, 0, TAU); ctx.fill(); }
      const lit = new Map();
      each(F, T, span * ph0 + 0.2, span * (1 - ph0) + 0.2, (n) => {
        const rw = clamp(Math.round((1 - pitchU(L, n)) * (rows - 1)), 0, rows - 1), cA = Math.floor(ph0 * cols + (n.t0 - T) / cT), cB = Math.floor(ph0 * cols + (t1e(n) - T) / cT), c = nc(F, n, th), v = vel(n);
        for (let k = Math.max(0, cA); k <= Math.min(cols - 1, Math.max(cA, cB)); k++) { const key = rw * 100 + k, was = lit.get(key); if (!was || v > was.v) lit.set(key, { c, v, head: k === cA }); }
      });
      lit.forEach((q, key) => { const rw = Math.floor(key / 100), k = key % 100, x = x0 + (k + 0.5) * cw, y = y0 + (rw + 0.5) * ch, pastD = Math.max(0, (ph0 * cols - k) / (ph0 * cols)), a = 0.35 + 0.65 * (1 - pastD), nowK = Math.abs(k - ph0 * cols) < 1.5; if (nowK) soft(ctx, x, y, r * 4, q.c, 0.4); ctx.fillStyle = css(q.head ? mixC(q.c, WHITE, 0.3) : q.c, a); ctx.beginPath(); ctx.arc(x, y, r * (0.8 + 0.3 * q.v), 0, TAU); ctx.fill(); });
      ctx.fillStyle = css(th.a0, 0.35); ctx.fillRect(x0 + ph0 * pw - cw * 0.5, y0, cw, ph);
    },
  });

  /* ------------------------------------------------------------ robot xylophone */
  midi('robotxylo', 'Robot Xylophone', {
    pal: 'sunset', desc: 'A robot plays a xylophone with two mallet arms: the left arm takes the lower bars, the right arm the upper ones, and each bar rings in the note colour',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'rxy', dots()), NB = 12, m = Math.min(W, H), b = bins(F, th, T, NB, (n) => n.pitch % 12, 1.6), bl = bins(F, th, T, 1, (n) => (n.pitch % 12 < 6 ? 0 : -1), 1.2)[0], br = bins(F, th, T, 1, (n) => (n.pitch % 12 >= 6 ? 0 : -1), 1.2)[0];
      const s = Math.min(W * 0.26, H * 0.4), hx = W / 2, hy = H * 0.26, by = H * 0.62, bw0 = W * 0.82;
      for (let i = 0; i < NB; i++) { const u = i / (NB - 1), len = H * (0.3 - 0.12 * u), x = W * 0.09 + bw0 * u, w = bw0 / NB * 0.78, e = b[i], a = e ? Math.exp(-e.dt * 2.2) : 0, sw = e ? Math.sin(e.dt * 30) * a * 0.04 : 0, c = e ? e.c : mixC(stopAt(th, u), th.bg, 0.4);
        ctx.fillStyle = css(th.fg, 0.25); rr(ctx, x - w * 0.12, by - 4, w * 0.24, 8 + len * 0.1, 2); ctx.fill();
        ctx.save(); ctx.translate(x, by + len * 0.5); ctx.rotate(sw); if (a > 0.1) soft(ctx, 0, 0, len, c, 0.4 * a); ctx.fillStyle = css(mixC(c, WHITE, 0.15 * a), 1); rr(ctx, -w / 2, -len / 2, w, len, w * 0.3); ctx.fill(); ctx.fillStyle = css(WHITE, 0.22); ctx.fillRect(-w * 0.3, -len * 0.45, w * 0.12, len * 0.9); ctx.restore(); }
      ctx.strokeStyle = css(th.fg, 0.4); ctx.lineWidth = Math.max(3, m * 0.01); line(ctx, W * 0.07, by - 4, W * 0.93, by - 4);
      const body = th.a1, f = feat(body), last = latest([bl, br]);
      for (const d of [-1, 1]) { const e = d < 0 ? bl : br, tgt = e ? (e.n.pitch % 12) / (NB - 1) : d < 0 ? 0.3 : 0.7, tx = W * 0.09 + bw0 * tgt, drop = e ? 1 - Math.exp(-e.dt * 10) : 1, ty = by - H * 0.02 - H * 0.12 * (e ? drop : 1), sx = hx + d * s * 0.5, sy = hy + s * 0.3, ex = lerp(sx + d * s * 0.3, tx, 0.7) , ey = lerp(sy + s * 0.5, ty, 0.5) - H * 0.03;
        ctx.strokeStyle = css(mixC(body, th.bg, 0.3), 1); ctx.lineCap = 'round'; ctx.lineWidth = Math.max(5, s * 0.07); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(ex, ey, tx, ty + H * 0.03); ctx.stroke();
        ctx.strokeStyle = css(th.fg, 0.7); ctx.lineWidth = Math.max(2, s * 0.025); line(ctx, tx, ty + H * 0.03, tx + d * m * 0.01, ty - H * 0.03); ctx.fillStyle = css(th.a0, 1); ctx.beginPath(); ctx.arc(tx + d * m * 0.01, ty - H * 0.035, m * 0.014, 0, TAU); ctx.fill(); }
      bot(ctx, hx, hy, s, { c: body, mouth: [0, 1, 2, 3, 4].map((k) => (last ? act(last) * (0.3 + 0.7 * Math.abs(Math.sin(T * 13 + k * 1.7))) : 0)), look: [last ? ((last.n.pitch % 12) / 11 - 0.5) * 1.6 : 0, 0.7], blink: blinkAt(T, 4), feat: f });
    },
  });

  /* ------------------------------------------------------------ control panel */
  midi('controlpanel', 'Robot Panel', {
    pal: 'toxic', desc: 'The chest panel of a robot: twelve lamps light for the twelve note names, and three VU needles swing with the low, middle and high notes',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'cpn', dots()), L = lay(F), m = Math.min(W, H), pw = Math.min(W * 0.9, H * 1.5), ph = pw * 0.6, cx = W / 2, cy = H / 2, x0 = cx - pw / 2, y0 = cy - ph / 2;
      const lamps = bins(F, th, T, 12, (n) => n.pitch % 12, 1.4), vu = bins(F, th, T, 3, (n) => clamp(Math.floor(pitchU(L, n) * 3), 0, 2), 0.9), body = mixC(th.fg, th.bg, th.L ? 0.84 : 0.8), f = th.fg;
      ctx.fillStyle = css(body, 1); rr(ctx, x0, y0, pw, ph, pw * 0.05); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.35); ctx.lineWidth = Math.max(2, 3 * sc); ctx.stroke();
      for (const [sx, sy] of [[0.04, 0.06], [0.96, 0.06], [0.04, 0.94], [0.96, 0.94]]) { ctx.fillStyle = css(th.fg, 0.35); ctx.beginPath(); ctx.arc(x0 + pw * sx, y0 + ph * sy, pw * 0.012, 0, TAU); ctx.fill(); ctx.strokeStyle = css(body, 1); ctx.lineWidth = Math.max(1, sc); line(ctx, x0 + pw * sx - pw * 0.008, y0 + ph * sy - pw * 0.004, x0 + pw * sx + pw * 0.008, y0 + ph * sy + pw * 0.004); }
      for (let i = 0; i < 3; i++) { const mx = x0 + pw * (0.2 + 0.3 * i), my = y0 + ph * 0.34, mr = pw * 0.12, e = vu[i], a = e ? (e.held ? e.v : e.v * Math.exp(-e.off * 2.5)) : 0, ang = lerp(-2.3, -0.84, clamp(a, 0, 1)) + (e ? Math.sin(T * 40) * 0.015 * a : 0);
        ctx.fillStyle = css(th.L ? WHITE : mixC(th.bg, BLACK, 0.5), 1); rr(ctx, mx - mr, my - mr * 0.75, mr * 2, mr * 1.5, mr * 0.2); ctx.fill();
        ctx.strokeStyle = css(f, 0.5); ctx.lineWidth = Math.max(1, 1.4 * sc); for (let k = 0; k <= 8; k++) { const q = lerp(-2.3, -0.84, k / 8); line(ctx, mx + Math.cos(q) * mr * 0.78, my + mr * 0.55 + Math.sin(q) * mr * 0.78, mx + Math.cos(q) * mr * 0.9, my + mr * 0.55 + Math.sin(q) * mr * 0.9); }
        ctx.strokeStyle = css(k3(th, i), 1); ctx.lineWidth = Math.max(2, 3 * sc); line(ctx, mx, my + mr * 0.55, mx + Math.cos(ang) * mr * 0.85, my + mr * 0.55 + Math.sin(ang) * mr * 0.85); ctx.fillStyle = css(f, 1); ctx.beginPath(); ctx.arc(mx, my + mr * 0.55, mr * 0.07, 0, TAU); ctx.fill(); }
      for (let i = 0; i < 12; i++) { const rw = i < 6 ? 0 : 1, c = i % 6, lx = x0 + pw * (0.12 + 0.152 * c), ly = y0 + ph * (0.7 + 0.17 * rw), r = pw * 0.043, e = lamps[i], a = act(e), col = e ? e.c : stopAt(th, i / 11);
        ctx.fillStyle = css(mixC(th.fg, th.bg, 0.7), 1); ctx.beginPath(); ctx.arc(lx, ly, r * 1.25, 0, TAU); ctx.fill(); if (a > 0.05) soft(ctx, lx, ly, r * 4, col, 0.55 * a);
        ctx.fillStyle = css(a > 0.05 ? mixC(mixC(col, th.bg, 0.55), col, a) : mixC(col, th.bg, 0.78), 1); ctx.beginPath(); ctx.arc(lx, ly, r, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.25 + 0.4 * a); ctx.beginPath(); ctx.arc(lx - r * 0.3, ly - r * 0.3, r * 0.28, 0, TAU); ctx.fill(); }
    },
  });
  const k3 = (th, i) => [th.a0, th.a1, th.a2][i];

  /* ------------------------------------------------------------ eye grid */
  midi('eyegrid', 'Eye Grid', {
    pal: 'vapor', desc: 'Twelve robot eyes, one per note name: each one blinks open when its note plays and looks up or down depending on the octave, staying wide while held',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'eyg'), cols = W / H > 1.5 ? 6 : 4, rows = 12 / cols, cw = W / cols, ch = H / rows, b = bins(F, th, T, 12, (n) => n.pitch % 12, 1.4);
      for (let i = 0; i < 12; i++) {
        const c = i % cols, r = Math.floor(i / cols), x = cw * (c + 0.5), y = ch * (r + 0.5), R0 = Math.min(cw, ch) * 0.4, e = b[i], a = act(e), open = clamp(0.1 + (e ? (1 - Math.exp(-e.dt * 20)) * a : 0) * 0.95, 0.06, 1), col = e ? e.c : stopAt(th, i / 11), oct = e ? ((Math.floor(e.n.pitch / 12) % 8) / 7 - 0.5) * 2 : 0;
        if (a > 0.1) soft(ctx, x, y, R0 * 2, col, 0.3 * a);
        ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, R0, R0 * open, 0, 0, TAU); ctx.clip(); ctx.fillStyle = css(th.L ? WHITE : mixC(th.fg, th.bg, 0.05), 1); ctx.fillRect(x - R0, y - R0, R0 * 2, R0 * 2);
        const px = x + Math.sin(T * 0.7 + i * 1.9) * R0 * 0.25, py = y - oct * R0 * 0.35 * open; ctx.fillStyle = css(col, 1); ctx.beginPath(); ctx.arc(px, py, R0 * 0.55, 0, TAU); ctx.fill(); ctx.fillStyle = css(feat(col), 1); ctx.beginPath(); ctx.arc(px, py, R0 * 0.26, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.85); ctx.beginPath(); ctx.arc(px - R0 * 0.18, py - R0 * 0.18, R0 * 0.1, 0, TAU); ctx.fill(); ctx.restore();
        ctx.strokeStyle = css(th.fg, 0.55); ctx.lineWidth = Math.max(1.5, 2.2 * sc); ctx.beginPath(); ctx.ellipse(x, y, R0, R0 * open, 0, 0, TAU); ctx.stroke();
      }
    },
  });

  /* ------------------------------------------------------------ note parade */
  midi('noteparade', 'Note Parade', {
    pal: 'candy', desc: 'Every note is a little bot that steps onto the stage at its pitch height and marches right: it sings while the note is held and hops with the beat',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'npr', dots()), L = lay(F), m = Math.min(W, H), span = 3.4, gx0 = W * 0.06, gx1 = W * 0.96, s0 = Math.min(W * 0.05, H * 0.1);
      for (let k = 0; k < 5; k++) { ctx.fillStyle = css(th.fg, 0.05 + (k % 2) * 0.03); ctx.fillRect(0, H * (0.1 + 0.16 * k), W, H * 0.16); }
      let cnt = 0;
      each(F, T, span, 0.05, (n, i) => {
        const dt = T - n.t0; if (dt < 0 || dt > span || cnt > 70) return; if (hash(n.t0 * 7.31 + n.pitch * 1.7) > 0.5) return; cnt++;
        const u = dt / span, x = lerp(gx0, gx1, u), lane = 1 - pitchU(L, n), y0 = H * (0.1 + 0.8 * lane), v = vel(n), s = s0 * (0.7 + 0.6 * v), held = on(T, n), hop = Math.abs(Math.sin(dt * 7 + n.pitch)) * s * 0.25, y = y0 - hop - s * 0.5, c = nc(F, n, th), fade = Math.min(1, (1 - u) * 5);
        ctx.globalAlpha = fade; ctx.fillStyle = css(th.fg, 0.14); ctx.beginPath(); ctx.ellipse(x, y0 + s * 0.05, s * 0.35, s * 0.05, 0, 0, TAU); ctx.fill();
        bot(ctx, x, y, s, { c, mouth: held ? [0, 1, 2, 3, 4].map((k) => 0.3 + 0.7 * Math.abs(Math.sin(T * 13 + k * 1.7))) : [0.15, 0.15, 0.15, 0.15, 0.15], look: [0.8, 0], blink: blinkAt(T, n.pitch), rot: Math.sin(dt * 7 + n.pitch) * 0.06 }); ctx.globalAlpha = 1;
      });
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
