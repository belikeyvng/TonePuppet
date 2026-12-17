/* MIDI looks, round 7: games, players and watches (the MIDI twins of looks-audio8.js).
 * noterunner, hoopnotes, recordgrooves, wavetablem, queuelist, pocketlcd, pingpongnotes, registerwatch, pocketbandm, patchbaym. Pure functions of (T, notes). Needs R.KIT.bot. */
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
  const MONO = 'ui-monospace, "Space Mono", Menlo, Consolas, monospace';
  const NN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const noteName = (p) => NN[p % 12] + (Math.floor(p / 12) - 1);
  /* notes thinned statically (keep a note only when the one before it was at least gap earlier): no flicker */
  const sparse = (F, gap) => { const a = F.midi.notes; return (n, i) => i === 0 || a[i - 1].t0 <= n.t0 - gap; };
  const countOn = (F, T) => { const a = F.midi.notes; let c = 0; for (let i = 0; i < a.length && a[i].t0 <= T; i++) if (!(a[i].drum && !F.S.drums)) c++; return c; };
  const reg3 = (L, n) => { const u = pitchU(L, n); return u < 0.34 ? 0 : u < 0.67 ? 1 : 2; };

  /* ------------------------------------------------------------ note runner */
  midi('noterunner', 'Note Runner', {
    pal: 'sunset', desc: 'A pixel runner dashes across the desert: every note is an obstacle (low notes cacti, middle notes small cacti, high notes birds) and it jumps each one exactly on its onset',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'nrn'), L = lay(F), gy = H * 0.72, spd = W * 0.4, rx = W * 0.2, u = Math.min(W, H) * 0.013, keep = sparse(F, 0.22);
      ctx.fillStyle = css(th.fg, 0.9); ctx.fillRect(0, gy, W, Math.max(2, u * 0.5));
      for (let i = 0; i < 46; i++) { const x = (((i * W * 0.071 - T * spd) % (W * 1.2)) + W * 1.2) % (W * 1.2) - W * 0.1; ctx.fillStyle = css(th.fg, 0.5); ctx.fillRect(x, gy + u * (1.8 + hash(i) * 4), u * (1.5 + hash(i + 9) * 4), Math.max(1.5, u * 0.45)); }
      let jump = 0;
      each(F, T, 0.5, (W - rx) / spd + 0.1, (n, i) => {
        if (!keep(n, i)) return; const x = rx + (n.t0 - T) * spd, uu = (T - (n.t0 - 0.3)) / 0.6; if (uu > 0 && uu < 1) jump = Math.max(jump, 4 * uu * (1 - uu));
        const k = reg3(L, n), c = nc(F, n, th); ctx.fillStyle = css(k === 2 ? c : th.fg, 0.95);
        if (k === 0) { ctx.fillRect(x - u, gy - u * 12, u * 2, u * 12); ctx.fillRect(x - u * 4, gy - u * 8, u * 3, u * 1.6); ctx.fillRect(x - u * 4, gy - u * 8, u * 1.6, u * 4); ctx.fillRect(x + u, gy - u * 6, u * 3, u * 1.6); ctx.fillRect(x + u * 2.4, gy - u * 9, u * 1.6, u * 4); }
        else if (k === 1) { for (const o of [-u * 2.4, u * 2]) { ctx.fillRect(x + o - u * 0.8, gy - u * 7, u * 1.6, u * 7); ctx.fillRect(x + o - u * 2.4, gy - u * 4.6, u * 1.6, u * 1.4); } }
        else { const fl = Math.sin(T * 16 + n.t0 * 7) > 0, by = gy - u * 15; ctx.fillRect(x - u * 2, by, u * 4, u * 1.6); ctx.fillRect(x - u * 4, by + u * 0.6, u * 2, u); ctx.fillRect(x - u, by + (fl ? -u * 2.6 : u * 1.4), u * 3, u * 1.2); }
      });
      const s = u * 12, ry = gy - s * 0.5 - u * 3.4 - jump * H * 0.2, onG = jump < 0.02, ph = T * 11;
      ctx.strokeStyle = css(th.fg, 1); ctx.lineWidth = Math.max(2, u * 1.1); ctx.lineCap = 'round';
      for (const d of [0, 1]) { const sw = onG ? Math.sin(ph + d * Math.PI) : 0.2 * (d ? -1 : 1); line(ctx, rx + (d ? 1 : -1) * s * 0.18, ry + s * 0.4, rx + (d ? 1 : -1) * s * 0.18 + sw * s * 0.3, ry + s * 0.4 + s * 0.38); }
      bot(ctx, rx, ry, s, { c: th.a1, mouth: [0.5, 0.8, 0.5], look: [1, 0], blink: blinkAt(T, 5), rot: jump * 0.12 });
      ctx.fillStyle = css(th.fg, 0.9); ctx.font = `bold ${Math.round(u * 3.2)}px ${MONO}`; ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText(String(countOn(F, T)).padStart(5, '0'), W - u * 3, u * 3); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    },
  });

  /* ------------------------------------------------------------ hoop notes */
  midi('hoopnotes', 'Hoop Notes', {
    pal: 'ember', desc: 'A shooter on a night court sinks a jump shot for the notes: each ball arcs into the hoop exactly on the note, with the net rippling and the scoreboard counting',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'hnt'), L = lay(F), m = Math.min(W, H), fy = H * 0.82, px = W * 0.2, hx = W * 0.77, hy = H * 0.4, FL = 0.85, keep = sparse(F, 0.7);
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.9), 1); ctx.fillRect(0, fy, W, H - fy); ctx.strokeStyle = css(th.fg, 0.4); ctx.lineWidth = Math.max(2, 3 * sc); line(ctx, 0, fy, W, fy);
      ctx.fillStyle = css(th.fg, 0.85); rr(ctx, W / 2 - m * 0.2, H * 0.03, m * 0.4, m * 0.11, m * 0.02); ctx.fill(); ctx.fillStyle = css(th.bg, 1); ctx.font = `bold ${Math.round(m * 0.07)}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; let sc2 = 0; { const a = F.midi.notes, k = sparse(F, 0.7); for (let i = 0; i < a.length && a[i].t0 <= T; i++) if (k(a[i], i)) sc2++; } ctx.fillText(String(sc2 * 2).padStart(3, '0'), W / 2, H * 0.03 + m * 0.055); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.2), 1); ctx.fillRect(hx + m * 0.05, hy - m * 0.17, m * 0.025, m * 0.3 + (fy - hy) * 0.55); rr(ctx, hx + m * 0.03, hy - m * 0.19, m * 0.07, m * 0.3, m * 0.01); ctx.fill();
      let wob = 0, raise = 0; const shots = [];
      each(F, T, 0.7, FL + 0.35, (n, i) => { if (!keep(n, i)) return; const te = n.t0, tr = te - FL; shots.push([n, te]); if (T > te && T < te + 0.7) wob = Math.max(wob, Math.exp(-(T - te) * 5) * Math.sin((T - te) * 30)); raise = Math.max(raise, T < tr ? clamp(1 - (tr - T) / 0.3, 0, 1) : clamp(1 - (T - tr) / 0.35, 0, 1)); });
      const jh = Math.sin(clamp(raise, 0, 1) * Math.PI) * m * 0.03, bodyC = css(mixC(th.fg, th.bg, 0.12), 1), py = fy - jh;
      ctx.strokeStyle = bodyC; ctx.fillStyle = bodyC; ctx.lineCap = 'round'; ctx.lineWidth = m * 0.028;
      line(ctx, px - m * 0.025, py - m * 0.12, px - m * 0.04, py); line(ctx, px + m * 0.025, py - m * 0.12, px + m * 0.05, py - m * 0.01); line(ctx, px, py - m * 0.12, px, py - m * 0.24);
      const sy = py - m * 0.23, ang = lerp(1.9, -0.55, clamp(raise, 0, 1)); for (const d of [0, 0.35]) line(ctx, px, sy, px + Math.cos(ang - d * 0.3) * m * 0.12, sy + Math.sin(ang - d * 0.3) * m * 0.12);
      ctx.beginPath(); ctx.arc(px, py - m * 0.29, m * 0.04, 0, TAU); ctx.fill();
      ctx.strokeStyle = css(th.a0, 1); ctx.lineWidth = Math.max(3, m * 0.01); line(ctx, hx - m * 0.1, hy, hx + m * 0.03, hy);
      ctx.strokeStyle = css(WHITE, 0.55); ctx.lineWidth = Math.max(1.2, 1.5 * sc); for (let k = 0; k <= 5; k++) line(ctx, hx - m * 0.1 + m * 0.13 * k / 5, hy, hx - m * 0.07 + m * 0.07 * k / 5 + wob * m * 0.012, hy + m * 0.1); line(ctx, hx - m * 0.085 + wob * m * 0.012, hy + m * 0.05, hx - m * 0.015 + wob * m * 0.012, hy + m * 0.05);
      for (const [n, te] of shots) { const u = (T - (te - FL)) / FL; if (u < 0) continue; const x0 = px + m * 0.02, y0 = py - m * 0.36, xe = hx - m * 0.035, ye = hy - m * 0.002; let x, y; if (u <= 1) { x = lerp(x0, xe, u); y = lerp(y0, ye, u) - 4 * m * (0.14 + 0.16 * pitchU(L, n)) * u * (1 - u); } else { const d = T - te; if (d > 0.45) continue; x = xe; y = ye + d * d * m * 2.2 + d * m * 0.12; } const r = m * 0.032; ctx.fillStyle = css(nc(F, n, th), 1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = css(mixC(th.fg, th.bg, 0.1), 0.8); ctx.lineWidth = Math.max(1.2, 1.6 * sc); ctx.stroke(); line(ctx, x - r, y, x + r, y); }
    },
  });

  /* ------------------------------------------------------------ record grooves */
  midi('recordgrooves', 'Record Grooves', {
    pal: 'mono', desc: 'A record spins under a stylus: pitch is the ring a note is cut into, each note is a glowing groove arc that lights as it passes beneath the needle',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'rcg'), L = lay(F), m = Math.min(W, H), cx = W * 0.45, cy = H * 0.52, R = Math.min(W * 0.4, H * 0.44), rev = 0.8, rot = T * rev * TAU, sa = -0.9;
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.5), 1); ctx.beginPath(); ctx.arc(cx, cy, R * 1.05, 0, TAU); ctx.fill(); ctx.fillStyle = css(mixC(BLACK, th.a2, 0.08), 1); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
      ctx.strokeStyle = css(WHITE, 0.06); ctx.lineWidth = Math.max(1, sc); for (let k = 0; k < 40; k++) { ctx.beginPath(); ctx.arc(cx, cy, R * (0.34 + 0.64 * k / 40), 0, TAU); ctx.stroke(); }
      const win = 3.2 / rev * 0.5; ctx.lineCap = 'round'; let hot = null;
      each(F, T, win, win, (n) => {
        const r = R * (0.34 + 0.62 * pitchU(L, n)), a0 = sa + (n.t0 - T) * rev * TAU * -1 * -1, a1 = sa + (t1e(n) - T) * rev * TAU, lit = T >= n.t0 && T < t1e(n), c = nc(F, n, th); if (Math.abs(a0 - sa) > Math.PI * 1.9) return;
        ctx.strokeStyle = css(c, lit ? 1 : 0.55); ctx.lineWidth = Math.max(2, R * (lit ? 0.035 : 0.022)) * (0.6 + 0.6 * vel(n)); ctx.beginPath(); ctx.arc(cx, cy, r, sa + (n.t0 - T) * rev * TAU, sa + (t1e(n) - T) * rev * TAU); ctx.stroke(); if (lit) hot = [r, c];
      });
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.fillStyle = css(th.a0, 1); ctx.beginPath(); ctx.arc(0, 0, R * 0.3, 0, TAU); ctx.fill(); ctx.fillStyle = css(feat(th.a0), 0.9); ctx.beginPath(); ctx.arc(0, 0, R * 0.2, -0.5, 0.6); ctx.arc(0, 0, R * 0.14, 0.6, -0.5, true); ctx.fill(); ctx.restore(); ctx.fillStyle = css(th.bg, 1); ctx.beginPath(); ctx.arc(cx, cy, R * 0.025, 0, TAU); ctx.fill();
      const tx = cx + Math.cos(sa) * R * (hot ? hot[0] / R : 0.7), ty = cy + Math.sin(sa) * R * (hot ? hot[0] / R : 0.7), pvx = cx + R * 1.12, pvy = cy - R * 0.9;
      ctx.strokeStyle = css(mixC(WHITE, th.fg, 0.35), 1); ctx.lineWidth = Math.max(4, R * 0.04); line(ctx, pvx, pvy, tx + R * 0.1, ty - R * 0.2); line(ctx, tx + R * 0.1, ty - R * 0.2, tx, ty); ctx.fillStyle = css(th.a1, 1); ctx.beginPath(); ctx.arc(tx, ty, R * 0.035, 0, TAU); ctx.fill(); if (hot) soft(ctx, tx, ty, R * 0.18, hot[1], 0.7);
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.55), 1); ctx.beginPath(); ctx.arc(pvx, pvy, R * 0.1, 0, TAU); ctx.fill();
    },
  });

  /* ------------------------------------------------------------ wavetable (midi) */
  midi('wavetablem', 'Wavetable', {
    pal: 'cyber', desc: 'A wavetable stack in perspective: each slice is built from the notes sounding at that moment (every pitch class a harmonic), so chords make rich shapes that scroll away',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'wtm'), NS = 22, SPAN = 0.14, x0 = W * 0.12, x1 = W * 0.88, yTop = H * 0.2, yBot = H * 0.84, pts = 110;
      for (let k = 0; k < NS; k++) {
        const Tk = T - (NS - 1 - k) * SPAN, p = k / (NS - 1), amp = new Float32Array(12), ph0 = new Float32Array(12); let any = 0, ci = 0;
        each(F, Tk, 0.1, 0.01, (n) => { if (Tk >= n.t0 && Tk < t1e(n)) { const q = n.pitch % 12; amp[q] = Math.max(amp[q], 0.35 + 0.65 * vel(n)); any = Math.max(any, vel(n)); ci = q; } });
        const base = lerp(yTop, yBot, p * p * 0.35 + p * 0.65), sx = lerp(0.62, 1, p), xa = W / 2 - (W / 2 - x0) * sx, xb = W / 2 + (x1 - W / 2) * sx, hgt = lerp(H * 0.08, H * 0.2, p);
        ctx.beginPath();
        for (let i = 0; i <= pts; i++) { const u = i / pts, ph = u * TAU * 2; let v = 0; for (let q = 0; q < 12; q++) if (amp[q]) v += amp[q] * Math.sin(ph * (q + 1) * 0.5 + q) / (1 + q * 0.18); v *= Math.sin(u * Math.PI) ** 0.6; const x = lerp(xa, xb, u), y = base - v * hgt * 0.5; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.lineTo(xb, base + H * 0.4); ctx.lineTo(xa, base + H * 0.4); ctx.closePath(); ctx.fillStyle = css(th.bg, 0.94); ctx.fill();
        ctx.strokeStyle = css(k === NS - 1 ? mixC(stopAt(th, 1), WHITE, 0.4) : stopAt(th, p), k === NS - 1 ? 1 : 0.3 + 0.55 * p); ctx.lineWidth = Math.max(1.2, (k === NS - 1 ? 3.2 : 1.6) * sc); ctx.lineJoin = 'round'; ctx.stroke();
      }
      ctx.fillStyle = css(th.fg, 0.7); ctx.font = `${Math.round(Math.min(W, H) * 0.03)}px ${MONO}`; ctx.fillText('WT POS ' + String(Math.round(((Math.sin(T * 0.2) + 1) / 2) * 255)).padStart(3, '0'), W * 0.12, H * 0.94);
    },
  });

  /* ------------------------------------------------------------ queue list */
  midi('queuelist', 'Up Next', {
    pal: 'orchid', desc: 'A player queue: the note being played sits at the top as "Now Playing" and the notes about to come line up below it as an "Up Next" list with their length bars',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'qul'), L = lay(F), m = Math.min(W, H), cw = Math.min(W * 0.9, m * 1.05), cx = W / 2 - cw / 2, rows = Math.max(5, Math.min(9, Math.floor(H / (m * 0.1)) - 1)), rh = H * 0.78 / (rows + 1.6);
      const list = []; each(F, T, 0.15, 6, (n) => { if (t1e(n) > T - 0.05) list.push(n); }); list.sort((a, b) => a.t0 - b.t0 || a.pitch - b.pitch);
      const now = list.filter((n) => n.t0 <= T), nxt = list.filter((n) => n.t0 > T), cur = now.length ? now[now.length - 1] : null;
      ctx.fillStyle = css(th.fg, 0.55); ctx.font = `bold ${Math.round(rh * 0.28)}px ${MONO}`; ctx.fillText('NOW PLAYING', cx, H * 0.15);
      const y0 = H * 0.17; ctx.fillStyle = css(mixC(th.fg, th.bg, 0.88), 1); rr(ctx, cx, y0, cw, rh * 1.5, rh * 0.2); ctx.fill();
      const row = (n, y, big, prog) => { const c = nc(F, n, th), h = big ? rh * 1.5 : rh * 0.88; ctx.fillStyle = css(c, 1); rr(ctx, cx + rh * 0.15, y + h * 0.15, h * 0.7, h * 0.7, h * 0.12); ctx.fill(); ctx.fillStyle = css(feat(c), 0.95); ctx.font = `bold ${Math.round(h * 0.26)}px ${MONO}`; ctx.textAlign = 'center'; ctx.fillText(NN[n.pitch % 12], cx + rh * 0.15 + h * 0.35, y + h * 0.58); ctx.textAlign = 'left';
        ctx.fillStyle = css(th.fg, 1); ctx.font = `${big ? 'bold ' : ''}${Math.round(h * (big ? 0.3 : 0.32))}px ${MONO}`; ctx.fillText(noteName(n.pitch) + (n.drum ? '  drum' : ''), cx + h + rh * 0.3, y + h * (big ? 0.4 : 0.45)); ctx.fillStyle = css(th.fg, 0.55); ctx.font = `${Math.round(h * 0.24)}px ${MONO}`; ctx.fillText('vel ' + Math.round(vel(n) * 100) + '   ' + (t1e(n) - n.t0).toFixed(2) + 's', cx + h + rh * 0.3, y + h * (big ? 0.72 : 0.8));
        const bx = cx + cw * 0.62, bw = cw * 0.33; ctx.fillStyle = css(th.fg, 0.14); rr(ctx, bx, y + h * 0.42, bw, h * 0.1, h * 0.05); ctx.fill(); ctx.fillStyle = css(c, 1); rr(ctx, bx, y + h * 0.42, Math.max(h * 0.1, bw * clamp(prog, 0.04, 1)), h * 0.1, h * 0.05); ctx.fill(); };
      if (cur) row(cur, y0, true, (T - cur.t0) / (t1e(cur) - cur.t0)); else { ctx.fillStyle = css(th.fg, 0.4); ctx.font = `${Math.round(rh * 0.3)}px ${MONO}`; ctx.fillText('rest', cx + rh * 0.3, y0 + rh * 0.9); }
      ctx.fillStyle = css(th.fg, 0.55); ctx.font = `bold ${Math.round(rh * 0.28)}px ${MONO}`; ctx.fillText('UP NEXT', cx, y0 + rh * 2.1);
      nxt.slice(0, rows).forEach((n, i) => { const y = y0 + rh * 2.3 + i * rh * 0.92, a = 1 - i / (rows * 1.3); ctx.globalAlpha = a; row(n, y, false, 0); ctx.strokeStyle = css(th.fg, 0.1); ctx.lineWidth = 1; line(ctx, cx, y + rh * 0.9, cx + cw, y + rh * 0.9); ctx.globalAlpha = 1; });
    },
  });

  /* ------------------------------------------------------------ pocket lcd */
  midi('pocketlcd', 'Pocket LCD', {
    pal: 'candy', desc: 'A handheld game-console style: a chunky green LCD with falling note blocks, and a D-pad and two buttons that press down when low, middle or high notes hit',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'plc', dots()), L = lay(F), m = Math.min(W, H), dw = Math.min(W * 0.62, H * 0.6), dh = Math.min(H * 0.92, dw * 1.65), dx = W / 2 - dw / 2, dy = H / 2 - dh / 2, body = th.a1;
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 20 * sc; ctx.shadowOffsetY = 8 * sc; ctx.fillStyle = css(body, 1); rr(ctx, dx, dy, dw, dh, dw * 0.12); ctx.fill(); ctx.restore();
      const sx = dx + dw * 0.1, sy = dy + dh * 0.07, sw = dw * 0.8, sh = dh * 0.4, lcd = th.L ? mixC(th.a2, WHITE, 0.55) : mixC(th.a2, BLACK, 0.6), ink = th.L ? mixC(th.a2, BLACK, 0.8) : mixC(th.a2, WHITE, 0.8);
      ctx.fillStyle = css(mixC(body, BLACK, 0.5), 1); rr(ctx, sx - dw * 0.025, sy - dw * 0.025, sw + dw * 0.05, sh + dw * 0.05, dw * 0.04); ctx.fill(); ctx.fillStyle = css(lcd, 1); rr(ctx, sx, sy, sw, sh, dw * 0.02); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip(); const FALL = 2.2, cw = sw / 16, press = [0, 0, 0];
      each(F, T, 0.4, FALL, (n) => { const x = sx + Math.floor(pitchU(L, n) * 15.99) * cw, yb = sy + sh * 0.88 - (n.t0 - T) / FALL * sh * 0.88, yt = sy + sh * 0.88 - (t1e(n) - T) / FALL * sh * 0.88; if (T >= n.t0 - 0.02 && T < t1e(n)) press[reg3(L, n)] = 1; else if (T > n.t1 && T < n.t1 + 0.15) press[reg3(L, n)] = Math.max(press[reg3(L, n)], 0.5); ctx.fillStyle = css(ink, 0.95); ctx.fillRect(x + cw * 0.08, Math.min(yt, yb - cw * 0.7), cw * 0.84, Math.max(cw * 0.7, yb - yt)); ctx.fillStyle = css(lcd, 1); ctx.fillRect(x + cw * 0.28, Math.min(yt, yb - cw * 0.7) + cw * 0.2, cw * 0.44, Math.max(cw * 0.3, yb - yt - cw * 0.4)); });
      ctx.fillStyle = css(ink, 0.9); ctx.fillRect(sx, sy + sh * 0.9, sw, Math.max(2, sh * 0.015)); ctx.restore();
      const px = dx + dw * 0.3, py = dy + dh * 0.74, R0 = dw * 0.22;
      ctx.fillStyle = css(mixC(body, BLACK, 0.3), 1); rr(ctx, px - R0 * 1.0, py - R0 * 0.33, R0 * 2, R0 * 0.66, R0 * 0.2); ctx.fill(); rr(ctx, px - R0 * 0.33, py - R0 * 1.0, R0 * 0.66, R0 * 2, R0 * 0.2); ctx.fill();
      for (const [ux, uy, bi] of [[0, -1, 1], [-1, 0, 0], [1, 0, 2], [0, 1, 1]]) { ctx.fillStyle = css(mixC(th.a0, WHITE, 0.35 * press[bi]), 0.9 * press[bi] + 0.0); ctx.beginPath(); ctx.arc(px + ux * R0 * 0.66, py + uy * R0 * 0.66, R0 * 0.2, 0, TAU); ctx.fill(); }
      for (const [k, bx, by] of [[0, 0.78, 0.8], [1, 0.62, 0.7]]) { const c = press[k === 0 ? 2 : 1], x = dx + dw * bx, y = dy + dh * by + c * dw * 0.01; ctx.fillStyle = css(mixC(th.a0, BLACK, 0.1 + 0.3 * c), 1); ctx.beginPath(); ctx.arc(x, y, dw * 0.075, 0, TAU); ctx.fill(); soft(ctx, x, y, dw * 0.2, th.a0, 0.3 * c); }
    },
  });

  /* ------------------------------------------------------------ ping pong (notes) */
  midi('pingpongnotes', 'Ping Pong', {
    pal: 'candy', desc: 'A table-tennis rally played by the notes: the ball goes across the net with every note, lobbed higher for high notes, and the paddles swing to return it',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'ppn', dots()), L = lay(F), m = Math.min(W, H), ty = H * 0.68, a = F.midi.notes, keep = sparse(F, 0.2);
      ctx.fillStyle = css(mixC(th.a2, th.bg, 0.2), 1); rr(ctx, W * 0.06, ty, W * 0.88, m * 0.05, m * 0.01); ctx.fill(); ctx.fillStyle = css(mixC(th.a2, BLACK, 0.4), 1); ctx.fillRect(W * 0.12, ty + m * 0.05, m * 0.03, H * 0.2); ctx.fillRect(W * 0.88 - m * 0.03, ty + m * 0.05, m * 0.03, H * 0.2);
      ctx.fillStyle = css(th.fg, 0.4); ctx.fillRect(W / 2 - m * 0.012, ty - m * 0.1, m * 0.024, m * 0.1);
      let prev = null, next = null, n0 = 0; for (let i = 0; i < a.length; i++) { if (a[i].drum && !F.S.drums) continue; if (!keep(a[i], i)) continue; if (a[i].t0 <= T) { prev = a[i]; n0++; } else { next = a[i]; break; } }
      const xl = W * 0.14, xr = W * 0.86, leg = prev && next ? clamp(next.t0 - prev.t0, 0.18, 0.9) : 0.4, dirRight = n0 % 2 === 1; let u = prev ? clamp((T - prev.t0) / leg, 0, 1) : 0.5; if (!next) u = 1;
      const x0 = dirRight ? xl : xr, x1 = dirRight ? xr : xl, hgt = next ? m * (0.06 + 0.2 * pitchU(L, next)) : m * 0.06, ballY = (q) => ty - m * 0.02 - hgt * 4 * q * (1 - q) - m * 0.012 * Math.abs(Math.sin(q * Math.PI * 3)) * 0, bx = lerp(x0, x1, u), by = ballY(u);
      for (let k = 1; k <= 5; k++) { const uk = u - k * 0.04; if (uk < 0) break; ctx.fillStyle = css(th.a0, 0.18 - k * 0.03); ctx.beginPath(); ctx.arc(lerp(x0, x1, uk), ballY(uk), m * 0.016, 0, TAU); ctx.fill(); }
      for (const [side, px] of [[0, xl - m * 0.05], [1, xr + m * 0.05]]) { const near = (dirRight ? side === 1 : side === 0) ? 1 - u : u, swing = clamp((near - 0.78) * 4.5, 0, 1) * (side ? -1 : 1), py = lerp(ty - m * 0.14, by, 0.6); ctx.save(); ctx.translate(px, py); ctx.rotate(swing * 0.9); ctx.fillStyle = css(mixC(th.fg, th.bg, 0.3), 1); rr(ctx, -m * 0.008, 0, m * 0.016, m * 0.1, m * 0.006); ctx.fill(); ctx.fillStyle = css(side ? th.a0 : th.a1, 1); ctx.beginPath(); ctx.ellipse(0, -m * 0.03, m * 0.05, m * 0.06, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = css(mixC(th.fg, th.bg, 0.2), 1); ctx.lineWidth = Math.max(1.5, 2 * sc); ctx.stroke(); ctx.restore(); }
      ctx.fillStyle = css(prev ? nc(F, prev, th) : WHITE, 1); ctx.beginPath(); ctx.arc(bx, by, m * 0.02, 0, TAU); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.5); ctx.lineWidth = Math.max(1, 1.5 * sc); ctx.stroke();
      ctx.fillStyle = css(th.fg, 0.85); ctx.font = `bold ${Math.round(m * 0.08)}px ${MONO}`; ctx.textAlign = 'center'; ctx.fillText(String(Math.floor(n0 / 2)).padStart(2, '0') + ' : ' + String(Math.ceil(n0 / 2)).padStart(2, '0'), W / 2, H * 0.2); ctx.textAlign = 'left';
    },
  });

  /* ------------------------------------------------------------ register watch */
  midi('registerwatch', 'Register Watch', {
    pal: 'gold', desc: 'Three premium analog watch dials for the low, middle and high registers: each note ticks its dial\'s hand to its pitch class with a little spring while the red second hands sweep',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'rgw'), L = lay(F), m = Math.min(W, H), R = Math.min(W * 0.128, H * 0.3), pos = [[0.2, 0.58], [0.5, 0.42], [0.8, 0.58]], names = ['LOW', 'MID', 'HIGH'], a = F.midi.notes, last = [null, null, null], cnt = [0, 0, 0];
      for (let i = 0; i < a.length && a[i].t0 <= T; i++) { const n = a[i]; if (n.drum && !F.S.drums) continue; const r = reg3(L, n); last[r] = n; cnt[r]++; }
      for (let k = 0; k < 3; k++) {
        const cx = W * pos[k][0], cy = H * pos[k][1], dial = mixC(stopAt(th, 0.15 + 0.3 * k), th.bg, 0.55), ln = last[k], dt = ln ? T - ln.t0 : 9, tgt = ln ? (ln.pitch % 12) / 12 * TAU : 0;
        let prevA = tgt; for (let i = a.indexOf(ln) - 1; ln && i >= 0; i--) { if (!(a[i].drum && !F.S.drums) && reg3(L, a[i]) === k) { prevA = (a[i].pitch % 12) / 12 * TAU; break; } }
        let d = tgt - prevA; d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI; const spring = 1 - Math.exp(-dt * 16) * Math.cos(dt * 38), ang = prevA + d * clamp(spring, -0.4, 1.4) - Math.PI / 2;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18 * sc; ctx.shadowOffsetY = 6 * sc; const bz = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R); bz.addColorStop(0, css(mixC(WHITE, th.a0, 0.45), 1)); bz.addColorStop(0.5, css(mixC(th.a0, BLACK, 0.35), 1)); bz.addColorStop(1, css(mixC(WHITE, th.a0, 0.55), 1)); ctx.fillStyle = bz; ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, TAU); ctx.fill(); ctx.restore();
        ctx.fillStyle = css(mixC(th.a0, BLACK, 0.55), 1); ctx.beginPath(); ctx.arc(cx, cy, R * 1.02, 0, TAU); ctx.fill();
        const sb = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R); sb.addColorStop(0, css(mixC(dial, WHITE, 0.3), 1)); sb.addColorStop(1, css(mixC(dial, BLACK, 0.45), 1)); ctx.fillStyle = sb; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
        ctx.save(); ctx.translate(cx, cy);
        for (let i = 0; i < 60; i++) { const q = i / 60 * TAU, big = i % 5 === 0; ctx.strokeStyle = css(WHITE, big ? 0.9 : 0.4); ctx.lineWidth = Math.max(1, (big ? 2.6 : 1) * sc); line(ctx, Math.cos(q) * R * (big ? 0.82 : 0.9), Math.sin(q) * R * (big ? 0.82 : 0.9), Math.cos(q) * R * 0.96, Math.sin(q) * R * 0.96); }
        ctx.font = `bold ${Math.round(R * 0.12)}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (let i = 0; i < 12; i++) { const q = i / 12 * TAU - Math.PI / 2, lit = ln && (ln.pitch % 12) === i; ctx.fillStyle = css(lit ? th.a2 : WHITE, lit ? 1 : 0.75); ctx.fillText(NN[i], Math.cos(q) * R * 0.66, Math.sin(q) * R * 0.66); }
        ctx.fillStyle = css(WHITE, 0.9); ctx.font = `bold ${Math.round(R * 0.15)}px ${MONO}`; ctx.fillText(names[k], 0, -R * 0.3); ctx.fillStyle = css(BLACK, 0.4); rr(ctx, R * 0.18, R * 0.12, R * 0.42, R * 0.17, R * 0.03); ctx.fill(); ctx.fillStyle = css(WHITE, 0.95); ctx.font = `${Math.round(R * 0.13)}px ${MONO}`; ctx.fillText(String(cnt[k] % 1000).padStart(3, '0'), R * 0.39, R * 0.205); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.rotate(ang); ctx.fillStyle = css(WHITE, 1); ctx.beginPath(); ctx.moveTo(-R * 0.14, -R * 0.035); ctx.lineTo(R * 0.5, -R * 0.02); ctx.lineTo(R * 0.58, 0); ctx.lineTo(R * 0.5, R * 0.02); ctx.lineTo(-R * 0.14, R * 0.035); ctx.closePath(); ctx.fill(); ctx.fillStyle = css(ln ? nc(F, ln, th) : th.a0, 0.95); ctx.fillRect(R * 0.12, -R * 0.012, R * 0.34, R * 0.024); ctx.rotate(-ang);
        ctx.rotate((T * (k === 0 ? 0.25 : k === 1 ? 0.5 : 1)) % 1 * TAU - Math.PI / 2); ctx.strokeStyle = css(th.a2, 1); ctx.lineWidth = Math.max(1.5, 2 * sc); line(ctx, -R * 0.2, 0, R * 0.86, 0); ctx.restore();
        ctx.fillStyle = css(WHITE, 1); ctx.beginPath(); ctx.arc(cx, cy, R * 0.05, 0, TAU); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip(); const gl = ctx.createLinearGradient(cx - R, cy - R, cx + R * 0.2, cy + R * 0.2); gl.addColorStop(0, 'rgba(255,255,255,0.22)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); ctx.fillStyle = gl; ctx.fillRect(cx - R, cy - R, R * 2, R * 2); ctx.restore();
      }
    },
  });

  /* ------------------------------------------------------------ pocket band (midi) */
  midi('pocketbandm', 'Pocket Band', {
    pal: 'candy', desc: 'A tiny four-piece robot band on a pocket stage: drummer on the drum notes (or the rhythm), bass for the low register, guitar for the middle, singer on the high notes',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'pbm', dots()), L = lay(F), m = Math.min(W, H), sw = Math.min(W * 0.92, m * 1.7), sx = W / 2 - sw / 2, sy = H * 0.1, sh = H * 0.8, fy = sy + sh * 0.78, s = Math.min(sw * 0.14, sh * 0.26);
      const b = bins(F, th, T, 4, (n) => (n.drum ? 0 : 1 + reg3(L, n)), 0.6), act2 = b.map((e) => (e ? act(e) * (0.4 + 0.6 * e.v) : 0)), hit = b.map((e) => (e ? Math.exp(-e.dt * 14) : 0));
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.88), 1); rr(ctx, sx, sy, sw, sh, m * 0.05); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.4); ctx.lineWidth = Math.max(2, 3 * sc); ctx.stroke();
      ctx.save(); ctx.beginPath(); rr(ctx, sx, sy, sw, sh, m * 0.05); ctx.clip();
      const bx = [0.22, 0.4, 0.62, 0.8].map((q) => sx + sw * q), cols = [th.a0, th.a1, th.a2, mixC(th.a0, th.a2, 0.5)];
      for (let i = 0; i < 4; i++) { const g = ctx.createLinearGradient(bx[i], sy, bx[i], fy); g.addColorStop(0, css(cols[i], 0.2 + 0.4 * act2[i])); g.addColorStop(1, css(cols[i], 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx[i] - sw * 0.015, sy); ctx.lineTo(bx[i] + sw * 0.015, sy); ctx.lineTo(bx[i] + sw * 0.1, fy); ctx.lineTo(bx[i] - sw * 0.1, fy); ctx.fill(); }
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.7), 1); ctx.fillRect(sx, fy, sw, sy + sh - fy);
      const dx = bx[0], dy = fy; ctx.fillStyle = css(mixC(th.fg, th.bg, 0.3), 1); ctx.beginPath(); ctx.ellipse(dx, dy - s * 0.2, s * (0.34 + 0.03 * hit[0]), s * (0.34 + 0.03 * hit[0]), 0, 0, TAU); ctx.fill(); ctx.fillStyle = css(cols[0], 1); ctx.beginPath(); ctx.arc(dx, dy - s * 0.2, s * 0.14, 0, TAU); ctx.fill();
      ctx.fillStyle = css(th.a1, 1); ctx.beginPath(); ctx.ellipse(dx + s * 0.55, dy - s * 0.4, s * 0.2, s * 0.07 + hit[0] * s * 0.02, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.8); ctx.lineWidth = Math.max(2, s * 0.05); line(ctx, dx + s * 0.25, dy - s * 0.65, dx + s * 0.55, dy - s * (0.45 + hit[0] * 0.15)); line(ctx, dx - s * 0.25, dy - s * 0.65, dx - s * 0.6, dy - s * 0.8);
      bot(ctx, dx, dy - s * 0.95 - hit[0] * s * 0.04, s * 0.75, { c: cols[0], mouth: [0.3 + hit[0] * 0.6, 0.5, 0.3 + hit[0] * 0.6], look: [0, 0.3], blink: blinkAt(T, 1) });
      for (const i of [1, 2, 3]) { const A = act2[i], x = bx[i], sway = Math.sin(T * (i === 1 ? 2.2 : 3.1) + i) * 0.06 * (0.3 + A), hy = fy - s * 0.7 - A * s * 0.05; ctx.save(); ctx.translate(x, hy); ctx.rotate(sway); ctx.fillStyle = css(mixC(cols[i], BLACK, 0.35), 1); rr(ctx, -s * 0.2, s * 0.3, s * 0.4, s * 0.55, s * 0.08); ctx.fill();
        if (i < 3) { ctx.strokeStyle = css(mixC(WHITE, th.a0, 0.2), 1); ctx.lineWidth = Math.max(2, s * 0.06); line(ctx, -s * 0.38, s * 0.55, s * 0.5, s * 0.5 - (i === 1 ? s * 0.18 : s * 0.1)); ctx.fillStyle = css(i === 1 ? th.a0 : th.a2, 1); ctx.beginPath(); ctx.ellipse(-s * 0.15, s * 0.58, s * 0.18, s * 0.12, 0.1, 0, TAU); ctx.fill(); }
        else { ctx.strokeStyle = css(th.fg, 0.9); ctx.lineWidth = Math.max(2, s * 0.05); line(ctx, s * 0.22, s * 0.35, s * 0.35, s * 0.1); ctx.fillStyle = css(th.fg, 1); ctx.beginPath(); ctx.arc(s * 0.38, s * 0.05, s * 0.06, 0, TAU); ctx.fill(); }
        bot(ctx, 0, 0, s * 0.8, { c: cols[i], mouth: talk(b[i], T, i, 5), look: [i === 3 ? -0.5 : 0.3, 0], blink: blinkAt(T, i * 2) }); ctx.restore(); }
      ctx.restore();
    },
  });

  /* ------------------------------------------------------------ patch bay (midi) */
  midi('patchbaym', 'Patch Bay', {
    pal: 'toxic', desc: 'A modular patch bay with a jack for each of the twelve pitch classes: cables sag between them and a glowing pulse runs down a cable for every note, with knobs following the registers',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'pbym'), L = lay(F), m = Math.min(W, H), panel = mixC(th.fg, th.bg, th.L ? 0.9 : 0.84), px = W * 0.05, py = H * 0.07, pw = W * 0.9, ph = H * 0.86, jr = m * 0.026;
      ctx.fillStyle = css(panel, 1); rr(ctx, px, py, pw, ph, m * 0.03); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.35); ctx.lineWidth = Math.max(2, 3 * sc); ctx.stroke();
      const b = bins(F, th, T, 12, (n) => n.pitch % 12, 0.9), reg = bins(F, th, T, 3, (n) => reg3(L, n), 1.0);
      for (let k = 0; k < 3; k++) { const e = reg[k], v = e ? act(e) * (0.4 + 0.6 * e.v) : 0, x = px + pw * (0.2 + 0.3 * k), y = py + ph * 0.1, r = m * 0.035; ctx.fillStyle = css(mixC(panel, BLACK, 0.3), 1); ctx.beginPath(); ctx.arc(x, y, r * 1.2, 0, TAU); ctx.fill(); ctx.fillStyle = css(mixC(panel, WHITE, 0.25), 1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); const a = -2.3 + v * 4.6 - Math.PI / 2; ctx.strokeStyle = css(stopAt(th, k / 2), 1); ctx.lineWidth = Math.max(2, 3 * sc); ctx.lineCap = 'round'; line(ctx, x, y, x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85); ctx.fillStyle = css(stopAt(th, k / 2), 0.3 + 0.7 * v); ctx.beginPath(); ctx.arc(x, y - r * 1.6, m * 0.008, 0, TAU); ctx.fill(); }
      const jacks = []; for (let i = 0; i < 12; i++) { const r2 = i < 6 ? 0 : 1; jacks.push([px + pw * (0.12 + 0.76 * (i % 6) / 5), py + ph * (r2 ? 0.68 : 0.34)]); }
      for (let i = 0; i < 12; i++) { const [x, y] = jacks[i], e = b[i]; ctx.fillStyle = css(mixC(panel, BLACK, 0.5), 1); ctx.beginPath(); ctx.arc(x, y, jr * 1.3, 0, TAU); ctx.fill(); ctx.fillStyle = css(BLACK, 0.9); ctx.beginPath(); ctx.arc(x, y, jr * 0.7, 0, TAU); ctx.fill(); ctx.fillStyle = css(th.fg, 0.55); ctx.font = `${Math.round(m * 0.022)}px ${MONO}`; ctx.textAlign = 'center'; ctx.fillText(NN[i], x, y - jr * 1.8); ctx.textAlign = 'left'; if (e) soft(ctx, x, y, jr * 3, e.c, 0.5 * act(e)); }
      const pairs = [[0, 7], [1, 8], [2, 9], [3, 10], [4, 11], [5, 6], [0, 4], [7, 11]];
      pairs.forEach(([a, bb], k) => { const [x0, y0] = jacks[a], [x1, y1] = jacks[bb], ea = b[a], eb = b[bb], v = Math.max(ea ? act(ea) : 0, eb ? act(eb) : 0), c = stopAt(th, k / 7), sag = m * (0.1 + 0.05 * v) + Math.sin(T * 2.2 + k) * m * 0.01 * (0.4 + v), mx = (x0 + x1) / 2 + Math.sin(T * 1.3 + k * 1.7) * m * 0.015 * (0.3 + v), my = Math.max(y0, y1) + sag;
        ctx.strokeStyle = css(mixC(c, BLACK, 0.4), 1); ctx.lineWidth = Math.max(5, m * 0.014); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke(); ctx.strokeStyle = css(c, 1); ctx.lineWidth = Math.max(3, m * 0.009); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
        for (const [x, y] of [[x0, y0], [x1, y1]]) { ctx.fillStyle = css(mixC(c, WHITE, 0.2), 1); ctx.beginPath(); ctx.arc(x, y, jr * 1.05, 0, TAU); ctx.fill(); ctx.fillStyle = css(mixC(c, BLACK, 0.6), 1); ctx.beginPath(); ctx.arc(x, y, jr * 0.5, 0, TAU); ctx.fill(); }
        for (const [e, fromA] of [[ea, true], [eb, false]]) { if (!e || e.dt > 0.55) continue; const q0 = e.dt / 0.55, q = fromA ? q0 : 1 - q0, x = (1 - q) * (1 - q) * x0 + 2 * (1 - q) * q * mx + q * q * x1, y = (1 - q) * (1 - q) * y0 + 2 * (1 - q) * q * my + q * q * y1; soft(ctx, x, y, m * 0.05, e.c, 0.6 * (1 - q0)); ctx.fillStyle = css(WHITE, 1 - q0); ctx.beginPath(); ctx.arc(x, y, m * 0.009, 0, TAU); ctx.fill(); } });
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
