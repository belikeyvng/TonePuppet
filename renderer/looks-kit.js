/* Shared helpers for the round 4 and 5 looks (looks-audio4/5, looks-midi4/5).
 * Everything here follows look.light, so tone switching (light / dark / vintage) works with no per-look code. */
(function (R) {
  'use strict';
  const U = R.util;
  const { TAU, clamp, lerp, rgbOf, css, mixC, WHITE, BLACK, hash, staticLayer } = U;
  const rr = (c, x, y, w, h, r) => U.rrx(c, x, y, w, h, r, r);
  const pkey = (p) => p.id + p.bg.join() + p.stops.join();
  const ease = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const vel = (n) => clamp((n.vel > 1 ? n.vel / 127 : n.vel) || 0.7, 0.25, 1);
  const lvl = (an, u) => { const p = clamp(u, 0, 1) * (an.bands - 1), i = Math.floor(p), f = p - i; return an.level[i] * (1 - f) + an.level[Math.min(an.bands - 1, i + 1)] * f; };
  const band = (an, a, b) => { let s = 0, n = 0; const i0 = Math.floor(a * (an.bands - 1)), i1 = Math.max(i0, Math.floor(b * (an.bands - 1))); for (let i = i0; i <= i1; i++) { s += an.level[i]; n++; } return n ? s / n : 0; };
  const thin = (F, t0, t1, pBass, pOther, fn) => F.eachEvent(t0, t1, (te, st, b, i, pt) => { if (hash(i * 1.93 + 0.5) < (b === 0 ? pBass : pOther)) fn(te, st, b, i, pt); });
  /* colours that follow look.light, with accents fitted to the ground */
  function theme(F) {
    const { pal, look: lk } = F, L = !!lk.light;
    const fit = (hex) => { let c = rgbOf(hex); const l = U.lum(c); if (L && l > 0.42) c = mixC(c, BLACK, clamp((l - 0.42) * 1.6, 0, 0.8)); else if (!L && l < 0.4) c = mixC(c, WHITE, clamp((0.4 - l) * 1.4, 0, 0.6)); return c; };
    const st = pal.stops.map(fit);
    return { L, bg: rgbOf(L ? pal.paper : pal.bg[0]), bg2: rgbOf(L ? pal.paperDeep : pal.bg[1]), fg: rgbOf(L ? pal.ink : '#f4f2f8'), a0: st[0], a1: st[1], a2: st[2], stops: st };
  }
  const stopAt = (th, u) => { const s = th.stops, p = clamp(u, 0, 1) * (s.length - 1), i = Math.floor(p); return mixC(s[i], s[Math.min(s.length - 1, i + 1)], p - i); };
  function ground(F, id, extra) {
    const { ctx, W, H } = F, th = theme(F);
    staticLayer(ctx, 'k-' + id + ':' + pkey(F.pal) + (th.L ? 'L' : 'D') + Math.round(W) + 'x' + Math.round(H), W, H, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(th.bg, 1)); gr.addColorStop(1, css(th.bg2, 1));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      if (extra) extra(g, w, h, th);
    });
    return th;
  }
  function soft(ctx, x, y, r, c, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, css(c, a)); g.addColorStop(1, css(c, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  const audio = (id, name, o) => R.registerLook(Object.assign({ id, name, kind: 'audio', bands: 40, font: 'sans', tag: 'scene' }, o));
  const midi = (id, name, o) => R.registerLook(Object.assign({ id, name, kind: 'midi', bands: 40, fx: 'none', font: 'sans', glow: false, tag: 'scene' }, o));
  R.KIT = { U, TAU, clamp, lerp, rgbOf, css, mixC, WHITE, BLACK, hash, staticLayer, rr, pkey, ease, vel, lvl, band, thin, theme, stopAt, ground, soft, audio, midi };
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
