/* Audio looks, round 4 (2 of 2): dna, clockwork, rainwindow, discoball, ticker, harmonograph, ridgelines, lowpoly, lighthouse, metronome. */
(function (R) {
  'use strict';
  const K = R.KIT, { TAU, clamp, lerp, css, mixC, WHITE, BLACK, hash, rr, lvl, band, thin, theme, stopAt, ground, soft, audio, staticLayer } = K;
  const bassBurst = (F, span) => { let b = 0; F.eachEvent(F.t - span, F.t, (te, st, bd) => { if (bd === 0) b = Math.max(b, Math.exp(-(F.t - te) * (5 / span))); }); return b; };

  /* ---------------------------------------------------------------- DNA */
  audio('dna', 'Double Helix', {
    pal: 'tide', bands: 32, desc: 'Two strands twist across the frame: the helix swells where the music is loud and the rungs light up with each band',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'dna'), n = 56, cy = H * 0.5, x0 = W * 0.06, x1 = W * 0.94, m = Math.min(W, H);
      const pts = [];
      for (let i = 0; i <= n; i++) { const u = i / n, v = clamp(lvl(an, u) * 1.2, 0, 1), A = m * (0.08 + 0.2 * v), ph = u * 11 - t * 1.3, x = lerp(x0, x1, u); pts.push({ x, y1: cy + Math.sin(ph) * A, y2: cy - Math.sin(ph) * A, d1: Math.cos(ph), v, u }); }
      const ord = pts.slice().sort((a, b) => a.d1 - b.d1);
      for (const strand of [0, 1]) {
        ctx.strokeStyle = css(strand ? th.a1 : th.a0, 0.55); ctx.lineWidth = Math.max(2, m * 0.01); ctx.lineJoin = 'round'; ctx.beginPath();
        pts.forEach((p, i) => { const y = strand ? p.y2 : p.y1; i ? ctx.lineTo(p.x, y) : ctx.moveTo(p.x, y); }); ctx.stroke();
      }
      for (const p of ord) {
        ctx.strokeStyle = css(stopAt(th, p.u), 0.25 + 0.6 * p.v); ctx.lineWidth = Math.max(1.5, m * 0.004 * (0.6 + p.v)); ctx.beginPath(); ctx.moveTo(p.x, p.y1); ctx.lineTo(p.x, p.y2); ctx.stroke();
        for (const [y, c, dd] of [[p.y1, th.a0, p.d1], [p.y2, th.a1, -p.d1]]) { const r = m * (0.012 + 0.012 * p.v) * (0.7 + 0.4 * dd); ctx.fillStyle = css(mixC(c, th.L ? BLACK : WHITE, 0.15 + 0.15 * (dd + 1) / 2), 0.55 + 0.45 * (dd + 1) / 2); ctx.beginPath(); ctx.arc(p.x, y, Math.max(2, r), 0, TAU); ctx.fill(); }
      }
    },
  });

  /* ---------------------------------------------------------------- clockwork */
  function gear(ctx, x, y, r, teeth, ang, c, ink, hole) {
    ctx.fillStyle = css(c, 1); ctx.beginPath();
    for (let i = 0; i < teeth * 4; i++) { const a = ang + i * TAU / (teeth * 4), k = i % 4, rr2 = (k === 1 || k === 2) ? r * 1.14 : r * 0.96; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
    ctx.closePath(); ctx.fill(); ctx.fillStyle = css(ink, 0.55); ctx.beginPath(); ctx.arc(x, y, r * 0.78, 0, TAU); ctx.fill(); ctx.fillStyle = css(c, 1); ctx.beginPath(); ctx.arc(x, y, r * 0.7, 0, TAU); ctx.fill();
    ctx.fillStyle = css(hole, 1); for (let i = 0; i < 5; i++) { const a = ang * 0.5 + i * TAU / 5; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.11, 0, TAU); ctx.fill(); }
    ctx.beginPath(); ctx.arc(x, y, r * 0.16, 0, TAU); ctx.fill();
  }
  audio('clockwork', 'Clockwork', {
    pal: 'gold', light: true, bands: 8, desc: 'Meshing brass gears: each wheel turns faster with its band and everything lurches on the kick',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'clock'), m = Math.min(W, H), burst = bassBurst(F, 0.35);
      const defs = [[0.3, 0.38, 0.17, 14, 0], [0.3 + 0.17 * 1.0 + 0.11 * 1.0, 0.47, 0.11, 9, 1], [0.58, 0.36, 0.14, 12, 2], [0.72, 0.62, 0.2, 16, 3], [0.42, 0.7, 0.13, 10, 4]];
      const cxy = defs.map((d) => [W * d[0], H * d[1], m * d[2], d[3], d[4]]);
      cxy[1][0] = cxy[0][0] + (cxy[0][2] + cxy[1][2]) * 1.02; cxy[1][1] = cxy[0][1] + 0.0; cxy[2][0] = cxy[1][0] + (cxy[1][2] + cxy[2][2]) * 1.02; cxy[2][1] = cxy[1][1] - m * 0.05;
      cxy[3][0] = cxy[2][0] + (cxy[2][2] + cxy[3][2]) * 0.86; cxy[3][1] = cxy[2][1] + (cxy[2][2] + cxy[3][2]) * 0.52; cxy[4][0] = cxy[1][0] - m * 0.02; cxy[4][1] = cxy[1][1] + (cxy[1][2] + cxy[4][2]) * 1.02;
      cxy.forEach((g, i) => {
        const v = clamp(band(an, i / 5, (i + 1) / 5) * 1.3, 0, 1), dir = i % 2 ? -1 : 1, spd = (0.5 + 1.6 * v) * 10 / g[3], ang = dir * (t * 0.4 * 8 / g[3] * 0.6 + burst * 0.25 * dir) * 1 + i;
        gear(ctx, g[0], g[1], g[2], g[3], ang + Math.sin(t * 0.1) * 0 + v * 0.0, mixC(stopAt(th, i / 4), th.L ? WHITE : BLACK, 0.12), th.fg, th.bg);
      });
      const px = W * 0.5, py = H * 0.2, pl = m * 0.22, a = Math.sin(t * Math.PI * (F.beat.bpm || 120) / 60) * 0.45; ctx.strokeStyle = css(th.fg, 0.7); ctx.lineWidth = Math.max(2, m * 0.005); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.sin(a) * pl, py + Math.cos(a) * pl); ctx.stroke(); ctx.fillStyle = css(th.a0, 1); ctx.beginPath(); ctx.arc(px + Math.sin(a) * pl, py + Math.cos(a) * pl, m * 0.03, 0, TAU); ctx.fill();
    },
  });

  /* ---------------------------------------------------------------- rain on window */
  audio('rainwindow', 'Rain Window', {
    pal: 'sunset', bands: 16, desc: 'City lights blurred behind wet glass: bokeh pulses with the music and drops race down the pane on each hit',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'rainw'), m = Math.min(W, H);
      for (let i = 0; i < 22; i++) { const v = clamp(lvl(an, hash(i * 1.7)) * 1.2, 0, 1), x = hash(i * 3.1) * W, y = H * (0.3 + 0.6 * hash(i * 5.7)), r = m * (0.05 + 0.08 * hash(i * 2.3)) * (0.85 + 0.35 * v); soft(ctx, x, y, r, stopAt(th, hash(i * 9.1)), (th.L ? 0.5 : 0.55) * (0.35 + 0.65 * v)); }
      for (let i = 0; i < 70; i++) { const x = hash(i * 1.3 + 7) * W, y = hash(i * 2.9) * H, r = (1.2 + 3 * hash(i * 4.1)) * sc; ctx.fillStyle = css(th.fg, 0.1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.25); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, TAU); ctx.fill(); }
      thin(F, t - 1.8, t, 0.9, 0.35, (te, st, b, i) => { const a = (t - te) / 1.8, x = hash(i * 3.7) * W, y0 = hash(i * 5.3) * H * 0.5, y = y0 + a * a * H * 0.45 + a * H * 0.1, r = (3 + 4 * hash(i)) * sc; ctx.strokeStyle = css(th.fg, 0.1 * (1 - a)); ctx.lineWidth = r * 0.6; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = css(th.fg, 0.2 * (1 - a * 0.5)); ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.5 * (1 - a * 0.5)); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.4, r * 0.35, 0, TAU); ctx.fill(); });
      ctx.fillStyle = css(th.L ? mixC(th.fg, th.bg, 0.2) : BLACK, 0.85); ctx.fillRect(W * 0.5 - m * 0.008, 0, m * 0.016, H); ctx.fillRect(0, H * 0.46, W, m * 0.016);
    },
  });

  /* ---------------------------------------------------------------- disco ball */
  audio('discoball', 'Mirror Ball', {
    pal: 'candy', bands: 24, desc: 'A mirror ball on a string: tiles glitter, and spots of light sweep the room, brighter with each band',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'disco'), m = Math.min(W, H), bx = W / 2, by = H * 0.34, br = m * 0.17, spin = t * 0.7;
      for (let i = 0; i < 26; i++) { const v = clamp(lvl(an, i / 26) * 1.3, 0, 1), a = spin * (i % 2 ? 1 : -1) * 0.6 + i * TAU / 26, rad = (0.55 + 0.4 * ((i * 7) % 5) / 4), x = bx + Math.cos(a) * W * 0.46 * rad, y = H * 0.62 + Math.sin(a * 1.3 + i) * H * 0.3 * rad; soft(ctx, x, y, m * (0.05 + 0.06 * v), stopAt(th, i / 25), (th.L ? 0.55 : 0.8) * (0.25 + 0.75 * v)); }
      ctx.strokeStyle = css(th.fg, 0.5); ctx.lineWidth = Math.max(1, sc); ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx, by - br); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.clip(); ctx.fillStyle = css(mixC(th.fg, th.bg, 0.5), 1); ctx.fillRect(bx - br, by - br, br * 2, br * 2);
      const rows = 12, cols = 18;
      for (let r = 0; r < rows; r++) { const la = (r + 0.5) / rows * Math.PI - Math.PI / 2, ry = by + Math.sin(la) * br, rw = Math.cos(la); for (let c = 0; c < cols; c++) { const lo = (c / cols) * TAU + spin, x = Math.sin(lo); if (Math.cos(lo) < 0) continue; const f = hash(r * 31 + c * 7 + Math.floor(t * 6 + hash(c) * 3)), v = clamp(lvl(an, c / cols) * 1.2, 0, 1), px = bx + x * br * rw, w = br * rw * TAU / cols * Math.cos(lo) * 1.05, h = br * Math.PI / rows;
        ctx.fillStyle = css(mixC(mixC(th.fg, th.bg, 0.45), stopAt(th, (c / cols + t * 0.05) % 1), clamp(f * 0.8 + v * 0.5, 0, 1)), 0.55 + 0.45 * f); ctx.fillRect(px - w / 2 + 0.5, ry - h / 2 + 0.5, w - 1, h - 1); } }
      const sh = ctx.createRadialGradient(bx - br * 0.35, by - br * 0.4, br * 0.05, bx, by, br); sh.addColorStop(0, 'rgba(255,255,255,0.45)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.4)'); ctx.fillStyle = sh; ctx.fillRect(bx - br, by - br, br * 2, br * 2); ctx.restore();
    },
  });

  /* ---------------------------------------------------------------- LED ticker */
  audio('ticker', 'LED Ticker', {
    pal: 'amber', font: 'mono', bands: 40, desc: 'A dot-matrix marquee scrolls the title and tempo across a glowing panel with level meters underneath',
    draw(F) {
      const { ctx, W, H, t, an, S, sc } = F, th = ground(F, 'tick'), m = Math.min(W, H), px = W * 0.06, pw = W - px * 2, ph = H * 0.26, py = H * 0.28;
      ctx.fillStyle = css(mixC(th.bg, BLACK, th.L ? 0.85 : 0.5), 1); rr(ctx, px, py, pw, ph, 8 * sc); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.rect(px + 6 * sc, py + 4 * sc, pw - 12 * sc, ph - 8 * sc); ctx.clip();
      const msg = ((S.title || 'RESONANCE') + (S.artist ? '   •   ' + S.artist : '') + (F.beat.bpm ? '   •   ' + Math.round(F.beat.bpm) + ' BPM' : '') + '   •   ').toUpperCase();
      const fs = ph * 0.62; ctx.font = '700 ' + Math.round(fs) + 'px ' + R.FONTS.mono; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; const tw = ctx.measureText(msg).width, off = (t * W * 0.16) % tw;
      const lit = css(mixC(th.a0, WHITE, 0.35), 1); ctx.fillStyle = lit; for (let k = -1; k < 2; k++) ctx.fillText(msg, px + 10 * sc - off + k * tw, py + ph / 2);
      ctx.restore();
      const cell = Math.max(3, Math.round(ph / 16)); staticLayer(ctx, 'tickmask:' + Math.round(pw) + 'x' + Math.round(ph) + ':' + css(th.bg, 1) + cell, W, H, (g) => { g.fillStyle = css(mixC(th.bg, BLACK, th.L ? 0.85 : 0.5), 1); for (let y = py; y < py + ph; y += cell) for (let x = px; x < px + pw; x += cell) { g.beginPath(); g.rect(x, y, cell, cell); g.arc(x + cell / 2, y + cell / 2, cell * 0.36, 0, TAU, true); g.fill(); } });
      const nb = 40, my = py + ph + H * 0.06, mh = H * 0.28, bw = pw / nb;
      for (let i = 0; i < nb; i++) { const v = clamp(lvl(an, i / (nb - 1)) * 1.15, 0, 1), rows = 12, lit2 = Math.round(v * rows); for (let r = 0; r < rows; r++) { ctx.fillStyle = r < lit2 ? css(r > 9 ? th.a2 : r > 6 ? th.a1 : th.a0, 1) : css(th.fg, 0.08); const cw = bw - 2 * sc, chh = mh / rows - 2 * sc; ctx.fillRect(px + i * bw + sc, my + mh - (r + 1) * (mh / rows) + sc, cw, chh); } }
    },
  });

  /* ---------------------------------------------------------------- harmonograph */
  audio('harmonograph', 'Harmonograph', {
    pal: 'sepia', light: true, bands: 12, desc: 'Swinging pendulums draw a looping rose that slowly decays; the music sets how wide they swing',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'harm'), m = Math.min(W, H), cx = W / 2, cy = H / 2, A = m * (0.3 + 0.08 * an.bass), N = 1400, head = (t * 0.9) % 70, tail = Math.max(0, head - 28);
      const f = [2.0, 3.003, 2.001, 3.0], ph = [0.2, 1.3, 2.1, 0.7], dm = 0.012;
      const pt = (s) => { const e = Math.exp(-dm * s); return [Math.sin(f[0] * s + ph[0]) * e + Math.sin(f[1] * s + ph[1]) * e * 0.8, Math.sin(f[2] * s + ph[2]) * e + Math.sin(f[3] * s + ph[3] + Math.sin(t * 0.3) * 0.3) * e * 0.8]; };
      ctx.lineCap = 'round'; let prev = pt(tail);
      for (let k = 1; k <= N; k++) { const s = tail + (head - tail) * k / N, p = pt(s), age = k / N; ctx.strokeStyle = css(stopAt(th, (s / 60) % 1), 0.15 + 0.8 * age); ctx.lineWidth = Math.max(1, (0.8 + 1.4 * age) * sc); ctx.beginPath(); ctx.moveTo(cx + prev[0] * A * 0.55, cy + prev[1] * A * 0.55); ctx.lineTo(cx + p[0] * A * 0.55, cy + p[1] * A * 0.55); ctx.stroke(); prev = p; }
      ctx.fillStyle = css(th.fg, 0.9); ctx.beginPath(); ctx.arc(cx + prev[0] * A * 0.55, cy + prev[1] * A * 0.55, 3.5 * sc, 0, TAU); ctx.fill();
    },
  });

  /* ---------------------------------------------------------------- ridgelines */
  audio('ridgelines', 'Ridgelines', {
    pal: 'tide', bands: 48, desc: 'Spectrum history stacked as hill ridges: new sound appears at the front and rolls back into the haze',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'ridge'), rows = 22, x0 = W * 0.1, x1 = W * 0.9, y0 = H * 0.3, y1 = H * 0.86, dy = (y1 - y0) / rows, nb = an.bands, ch = (F.chs && F.chs[0]) || null, sr = F.sr || 44100;
      const env = (tt) => { if (!ch || tt < 0) return 0; const i0 = Math.floor(tt * sr); let s = 0, n = 0; for (let k = 0; k < 1500 && i0 + k < ch.length; k += 6) { s += ch[i0 + k] * ch[i0 + k]; n++; } return n ? Math.sqrt(s / n) : 0; };
      const e0 = env(t) + 0.02;
      for (let r = 0; r < rows; r++) {
        const d = (rows - 1 - r) * 0.09, te = t - d, k = r / (rows - 1), ratio = clamp(env(te) / e0, 0, 1.6), base = y0 + r * dy, tb = Math.floor(te * 10);
        const Y = (i) => { const u = i / (nb - 1), v = clamp(an.level[i] * ratio * (0.7 + 0.6 * hash(i * 1.7 + tb * 0.37)), 0, 1), envl = Math.sin(u * Math.PI) * 0.6 + 0.4; return base - v * envl * dy * 4.5; };
        ctx.beginPath(); for (let i = 0; i < nb; i++) { const x = lerp(x0, x1, i / (nb - 1)); i ? ctx.lineTo(x, Y(i)) : ctx.moveTo(x, Y(i)); }
        ctx.lineTo(x1, base + dy * 2); ctx.lineTo(x0, base + dy * 2); ctx.closePath(); ctx.fillStyle = css(mixC(th.bg, stopAt(th, k), 0.45 + 0.4 * k), 1); ctx.fill();
        ctx.strokeStyle = css(mixC(stopAt(th, k), th.L ? BLACK : WHITE, 0.3), 0.8); ctx.lineWidth = Math.max(1, (0.8 + 1.0 * k) * sc); ctx.beginPath(); for (let i = 0; i < nb; i++) { const x = lerp(x0, x1, i / (nb - 1)); i ? ctx.lineTo(x, Y(i)) : ctx.moveTo(x, Y(i)); } ctx.stroke();
      }
    },
  });

  /* ---------------------------------------------------------------- low-poly terrain */
  audio('lowpoly', 'Low-Poly Terrain', {
    pal: 'tide', bands: 16, desc: 'A faceted landscape of triangles that heaves with the spectrum, lit from one side like folded paper',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'poly'), cols = 15, rows = 8, x0 = -W * 0.05, x1 = W * 1.05, y0 = H * 0.3, y1 = H * 0.98, V = [];
      for (let r = 0; r <= rows; r++) { const row = []; for (let c = 0; c <= cols; c++) { const u = c / cols, k = r / rows, v = clamp(lvl(an, u) * 1.15, 0, 1), ho = (hash(r * 13.1 + c * 7.7) - 0.5) * 0.4, h = (0.15 + v * 0.9 + Math.sin(t * 0.8 + c * 0.7 + r * 0.9) * 0.08 + ho * 0.2) * (0.5 + 0.7 * k); row.push([lerp(x0, x1, u) + (hash(c * 3.3 + r * 9.1) - 0.5) * (W / cols) * 0.4, lerp(y0, y1, k * k * 0.6 + k * 0.4) - h * H * 0.2 * (0.4 + k), h]); } V.push(row); }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const a = V[r][c], b = V[r][c + 1], d = V[r + 1][c], e = V[r + 1][c + 1];
        for (const [p, q, s, odd] of [[a, b, d, 0], [b, e, d, 1]]) { const hh = (p[2] + q[2] + s[2]) / 3, shade = clamp(0.5 + (q[1] - p[1]) * 0.004 * (odd ? -1 : 1) + (odd ? -0.08 : 0.08), 0.2, 0.9); ctx.fillStyle = css(mixC(mixC(stopAt(th, clamp(hh * 0.9, 0, 1)), th.bg, 0.15), th.L ? BLACK : WHITE, (shade - 0.5) * 0.5), 1); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(s[0], s[1]); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      }
    },
  });

  /* ---------------------------------------------------------------- lighthouse */
  audio('lighthouse', 'Lighthouse', {
    pal: 'gold', bands: 12, desc: 'A lighthouse sweeps its beam over a restless sea: the lamp flares on every kick and the swell follows the bass',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'light', (g, w, h, tt) => { for (let i = 0; i < 60; i++) { g.fillStyle = css(WHITE, 0.15 + 0.6 * hash(i * 3.1)); g.fillRect(hash(i * 1.7) * w, hash(i * 2.9) * h * 0.55, 1.5, 1.5); } }), m = Math.min(W, H), lx = W * 0.26, ly = H * 0.34, burst = bassBurst(F, 0.4), ang = t * 0.9, hor = H * 0.62;
      if (!th.L) ctx.globalCompositeOperation = 'lighter';
      for (const dir of [1, -1]) { const a = dir > 0 ? ang : ang + Math.PI, vis = Math.cos(a); if (vis < -0.1) continue; const L = W * 1.1 * Math.max(0.1, vis + 0.2), ya = Math.sin(a) * 0.04; const g = ctx.createLinearGradient(lx, ly, lx + Math.sign(vis) * L, ly); g.addColorStop(0, css(mixC(th.a0, WHITE, 0.4), (0.5 + 0.3 * burst) * clamp(Math.abs(vis) + 0.2, 0, 1))); g.addColorStop(1, css(th.a0, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + Math.sign(vis) * L, ly - m * (0.07 + 0.05 * Math.abs(vis)) + ya * H); ctx.lineTo(lx + Math.sign(vis) * L, ly + m * (0.07 + 0.05 * Math.abs(vis)) + ya * H); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over'; soft(ctx, lx, ly, m * (0.12 + 0.1 * burst), mixC(th.a0, WHITE, 0.5), 0.7);
      for (let w = 0; w < 7; w++) { const k = w / 6, y = hor + k * (H - hor), A = (3 + 12 * k + 22 * an.bass * k) * sc; ctx.fillStyle = css(mixC(th.a1, th.bg, 0.55 + 0.3 * (1 - k)), 0.55); ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += W / 60) ctx.lineTo(x, y + Math.sin(x * 0.012 * (1 + k) + t * (0.8 + k) + w * 1.7) * A); ctx.lineTo(W, H); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = css(mixC(th.fg, BLACK, 0.7), 1); ctx.beginPath(); ctx.moveTo(lx - m * 0.18, hor + m * 0.08); ctx.lineTo(lx - m * 0.1, hor - m * 0.02); ctx.lineTo(lx + m * 0.12, hor - m * 0.01); ctx.lineTo(lx + m * 0.2, hor + m * 0.08); ctx.fill();
      ctx.fillStyle = css(WHITE, 0.92); ctx.beginPath(); ctx.moveTo(lx - m * 0.035, hor - m * 0.01); ctx.lineTo(lx - m * 0.02, ly + m * 0.03); ctx.lineTo(lx + m * 0.02, ly + m * 0.03); ctx.lineTo(lx + m * 0.035, hor - m * 0.01); ctx.fill();
      ctx.fillStyle = css(th.a2, 1); for (let k = 0; k < 3; k++) ctx.fillRect(lx - m * 0.03 + k * 0.001, hor - m * 0.045 - k * m * 0.06, m * 0.06 * (1 - k * 0.15), m * 0.022);
      ctx.fillStyle = css(mixC(th.fg, BLACK, 0.6), 1); ctx.fillRect(lx - m * 0.028, ly + m * 0.005, m * 0.056, m * 0.03); ctx.fillStyle = css(mixC(th.a0, WHITE, 0.6), 0.95); ctx.fillRect(lx - m * 0.02, ly + m * 0.012, m * 0.04, m * 0.016);
    },
  });

  /* ---------------------------------------------------------------- metronome */
  audio('metronome', 'Metronome', {
    pal: 'sepia', light: true, bands: 8, desc: 'A wooden pendulum metronome ticking at the track tempo, with a lamp that blinks on each kick and level bars at its feet',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'metro'), m = Math.min(W, H), cx = W / 2, baseY = H * 0.86, topY = H * 0.16, bw = m * 0.46, tw = m * 0.12, bpm = F.beat.bpm || 120, beats = t * bpm / 60, ang = Math.sin(beats * Math.PI) * 0.5, burst = bassBurst(F, 0.25);
      ctx.fillStyle = css(mixC(th.a1, th.bg, 0.2), 1); ctx.beginPath(); ctx.moveTo(cx - bw / 2, baseY); ctx.lineTo(cx - tw / 2, topY); ctx.lineTo(cx + tw / 2, topY); ctx.lineTo(cx + bw / 2, baseY); ctx.closePath(); ctx.fill();
      ctx.fillStyle = css(mixC(th.a1, BLACK, 0.3), 1); ctx.fillRect(cx - bw * 0.56, baseY, bw * 1.12, m * 0.035); ctx.fillStyle = css(mixC(th.a0, th.bg, 0.4), 1); ctx.beginPath(); ctx.moveTo(cx - bw * 0.3, baseY - m * 0.02); ctx.lineTo(cx - tw * 0.4, topY + m * 0.1); ctx.lineTo(cx + tw * 0.4, topY + m * 0.1); ctx.lineTo(cx + bw * 0.3, baseY - m * 0.02); ctx.fill();
      const px = cx, py = baseY - m * 0.05, L = (baseY - topY) * 0.98; ctx.strokeStyle = css(th.fg, 0.9); ctx.lineWidth = Math.max(3, m * 0.008); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px - Math.sin(ang) * L * 0.12, py + Math.cos(ang) * L * 0.12); ctx.lineTo(px + Math.sin(ang) * L, py - Math.cos(ang) * L); ctx.stroke();
      const wy = 0.58; ctx.fillStyle = css(th.a0, 1); ctx.beginPath(); ctx.arc(px + Math.sin(ang) * L * wy, py - Math.cos(ang) * L * wy, m * 0.028, 0, TAU); ctx.fill();
      ctx.fillStyle = css(mixC(th.a2, WHITE, 0.2 + 0.5 * burst), 0.4 + 0.6 * burst); ctx.beginPath(); ctx.arc(cx, topY - m * 0.04, m * 0.022, 0, TAU); ctx.fill(); if (burst > 0.1) soft(ctx, cx, topY - m * 0.04, m * 0.12, th.a2, 0.5 * burst);
      for (let i = 0; i < 8; i++) { const v = clamp(band(an, i / 8, (i + 1) / 8) * 1.2, 0, 1), x = cx - bw * 0.46 + i * bw * 0.115; ctx.fillStyle = css(th.a0, 0.8); ctx.fillRect(x, baseY + m * 0.05, bw * 0.08, Math.max(2, m * 0.06 * v)); }
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
