/* MIDI looks, round 8: stained glass and pixel art (twins of looks-audio9.js).
 * glassnotes, pixelnotes. Pure functions of (T, notes). Needs R.KIT.glassCells/paintGlass/archPath from looks-audio9.js. */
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
  /* ------------------------------------------------------------ glass notes */
  midi('glassnotes', 'Glass Notes', {
    pal: 'cyber', desc: 'A gothic arch window in leaded coloured glass: left to right is low to high pitch, and the panes under a note\'s pitch light up in its colour and fade out slowly like light through a church window',
    custom(F) {
      const { ctx, W, H, sc } = F, { T } = timing(F), th = ground(F, 'gln'), L = lay(F), ww = Math.min(W * 0.62, H * 0.82), wh = Math.min(H * 0.92, ww * 1.5), wx = (W - ww) / 2, wy = (H - wh) / 2, g = Math.max(3, Math.round(wh / 150)), cells = K.glassCells(ww, wh, 70, g), P = cells.pts;
      const lit = new Float32Array(P.length), col = P.map((p, k) => stopAt(th, hash(k * 5.1) * 0.999));
      each(F, T, 3, 0.05, (n) => {
        const dt = T - n.t0; if (dt < 0) return; const held = on(T, n), off = held ? 0 : T - t1e(n), a = (held ? 1 : Math.exp(-off * 2.6)) * (0.5 + 0.5 * vel(n)), pu = pitchU(L, n), c = nc(F, n, th);
        for (let k = 0; k < P.length; k++) { const du = Math.abs(P[k][0] / ww - (0.06 + 0.88 * pu)), cl = 1 - du / 0.09; if (cl <= 0) continue; const v = a * cl * (0.55 + 0.45 * Math.min(1, P[k][1] / wh * 1.3 + 0.1) * 0 + 0.45), mix = v > lit[k]; if (mix) { lit[k] = v; col[k] = mixC(stopAt(th, hash(k * 5.1) * 0.999), c, 0.85); } }
      });
      ctx.save(); K.archPath(ctx, wx, wy, ww, wh); ctx.clip();
      K.paintGlass(ctx, cells, wx, wy, th, (k) => clamp(0.1 + lit[k], 0, 1), (k) => col[k], sc);
      ctx.restore();
      ctx.strokeStyle = css(mixC(th.fg, th.bg, 0.4), 1); ctx.lineWidth = Math.max(4, ww * 0.025); K.archPath(ctx, wx, wy, ww, wh); ctx.stroke(); ctx.strokeStyle = css(BLACK, 0.5); ctx.lineWidth = Math.max(1.5, 2 * sc); K.archPath(ctx, wx - ww * 0.015, wy - ww * 0.015, ww + ww * 0.03, wh + ww * 0.015); ctx.stroke();
    },
  });

  /* ------------------------------------------------------------ pixel notes */
  midi('pixelnotes', 'Pixel Notes', {
    pal: 'gameboy', desc: 'An 8-bit falling-notes screen: chunky pixel blocks drop onto a pixel keyboard in note colours, snapped to a coarse grid, with pixel sparkles when they land and a starry backdrop',
    custom(F) {
      const { ctx, W, H, sc } = F, { T, Lk } = timing(F), th = ground(F, 'pxl'), L = lay(F), COLS = 44, px = Math.floor(Math.min(W / COLS, H / 30)), gw = px * COLS, gx = Math.round((W - gw) / 2), rows = Math.floor(H / px), hitR = rows - 5, hit = hitR * px;
      for (let i = 0; i < 44; i++) { ctx.fillStyle = css(th.fg, Math.sin(T * 2 + i) > 0.6 ? 0.8 : 0.3); ctx.fillRect(gx + Math.floor(hash(i) * COLS) * px, Math.floor(hash(i + 60) * hitR) * px, px, px); }
      ctx.fillStyle = css(th.fg, 0.1); for (let c = 0; c < COLS; c += 2) ctx.fillRect(gx + c * px, 0, px, hit);
      const pressed = new Map();
      each(F, T, 0.6, Lk, (n) => {
        const col = clamp(Math.floor(pitchU(L, n) * (COLS - 0.001)), 0, COLS - 1), c = nc(F, n, th), tb = (n.t0 - T) / Lk, te = (t1e(n) - T) / Lk, yb = Math.round((hitR - tb * (hitR - 1)) ), yt = Math.round((hitR - te * (hitR - 1))), r0 = Math.max(0, Math.min(yt, yb - 2)), r1 = Math.min(hitR, yb);
        if (r1 <= 0 || r0 >= hitR + 1) return;
        for (let r = Math.max(0, r0); r < r1; r++) { ctx.fillStyle = css(c, 1); ctx.fillRect(gx + col * px, r * px, px, px); if (r === r0) { ctx.fillStyle = css(WHITE, 0.35); ctx.fillRect(gx + col * px, r * px, px, Math.max(1, px * 0.3)); } else if (r === r1 - 1) { ctx.fillStyle = css(BLACK, 0.3); ctx.fillRect(gx + col * px, r * px + px * 0.7, px, px * 0.3); } }
        const dt = T - n.t0;
        if (on(T, n)) pressed.set(col, c);
        if (dt >= 0 && dt < 0.4) { const e = dt / 0.4; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + hash(n.t0 * 9 + k), d = (1 + e * 5) * px * (0.6 + hash(k + n.pitch)), sx = gx + col * px + Math.round(Math.cos(a) * d / px) * px, sy = hit - px + Math.round(Math.sin(a) * d / px) * px; ctx.fillStyle = css(WHITE, 1 - e); ctx.fillRect(sx, sy, px, px); } }
      });
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.3), 1); ctx.fillRect(gx, hit, gw, px * 0.5);
      for (let c = 0; c < COLS; c++) { const p = pressed.get(c), blk = [1, 3, 6, 8, 10].includes(Math.round(c / (COLS - 1) * (L.hi - L.lo) + L.lo) % 12); ctx.fillStyle = css(p ? p : blk ? mixC(th.fg, th.bg, 0.6) : mixC(th.fg, WHITE, 0.6), 1); ctx.fillRect(gx + c * px + 1, hit + px, px - 2, p ? px * 2 : px * (blk ? 2.4 : 3.6)); }
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
