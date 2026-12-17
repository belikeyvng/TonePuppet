/* Audio looks, round 6: robot puppets, from the TonePuppet mark.
 * tonepuppet, robotchoir, speakerbot, tellybot, botparade, dotmouth, hangingbars, eyewall.
 * Exposes R.KIT.bot (the logo head) for the MIDI file. */
(function (R) {
  'use strict';
  const K = R.KIT, { U, TAU, clamp, lerp, css, mixC, WHITE, BLACK, hash, rr, band, stopAt, ground, soft, audio } = K;
  const bassBurst = (F, span) => { let b = 0; F.eachEvent(F.t - span, F.t, (te, st, bd) => { if (bd === 0) b = Math.max(b, Math.exp(-(F.t - te) * (5 / span))); }); return b; };
  const line = (c, x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
  const feat = (c) => (U.lum(c) > 0.45 ? mixC(c, BLACK, 0.86) : mixC(c, WHITE, 0.92));
  const blinkAt = (t, k) => { const p = (t + k * 1.7) % 3.3; return p < 0.16 ? Math.sin(p / 0.16 * Math.PI) : 0; };

  /* the TonePuppet head: rounded body, two eyes, a mouth of bars. s = head width. o: {c, mouth[0..1], look[-1..1], blink, rot, edge} */
  function bot(ctx, x, y, s, o) {
    const u = s / 34, f = o.feat || feat(o.c), mouth = o.mouth || [0.4, 0.6, 0.8, 0.6, 0.4], look = o.look || [0, 0], bl = o.blink || 0, n = mouth.length;
    ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot);
    ctx.fillStyle = css(o.c, 1); rr(ctx, -17 * u, -14 * u, 34 * u, 28 * u, 10 * u); ctx.fill();
    if (o.edge) { ctx.strokeStyle = css(o.edge, 1); ctx.lineWidth = Math.max(1.5, u * 1.3); ctx.stroke(); }
    ctx.fillStyle = css(f, 1);
    for (const d of [-1, 1]) { const ex = d * 6.5 * u, ey = -3 * u, r = 3.6 * u; ctx.beginPath(); ctx.ellipse(ex, ey, r, Math.max(0.35 * u, r * (1 - bl)), 0, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.8); ctx.beginPath(); ctx.arc(ex + look[0] * r * 0.45 - r * 0.25, ey + look[1] * r * 0.4 - r * 0.3, r * 0.22, 0, TAU); ctx.fill(); ctx.fillStyle = css(f, 1); }
    const bw = Math.min(2.6 * u, 19 * u / n * 0.55);
    for (let i = 0; i < n; i++) { const bx = n === 1 ? 0 : -9.6 * u + 19.2 * u * i / (n - 1), h = (0.18 + 0.82 * clamp(mouth[i], 0, 1)) * 10 * u; rr(ctx, bx - bw / 2, 11 * u - h, bw, h, bw / 2); ctx.fill(); }
    ctx.restore();
  }
  K.bot = bot;
  const dots = (id) => (g, w, h, th) => { const st = Math.min(w, h) / 22; g.fillStyle = css(th.fg, th.L ? 0.13 : 0.1); for (let y = st / 2; y < h; y += st) for (let x = st / 2; x < w; x += st) { g.beginPath(); g.arc(x, y, Math.max(1, st * 0.055), 0, TAU); g.fill(); } };
  const mouthOf = (an, p0, p1, n, gain) => Array.from({ length: n }, (_, k) => clamp(band(an, lerp(p0, p1, k / n), lerp(p0, p1, (k + 1) / n)) * (gain || 1.5), 0, 1));

  /* ---------------------------------------------------------------- TonePuppet */
  audio('tonepuppet', 'TonePuppet', {
    pal: 'riso', light: true, bands: 20, desc: 'The TonePuppet mark itself: the robot head dangles from its red crossbar, its mouth bars are the spectrum, and it bounces on every bass hit',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'tp', dots()), m = Math.min(W, H), burst = bassBurst(F, 0.28), s = Math.min(W * 0.5, H * 0.74), mo = mouthOf(an, 0.04, 0.8, 5, 1.6);
      const lo = band(an, 0, 0.3), hi = band(an, 0.5, 1), tilt = clamp((hi - lo) * 0.25, -0.12, 0.12) + Math.sin(t * 1.1) * 0.015;
      const cx = W / 2, barY = H * 0.09, barW = s * 1.12, hy = H * 0.56, bounce = burst * s * 0.07, rot = Math.sin(t * 1.3) * 0.035 + tilt * 0.6, yc = hy - bounce;
      const red = th.a0, body = mixC(th.a2, th.bg, th.L ? 0.0 : 0.1), edge = th.L ? mixC(th.fg, th.bg, 0.1) : null;
      for (let k = 0; k < 3; k++) { const p = (t * 0.5 + k / 3) % 1; ctx.strokeStyle = css(red, (1 - p) * 0.22 * (0.4 + burst)); ctx.lineWidth = Math.max(2, 5 * sc); ctx.beginPath(); ctx.arc(cx, yc, s * (0.55 + p * 0.55), 0, TAU); ctx.stroke(); }
      ctx.fillStyle = css(th.fg, 0.13); ctx.beginPath(); ctx.ellipse(cx, H * 0.95, s * (0.4 - burst * 0.05), s * 0.04, 0, 0, TAU); ctx.fill();
      const bw = Math.max(5, s * 0.07), a = barW * 0.237, ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(rot), sr = Math.sin(rot), ty = -s * 0.41;
      ctx.strokeStyle = css(th.fg, 0.8); ctx.lineWidth = Math.max(2, 2.4 * sc);
      for (const d of [-1, 1]) { const hx = cx + (d * 0.265 * s) * cr - ty * sr, hy2 = yc + (d * 0.265 * s) * sr + ty * cr; line(ctx, cx + ct * d * a, barY + st * d * a, hx, hy2); }
      ctx.save(); ctx.translate(cx, barY); ctx.rotate(tilt); ctx.fillStyle = css(red, 1); rr(ctx, -barW / 2, -bw / 2, barW, bw, bw / 2); ctx.fill(); if (edge) { ctx.strokeStyle = css(edge, 1); ctx.lineWidth = Math.max(1.5, 2 * sc); ctx.stroke(); }
      ctx.restore();
      bot(ctx, cx, yc, s, { c: body, edge, mouth: mo, look: [Math.sin(t * 0.9) * 0.9, Math.sin(t * 0.6 + 1) * 0.6], blink: blinkAt(t, 0), rot, feat: th.L ? mixC(th.fg, th.bg, 0.05) : feat(body) });
    },
  });

  /* ---------------------------------------------------------------- robot choir */
  audio('robotchoir', 'Robot Choir', {
    pal: 'cyber', bands: 25, desc: 'Five robots on risers sing the spectrum: each one owns a slice of the sound, so its mouth bars dance and it bobs up with its own energy',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'rch', dots()), N = 5, s = Math.min(W * 0.17, H * 0.32), burst = bassBurst(F, 0.25);
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), x = W * (0.13 + 0.185 * i), base = H * (0.78 - 0.1 * Math.sin(u * Math.PI)), v = clamp(band(an, i / N, (i + 1) / N) * 1.4, 0, 1), c = stopAt(th, u), y = base - s * 0.62 - v * s * 0.35 - burst * s * 0.08;
        ctx.fillStyle = css(mixC(th.fg, th.bg, 0.86), 1); rr(ctx, x - s * 0.62, base, s * 1.24, H - base, s * 0.12); ctx.fill();
        ctx.fillStyle = css(mixC(c, th.bg, 0.45), 1); rr(ctx, x - s * 0.36, base - s * 0.3, s * 0.72, s * 0.34, s * 0.08); ctx.fill();
        ctx.strokeStyle = css(mixC(c, th.bg, 0.45), 1); ctx.lineWidth = Math.max(3, s * 0.07); line(ctx, x - s * 0.18, y + s * 0.4, x - s * 0.18, base - s * 0.28); line(ctx, x + s * 0.18, y + s * 0.4, x + s * 0.18, base - s * 0.28);
        if (v > 0.45) soft(ctx, x, y, s * 1.1, c, (v - 0.4) * 0.5);
        bot(ctx, x, y, s, { c, mouth: mouthOf(an, i / N, (i + 1) / N, 5, 1.7), look: [Math.sin(t * 0.8 + i) * 0.8, 0.3], blink: blinkAt(t, i), rot: Math.sin(t * 2 + i * 1.3) * 0.05 * (0.3 + v) });
      }
    },
  });

  /* ---------------------------------------------------------------- speaker bot */
  audio('speakerbot', 'Speaker Bot', {
    pal: 'ember', bands: 30, desc: 'A bot with speaker cones for eyes: the cones punch out on the bass, the mouth is a full spectrum and the antenna light follows the level',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'spk', dots()), m = Math.min(W, H), burst = bassBurst(F, 0.2), cx = W / 2, cy = H * 0.52, bw = Math.min(W * 0.62, H * 1.05), bh = bw * 0.72, body = mixC(th.a1, th.bg, th.L ? 0.1 : 0.0), f = feat(body);
      const lv = clamp(band(an, 0, 1) * 1.8, 0, 1), jig = Math.sin(t * 30) * burst * m * 0.004;
      ctx.strokeStyle = css(th.fg, 0.7); ctx.lineWidth = Math.max(3, m * 0.008); line(ctx, cx, cy - bh / 2, cx, cy - bh * 0.78); soft(ctx, cx, cy - bh * 0.8, m * 0.12, th.a0, 0.2 + 0.5 * lv);
      ctx.fillStyle = css(mixC(th.a0, WHITE, 0.2 * lv), 1); ctx.beginPath(); ctx.arc(cx, cy - bh * 0.8, m * (0.03 + 0.012 * lv), 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(cx + jig, cy); ctx.fillStyle = css(body, 1); rr(ctx, -bw / 2, -bh / 2, bw, bh, bw * 0.12); ctx.fill();
      for (const d of [-1, 1]) {
        const ex = d * bw * 0.22, ey = -bh * 0.16, r = bw * 0.15; ctx.fillStyle = css(f, 1); ctx.beginPath(); ctx.arc(ex, ey, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = css(mixC(body, WHITE, 0.4), 0.6); ctx.lineWidth = Math.max(1.5, 2 * sc); ctx.beginPath(); ctx.arc(ex, ey, r * 0.96, 0, TAU); ctx.stroke();
        const cone = r * (0.5 + 0.22 * burst + 0.1 * lv); ctx.fillStyle = css(mixC(th.a2, WHITE, 0.15), 1); ctx.beginPath(); ctx.arc(ex, ey, cone, 0, TAU); ctx.fill();
        ctx.fillStyle = css(f, 1); ctx.beginPath(); ctx.arc(ex, ey, cone * 0.42, 0, TAU); ctx.fill();
        ctx.strokeStyle = css(th.a2, 0.4 * (1 - burst)); ctx.lineWidth = Math.max(1, 1.5 * sc); ctx.beginPath(); ctx.arc(ex, ey, r * (0.6 + 0.4 * burst), 0, TAU); ctx.stroke();
      }
      const NB = 15, mw = bw * 0.62, mx0 = -mw / 2, bwid = mw / NB * 0.62; ctx.fillStyle = css(f, 1);
      for (let i = 0; i < NB; i++) { const v = clamp(band(an, i / NB, (i + 1) / NB) * 1.6, 0, 1), h = (0.06 + 0.94 * v) * bh * 0.3; rr(ctx, mx0 + mw * (i + 0.5) / NB - bwid / 2, bh * 0.42 - h, bwid, h, bwid / 2); ctx.fill(); }
      ctx.restore();
    },
  });

  /* ---------------------------------------------------------------- telly bot */
  audio('tellybot', 'Telly Bot', {
    pal: 'phosphor', bands: 32, desc: 'A little 4:3 TV robot: antenna ears, two eyes on the screen and a mouth drawn by the live spectrum line, with scanlines and a flicker on the bass',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'tel', dots()), m = Math.min(W, H), burst = bassBurst(F, 0.2), cx = W / 2, cy = H * 0.55, tw = Math.min(W * 0.6, H * 1.1), thh = tw * 0.75, lv = clamp(band(an, 0, 1) * 1.7, 0, 1);
      const shell = mixC(th.fg, th.bg, th.L ? 0.82 : 0.78), scr = th.L ? mixC(th.fg, th.bg, 0.12) : mixC(th.bg, BLACK, 0.55), glow = th.a1;
      ctx.strokeStyle = css(th.fg, 0.7); ctx.lineWidth = Math.max(3, m * 0.008); ctx.lineCap = 'round';
      for (const d of [-1, 1]) { const ax = cx + d * tw * 0.04, ay = cy - thh / 2, wob = Math.sin(t * 3 + d) * 0.05 * (0.3 + lv); line(ctx, ax, ay, ax + d * tw * 0.2 * Math.cos(wob), ay - tw * 0.2 * Math.cos(wob)); ctx.fillStyle = css(th.a0, 1); ctx.beginPath(); ctx.arc(ax + d * tw * 0.2 * Math.cos(wob), ay - tw * 0.2 * Math.cos(wob), m * 0.018, 0, TAU); ctx.fill(); }
      ctx.fillStyle = css(shell, 1); rr(ctx, cx - tw / 2, cy - thh / 2, tw, thh, tw * 0.08); ctx.fill();
      ctx.fillStyle = css(mixC(shell, th.bg, 0.3), 1); for (const d of [-1, 1]) rr(ctx, cx + d * tw * 0.3 - tw * 0.05, cy + thh / 2, tw * 0.1, tw * 0.07, tw * 0.02), ctx.fill();
      const sx = cx - tw * 0.43, sy = cy - thh * 0.43, sw = tw * 0.86, sh = thh * 0.86;
      ctx.fillStyle = css(scr, 1); rr(ctx, sx, sy, sw, sh, tw * 0.05); ctx.fill();
      ctx.save(); ctx.beginPath(); rr(ctx, sx, sy, sw, sh, tw * 0.05); ctx.clip(); soft(ctx, cx, cy, tw * 0.5, glow, 0.16 + 0.2 * burst);
      ctx.fillStyle = css(glow, 0.95); for (const d of [-1, 1]) { const ex = cx + d * sw * 0.2, ey = sy + sh * 0.3, r = sw * 0.06, bl = blinkAt(t, 2); ctx.beginPath(); ctx.ellipse(ex + Math.sin(t * 0.8) * r * 0.5, ey, r, Math.max(r * 0.15, r * (1 - bl)), 0, 0, TAU); ctx.fill(); }
      const NB = 28; ctx.strokeStyle = css(glow, 1); ctx.lineWidth = Math.max(2.5, sw * 0.011); ctx.lineJoin = 'round'; ctx.beginPath();
      for (let i = 0; i <= NB; i++) { const u = i / NB, e = Math.sin(u * Math.PI), v = clamp(band(an, Math.abs(u - 0.5) * 2 * 0.9, Math.abs(u - 0.5) * 2 * 0.9 + 0.1) * 1.6, 0, 1), x = sx + sw * (0.15 + 0.7 * u), y = sy + sh * 0.7 + (i % 2 ? -1 : 1) * v * sh * 0.12 * e - v * sh * 0.05 * e; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
      ctx.fillStyle = css(BLACK, 0.16); for (let y = sy; y < sy + sh; y += Math.max(3, 4 * sc)) ctx.fillRect(sx, y, sw, Math.max(1, sc));
      ctx.fillStyle = css(WHITE, 0.03 + 0.07 * burst); ctx.fillRect(sx, sy, sw, sh); ctx.restore();
    },
  });

  /* ---------------------------------------------------------------- bot parade */
  audio('botparade', 'Bot Parade', {
    pal: 'candy', bands: 24, desc: 'A parade of little bots marches across the stage in time with the tempo: each one bounces on the beat and its mouth shows its slice of the spectrum',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'par', dots()), N = 8, s = Math.min(W * 0.115, H * 0.22), bpm = F.beat.bpm || 120, ph = t * bpm / 60, span = W + s * 2, gy = H * 0.8;
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.86), 1); ctx.fillRect(0, gy, W, H - gy); ctx.fillStyle = css(th.fg, 0.4); ctx.fillRect(0, gy, W, Math.max(2, m(W, H) * 0.008));
      for (let k = 0; k < 12; k++) { const x = W * (k + 0.5) / 12; ctx.fillStyle = css(stopAt(th, k % 3 / 2), 0.9); ctx.beginPath(); ctx.moveTo(x - W / 26, 0); ctx.lineTo(x + W / 26, 0); ctx.lineTo(x, H * 0.07 + Math.sin(t * 2 + k) * H * 0.004); ctx.fill(); }
      ctx.strokeStyle = css(th.fg, 0.45); ctx.lineWidth = Math.max(1.5, 2 * sc); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.stroke();
      for (let i = 0; i < N; i++) {
        const x = ((i / N * span + t * W * 0.06) % span) - s, v = clamp(band(an, i / N, (i + 1) / N) * 1.5, 0, 1), hop = Math.abs(Math.sin((ph + i * 0.13) * Math.PI)) * s * (0.15 + 0.3 * v), c = stopAt(th, i / (N - 1)), y = gy - s * 0.62 - hop;
        ctx.fillStyle = css(th.fg, 0.14); ctx.beginPath(); ctx.ellipse(x, gy + s * 0.04, s * 0.4 * (1 - hop / s), s * 0.05, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = css(mixC(c, th.bg, 0.4), 1); ctx.lineWidth = Math.max(3, s * 0.07); const st = Math.sin((ph + i * 0.13) * Math.PI); line(ctx, x - s * 0.14, y + s * 0.4, x - s * 0.14 - st * s * 0.1, gy); line(ctx, x + s * 0.14, y + s * 0.4, x + s * 0.14 + st * s * 0.1, gy);
        bot(ctx, x, y, s, { c, mouth: mouthOf(an, i / N, (i + 1) / N, 5, 1.8), look: [0.8, 0], blink: blinkAt(t, i), rot: Math.sin((ph + i * 0.13) * Math.PI) * 0.06 });
      }
    },
  });
  const m = (W, H) => Math.min(W, H);

  /* ---------------------------------------------------------------- dot mouth */
  audio('dotmouth', 'Dot Mouth', {
    pal: 'amber', bands: 32, desc: 'A dot-matrix voice panel under two big LED eyes: the spectrum lights the dots column by column, with a falling peak dot on each column',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'dmo'), mm = Math.min(W, H), burst = bassBurst(F, 0.2), cols = 32, rows = 14, px = Math.min(W * 0.84, H * 1.2) , pw = px, ph = pw * 0.4, x0 = W / 2 - pw / 2, y0 = H * 0.5, cw = pw / cols, ch = ph / rows, r = Math.min(cw, ch) * 0.36;
      for (const d of [-1, 1]) { const ex = W / 2 + d * pw * 0.22, ey = H * 0.27, R0 = pw * 0.12, bl = blinkAt(t, 1); ctx.fillStyle = css(mixC(th.fg, th.bg, 0.86), 1); ctx.beginPath(); ctx.arc(ex, ey, R0 * 1.12, 0, TAU); ctx.fill(); const g = 9; for (let a = -g; a <= g; a++) for (let b = -g; b <= g; b++) { const dx = a / g, dy = b / g, dd = Math.hypot(dx, dy); if (dd > 1) continue; const lit = dd < 0.7 + 0.25 * burst; const sq = Math.abs(dy) < bl; if (sq) continue; ctx.fillStyle = css(lit ? stopAt(th, 0.4 + 0.5 * (1 - dd)) : mixC(th.fg, th.bg, 0.8), lit ? 1 : 0.8); ctx.beginPath(); ctx.arc(ex + dx * R0 * 0.88 + Math.sin(t * 0.8) * R0 * 0.1, ey + dy * R0 * 0.88, R0 / g * 0.38, 0, TAU); ctx.fill(); } }
      ctx.fillStyle = css(mixC(th.fg, th.bg, th.L ? 0.9 : 0.84), 1); rr(ctx, x0 - cw * 0.8, y0 - ch * 0.8, pw + cw * 1.6, ph + ch * 1.6, cw * 1.2); ctx.fill();
      ctx.strokeStyle = css(th.fg, 0.3); ctx.lineWidth = Math.max(1.5, 2 * sc); ctx.stroke();
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1), v = clamp(band(an, Math.abs(u - 0.5) * 2 * 0.9, Math.abs(u - 0.5) * 2 * 0.9 + 0.1) * 1.7, 0, 1), lit = Math.round(v * rows), pk = clamp(v + 0.12 * Math.sin(t * 6 + c), 0, 1);
        for (let k = 0; k < rows; k++) { const on = k < lit, y = y0 + ph - (k + 0.5) * ch, col = stopAt(th, k / (rows - 1)); ctx.fillStyle = on ? css(col, 1) : css(th.fg, 0.1); if (on && k > rows * 0.8) soft(ctx, x0 + (c + 0.5) * cw, y, r * 3, col, 0.2); ctx.beginPath(); ctx.arc(x0 + (c + 0.5) * cw, y, r, 0, TAU); ctx.fill(); }
      }
    },
  });

  /* ---------------------------------------------------------------- hanging bars */
  audio('hangingbars', 'Hanging Bars', {
    pal: 'riso', light: true, bands: 24, desc: 'The spectrum as puppets on strings: a tilting red crossbar holds a row of bobs that hang lower with their band, each with a tiny face',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'hb', dots()), N = 20, m2 = Math.min(W, H), lo = band(an, 0, 0.3), hi = band(an, 0.5, 1), tilt = clamp((hi - lo) * 0.08, -0.05, 0.05) + Math.sin(t * 0.9) * 0.008, bw = Math.max(5, m2 * 0.022), bx = W * 0.06, bl = W * 0.88;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), v = clamp(band(an, i / N, (i + 1) / N) * 1.4, 0, 1), x = bx + bl * u, y0 = H * 0.08 + Math.tan(tilt) * (x - W / 2), len = H * (0.14 + 0.62 * v), sw = Math.sin(t * 2 + i * 0.7) * 0.01 * len, r = Math.min(bl / N * 0.42, m2 * 0.05), c = stopAt(th, u), ey = y0 + len;
        ctx.strokeStyle = css(th.fg, 0.55); ctx.lineWidth = Math.max(1, 1.4 * sc); line(ctx, x, y0, x + sw, ey - r);
        ctx.fillStyle = css(c, 1); rr(ctx, x + sw - r, ey - r, r * 2, r * 2.2, r * 0.7); ctx.fill();
        ctx.fillStyle = css(feat(c), 1); ctx.beginPath(); ctx.arc(x + sw - r * 0.4, ey - r * 0.2, r * 0.17, 0, TAU); ctx.arc(x + sw + r * 0.4, ey - r * 0.2, r * 0.17, 0, TAU); ctx.fill(); rr(ctx, x + sw - r * 0.12, ey + r * 0.4, r * 0.24, r * (0.2 + 0.6 * v), r * 0.12); ctx.fill();
      }
      ctx.save(); ctx.translate(W / 2, H * 0.08); ctx.rotate(tilt); ctx.fillStyle = css(th.a0, 1); rr(ctx, -W * 0.47, -bw / 2, W * 0.94, bw, bw / 2); ctx.fill(); ctx.restore();
    },
  });

  /* ---------------------------------------------------------------- eye wall */
  audio('eyewall', 'Eye Wall', {
    pal: 'vapor', bands: 24, desc: 'A wall of robot eyes watching the music: each eye opens with its band, its pupil drifts around and every eye pops wide on a bass hit',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'eyw'), cols = W / H > 1.5 ? 8 : 6, rows = W / H > 1.5 ? 4 : 5, cw = W / cols, ch = H / rows, burst = bassBurst(F, 0.2);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = r * cols + c, u = ((c + (r % 2) * 3) % cols) / (cols - 1), v = clamp(band(an, u * 0.9, u * 0.9 + 0.1) * 1.5, 0, 1), x = cw * (c + 0.5), y = ch * (r + 0.5), R0 = Math.min(cw, ch) * 0.4, open = clamp(0.12 + v * 1.1 + burst * 0.4, 0.06, 1), col = stopAt(th, u);
        ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, R0, R0 * open, 0, 0, TAU); ctx.clip();
        ctx.fillStyle = css(th.L ? WHITE : mixC(th.fg, th.bg, 0.05), 1); ctx.fillRect(x - R0, y - R0, R0 * 2, R0 * 2);
        const px = x + Math.sin(t * 0.7 + i * 1.9) * R0 * 0.4, py = y + Math.cos(t * 0.9 + i * 2.3) * R0 * 0.3 * open; ctx.fillStyle = css(col, 1); ctx.beginPath(); ctx.arc(px, py, R0 * 0.55, 0, TAU); ctx.fill(); ctx.fillStyle = css(feat(col), 1); ctx.beginPath(); ctx.arc(px, py, R0 * 0.26, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.85); ctx.beginPath(); ctx.arc(px - R0 * 0.18, py - R0 * 0.18, R0 * 0.1, 0, TAU); ctx.fill(); ctx.restore();
        ctx.strokeStyle = css(th.fg, 0.55); ctx.lineWidth = Math.max(1.5, 2.2 * sc); ctx.beginPath(); ctx.ellipse(x, y, R0, R0 * open, 0, 0, TAU); ctx.stroke();
      }
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
