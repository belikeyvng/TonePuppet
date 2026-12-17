/* MIDI looks, round 4 (2 of 2): drumpads, dialpad, ferris, sushi, sonar, chordclock, neontubes, papercut, fountain, festoon.
 * Pure functions of (T, notes). */
(function (R) {
  'use strict';
  const K = R.KIT, { U, TAU, clamp, lerp, css, mixC, WHITE, BLACK, hash, rr, vel, stopAt, ground, soft, midi } = K;
  const { layoutFor } = R.MIDI_INTERNAL.H;
  const { timing, each, ncol, t1e, pitchU } = R.NATURE_H;
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const nc = (F, n, th) => { let c = ncol(F, n); const l = U.lum(c); if (th.L && l > 0.5) c = mixC(c, BLACK, clamp((l - 0.5) * 1.5, 0, 0.7)); else if (!th.L && l < 0.35) c = mixC(c, WHITE, clamp((0.35 - l) * 1.5, 0, 0.6)); return c; };
  const lay = (F) => layoutFor(F.midi, F.W, F.S, 'chromatic');
  const on = (T, n) => T >= n.t0 && T < t1e(n);
  /* strongest/latest hit per bin: returns array of {dt, v, c, held} */
  function bins(F, th, T, count, keyFn, span) {
    const out = new Array(count).fill(null);
    each(F, T, span, 0.05, (n, i) => { const dt = T - n.t0; if (dt < 0 || dt > span + (t1e(n) - n.t0)) return; const k = keyFn(n); if (k < 0 || k >= count) return; const held = on(T, n), off = held ? 0 : T - t1e(n); if (!out[k] || out[k].dt > dt) out[k] = { dt, v: vel(n), c: nc(F, n, th), held, off, n, i }; });
    return out;
  }

  /* ------------------------------------------------------------ drum machine pads */
  midi('drumpads', 'Drum Machine', {
    pal: 'amber', desc: 'A 4×4 sampler: rubber pads squash and glow on every hit, with a little LED readout of the last note',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'dpad'), m = Math.min(W, H), g = m * 0.21, gap = m * 0.025, bw = g * 4 + gap * 5, bx = (W - bw) / 2, by = (H - bw) / 2 + H * 0.01, b = bins(F, th, T, 16, (n) => n.pitch % 16, 1.2);
      ctx.fillStyle = css(mixC(th.bg, th.L ? BLACK : WHITE, 0.1), 1); rr(ctx, bx - gap, by - gap, bw + gap * 2, bw + gap * 2, g * 0.2); ctx.fill();
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const k = (3 - r) * 4 + c, e = b[k], x = bx + gap + c * (g + gap), y = by + gap + r * (g + gap), hit = e ? Math.exp(-e.dt * 7) * e.v : 0, sink = hit * g * 0.05, lit = e ? (e.held ? 1 : Math.exp(-e.off * 3.5)) : 0;
        ctx.fillStyle = css(mixC(th.bg, BLACK, th.L ? 0.5 : 0.7), 0.5); rr(ctx, x, y + g * 0.05, g, g, g * 0.14); ctx.fill();
        ctx.fillStyle = css(e ? mixC(mixC(th.fg, th.bg, 0.6), e.c, 0.25 + 0.7 * lit) : mixC(th.fg, th.bg, 0.78), 1); rr(ctx, x, y + sink, g, g - sink * 0.5, g * 0.14); ctx.fill();
        if (e && lit > 0.05) { soft(ctx, x + g / 2, y + g / 2, g * 1.0, e.c, 0.5 * lit); }
        ctx.fillStyle = css(th.bg, 0.55); ctx.font = '700 ' + Math.round(g * 0.17) + 'px ' + R.FONTS.mono; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(String(k + 1).padStart(2, '0'), x + g * 0.1, y + g * 0.08 + sink);
      }
    },
  });

  /* ------------------------------------------------------------ dial pad */
  midi('dialpad', 'Dial Pad', {
    pal: 'candy', light: true, desc: 'A phone keypad with twelve keys for the twelve notes: keys press in as they ring and the display scrolls what was played',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'dial'), m = Math.min(W, H), kw = m * 0.19, kh = m * 0.125, gx = m * 0.028, gy = m * 0.022, bw = kw * 3 + gx * 4, x0 = W / 2 - bw / 2, y0 = H * 0.33, b = bins(F, th, T, 12, (n) => n.pitch % 12, 1.2);
      ctx.fillStyle = css(mixC(th.a1, th.bg, 0.15), 1); rr(ctx, x0 - gx, H * 0.05, bw + gx * 2, H * 0.9, m * 0.05); ctx.fill();
      ctx.fillStyle = css(mixC(th.bg, WHITE, 0.4), 1); rr(ctx, x0 + gx, H * 0.1, bw - gx * 2, H * 0.17, m * 0.02); ctx.fill();
      const rec = []; each(F, T, 8, 0, (n) => { if (T >= n.t0) rec.push(n); }); rec.sort((a, b2) => a.t0 - b2.t0); const last = rec.slice(-6);
      ctx.fillStyle = css(th.fg, 0.9); ctx.font = '700 ' + Math.round(m * 0.05) + 'px ' + R.FONTS.mono; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(last.map((n) => NAMES[n.pitch % 12]).join(' ') || '--', x0 + bw - gx * 2, H * 0.185);
      ctx.font = '600 ' + Math.round(m * 0.022) + 'px ' + R.FONTS.mono; ctx.textAlign = 'left'; ctx.fillStyle = css(th.fg, 0.45); ctx.fillText('NOTES ' + rec.length, x0 + gx * 2, H * 0.12);
      for (let i = 0; i < 12; i++) {
        const r = Math.floor(i / 3), c = i % 3, x = x0 + gx + c * (kw + gx), y = y0 + r * (kh + gy), e = b[i], held = e && e.held, press = e ? (held ? 1 : Math.exp(-e.off * 5)) : 0, col = stopAt(th, i / 11);
        ctx.fillStyle = css(mixC(th.bg, BLACK, 0.35), 0.5); rr(ctx, x, y + kh * 0.08, kw, kh, kh * 0.3); ctx.fill();
        ctx.fillStyle = css(mixC(mixC(th.bg, WHITE, 0.3), e ? e.c : col, 0.2 + 0.7 * press), 1); rr(ctx, x, y + press * kh * 0.07, kw, kh, kh * 0.3); ctx.fill();
        ctx.fillStyle = css(press > 0.4 ? th.bg : th.fg, 0.9); ctx.font = '700 ' + Math.round(kh * 0.42) + 'px ' + R.FONTS.sans; ctx.textAlign = 'center'; ctx.fillText(NAMES[i], x + kw / 2, y + kh / 2 + press * kh * 0.07);
        if (press > 0.05) soft(ctx, x + kw / 2, y + kh / 2, kw, e.c, 0.35 * press);
      }
    },
  });

  /* ------------------------------------------------------------ ferris wheel */
  midi('ferris', 'Ferris Wheel', {
    pal: 'sunset', desc: 'A night-fair wheel with a gondola per pitch class: each note lights its cabin and the spokes shimmer with the chord',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'ferr'), m = Math.min(W, H), cx = W / 2, cy = H * 0.46, R0 = m * 0.36, rot = T * 0.12, b = bins(F, th, T, 12, (n) => n.pitch % 12, 1.6);
      ctx.strokeStyle = css(th.fg, 0.55); ctx.lineWidth = Math.max(2, m * 0.006); ctx.beginPath(); ctx.moveTo(cx - R0 * 0.45, H * 0.94); ctx.lineTo(cx, cy); ctx.lineTo(cx + R0 * 0.45, H * 0.94); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, R0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, R0 * 0.6, 0, TAU); ctx.lineWidth = 1.2; ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = rot + i / 12 * TAU, x = cx + Math.cos(a) * R0, y = cy + Math.sin(a) * R0, e = b[i], lit = e ? (e.held ? 1 : Math.exp(-e.off * 2.2)) : 0, c = e ? e.c : stopAt(th, i / 11), sz = m * 0.04;
        ctx.strokeStyle = css(lit > 0.05 ? c : th.fg, lit > 0.05 ? 0.3 + 0.6 * lit : 0.25); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
        if (lit > 0.05) soft(ctx, x, y + sz * 0.5, sz * 3.2, c, 0.6 * lit);
        ctx.fillStyle = css(mixC(th.bg, c, 0.25 + 0.7 * lit), 1); rr(ctx, x - sz, y, sz * 2, sz * 1.25, sz * 0.3); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.5); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - sz * 0.8, y); ctx.lineTo(x, y - sz * 0.5); ctx.lineTo(x + sz * 0.8, y); ctx.stroke();
        ctx.fillStyle = css(th.bg, 0.9); ctx.font = '700 ' + Math.round(sz * 0.8) + 'px ' + R.FONTS.sans; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(NAMES[i], x, y + sz * 0.66);
      }
      for (let i = 0; i < 36; i++) { const a = i / 36 * TAU + rot * 0.5, tw = 0.35 + 0.65 * Math.abs(Math.sin(T * 3 + i)); ctx.fillStyle = css(th.a2, 0.7 * tw); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R0 * 1.04, cy + Math.sin(a) * R0 * 1.04, m * 0.005, 0, TAU); ctx.fill(); }
      ctx.fillStyle = css(th.fg, 0.8); ctx.beginPath(); ctx.arc(cx, cy, m * 0.02, 0, TAU); ctx.fill();
    },
  });

  /* ------------------------------------------------------------ conveyor sushi */
  midi('sushi', 'Conveyor Belt', {
    pal: 'candy', light: true, desc: 'Notes are plates riding a kaiten belt past the counter: plate size follows note length and the plate in front is the one sounding',
    custom(F) {
      const { ctx, W, H } = F, { T, Lk } = timing(F), th = ground(F, 'sush'), L = lay(F), m = Math.min(W, H), px = W * 0.3, lanes = 3, bh = H * 0.62, by = H * 0.2;
      ctx.fillStyle = css(mixC(th.a1, th.bg, 0.65), 1); ctx.fillRect(0, by, W, bh);
      for (let l = 0; l < lanes; l++) { const y = by + bh * (l + 0.5) / lanes; ctx.fillStyle = css(th.fg, 0.1); ctx.fillRect(0, y - bh / lanes * 0.45, W, bh / lanes * 0.9); for (let k = 0; k < 40; k++) { ctx.fillStyle = css(th.fg, 0.12); ctx.fillRect(((k * 40 - T * 70 * (l % 2 ? 1 : 0.8)) % (W + 40) + W + 40) % (W + 40) - 20, y - bh / lanes * 0.45, 2, bh / lanes * 0.9); } }
      ctx.fillStyle = css(th.fg, 0.7); ctx.fillRect(0, by - 6, W, 6); ctx.fillRect(0, by + bh, W, 6);
      each(F, T, 1.2, Lk, (n, i) => {
        if (hash(i * 1.37 + 0.2) > 0.5) return;
        const x = px + (n.t0 - T) / Lk * (W - px), l = clamp(Math.floor(pitchU(L, n) * 2.999), 0, 2), y = by + bh * (l + 0.5) / lanes, r = clamp(bh / lanes * 0.42 * (0.7 + 0.5 * vel(n)), 12, 80), len = (t1e(n) - n.t0) / Lk * (W - px), c = nc(F, n, th), act = on(T, n);
        if (x < -r * 2 || x > W + r) return;
        ctx.fillStyle = css(WHITE, 0.95); ctx.beginPath(); ctx.ellipse(x, y, r * 1.2, r * 0.9, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = css(c, 0.8); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, r * 1.0, r * 0.72, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = css(c, 1); rr(ctx, x - r * 0.7, y - r * 0.3, Math.max(r * 1.4, 0), r * 0.55, r * 0.2); ctx.fill(); ctx.fillStyle = css(mixC(WHITE, c, 0.3), 0.9); rr(ctx, x - r * 0.5, y - r * 0.18, r * 1.0, r * 0.2, r * 0.1); ctx.fill();
        if (len > r * 2.6) { ctx.strokeStyle = css(c, 0.5); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + r * 1.2, y); ctx.lineTo(x + len, y); ctx.stroke(); }
        if (act) soft(ctx, x, y, r * 2.4, c, 0.5);
      });
      ctx.strokeStyle = css(th.fg, 0.55); ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(px, by - 14); ctx.lineTo(px, by + bh + 14); ctx.stroke(); ctx.setLineDash([]);
    },
  });

  /* ------------------------------------------------------------ sonar */
  midi('sonar', 'Sonar', {
    pal: 'matrix', desc: 'A radar sweep re-lights every note as a blip: angle is the pitch class, distance is the octave, and each hit sends out a ping',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'sonar'), m = Math.min(W, H), cx = W / 2, cy = H / 2, R0 = m * 0.44, sw = (T * 0.9) % TAU, g = th.a0;
      ctx.strokeStyle = css(g, 0.3); ctx.lineWidth = 1; for (let k = 1; k <= 4; k++) { ctx.beginPath(); ctx.arc(cx, cy, R0 * k / 4, 0, TAU); ctx.stroke(); } for (let k = 0; k < 12; k++) { const a = k / 12 * TAU - Math.PI / 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R0, cy + Math.sin(a) * R0); ctx.stroke(); ctx.fillStyle = css(g, 0.6); ctx.font = '600 ' + Math.round(m * 0.022) + 'px ' + R.FONTS.mono; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(NAMES[k], cx + Math.cos(a) * R0 * 1.07, cy + Math.sin(a) * R0 * 1.07); }
      for (let k = 0; k < 40; k++) { const a = sw - k * 0.025; ctx.strokeStyle = css(g, 0.5 * (1 - k / 40)); ctx.lineWidth = m * 0.008; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - Math.PI / 2) * R0, cy + Math.sin(a - Math.PI / 2) * R0); ctx.stroke(); }
      each(F, T, 7, 0.05, (n, i) => {
        const dt = T - n.t0; if (dt < 0 || dt > 7) return; const pc = n.pitch % 12, ang = pc / 12 * TAU, r = R0 * (0.2 + 0.78 * clamp((n.pitch - 36) / 60, 0, 1)), x = cx + Math.cos(ang - Math.PI / 2) * r, y = cy + Math.sin(ang - Math.PI / 2) * r, behind = ((sw - ang) % TAU + TAU) % TAU, ph = Math.exp(-behind / TAU * 2.4) * Math.exp(-dt / 7), fresh = Math.exp(-dt * 3), a = Math.max(ph, fresh), c = nc(F, n, th);
        if (a < 0.03) return; soft(ctx, x, y, m * 0.04 * (0.6 + vel(n)), c, 0.8 * a); ctx.fillStyle = css(mixC(c, WHITE, 0.4), a); ctx.beginPath(); ctx.arc(x, y, Math.max(2, m * 0.008), 0, TAU); ctx.fill();
        if (dt < 1.2) { ctx.strokeStyle = css(c, 0.6 * (1 - dt / 1.2)); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, m * 0.15 * (dt / 1.2) + 4, 0, TAU); ctx.stroke(); }
      });
    },
  });

  /* ------------------------------------------------------------ chord clock */
  midi('chordclock', 'Chord Clock', {
    pal: 'tide', light: true, desc: 'A twelve-note clock face: the notes sounding now are joined into a shape, so every chord has its own silhouette and the hands point to its lowest and highest',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'cclk'), m = Math.min(W, H), cx = W / 2, cy = H / 2, R0 = m * 0.4, ang = (pc) => pc / 12 * TAU - Math.PI / 2, act = [];
      each(F, T, 0.6, 0.02, (n) => { if (on(T, n)) act.push(n); });
      ctx.fillStyle = css(mixC(th.bg, WHITE, 0.4), 0.8); ctx.beginPath(); ctx.arc(cx, cy, R0 * 1.12, 0, TAU); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.7); ctx.lineWidth = m * 0.008; ctx.stroke();
      for (let k = 0; k < 12; k++) { const a = ang(k); ctx.strokeStyle = css(th.fg, 0.45); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R0 * 0.93, cy + Math.sin(a) * R0 * 0.93); ctx.lineTo(cx + Math.cos(a) * R0 * 1.02, cy + Math.sin(a) * R0 * 1.02); ctx.stroke(); }
      const pcs = []; for (const n of act) if (!pcs.includes(n.pitch % 12)) pcs.push(n.pitch % 12); pcs.sort((a, b) => a - b);
      const pt = (pc) => [cx + Math.cos(ang(pc)) * R0 * 0.8, cy + Math.sin(ang(pc)) * R0 * 0.8];
      if (pcs.length > 1) { ctx.fillStyle = css(th.a0, 0.28); ctx.strokeStyle = css(th.a0, 0.9); ctx.lineWidth = Math.max(2, m * 0.006); ctx.lineJoin = 'round'; ctx.beginPath(); pcs.forEach((pc, i) => { const [x, y] = pt(pc); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      for (let k = 0; k < 12; k++) { const [x, y] = pt(k), lit = pcs.includes(k), a = ang(k); ctx.fillStyle = css(lit ? stopAt(th, k / 11) : th.fg, lit ? 1 : 0.18); ctx.beginPath(); ctx.arc(x, y, m * (lit ? 0.028 : 0.014), 0, TAU); ctx.fill(); if (lit) soft(ctx, x, y, m * 0.09, stopAt(th, k / 11), 0.5); ctx.fillStyle = css(th.fg, lit ? 0.95 : 0.5); ctx.font = '700 ' + Math.round(m * 0.03) + 'px ' + R.FONTS.sans; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(NAMES[k], cx + Math.cos(a) * R0 * 1.0 * 1.0 + 0, cy + Math.sin(a) * R0 * 1.0 + 0 + 0); }
      if (act.length) { const lo = act.reduce((a, b) => (b.pitch < a.pitch ? b : a)), hi = act.reduce((a, b) => (b.pitch > a.pitch ? b : a)); for (const [n, len, w] of [[lo, 0.5, 0.012], [hi, 0.72, 0.007]]) { const a = ang(n.pitch % 12); ctx.strokeStyle = css(th.fg, 0.9); ctx.lineWidth = m * w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R0 * len, cy + Math.sin(a) * R0 * len); ctx.stroke(); } }
      ctx.fillStyle = css(th.fg, 1); ctx.beginPath(); ctx.arc(cx, cy, m * 0.014, 0, TAU); ctx.fill();
    },
  });

  /* ------------------------------------------------------------ neon tubes */
  midi('neontubes', 'Neon Tubes', {
    pal: 'neon', desc: 'Twelve glass tubes on a dark wall: each fills with neon when its note plays, buzzes on the strike and cools down slowly',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'tube'), m = Math.min(W, H), b = bins(F, th, T, 12, (n) => n.pitch % 12, 2.4), tw = Math.min(W * 0.05, m * 0.07), y0 = H * 0.14, y1 = H * 0.86;
      for (let i = 0; i < 12; i++) {
        const x = W * (0.09 + 0.82 * i / 11), e = b[i], heat = e ? (e.held ? 1 : Math.exp(-e.off * 1.6)) : 0, c = e ? e.c : stopAt(th, i / 11), fl = e && e.dt < 0.25 ? 0.75 + 0.25 * Math.sin(e.dt * 140) : 1, lvl = e ? clamp(0.12 + 0.88 * heat * e.v * 1.1, 0.08, 1) : 0.0;
        if (heat > 0.03) soft(ctx, x, (y0 + y1) / 2, m * 0.3 * (0.5 + heat), c, 0.35 * heat * fl);
        ctx.fillStyle = css(mixC(th.bg, WHITE, 0.07), 1); rr(ctx, x - tw / 2, y0, tw, y1 - y0, tw / 2); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.25); ctx.lineWidth = 2; rr(ctx, x - tw / 2, y0, tw, y1 - y0, tw / 2); ctx.stroke();
        if (lvl > 0.02) { const h = (y1 - y0 - tw) * lvl, g = ctx.createLinearGradient(0, y1, 0, y1 - h); g.addColorStop(0, css(mixC(c, WHITE, 0.55), fl)); g.addColorStop(1, css(c, 0.85 * fl)); ctx.fillStyle = g; rr(ctx, x - tw * 0.32, y1 - tw * 0.5 - h, tw * 0.64, h + tw * 0.2, tw * 0.3); ctx.fill(); }
        ctx.fillStyle = css(th.fg, 0.7); ctx.font = '700 ' + Math.round(m * 0.03) + 'px ' + R.FONTS.sans; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(NAMES[i], x, y1 + m * 0.06);
        ctx.fillStyle = css(th.fg, 0.35); ctx.fillRect(x - tw * 0.8, y0 - 4, tw * 1.6, 6); ctx.fillRect(x - tw * 0.8, y1 - 2, tw * 1.6, 6);
      }
    },
  });

  /* ------------------------------------------------------------ paper cut */
  midi('papercut', 'Paper Cut', {
    pal: 'candy', light: true, desc: 'Layers of cut paper hills, one layer per octave: notes push soft bumps up through each layer with real drop shadows',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'paperc'), L = lay(F), NB = 64, layers = 5, sc2 = Math.min(W, H) / 720, hs = Array.from({ length: layers }, () => new Float32Array(NB));
      each(F, T, 1.8, 0.05, (n) => { const dt = T - n.t0; if (dt < 0 || dt > 1.8) return; const u = pitchU(L, n), li = clamp(Math.floor((1 - u) * layers * 0.999), 0, layers - 1), c = u * (NB - 1), a = (on(T, n) ? 1 : Math.exp(-(T - t1e(n)) * 2.2)) * vel(n) * (1 - Math.exp(-dt * 14)); for (let k = Math.max(0, Math.floor(c - 7)); k <= Math.min(NB - 1, Math.ceil(c + 7)); k++) hs[li][k] = Math.max(hs[li][k], a * Math.exp(-((k - c) * (k - c)) / 14)); });
      for (let l = 0; l < layers; l++) {
        const base = H * (0.3 + 0.13 * l), col = mixC(stopAt(th, l / (layers - 1)), th.bg, 0.2 + 0.05 * (layers - l) / layers), path = () => { ctx.beginPath(); ctx.moveTo(0, H); for (let k = 0; k < NB; k++) { const x = k / (NB - 1) * W, y = base - hs[l][k] * H * 0.17 + Math.sin(k * 0.45 + l * 2) * H * 0.02; ctx.lineTo(x, y); } ctx.lineTo(W, H); ctx.closePath(); };
        ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.11)'; for (const d of [9, 5.5, 2.5]) { ctx.save(); ctx.translate(0, -d * sc2); path(); ctx.fill(); ctx.restore(); } /* soft shadow from stacked offset fills: much cheaper than shadowBlur */ path(); ctx.fillStyle = css(col, 1); ctx.fill(); ctx.restore();
      }
      const sun = Math.sin(T * 0.1) * 0.0; ctx.fillStyle = css(th.a2, 0.9); ctx.beginPath(); ctx.arc(W * 0.8, H * 0.18 + sun, Math.min(W, H) * 0.07, 0, TAU); ctx.fill();
    },
  });

  /* ------------------------------------------------------------ fountain */
  midi('fountain', 'Fountain', {
    pal: 'tide', desc: 'Jets of water arc out of a basin from the pitch position of each note, with droplets splashing and rings spreading on the surface',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'fount'), L = lay(F), m = Math.min(W, H), wy = H * 0.84, grav = H * 1.6, rip = [];
      each(F, T, 2.6, 0.05, (n, i) => {
        const dt = T - n.t0; if (dt < 0 || dt > 2.6) return; const u = pitchU(L, n), x0 = lerp(W * 0.12, W * 0.88, u), v = vel(n), c = nc(F, n, th), up = Math.sqrt(2 * grav * H * (0.3 + 0.32 * v)), T0 = 2 * up / grav;
        for (let d = 0; d < 12; d++) { const sp = (hash(i * 7.1 + d * 1.3) - 0.5) * W * 0.18, de = dt - d * 0.012; if (de < 0) continue; const tt = de, y = wy - (up * tt - 0.5 * grav * tt * tt), x = x0 + sp * tt; if (y > wy) { const ts = de - (2 * up / grav); if (d === 0 && ts < 1) rip.push([x, ts, c, v]); continue; } ctx.fillStyle = css(mixC(c, WHITE, 0.3), 0.85); ctx.beginPath(); ctx.arc(x, y, Math.max(1.6, m * 0.007 * (0.6 + v)), 0, TAU); ctx.fill(); }
        if (dt < 0.6) soft(ctx, x0, wy, m * 0.1, c, 0.5 * (1 - dt / 0.6));
      });
      ctx.fillStyle = css(mixC(th.a0, th.bg, 0.5), 0.85); ctx.fillRect(0, wy, W, H - wy);
      for (const [x, ts, c, v] of rip) { if (ts < 0) continue; ctx.strokeStyle = css(c, 0.7 * (1 - ts)); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, wy + 6, m * 0.12 * ts + 3, m * 0.025 * ts + 1, 0, 0, TAU); ctx.stroke(); }
      for (let k = 0; k < 6; k++) { ctx.strokeStyle = css(th.fg, 0.1); ctx.beginPath(); for (let x = 0; x <= W; x += 20) { const y = wy + 10 + k * (H - wy) / 6 + Math.sin(x * 0.02 + T * 1.5 + k) * 3; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
      ctx.fillStyle = css(th.fg, 0.7); ctx.fillRect(0, wy - 5, W, 5);
    },
  });

  /* ------------------------------------------------------------ festoon lights */
  midi('festoon', 'Festoon Lights', {
    pal: 'sunset', desc: 'Two strings of party bulbs sag across the night: a bulb lights for each pitch class that plays and the whole line sways on the beat',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'fest'), m = Math.min(W, H), b = bins(F, th, T, 12, (n) => n.pitch % 12, 2.2), sway = Math.sin(T * 1.1) * m * 0.01;
      const strings = [[H * 0.22, H * 0.2, 0], [H * 0.55, H * 0.2, 1]];
      for (const [y0, sag, row] of strings) {
        const P = (u) => [W * (0.02 + 0.96 * u), y0 + Math.sin(u * Math.PI) * sag + Math.sin(u * 6 + T * 0.9 + row) * m * 0.006 + sway * Math.sin(u * Math.PI)];
        ctx.strokeStyle = css(th.fg, 0.55); ctx.lineWidth = Math.max(1.5, m * 0.003); ctx.beginPath(); for (let k = 0; k <= 40; k++) { const [x, y] = P(k / 40); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const pc = row ? (11 - i) : i, u = (i + 0.5) / 12, [x, y] = P(u), e = b[pc], lit = e ? (e.held ? 1 : Math.exp(-e.off * 2.2)) : 0, c = e ? e.c : stopAt(th, pc / 11), r = m * 0.026, sx = Math.sin(u * Math.PI) * 0;
          ctx.strokeStyle = css(th.fg, 0.5); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + r * 0.9); ctx.stroke();
          if (lit > 0.04) soft(ctx, x, y + r * 2, r * 5, c, 0.7 * lit);
          ctx.fillStyle = css(th.fg, 0.8); rr(ctx, x - r * 0.4, y + r * 0.8, r * 0.8, r * 0.6, 2); ctx.fill();
          ctx.fillStyle = css(mixC(th.bg, c, 0.2 + 0.8 * lit), 1); ctx.beginPath(); ctx.ellipse(x, y + r * 2.1, r * 0.8, r * 1.15, 0, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.3 + 0.4 * lit); ctx.beginPath(); ctx.ellipse(x - r * 0.25, y + r * 1.8, r * 0.18, r * 0.4, 0.3, 0, TAU); ctx.fill();
        }
      }
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
