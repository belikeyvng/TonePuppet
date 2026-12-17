/* MIDI looks, round 5: puppet show and toys.
 * puppetbooth, stringpuppets, shadowplay, chimedrops, pendulums, pinboard. Pure functions of (T, notes). */
(function (R) {
  'use strict';
  const K = R.KIT, { U, TAU, clamp, lerp, css, mixC, WHITE, BLACK, hash, rr, vel, stopAt, ground, soft, midi } = K;
  const { layoutFor } = R.MIDI_INTERNAL.H;
  const { timing, each, ncol, t1e, pitchU } = R.NATURE_H;
  const nc = (F, n, th) => { let c = ncol(F, n); const l = U.lum(c); if (th.L && l > 0.5) c = mixC(c, BLACK, clamp((l - 0.5) * 1.5, 0, 0.7)); else if (!th.L && l < 0.35) c = mixC(c, WHITE, clamp((0.35 - l) * 1.5, 0, 0.6)); return c; };
  const lay = (F) => layoutFor(F.midi, F.W, F.S, 'chromatic');
  const on = (T, n) => T >= n.t0 && T < t1e(n);
  const line = (c, x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
  /* latest hit per bin: {dt, v, c, held, off} */
  function bins(F, th, T, count, keyFn, span) {
    const out = new Array(count).fill(null);
    each(F, T, span, 0.05, (n) => { const dt = T - n.t0; if (dt < 0 || dt > span + (t1e(n) - n.t0)) return; const k = keyFn(n); if (k < 0 || k >= count) return; const held = on(T, n), off = held ? 0 : T - t1e(n); if (!out[k] || out[k].dt > dt) out[k] = { dt, v: vel(n), c: nc(F, n, th), held, off, n }; });
    return out;
  }

  /* ------------------------------------------------------------ puppet booth */
  midi('puppetbooth', 'Puppet Booth', {
    pal: 'candy', desc: 'Six hand puppets share the booth: each one pops up when a note in its range plays, talks while it is held and ducks back when it ends',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'pbooth'), L = lay(F), N = 6, m = Math.min(W, H), cy = H * 0.76, b = bins(F, th, T, N, (n) => clamp(Math.floor(pitchU(L, n) * N), 0, N - 1), 1.6);
      for (let i = 0; i < N; i++) {
        const x = W * (0.12 + 0.152 * i), e = b[i], w = Math.min(W * 0.11, m * 0.17), c = e ? e.c : stopAt(th, i / (N - 1)), act = e ? (e.held ? 1 : Math.exp(-e.off * 3)) : 0, rise = e ? (1 - Math.exp(-e.dt * 14)) * act : 0, up = (0.1 + 0.4 * rise) * H, top = cy - up, mouth = e && e.held ? 0.5 + 0.5 * Math.abs(Math.sin(T * 13 + i)) : 0.1, sway = Math.sin(T * 2 + i * 2) * 0.05 * act;
        ctx.save(); ctx.translate(x, cy); ctx.rotate(sway); ctx.translate(-x, -cy);
        ctx.fillStyle = css(mixC(c, th.bg, e ? 0 : 0.55), 1); rr(ctx, x - w * 0.55, top + w * 0.3, w * 1.1, up + H * 0.1, w * 0.45); ctx.fill(); ctx.beginPath(); ctx.arc(x, top + w * 0.55, w * 0.62, 0, TAU); ctx.fill();
        for (const d of [-1, 1]) { ctx.fillStyle = css(WHITE, 1); ctx.beginPath(); ctx.arc(x + d * w * 0.24, top + w * 0.35, w * 0.17, 0, TAU); ctx.fill(); ctx.fillStyle = css(th.fg, 1); ctx.beginPath(); ctx.arc(x + d * w * 0.24, top + w * 0.37, w * 0.07, 0, TAU); ctx.fill(); }
        ctx.fillStyle = css(mixC(th.fg, th.bg, 0.15), 1); ctx.beginPath(); ctx.ellipse(x, top + w * 0.82, w * 0.27, w * 0.2 * mouth, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = css(mixC(th.a1, th.bg, 0.35), 1); ctx.fillRect(0, cy, W, H - cy); ctx.fillStyle = css(th.fg, 0.55); ctx.fillRect(0, cy, W, m * 0.015);
      for (let k = 0; k < 14; k++) { ctx.fillStyle = css(th.fg, k % 2 ? 0.08 : 0.16); ctx.fillRect(k * W / 14, cy + m * 0.015, W / 14, H - cy); }
      ctx.fillStyle = css(th.a1, 1); for (let k = 0; k < 16; k++) { ctx.beginPath(); ctx.arc(W * (k + 0.5) / 16, H * 0.02, W / 32, 0, Math.PI); ctx.fill(); }
    },
  });

  /* ------------------------------------------------------------ string puppets */
  midi('stringpuppets', 'String Puppets', {
    pal: 'sunset', desc: 'Four marionettes, low to high: every note in a puppet\'s range makes it hop and throw its arms up, and long notes hold the pose',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'spup'), L = lay(F), N = 4, m = Math.min(W, H), b = bins(F, th, T, N, (n) => clamp(Math.floor(pitchU(L, n) * N), 0, N - 1), 1.4);
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.88), 1); ctx.fillRect(0, H * 0.9, W, H * 0.1); ctx.lineCap = 'round';
      for (let p = 0; p < N; p++) {
        const e = b[p], x = W * (0.14 + 0.24 * p), s = Math.min(W / 7, H / 6.4) * 0.8, act = e ? (e.held ? 1 : Math.exp(-e.off * 3)) : 0, hop = e ? Math.exp(-e.dt * 6) * e.v : 0, c = e ? e.c : stopAt(th, p / (N - 1)), hy = H * 0.34 - hop * s * 0.7;
        const bar = H * 0.08, tilt = (act - 0.3) * 0.18, bx0 = x - s * 0.9, bx1 = x + s * 0.9, by0 = bar - Math.sin(tilt) * s * 0.9, by1 = bar + Math.sin(tilt) * s * 0.9;
        ctx.strokeStyle = css(mixC(th.fg, th.bg, 0.2), 1); ctx.lineWidth = Math.max(3, s * 0.1); line(ctx, bx0, by0, bx1, by1);
        const sh = [[x - s * 0.55, hy + s * 1.0], [x + s * 0.55, hy + s * 1.0]], hands = sh.map((q, i) => { const d = i ? 1 : -1, a = lerp(1.1, -0.8, act) + Math.sin(T * 3 + p + i) * 0.1 * (1 - act); return [q[0] + d * Math.cos(a) * s * 1.15, q[1] + Math.sin(a) * s * 1.15]; });
        const hips = [[x - s * 0.25, hy + s * 2.2], [x + s * 0.25, hy + s * 2.2]], feet = hips.map((q, i) => [q[0] + (i ? 1 : -1) * s * 0.22, q[1] + s * (1.25 - 0.5 * hop * (i ? 1 : 0.6))]);
        ctx.strokeStyle = css(th.fg, 0.45); ctx.lineWidth = Math.max(1, F.sc);
        for (const q of [[x, hy - s * 0.6, x, (by0 + by1) / 2], [hands[0][0], hands[0][1], bx0, by0], [hands[1][0], hands[1][1], bx1, by1], [feet[0][0], feet[0][1] - s * 0.7, x - s * 0.2, bar], [feet[1][0], feet[1][1] - s * 0.7, x + s * 0.2, bar]]) line(ctx, q[0], q[1], q[2], q[3]);
        ctx.strokeStyle = css(mixC(c, th.fg, 0.35), 1); ctx.lineWidth = Math.max(4, s * 0.2); hands.forEach((hd, i) => line(ctx, sh[i][0], sh[i][1], hd[0], hd[1])); hips.forEach((hp, i) => line(ctx, hp[0], hp[1], feet[i][0], feet[i][1]));
        ctx.fillStyle = css(c, 1); rr(ctx, x - s * 0.55, hy + s * 0.8, s * 1.1, s * 1.5, s * 0.3); ctx.fill();
        ctx.fillStyle = css(mixC(th.bg, WHITE, 0.55), 1); ctx.beginPath(); ctx.arc(x, hy, s * 0.55, 0, TAU); ctx.fill();
        ctx.fillStyle = css(th.fg, 1); ctx.beginPath(); ctx.arc(x - s * 0.18, hy - s * 0.05, s * 0.06, 0, TAU); ctx.arc(x + s * 0.18, hy - s * 0.05, s * 0.06, 0, TAU); ctx.fill();
        ctx.strokeStyle = css(th.fg, 0.9); ctx.lineWidth = Math.max(2, s * 0.05); ctx.beginPath(); ctx.ellipse(x, hy + s * 0.18, s * 0.17, s * (0.03 + 0.12 * act), 0, 0, Math.PI); ctx.stroke();
        for (const hd of hands) { ctx.fillStyle = css(mixC(th.bg, WHITE, 0.55), 1); ctx.beginPath(); ctx.arc(hd[0], hd[1], s * 0.14, 0, TAU); ctx.fill(); }
      }
    },
  });

  /* ------------------------------------------------------------ shadow play */
  midi('shadowplay', 'Shadow Play', {
    pal: 'sepia', light: true, desc: 'A lit paper screen: every note sends a black paper bird across the sky at its pitch height, bigger for harder notes, over swaying cut-out trees',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'splay'), L = lay(F), m = Math.min(W, H), ink = mixC(th.fg, BLACK, 0.6), sx = W * 0.07, sy = H * 0.1, sw = W * 0.86, sh = H * 0.78, glow = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, sw * 0.7);
      glow.addColorStop(0, css(mixC(th.a2, WHITE, 0.75), 1)); glow.addColorStop(1, css(mixC(th.bg, th.a1, 0.2), 1));
      ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip(); ctx.fillStyle = glow; ctx.fillRect(sx, sy, sw, sh);
      ctx.fillStyle = css(mixC(th.a2, WHITE, 0.3), 0.8); ctx.beginPath(); ctx.arc(sx + sw * 0.75, sy + sh * 0.25, m * 0.08, 0, TAU); ctx.fill();
      ctx.fillStyle = css(ink, 1); ctx.beginPath(); ctx.moveTo(sx, sy + sh); for (let x = 0; x <= sw; x += sw / 50) ctx.lineTo(sx + x, sy + sh * 0.8 - Math.sin(x * 0.01) * sh * 0.06 - Math.sin(x * 0.027) * sh * 0.02); ctx.lineTo(sx + sw, sy + sh); ctx.fill();
      let hit = 0; each(F, T, 0.3, 0.02, (n) => { if (T >= n.t0) hit = Math.max(hit, Math.exp(-(T - n.t0) * 8)); });
      for (let i = 0; i < 6; i++) { const bx = sx + sw * (0.08 + 0.84 * (i + 0.5) / 6), by = sy + sh * 0.78, h = sh * (0.24 + 0.1 * hash(i * 3.3)); ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(T * 1.5 + i) * (0.03 + 0.03 * hit)); ctx.fillRect(-m * 0.006, -h, m * 0.012, h); for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(0, -h + k * h * 0.14, h * (0.3 - k * 0.06), h * 0.11, 0, 0, TAU); ctx.fill(); } ctx.restore(); }
      each(F, T, 5, 0.1, (n, i) => {
        const dur = 5, u = (T - n.t0) / dur; if (u < -0.02 || u > 1) return; const y = sy + sh * (0.62 - 0.55 * pitchU(L, n)) + Math.sin(u * 14 + i) * sh * 0.015, x = sx + sw * (1.05 - u * 1.2), w = m * (0.018 + 0.03 * vel(n)), f = Math.sin(T * 11 + i) * w * 0.6;
        ctx.beginPath(); ctx.moveTo(x - w, y - f); ctx.quadraticCurveTo(x - w * 0.4, y - w * 0.3, x, y); ctx.quadraticCurveTo(x + w * 0.4, y - w * 0.3, x + w, y - f); ctx.quadraticCurveTo(x + w * 0.3, y + w * 0.1, x, y + w * 0.1); ctx.quadraticCurveTo(x - w * 0.3, y + w * 0.1, x - w, y - f); ctx.fill();
      });
      ctx.restore();
      ctx.strokeStyle = css(mixC(th.fg, th.bg, 0.3), 1); ctx.lineWidth = m * 0.025; ctx.strokeRect(sx - m * 0.0125, sy - m * 0.0125, sw + m * 0.025, sh + m * 0.025); ctx.fillStyle = css(mixC(th.fg, th.bg, 0.2), 1); ctx.fillRect(sx - m * 0.03, sy + sh + m * 0.02, sw + m * 0.06, m * 0.03);
    },
  });

  /* ------------------------------------------------------------ chime drops */
  midi('chimedrops', 'Chime Drops', {
    pal: 'tide', desc: 'Every note is a marble that drops from the top and lands on its chime bar exactly on the beat, making the bar swing and glow',
    custom(F) {
      const { ctx, W, H } = F, { T, Lk } = timing(F), th = ground(F, 'chime'), L = lay(F), m = Math.min(W, H), NB = 12, top = H * 0.04, by = H * 0.62, b = bins(F, th, T, NB, (n) => n.pitch % 12, 1.6), fall = Math.min(Lk, 1.2);
      for (let i = 0; i < NB; i++) {
        const x = W * (0.07 + 0.86 * i / (NB - 1)), len = H * (0.34 - 0.2 * i / (NB - 1)), e = b[i], act = e ? Math.exp(-e.dt * 2.4) : 0, sw = e ? Math.sin(e.dt * 22) * act * 0.1 : 0, c = e ? e.c : stopAt(th, i / (NB - 1)), w = m * 0.035;
        ctx.strokeStyle = css(th.fg, 0.4); ctx.lineWidth = 1.5; line(ctx, x - w * 0.5, by - H * 0.1, x - w * 0.5, by); line(ctx, x + w * 0.5, by - H * 0.1, x + w * 0.5, by);
        ctx.save(); ctx.translate(x, by); ctx.rotate(sw); if (act > 0.1) soft(ctx, 0, len / 2, len * 0.8, c, 0.5 * act); ctx.fillStyle = css(mixC(c, th.bg, e ? 0 : 0.5), 1); rr(ctx, -w / 2, 0, w, len, w * 0.4); ctx.fill(); ctx.fillStyle = css(WHITE, 0.25 + 0.4 * act); ctx.fillRect(-w * 0.3, len * 0.05, w * 0.15, len * 0.9); ctx.restore();
      }
      ctx.fillStyle = css(th.fg, 0.55); ctx.fillRect(W * 0.04, by - H * 0.1 - m * 0.012, W * 0.92, m * 0.012);
      each(F, T, 0.1, fall, (n, i) => {
        const dt = n.t0 - T; if (dt < 0 || dt > fall) return; const x = W * (0.07 + 0.86 * (n.pitch % 12) / (NB - 1)), u = 1 - dt / fall, y = lerp(top, by - H * 0.1 - m * 0.02, u * u), c = nc(F, n, th), r = m * (0.012 + 0.01 * vel(n));
        soft(ctx, x, y, r * 3, c, 0.4); ctx.fillStyle = css(mixC(c, WHITE, 0.2), 1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.6); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, TAU); ctx.fill();
      });
    },
  });

  /* ------------------------------------------------------------ pendulum row */
  midi('pendulums', 'Pendulum Row', {
    pal: 'neon', desc: 'A row of twelve pendulums, one per pitch class: a note kicks its bob and it swings and settles, so chords make rolling waves',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'pend'), m = Math.min(W, H), NB = 12, top = H * 0.1, L0 = H * 0.55, r = Math.min(W / 30, m * 0.04), b = bins(F, th, T, NB, (n) => n.pitch % 12, 3);
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.45), 1); rr(ctx, W * 0.04, top - m * 0.025, W * 0.92, m * 0.025, 6); ctx.fill();
      for (let i = 0; i < NB; i++) {
        const x = W * (0.09 + 0.82 * i / (NB - 1)), e = b[i], c = e ? e.c : stopAt(th, i / (NB - 1)), len = L0 * (1 - 0.3 * i / (NB - 1)), a = e ? e.v * 0.9 * Math.exp(-e.dt * 0.9) * Math.cos(e.dt * (5 + 3 * i / (NB - 1))) : 0, bx = x + Math.sin(a) * len, by = top + Math.cos(a) * len;
        ctx.strokeStyle = css(th.fg, 0.55); ctx.lineWidth = Math.max(1.3, F.sc * 1.3); line(ctx, x, top, bx, by);
        if (e && e.dt < 0.4) soft(ctx, bx, by, r * 3.5, c, 0.5 * (1 - e.dt / 0.4));
        const g = ctx.createRadialGradient(bx - r * 0.3, by - r * 0.3, r * 0.1, bx, by, r); g.addColorStop(0, css(mixC(c, WHITE, 0.6), 1)); g.addColorStop(1, css(mixC(c, BLACK, e ? 0.2 : 0.4), 1)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fill();
      }
    },
  });

  /* ------------------------------------------------------------ pin board */
  midi('pinboard', 'Pin Board', {
    pal: 'tide', desc: 'A pin-impression toy under the keys: each sounding note pushes up a column of metal pins that sinks back slowly, drawing the chord as a relief',
    custom(F) {
      const { ctx, W, H } = F, { T } = timing(F), th = ground(F, 'pinb'), L = lay(F), cols = Math.max(24, Math.round(W / 22)), rows = Math.max(14, Math.round(H / 24)), x0 = W * 0.05, y0 = H * 0.12, gw = W * 0.9, gh = H * 0.8, cw = gw / cols, ch = gh / rows, r = Math.min(cw, ch) * 0.36, hgt = new Float32Array(cols);
      each(F, T, 1.8, 0.05, (n) => { const dt = T - n.t0; if (dt < 0 || dt > 1.8) return; const c = pitchU(L, n) * (cols - 1), a = (on(T, n) ? 1 : Math.exp(-(T - t1e(n)) * 1.6)) * vel(n) * (1 - Math.exp(-dt * 20)); for (let k = Math.max(0, Math.floor(c - 2)); k <= Math.min(cols - 1, Math.ceil(c + 2)); k++) hgt[k] = Math.max(hgt[k], a * Math.exp(-((k - c) * (k - c)) / 1.6)); });
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.82), 1); rr(ctx, x0 - 8, y0 - 8, gw + 16, gh + 16, 12); ctx.fill();
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const fromBottom = 1 - j / (rows - 1), h = clamp((hgt[i] - fromBottom) * 5, 0, 1), x = x0 + (i + 0.5) * cw, y = y0 + (j + 0.5) * ch, c = mixC(mixC(th.fg, th.bg, 0.45), stopAt(th, i / (cols - 1)), h);
        ctx.fillStyle = css(BLACK, 0.18); ctx.beginPath(); ctx.arc(x + h * r * 0.5, y + h * r * 0.7, r, 0, TAU); ctx.fill(); ctx.fillStyle = css(c, 1); ctx.beginPath(); ctx.arc(x - h * r * 0.2, y - h * r * 0.3, r * (0.85 + 0.2 * h), 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.2 + 0.4 * h); ctx.beginPath(); ctx.arc(x - h * r * 0.2 - r * 0.25, y - h * r * 0.3 - r * 0.25, r * 0.22, 0, TAU); ctx.fill();
      }
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
