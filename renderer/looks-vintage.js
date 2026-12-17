/* Vintage machines that "play" the notes. No keyboard anywhere: pitch is position, time is travel.
 * playerroll, typewriter, telegraph, reelreel, silentfilm, marquee, radiodial.
 * Pure functions of (T, notes), like looks-nature.js, whose helpers they share. */
(function (R) {
  'use strict';
  const U = R.util;
  const { TAU, clamp, lerp, rgbOf, css, mixC, WHITE, BLACK, stopAt, hash, lowerBound, staticLayer } = U;
  const { layoutFor } = R.MIDI_INTERNAL.H;
  const { timing, each, ncol, t1e, glow, backdrop, pitchU } = R.NATURE_H;
  const FONTS = R.FONTS;
  const vLook = (id, name, o) => R.registerLook(Object.assign({ id, name, kind: 'midi', bands: 40, fx: 'none', font: 'type', glow: false, tag: 'plain' }, o));
  const pkey = (p) => p.id + p.bg.join() + p.stops.join();
  const layer = (F, id, w, h, draw) => staticLayer(F.ctx, 'vin-' + id + ':' + pkey(F.pal) + Math.round(w) + 'x' + Math.round(h), w, h, draw);
  const WOOD = rgbOf('#3b2616');
  const sm = (x) => x * x * (3 - 2 * x);

  /* ====================================================== player-piano roll */
  function playerroll(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H);
    const hitY = H * 0.8, speed = (hitY - H * 0.02) / Lk, px0 = W * 0.14, px1 = W * 0.86, ink = rgbOf(pal.ink);
    backdrop(F, 'proll', (g, w, h) => {
      g.fillStyle = css(mixC(WOOD, rgbOf(pal.paperDeep), 0.45), 1); g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.08)'; for (let i = 0; i < 40; i++) g.fillRect(0, hash(i * 3.3) * h, w, 1 + hash(i) * 2);
      const pg = g.createLinearGradient(px0, 0, px1, 0);
      pg.addColorStop(0, css(mixC(rgbOf(pal.paper), BLACK, 0.18), 1)); pg.addColorStop(0.04, css(rgbOf(pal.paper), 1)); pg.addColorStop(0.96, css(rgbOf(pal.paper), 1)); pg.addColorStop(1, css(mixC(rgbOf(pal.paper), BLACK, 0.18), 1));
      g.fillStyle = pg; g.fillRect(px0, 0, px1 - px0, h);
    });
    const lay = layoutFor(midi, W, S, 'chromatic'), cnt = lay.hi - lay.lo + 1, pad = (px1 - px0) * 0.05, colW = (px1 - px0 - pad * 2) / cnt;
    const xOf = (p) => px0 + pad + (p - lay.lo + 0.5) * colW;
    ctx.strokeStyle = css(ink, 0.1); ctx.lineWidth = 1;
    ctx.beginPath(); for (let p = lay.lo; p <= lay.hi; p++) if (p % 12 === 0) { ctx.moveTo(xOf(p), 0); ctx.lineTo(xOf(p), H); } ctx.stroke();
    const step = 0.5; ctx.strokeStyle = css(ink, 0.07); ctx.beginPath();
    for (let j = Math.floor(T / step - (H - hitY) / speed / step); j <= Math.ceil(T / step + hitY / speed / step); j++) { const y = hitY - (j * step - T) * speed; ctx.moveTo(px0, y); ctx.lineTo(px1, y); }
    ctx.stroke();
    const act = new Array(128), hw = clamp(colW * 0.7, 3, m * 0.03);
    each(F, T, (H - hitY) / speed + 0.2, Lk, (n) => {
      const x = xOf(n.pitch), yl = hitY - (n.t0 - T) * speed, yt = Math.min(hitY - (t1e(n) - T) * speed, yl - hw), on = n.t0 <= T && t1e(n) > T, c = ncol(F, n);
      ctx.fillStyle = on ? css(mixC(c, WHITE, 0.3), 1) : 'rgba(30,18,8,0.92)'; ctx.fillRect(x - hw / 2, yt, hw, yl - yt);
      ctx.strokeStyle = css(c, 0.9); ctx.lineWidth = Math.max(1.2, m * 0.0025); ctx.strokeRect(x - hw / 2, yt, hw, yl - yt);
      if (on) act[n.pitch] = c;
    });
    const sh = ctx.createLinearGradient(0, H * 0.9, 0, H); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = sh; ctx.fillRect(px0, H * 0.9, px1 - px0, H * 0.1);
    const sh2 = ctx.createLinearGradient(0, 0, 0, H * 0.07); sh2.addColorStop(0, 'rgba(0,0,0,0.45)'); sh2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sh2; ctx.fillRect(px0, 0, px1 - px0, H * 0.07);
    // brass tracker bar
    const bg = ctx.createLinearGradient(0, hitY - m * 0.014, 0, hitY + m * 0.014); bg.addColorStop(0, '#e8c46a'); bg.addColorStop(1, '#8a6422');
    ctx.fillStyle = bg; ctx.fillRect(px0 - W * 0.03, hitY - m * 0.014, px1 - px0 + W * 0.06, m * 0.028);
    for (let p = lay.lo; p <= lay.hi; p++) {
      const x = xOf(p), c = act[p];
      ctx.fillStyle = c ? css(mixC(c, WHITE, 0.6), 1) : 'rgba(40,25,5,0.8)'; ctx.beginPath(); ctx.arc(x, hitY, Math.max(1.4, colW * 0.22), 0, TAU); ctx.fill();
      if (c) glow(ctx, x, hitY, m * 0.05, c, 0.55);
    }
  }

  /* ====================================================== typewriter */
  const LETTERS = 'CcDdEFfGgAaB';
  function typewriter(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H);
    const yS = H * 0.76, sp = (yS - H * 0.05) / (Lk * 1.8), px0 = W * 0.16, px1 = W * 0.84, fl = clamp(Lk * 0.35, 0.5, 1.4), fs = m * 0.045;
    backdrop(F, 'tw', (g, w, h) => {
      g.fillStyle = css(mixC(WOOD, rgbOf(pal.paperDeep), 0.5), 1); g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(px0 + 6, 0, px1 - px0, yS + h * 0.04);
      const pg = g.createLinearGradient(px0, 0, px1, 0);
      pg.addColorStop(0, css(mixC(rgbOf(pal.paper), BLACK, 0.1), 1)); pg.addColorStop(0.5, css(mixC(rgbOf(pal.paper), WHITE, 0.3), 1)); pg.addColorStop(1, css(mixC(rgbOf(pal.paper), BLACK, 0.1), 1));
      g.fillStyle = pg; g.fillRect(px0, 0, px1 - px0, yS + h * 0.04);
    });
    const lay = layoutFor(midi, W, S, 'chromatic'), xOf = (u) => lerp(px0 + (px1 - px0) * 0.07, px1 - (px1 - px0) * 0.07, u), font = FONTS.type || FONTS.mono;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = '700 ' + fs + 'px ' + font;
    const arms = [];
    each(F, T, (yS / sp) + 0.3, fl, (n, i) => {
      const u = pitchU(lay, n), x = xOf(u) + (hash(i * 1.7) - 0.5) * fs * 0.15, a = T - n.t0;
      if (a < 0) { arms.push([n, u, x, a]); return; }
      const y = yS - a * sp;
      if (y < -fs) return;
      const c = mixC(ncol(F, n), rgbOf(pal.ink), 0.45), e = t1e(n);
      ctx.fillStyle = css(c, 0.92 - 0.08 * hash(i * 3.3));
      ctx.fillText(LETTERS[n.pitch % 12], x, y);
      if (e - n.t0 > 0.3) { const y1 = yS - (T - Math.min(e, T)) * sp; ctx.strokeStyle = css(c, 0.6); ctx.lineWidth = Math.max(1.2, fs * 0.08); ctx.beginPath(); ctx.moveTo(x + fs * 0.45, y - fs * 0.3); ctx.lineTo(x + fs * 0.45, y1 - fs * 0.3); ctx.stroke(); }
    });
    // platen
    const pg2 = ctx.createLinearGradient(0, yS + H * 0.01, 0, yS + H * 0.085); pg2.addColorStop(0, '#444'); pg2.addColorStop(0.4, '#222'); pg2.addColorStop(1, '#0c0c0c');
    ctx.fillStyle = pg2; ctx.fillRect(px0 - W * 0.04, yS + H * 0.012, px1 - px0 + W * 0.08, H * 0.075);
    ctx.fillStyle = '#16120e'; ctx.fillRect(0, yS + H * 0.09, W, H);
    // typebars
    ctx.lineCap = 'round';
    const drawArm = (n, u, x, q, snap) => {
      const pxv = W * 0.5 + (u - 0.5) * W * 0.55, py = H * 1.04, rx = lerp(pxv, x, 0.25), ry = H * 0.9;
      const e = snap ? 1 - snap : q * q, tx = lerp(rx, x, e), ty = lerp(ry, yS + H * 0.012, e);
      ctx.strokeStyle = '#8c8f96'; ctx.lineWidth = Math.max(2, m * 0.006); ctx.beginPath(); ctx.moveTo(pxv, py); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.fillStyle = css(mixC(ncol(F, n), WHITE, 0.2), 1); ctx.fillRect(tx - fs * 0.3, ty - fs * 0.45, fs * 0.6, fs * 0.5);
    };
    for (const [n, u, x, a] of arms) drawArm(n, u, x, clamp(1 + a / fl, 0, 1), 0);
    each(F, T, 0.2, 0, (n, i) => { const a = T - n.t0; if (a >= 0 && a < 0.16) { const u = pitchU(lay, n); drawArm(n, u, xOf(u) + (hash(i * 1.7) - 0.5) * fs * 0.15, 0, a / 0.16); } });
  }

  /* ====================================================== telegraph tape */
  function telegraph(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H);
    const ty = H * 0.6, th = H * 0.22, xs = W * 0.3, speed = (W * 0.96 - xs) / Lk;
    backdrop(F, 'tg', (g, w, h) => {
      g.fillStyle = css(mixC(WOOD, rgbOf(pal.bg[1]), 0.4), 1); g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, ty - th / 2 + 6, w, th);
      const tg = g.createLinearGradient(0, ty - th / 2, 0, ty + th / 2);
      tg.addColorStop(0, css(mixC(rgbOf(pal.paper), BLACK, 0.1), 1)); tg.addColorStop(0.5, css(mixC(rgbOf(pal.paper), WHITE, 0.25), 1)); tg.addColorStop(1, css(mixC(rgbOf(pal.paper), BLACK, 0.12), 1));
      g.fillStyle = tg; g.fillRect(0, ty - th / 2, w, th);
      g.strokeStyle = 'rgba(80,50,20,0.25)'; g.setLineDash && g.setLineDash([6, 8]); g.beginPath(); g.moveTo(0, ty); g.lineTo(w, ty); g.stroke(); g.setLineDash && g.setLineDash([]);
    });
    const lay = layoutFor(midi, W, S, 'chromatic'), mh = clamp(th * 0.1, 3, m * 0.03);
    let any = 0;
    each(F, T, W / speed + 0.3, Lk, (n) => {
      const u = pitchU(lay, n), y = ty - th / 2 + th * 0.1 + (1 - u) * th * 0.8, xl = xs + (n.t0 - T) * speed, xr = xs + (t1e(n) - T) * speed, c = ncol(F, n), len = Math.max(mh, xr - xl);
      if (xl > xs) { ctx.strokeStyle = css(rgbOf(pal.ink), 0.28); ctx.lineWidth = 1.2; ctx.strokeRect(xl, y - mh / 2, len, mh); return; }
      const xe = Math.min(xs, xl + len);
      ctx.fillStyle = css(mixC(c, rgbOf(pal.ink), 0.35), 1);
      if (len < mh * 1.6) { ctx.beginPath(); ctx.arc(xl + mh / 2, y, mh / 2, 0, TAU); ctx.fill(); } else { ctx.fillRect(xl, y - mh / 2, Math.max(1, xe - xl), mh); }
      if (xl <= xs && xl + len >= xs) any = 1;
    });
    // stylus
    ctx.strokeStyle = '#2a2a2e'; ctx.lineWidth = Math.max(2, m * 0.005); ctx.beginPath(); ctx.moveTo(xs, H * 0.3); ctx.lineTo(xs, ty - th / 2 - 2); ctx.stroke();
    ctx.fillStyle = '#9aa0a8'; ctx.beginPath(); ctx.arc(xs, H * 0.3, m * 0.025, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1a1a1e'; ctx.beginPath(); ctx.arc(xs, H * 0.3, m * 0.008, 0, TAU); ctx.fill();
    if (any) glow(ctx, xs, ty, m * 0.12, rgbOf(pal.glow), 0.35);
    // sounder: lever clacks down while a mark is being cut
    const bx = W * 0.1, by = H * 0.28;
    ctx.fillStyle = '#5a4128'; ctx.fillRect(bx - m * 0.06, by + m * 0.04, m * 0.16, m * 0.03);
    ctx.fillStyle = '#b08a3e'; ctx.fillRect(bx - m * 0.01, by - m * 0.02, m * 0.02, m * 0.07);
    ctx.save(); ctx.translate(bx, by + m * 0.015); ctx.rotate(any ? 0.12 : -0.05); ctx.fillStyle = '#c9a24a'; ctx.fillRect(-m * 0.07, -m * 0.008, m * 0.14, m * 0.016); ctx.restore();
  }

  /* ====================================================== reel to reel */
  function reel(ctx, x, y, R0, rt, ang, pal) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(x + R0 * 0.03, y + R0 * 0.04, R0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4a2f1b'; ctx.beginPath(); ctx.arc(x, y, rt, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, rt * 0.97, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#c9ccd2'; ctx.beginPath(); ctx.arc(x, y, R0 * 0.5, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = css(rgbOf(pal.bg[1]), 1);
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(R0 * 0.3, 0, R0 * 0.13, 0, TAU); ctx.fill(); ctx.rotate(TAU / 3); }
    ctx.fillStyle = '#e4e6ea'; ctx.beginPath(); ctx.arc(0, 0, R0 * 0.1, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function reelreel(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H);
    const ty = H * 0.78, th = H * 0.13, xh = W * 0.5, speed = (xh - W * 0.1) / Lk, R0 = m * 0.2, ly = H * 0.3;
    backdrop(F, 'reel', (g, w, h, c0, c1) => {
      g.fillStyle = css(mixC(c1, rgbOf('#9a9ea6'), 0.18), 1); g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 60; i++) g.fillRect(hash(i * 4.1) * w, 0, 1, h);
    });
    const prog = midi.duration > 0 ? clamp(T / midi.duration, 0, 1) : 0, lx = W * 0.2, rx = W * 0.8, rs = R0 * (0.95 - 0.5 * prog), rt = R0 * (0.45 + 0.5 * prog), ang = -T * 1.8;
    // tape path
    ctx.strokeStyle = '#3a2418'; ctx.lineWidth = Math.max(2, m * 0.006); ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(lx - rs, ly); ctx.lineTo(W * 0.08, ty - th / 2 + th * 0.5); ctx.lineTo(W * 0.92, ty); ctx.lineTo(rx + rt, ly); ctx.stroke();
    reel(ctx, lx, ly, R0, rs, ang, pal); reel(ctx, rx, ly, R0, rt, ang, pal);
    // tape band
    ctx.fillStyle = '#5a3a24'; ctx.fillRect(0, ty - th / 2, W, th);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, ty - th / 2, W, th * 0.12);
    const lay = layoutFor(midi, W, S, 'chromatic'); let lvl = 0, hot = 0;
    each(F, T, (W - xh) / speed + 0.2, Lk, (n) => {
      const u = pitchU(lay, n), y = ty + th / 2 - th * 0.08 - u * th * 0.84, xa = xh - (n.t0 - T) * speed, xb = xh - (t1e(n) - T) * speed, c = ncol(F, n), a = T - n.t0;
      ctx.fillStyle = css(mixC(c, WHITE, 0.15), a >= 0 ? 0.95 : 0.8); ctx.fillRect(xb, y - th * 0.03, Math.max(2, xa - xb), th * 0.06);
      if (a >= 0 && a < 1) lvl += (n.vel / 127) * Math.exp(-a / 0.3);
      if (xb <= xh && xa >= xh) hot = 1;
    });
    ctx.fillStyle = '#1b1b1f'; rrect(ctx, xh - m * 0.035, ty - th / 2 - m * 0.05, m * 0.07, th + m * 0.1, m * 0.01); ctx.fill();
    if (hot) glow(ctx, xh, ty, m * 0.1, rgbOf(pal.glow), 0.4);
    // VU meters
    for (const s of [-1, 1]) {
      const cx = W * 0.5 + s * W * 0.1, cy = H * 0.42, r = m * 0.09;
      ctx.fillStyle = css(mixC(rgbOf(pal.paper), rgbOf('#f4e7b8'), 0.4), 1); ctx.fillRect(cx - r, cy - r * 0.7, r * 2, r * 1.2);
      ctx.strokeStyle = 'rgba(20,10,0,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(cx - r, cy - r * 0.7, r * 2, r * 1.2);
      const v = clamp(lvl * (s < 0 ? 0.8 : 1) * 0.55, 0, 1), a = -2.3 + v * 1.4;
      ctx.strokeStyle = '#8c1b12'; ctx.lineWidth = Math.max(1.5, m * 0.003); ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.4); ctx.lineTo(cx + Math.cos(a) * r * 1.0, cy + r * 0.4 + Math.sin(a) * r * 1.0); ctx.stroke();
    }
  }
  function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); }

  /* ====================================================== silent film */
  function silentfilm(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H), fr = Math.floor(T * 18), hitY = H * 0.78, speed = (hitY - H * 0.02) / Lk, sb = W * 0.07;
    const cream = rgbOf('#f2e6c8'), sepia = rgbOf('#2a1d12');
    backdrop(F, 'film', (g, w, h) => {
      g.fillStyle = css(mixC(sepia, rgbOf(pal.bg[1]), 0.25), 1); g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 0, sb, h); g.fillRect(w - sb, 0, sb, h);
    });
    const fl = 0.9 + 0.1 * hash(fr * 1.3);
    // projected light below the gate
    const lg = ctx.createLinearGradient(0, hitY, 0, H); lg.addColorStop(0, css(cream, 0.2 * fl)); lg.addColorStop(1, css(cream, 0.04 * fl)); ctx.fillStyle = lg; ctx.fillRect(sb, hitY, W - sb * 2, H - hitY);
    // frame borders and sprockets, scrolling like film through the gate
    const fh = H * 0.5, off = (T * speed * 0.35) % fh;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; for (let y = off - fh; y < H; y += fh) ctx.fillRect(sb, y, W - sb * 2, H * 0.012);
    const sp = H * 0.06, so = (T * speed * 0.35) % sp; ctx.fillStyle = css(cream, 0.75 * fl);
    for (let y = so - sp; y < H; y += sp) { rrect(ctx, sb * 0.3, y, sb * 0.4, sp * 0.5, 2); ctx.fill(); rrect(ctx, W - sb * 0.7, y, sb * 0.4, sp * 0.5, 2); ctx.fill(); }
    const lay = layoutFor(midi, W, S, 'chromatic'), x0 = sb + W * 0.03, x1 = W - sb - W * 0.03, cw = (x1 - x0) / (lay.hi - lay.lo + 1), bw = clamp(cw * 0.8, 3, m * 0.035);
    each(F, T, (H - hitY) / speed + 0.2, Lk, (n) => {
      const x = lerp(x0, x1, pitchU(lay, n)), yl = hitY - (n.t0 - T) * speed, yt = Math.min(hitY - (t1e(n) - T) * speed, yl - bw), c = mixC(ncol(F, n), cream, 0.55), on = n.t0 <= T && t1e(n) > T, past = yt > hitY;
      ctx.fillStyle = css(c, past ? 0.55 : 0.92 * fl); ctx.fillRect(x - bw / 2, yt, bw, yl - yt);
      if (on) glow(ctx, x, hitY, m * 0.07, cream, 0.6 * fl);
    });
    // gate lamp
    const gg = ctx.createLinearGradient(0, hitY - m * 0.01, 0, hitY + m * 0.01); gg.addColorStop(0, 'rgba(255,240,200,0)'); gg.addColorStop(0.5, css(cream, 0.9 * fl)); gg.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = gg; ctx.fillRect(sb, hitY - m * 0.01, W - sb * 2, m * 0.02);
    // grain, scratches, dust, vignette (re-seeded 18 times a second)
    ctx.save(); ctx.globalAlpha = 0.16;
    ctx.translate(-hash(fr * 2.1) * 120, -hash(fr * 3.7) * 120);
    layer(F, 'grain', W + 120, H + 120, (g, w, h) => { for (let i = 0; i < 2600; i++) { g.fillStyle = hash(i * 1.1) > 0.5 ? '#fff' : '#000'; g.fillRect(hash(i * 2.3) * w, hash(i * 5.9) * h, 1 + hash(i) * 1.5, 1 + hash(i * 7) * 1.5); } });
    ctx.restore();
    ctx.strokeStyle = css(cream, 0.35); ctx.lineWidth = 1;
    for (let k = 0; k < 2; k++) if (hash(fr * 1.9 + k) > 0.45) { const x = sb + hash(fr * 4.1 + k * 9) * (W - sb * 2); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (hash(fr + k) - 0.5) * 6, H); ctx.stroke(); }
    ctx.fillStyle = css(cream, 0.5); for (let k = 0; k < 6; k++) if (hash(fr * 7.7 + k) > 0.6) { ctx.beginPath(); ctx.arc(hash(fr * 2.2 + k * 5) * W, hash(fr * 3.3 + k * 7) * H, 1 + hash(fr + k * 11) * 2, 0, TAU); ctx.fill(); }
    layer(F, 'vig', W, H, (g, w, h) => { const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.55); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.7)'); g.fillStyle = vg; g.fillRect(0, 0, w, h); });
  }

  /* ====================================================== theatre marquee */
  function marquee(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H), rows = 10;
    const x0 = W * 0.08, x1 = W * 0.92, y0 = H * 0.17, y1 = H * 0.8, gold = rgbOf('#ffd479');
    backdrop(F, 'mq', (g, w, h, c0, c1) => {
      g.fillStyle = css(mixC(c0, BLACK, 0.3), 1); g.fillRect(0, 0, w, h);
      g.fillStyle = css(mixC(c1, BLACK, 0.2), 1); rrect(g, x0 - w * 0.035, y0 - h * 0.07, x1 - x0 + w * 0.07, y1 - y0 + h * 0.14, 16); g.fill();
      g.strokeStyle = css(mixC(gold, BLACK, 0.4), 1); g.lineWidth = 3; g.stroke();
    });
    const lay = layoutFor(midi, W, S, 'chromatic'), cols = lay.hi - lay.lo + 1, cw = (x1 - x0) / cols, rh = (y1 - y0) / (rows - 1), r = Math.min(cw, rh) * 0.28;
    const bx = (p) => x0 + (p - lay.lo + 0.5) * cw, by = (row) => y0 + row * rh;
    // resting bulbs
    ctx.fillStyle = css(gold, 0.1); ctx.beginPath();
    for (let p = lay.lo; p <= lay.hi; p++) for (let row = 0; row < rows; row++) { ctx.moveTo(bx(p) + r, by(row)); ctx.arc(bx(p), by(row), r, 0, TAU); }
    ctx.fill();
    // chasing border
    const bl = [], per = 2 * (x1 - x0 + y1 - y0), nb = Math.round(per / (m * 0.05)), ph = Math.floor(T * 6);
    for (let i = 0; i < nb; i++) { const d = (i / nb) * per, w2 = x1 - x0 + W * 0.05, h2 = y1 - y0 + H * 0.1; let x, y; const dd = d % (2 * (w2 + h2)); if (dd < w2) { x = x0 - W * 0.025 + dd; y = y0 - H * 0.05; } else if (dd < w2 + h2) { x = x1 + W * 0.025; y = y0 - H * 0.05 + (dd - w2); } else if (dd < 2 * w2 + h2) { x = x1 + W * 0.025 - (dd - w2 - h2); y = y1 + H * 0.05; } else { x = x0 - W * 0.025; y = y1 + H * 0.05 - (dd - 2 * w2 - h2); } bl.push([x, y, (i + ph) % 3 === 0]); }
    for (const [x, y, on] of bl) { ctx.fillStyle = css(gold, on ? 1 : 0.18); ctx.beginPath(); ctx.arc(x, y, m * 0.007, 0, TAU); ctx.fill(); if (on) glow(ctx, x, y, m * 0.03, gold, 0.4); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    each(F, T, 1.2, Lk, (n) => {
      const c = ncol(F, n), x = bx(n.pitch), a = T - n.t0;
      if (a < 0) {
        const q = clamp((T - (n.t0 - Lk)) / Lk, 0, 1), head = q * (rows - 1);
        for (let k = 0; k < 3; k++) { const row = Math.floor(head) - k; if (row < 0 || row >= rows) continue; const al = (1 - k * 0.35) * 0.9; ctx.fillStyle = css(mixC(c, WHITE, 0.3), al); ctx.beginPath(); ctx.arc(x, by(row), r, 0, TAU); ctx.fill(); glow(ctx, x, by(row), r * 2.6, c, al * 0.5); }
        return;
      }
      const f = Math.exp(-a / 0.35) + (T < t1e(n) ? 0.7 : 0);
      if (f < 0.03) return;
      ctx.fillStyle = css(mixC(c, WHITE, 0.5), clamp(f, 0, 1)); ctx.beginPath(); ctx.arc(x, by(rows - 1), r * (1 + 0.3 * Math.exp(-a / 0.15)), 0, TAU); ctx.fill();
      glow(ctx, x, by(rows - 1), r * (3 + 3 * Math.exp(-a / 0.2)), c, clamp(f * 0.7, 0, 1));
    });
    ctx.restore();
  }

  /* ====================================================== radio dial */
  function radiodial(F) {
    const { ctx, W, H, S, midi, pal } = F, { T, Lk } = timing(F), m = Math.min(W, H);
    const dx0 = W * 0.08, dx1 = W * 0.92, dy0 = H * 0.2, dy1 = H * 0.56, yb = dy0 + (dy1 - dy0) * 0.62, amber = rgbOf(pal.stops[0]);
    backdrop(F, 'radio', (g, w, h, c0, c1) => {
      g.fillStyle = css(mixC(WOOD, c1, 0.3), 1); g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 0; x < w; x += 5) g.fillRect(x, h * 0.66, 2, h * 0.34);
      g.fillStyle = 'rgba(0,0,0,0.5)'; rrect(g, dx0 - 8, dy0 - 8, dx1 - dx0 + 16, dy1 - dy0 + 16, 14); g.fill();
      const dg = g.createLinearGradient(0, dy0, 0, dy1); dg.addColorStop(0, css(mixC(amber, rgbOf('#fff0c8'), 0.55), 1)); dg.addColorStop(1, css(mixC(amber, rgbOf('#7a4a10'), 0.45), 1));
      g.fillStyle = dg; rrect(g, dx0, dy0, dx1 - dx0, dy1 - dy0, 10); g.fill();
      g.strokeStyle = 'rgba(40,20,0,0.75)'; g.fillStyle = 'rgba(40,20,0,0.8)'; g.lineWidth = 1.5;
      g.font = '600 ' + Math.max(9, h * 0.022) + 'px ' + (FONTS.type || FONTS.mono); g.textAlign = 'center';
      for (let i = 0; i <= 60; i++) { const x = lerp(dx0 + (dx1 - dx0) * 0.05, dx1 - (dx1 - dx0) * 0.05, i / 60), big = i % 10 === 0; g.beginPath(); g.moveTo(x, yb); g.lineTo(x, yb + (big ? h * 0.045 : h * 0.022)); g.stroke(); if (big) g.fillText(String(540 + Math.round((i / 60) * 1060)), x, yb + h * 0.085); }
      g.beginPath(); g.moveTo(dx0 + 6, yb); g.lineTo(dx1 - 6, yb); g.stroke();
    });
    const lay = layoutFor(midi, W, S, 'chromatic'), xOf = (u) => lerp(dx0 + (dx1 - dx0) * 0.05, dx1 - (dx1 - dx0) * 0.05, u);
    let e = 0;
    ctx.save(); ctx.beginPath(); ctx.rect(dx0, dy0, dx1 - dx0, dy1 - dy0); ctx.clip();
    each(F, T, 1.6, Lk, (n) => {
      const x = xOf(pitchU(lay, n)), a = T - n.t0, c = mixC(ncol(F, n), rgbOf('#ff8a2a'), 0.35);
      if (a < 0) { const q = clamp((T - (n.t0 - Lk)) / Lk, 0, 1); ctx.strokeStyle = 'rgba(90,40,0,' + (0.55 * q).toFixed(2) + ')'; ctx.lineWidth = Math.max(1, m * 0.003); ctx.beginPath(); ctx.arc(x, yb, m * (0.012 + 0.05 * (1 - q)), 0, TAU); ctx.stroke(); return; }
      const f = Math.exp(-a / 0.6) + (T < t1e(n) ? 0.8 : 0);
      if (a < 1) e += (n.vel / 127) * Math.exp(-a / 0.3);
      if (f > 0.03) { ctx.globalCompositeOperation = 'screen'; glow(ctx, x, yb, m * (0.09 + 0.05 * f), c, clamp(f, 0, 1) * 0.9); ctx.globalCompositeOperation = 'source-over'; }
    });
    // needle: glides to each next note and arrives on its onset
    const notes = midi.notes; let nx = null, pv = null;
    for (let i = lowerBound(notes, T + 1e-6, (n) => n.t0); i < notes.length; i++) if (!(notes[i].drum && !S.drums)) { nx = notes[i]; break; }
    for (let i = lowerBound(notes, T + 1e-6, (n) => n.t0) - 1, k = 0; i >= 0 && k < 12; i--, k++) if (!(notes[i].drum && !S.drums)) { pv = notes[i]; break; }
    let needle = xOf(0.5);
    if (nx && pv) { const d = Math.min(nx.t0 - pv.t0, 0.7), p = sm(clamp((T - (nx.t0 - d)) / d, 0, 1)); needle = lerp(xOf(pitchU(lay, pv)), xOf(pitchU(lay, nx)), p); } else if (nx || pv) needle = xOf(pitchU(lay, nx || pv));
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(needle + 3, dy0, Math.max(2, m * 0.004), dy1 - dy0);
    ctx.fillStyle = '#b3221a'; ctx.fillRect(needle, dy0, Math.max(2, m * 0.004), dy1 - dy0);
    ctx.restore();
    // glass sheen, knobs and magic eye
    const sg = ctx.createLinearGradient(0, dy0, 0, dy1); sg.addColorStop(0, 'rgba(255,255,255,0.22)'); sg.addColorStop(0.45, 'rgba(255,255,255,0)'); ctx.fillStyle = sg; ctx.fillRect(dx0, dy0, dx1 - dx0, (dy1 - dy0) * 0.5);
    const ky = H * 0.78, kr = m * 0.09;
    for (const kx of [W * 0.2, W * 0.8]) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(kx + 3, ky + 4, kr, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2b1a0f'; ctx.beginPath(); ctx.arc(kx, ky, kr, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = Math.max(2, m * 0.005); ctx.beginPath(); ctx.arc(kx, ky, kr * 0.92, 0, TAU); ctx.stroke();
      const a = (kx < W / 2 ? needle / W * 5 : T * 0.2) - 1; ctx.beginPath(); ctx.moveTo(kx + Math.cos(a) * kr * 0.3, ky + Math.sin(a) * kr * 0.3); ctx.lineTo(kx + Math.cos(a) * kr * 0.85, ky + Math.sin(a) * kr * 0.85); ctx.stroke();
    }
    const ex = W * 0.5, er = m * 0.07, v = clamp(e * 0.5, 0, 1);
    ctx.fillStyle = '#0b1409'; ctx.beginPath(); ctx.arc(ex, ky, er, 0, TAU); ctx.fill();
    ctx.fillStyle = css(rgbOf('#7dff7a'), 0.85); ctx.beginPath(); ctx.moveTo(ex, ky); ctx.arc(ex, ky, er * 0.88, -Math.PI / 2 - (0.3 + 1.2 * v), -Math.PI / 2 + (0.3 + 1.2 * v)); ctx.closePath(); ctx.fill();
    glow(ctx, ex, ky, er * 2, rgbOf('#7dff7a'), 0.25 + 0.3 * v);
  }

  vLook('playerroll', 'Player Piano Roll', { custom: playerroll, pal: 'sepia', light: true, desc: 'Punched paper scrolls over a brass tracker bar' });
  vLook('typewriter', 'Typewriter', { custom: typewriter, pal: 'mono', light: true, desc: 'Typebars swing up and stamp each note onto the page' });
  vLook('telegraph', 'Telegraph Tape', { custom: telegraph, pal: 'gold', desc: 'Dots and dashes cut into a paper tape while a sounder clacks' });
  vLook('reelreel', 'Reel to Reel', { custom: reelreel, pal: 'amber', desc: 'Notes pass the tape head as the reels turn' });
  vLook('silentfilm', 'Silent Film', { custom: silentfilm, pal: 'mono', desc: 'Notes flicker through a projector gate, grain and scratches included' });
  vLook('marquee', 'Marquee Lights', { custom: marquee, pal: 'crimson', desc: 'Theatre bulbs chase down and flash on every note' });
  vLook('radiodial', 'Radio Dial', { custom: radiodial, pal: 'amber', desc: 'A needle tunes to each note on a glowing valve-radio dial' });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
