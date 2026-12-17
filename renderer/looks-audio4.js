/* Audio looks, round 4 (1 of 2): lavalamp, neonsign, cassette, gramophone, mixer, seismo, ecg, snowglobe, pixelskyline, lissajous.
 * Pure functions of the clock and the analysis; colours follow look.light via KIT.theme so every look works in every tone. */
(function (R) {
  'use strict';
  const K = R.KIT, { TAU, clamp, lerp, css, mixC, WHITE, BLACK, hash, rr, lvl, band, thin, theme, stopAt, ground, soft, audio } = K;
  const dBlend = (ctx, th) => { ctx.globalCompositeOperation = th.L ? 'multiply' : 'lighter'; };
  const norm = (ctx) => { ctx.globalCompositeOperation = 'source-over'; };
  const bassBurst = (F, span) => { let b = 0; F.eachEvent(F.t - span, F.t, (te, st, bd) => { if (bd === 0) b = Math.max(b, Math.exp(-(F.t - te) * (5 / span))); }); return b; };

  /* ---------------------------------------------------------------- lava lamp */
  audio('lavalamp', 'Lava Lamp', {
    pal: 'sunset', bands: 16, desc: 'A lava lamp: wax blobs rise and merge, each one swelling with its slice of the spectrum',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'lava', (g, w, h, tt) => { const gr = g.createRadialGradient(w / 2, h * 0.5, 0, w / 2, h * 0.5, h * 0.7); gr.addColorStop(0, css(tt.a1, tt.L ? 0.18 : 0.22)); gr.addColorStop(1, css(tt.a1, 0)); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
      const m = Math.min(W, H), lw = m * 0.34, lh = m * 0.78, x0 = W / 2 - lw / 2, y0 = H / 2 - lh / 2;
      ctx.save(); ctx.beginPath(); rr(ctx, x0, y0, lw, lh, lw * 0.4); ctx.clip();
      ctx.fillStyle = css(mixC(th.a2, th.bg, th.L ? 0.7 : 0.8), 1); ctx.fillRect(x0, y0, lw, lh);
      for (let i = 0; i < 8; i++) {
        const v = clamp(band(an, i / 8, (i + 1) / 8) * 1.3, 0, 1), sp = 0.12 + 0.05 * hash(i * 3.3), ph = hash(i * 7.1) * TAU;
        const yy = y0 + lh * (0.5 - 0.42 * Math.sin(t * sp + ph) * Math.cos(t * sp * 0.43 + i)), xx = W / 2 + Math.sin(t * sp * 1.7 + ph * 2) * lw * 0.22, r = lw * (0.14 + 0.16 * v + 0.05 * hash(i * 1.9));
        soft(ctx, xx, yy, r * 1.25, stopAt(th, i / 7), 0.75); soft(ctx, xx, yy, r * 0.7, stopAt(th, i / 7), 0.8);
      }
      norm(ctx);
      const sh = ctx.createLinearGradient(x0, 0, x0 + lw, 0); sh.addColorStop(0, 'rgba(255,255,255,0.28)'); sh.addColorStop(0.18, 'rgba(255,255,255,0)'); sh.addColorStop(0.82, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.3)'); ctx.fillStyle = sh; ctx.fillRect(x0, y0, lw, lh);
      ctx.restore();
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.25), 1); ctx.beginPath(); ctx.moveTo(x0 + lw * 0.08, y0 + lh); ctx.lineTo(x0 + lw * 0.92, y0 + lh); ctx.lineTo(x0 + lw * 0.8, y0 + lh * 1.1); ctx.lineTo(x0 + lw * 0.2, y0 + lh * 1.1); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x0 + lw * 0.3, y0); ctx.lineTo(x0 + lw * 0.7, y0); ctx.lineTo(x0 + lw * 0.6, y0 - lh * 0.09); ctx.lineTo(x0 + lw * 0.4, y0 - lh * 0.09); ctx.fill();
    },
  });

  /* ---------------------------------------------------------------- neon sign */
  audio('neonsign', 'Neon Sign', {
    pal: 'cyber', font: 'sans', desc: 'The title as a glass-tube sign on brick: it buzzes, flickers and surges with every kick',
    draw(F) {
      const { ctx, W, H, t, an, S, sc } = F, th = ground(F, 'neon', (g, w, h, tt) => { const bh = h / 22; g.strokeStyle = css(tt.fg, 0.06); g.lineWidth = 1; for (let y = 0; y < h; y += bh) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = ((y / bh) % 2) * bh * 1.4; x < w; x += bh * 2.8) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + bh); g.stroke(); } } });
      const burst = bassBurst(F, 0.4), txt = (S.title || 'RESONANCE').toUpperCase().slice(0, 28), m = Math.min(W, H);
      let fs = Math.min(m * 0.17, (W * 0.74) / Math.max(4, txt.length) / 0.66); ctx.font = '800 ' + Math.round(fs) + 'px ' + R.FONTS.sans; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const wTxt = ctx.measureText(txt).width, cx = W / 2, cy = H * 0.48, col = th.a0, col2 = th.a1;
      const pw = wTxt + fs * 1.1, ph = fs * 1.7; ctx.lineJoin = 'round';
      const tube = (draw, c, alpha) => { const passes = [[0.12, 14], [0.22, 8], [0.5, 4], [1, 1.6]]; for (const [a, w] of passes) { ctx.strokeStyle = css(a === 1 ? mixC(c, WHITE, 0.55) : c, alpha * a * (th.L ? 0.9 : 1)); ctx.lineWidth = w * sc * (fs / 120 + 0.6); draw(); } };
      const alpha = 0.78 + 0.22 * Math.sin(t * 90) * 0.15 + 0.25 * burst;
      tube(() => { ctx.beginPath(); rr(ctx, cx - pw / 2, cy - ph / 2, pw, ph, ph * 0.3); ctx.stroke(); }, col2, clamp(alpha, 0, 1) * (hash(Math.floor(t * 17)) > 0.985 ? 0.3 : 1));
      let x = cx - wTxt / 2; const adv = wTxt / txt.length;
      for (let i = 0; i < txt.length; i++) {
        const dead = hash(i * 5.3 + Math.floor(t * 14) * 0.7) < 0.015 + 0.1 * burst * hash(i * 2.1) ? 0.25 : 1;
        ctx.font = '800 ' + Math.round(fs) + 'px ' + R.FONTS.sans; const ch = txt[i], w1 = ctx.measureText(ch).width, px = x + w1 / 2; x += w1;
        tube(() => { ctx.strokeText(ch, px, cy); }, col, clamp(alpha * dead, 0, 1));
      }
      if (!th.L) { const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * 0.6); g.addColorStop(0, css(col, 0.08 + 0.12 * burst)); g.addColorStop(1, css(col, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    },
  });

  /* ---------------------------------------------------------------- cassette */
  audio('cassette', 'Cassette Deck', {
    pal: 'sepia', light: true, font: 'mono', bands: 12, desc: 'A tape in the deck: reels turn and trade tape, the VU needles follow the music, the label carries the title',
    draw(F) {
      const { ctx, W, H, t, an, S, sc } = F, th = ground(F, 'cass'), m = Math.min(W, H), cw = Math.min(W * 0.84, H * 0.9), ch = cw * 0.64, x0 = W / 2 - cw / 2, y0 = H / 2 - ch / 2;
      const dur = (F.chs && F.chs[0]) ? F.chs[0].length / F.sr : 60, prog = clamp(t / dur, 0, 1);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 24 * sc; ctx.shadowOffsetY = 10 * sc; ctx.fillStyle = css(mixC(th.fg, th.bg, th.L ? 0.82 : 0.2), 1); rr(ctx, x0, y0, cw, ch, cw * 0.035); ctx.fill(); ctx.restore();
      ctx.fillStyle = css(mixC(th.a0, WHITE, 0.82), 1); rr(ctx, x0 + cw * 0.07, y0 + ch * 0.1, cw * 0.86, ch * 0.46, cw * 0.02); ctx.fill();
      ctx.fillStyle = css(th.a1, 1); ctx.fillRect(x0 + cw * 0.07, y0 + ch * 0.1, cw * 0.86, ch * 0.08);
      ctx.fillStyle = css(WHITE, 0.95); ctx.font = '700 ' + Math.round(ch * 0.06) + 'px ' + R.FONTS.mono; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(((S.title || 'Untitled') + '').slice(0, 18), x0 + cw * 0.1, y0 + ch * 0.14);
      ctx.fillStyle = css(th.fg, 0.5); ctx.font = Math.round(ch * 0.045) + 'px ' + R.FONTS.mono; ctx.fillStyle = css(WHITE, 0.7); ctx.textAlign = 'right'; ctx.fillText('SIDE A  ' + (F.beat.bpm ? Math.round(F.beat.bpm) + ' BPM' : ''), x0 + cw * 0.9, y0 + ch * 0.14); ctx.textAlign = 'left';
      const wy = y0 + ch * 0.74, wh = ch * 0.34, wx = x0 + cw * 0.2, ww = cw * 0.6;
      ctx.fillStyle = css(BLACK, 0.85); rr(ctx, wx, wy - wh / 2, ww, wh, wh / 2); ctx.fill();
      for (let k = 0; k < 2; k++) {
        const rx = wx + wh * 0.58 + k * (ww - wh * 1.16), ry = wy, base = wh * 0.22, rad = base + wh * 0.2 * (k ? prog : 1 - prog) + wh * 0.04 * an.bass, ang = t * (2.4 + 1.6 * (k ? prog : 1 - prog)) * (k ? 1 : 1);
        ctx.fillStyle = css(mixC(th.a2, BLACK, 0.55), 1); ctx.beginPath(); ctx.arc(rx, ry, rad, 0, TAU); ctx.fill();
        ctx.fillStyle = css(WHITE, 0.92); ctx.beginPath(); ctx.arc(rx, ry, base * 0.82, 0, TAU); ctx.fill();
        ctx.strokeStyle = css(BLACK, 0.8); ctx.lineWidth = Math.max(1.5, 2 * sc); for (let s = 0; s < 6; s++) { const a = ang + s * TAU / 6; ctx.beginPath(); ctx.moveTo(rx + Math.cos(a) * base * 0.35, ry + Math.sin(a) * base * 0.35); ctx.lineTo(rx + Math.cos(a) * base * 0.8, ry + Math.sin(a) * base * 0.8); ctx.stroke(); }
      }
      ctx.fillStyle = css(WHITE, 0.4); ctx.fillRect(x0 + cw * 0.38, y0 + ch * 0.87, cw * 0.24, ch * 0.09);
      for (let k = 0; k < 2; k++) { const ux = W / 2 + (k ? 1 : -1) * cw * 0.2, uy = y0 + ch * 0.53, rd = ch * 0.17, v = clamp((k ? band(an, 0.5, 1) : band(an, 0, 0.5)) * 1.3, 0, 1), a = -2.4 + v * 1.65; ctx.strokeStyle = css(th.fg, 0.3); ctx.lineWidth = Math.max(1, sc); ctx.beginPath(); ctx.arc(ux, uy, rd, -2.4, -0.75); ctx.stroke(); ctx.strokeStyle = css(th.a2, 1); ctx.lineWidth = Math.max(1.5, 2 * sc); ctx.beginPath(); ctx.moveTo(ux, uy); ctx.lineTo(ux + Math.cos(a) * rd, uy + Math.sin(a) * rd); ctx.stroke(); }
    },
  });

  /* ---------------------------------------------------------------- gramophone */
  audio('gramophone', 'Gramophone', {
    pal: 'gold', light: true, bands: 8, desc: 'A brass horn on a wind-up player: the bell throws sound rings on every beat and the record spins below',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'gram'), m = Math.min(W, H), bx = W * 0.5, by = H * 0.78, hornC = th.a0, mx = W * 0.72, my = H * 0.36, mr = m * 0.19;
      thin(F, t - 1.6, t, 1, 0.3, (te) => { const a = (t - te) / 1.6; ctx.strokeStyle = css(hornC, 0.45 * (1 - a)); ctx.lineWidth = Math.max(1.5, 3 * sc * (1 - a)); ctx.beginPath(); ctx.ellipse(mx, my, mr * (0.5 + a * 3.2), mr * (0.5 + a * 3.2) * 1.1, 0, -1.2, 1.2); ctx.stroke(); });
      ctx.fillStyle = css(mixC(hornC, th.bg, 0.1), 1); ctx.beginPath(); ctx.moveTo(bx - m * 0.02, by - m * 0.18); ctx.bezierCurveTo(bx + m * 0.05, by - m * 0.34, mx - mr * 1.1, my + mr * 0.2, mx - mr * 0.7, my - mr * 0.95); ctx.lineTo(mx - mr * 0.7 + mr * 0.12, my + mr * 0.95); ctx.bezierCurveTo(mx - mr * 1.2, my + mr * 0.9, bx + m * 0.08, by - m * 0.14, bx + m * 0.02, by - m * 0.14); ctx.fill();
      ctx.fillStyle = css(mixC(hornC, BLACK, 0.35), 1); ctx.beginPath(); ctx.ellipse(mx - mr * 0.62, my, mr * 0.3 * (1 + 0.08 * an.bass), mr * 1.0, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = css(mixC(hornC, WHITE, 0.45), 0.6); ctx.beginPath(); ctx.ellipse(mx - mr * 0.7, my - mr * 0.3, mr * 0.07, mr * 0.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.2), 1); rr(ctx, bx - m * 0.28, by - m * 0.04, m * 0.56, m * 0.1, m * 0.01); ctx.fill();
      const rcx = bx - m * 0.04, rcy = by - m * 0.045, rx = m * 0.22, ry = m * 0.035; ctx.fillStyle = css(BLACK, 0.92); ctx.beginPath(); ctx.ellipse(rcx, rcy, rx, ry, 0, 0, TAU); ctx.fill();
      for (let g = 1; g < 6; g++) { ctx.strokeStyle = css(WHITE, 0.08); ctx.beginPath(); ctx.ellipse(rcx, rcy, rx * (0.35 + g * 0.11), ry * (0.35 + g * 0.11), 0, 0, TAU); ctx.stroke(); }
      const ang = t * 3.7; ctx.fillStyle = css(th.a1, 1); ctx.beginPath(); ctx.ellipse(rcx, rcy, rx * 0.3, ry * 0.3, 0, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.9); ctx.beginPath(); ctx.arc(rcx + Math.cos(ang) * rx * 0.2, rcy + Math.sin(ang) * ry * 0.2, Math.max(1.5, m * 0.004), 0, TAU); ctx.fill();
      ctx.strokeStyle = css(mixC(hornC, BLACK, 0.4), 1); ctx.lineWidth = Math.max(2, m * 0.006); ctx.beginPath(); ctx.moveTo(rcx + rx * 0.9, rcy - ry * 2.2); ctx.lineTo(rcx + rx * 0.3, rcy - ry * 0.1); ctx.stroke();
    },
  });

  /* ---------------------------------------------------------------- mixing desk */
  audio('mixer', 'Mixing Desk', {
    pal: 'phosphor', bands: 8, font: 'mono', desc: 'Eight channel strips: faders ride with each band, knobs turn, the peak lamps flash on hits',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'mix'), n = 8, pad = W * 0.07, cw = (W - pad * 2) / n, top = H * 0.2, bot = H * 0.84, m = Math.min(W, H);
      ctx.fillStyle = css(mixC(th.bg, th.L ? BLACK : WHITE, 0.07), 1); rr(ctx, pad - cw * 0.1, top - H * 0.06, W - pad * 2 + cw * 0.2, bot - top + H * 0.12, 10 * sc); ctx.fill();
      for (let i = 0; i < n; i++) {
        const x = pad + (i + 0.5) * cw, v = clamp(band(an, i / n, (i + 1) / n) * 1.25, 0, 1), fy0 = top + (bot - top) * 0.3, fy1 = bot - 8 * sc;
        ctx.strokeStyle = css(th.fg, 0.14); ctx.lineWidth = Math.max(1, sc); ctx.strokeRect(x - cw * 0.44, top - H * 0.04, cw * 0.88, bot - top + H * 0.08);
        const kr = cw * 0.17, ky = top + kr * 1.4, ka = -2.2 + v * 4.4; ctx.fillStyle = css(mixC(th.fg, th.bg, 0.8), 1); ctx.beginPath(); ctx.arc(x, ky, kr, 0, TAU); ctx.fill(); ctx.strokeStyle = css(th.a0, 1); ctx.lineWidth = Math.max(2, 2.4 * sc); ctx.beginPath(); ctx.moveTo(x, ky); ctx.lineTo(x + Math.sin(ka) * kr * 0.95, ky - Math.cos(ka) * kr * 0.95); ctx.stroke();
        ctx.fillStyle = css(th.fg, 0.2); ctx.fillRect(x - 1.5 * sc, fy0, 3 * sc, fy1 - fy0);
        for (let k = 0; k <= 8; k++) { ctx.fillStyle = css(th.fg, 0.3); ctx.fillRect(x - cw * 0.18, fy0 + (fy1 - fy0) * k / 8, cw * 0.1, Math.max(1, sc)); }
        const fy = fy1 - (fy1 - fy0) * v, fw = cw * 0.4, fh = cw * 0.26;
        ctx.fillStyle = css(mixC(th.fg, th.bg, 0.75), 1); rr(ctx, x - fw / 2, fy - fh / 2, fw, fh, 3 * sc); ctx.fill(); ctx.fillStyle = css(th.a0, 1); ctx.fillRect(x - fw / 2, fy - 1.2 * sc, fw, 2.4 * sc);
        const hot = v > 0.8; ctx.fillStyle = hot ? css(th.a2, 1) : css(th.fg, 0.15); ctx.beginPath(); ctx.arc(x, top + kr * 3.4, cw * 0.05, 0, TAU); ctx.fill();
        for (let k = 0; k < 10; k++) { const on = k / 10 < v; ctx.fillStyle = on ? css(k > 7 ? th.a2 : th.a0, 1) : css(th.fg, 0.1); ctx.fillRect(x + cw * 0.22, fy1 - (k + 1) * (fy1 - fy0) / 10 + 1, cw * 0.07, (fy1 - fy0) / 10 - 2); }
      }
    },
  });

  /* ---------------------------------------------------------------- seismograph */
  audio('seismo', 'Seismograph', {
    pal: 'sepia', light: true, bands: 16, font: 'mono', desc: 'A paper drum scrolls under a quivering pen: bass shakes the red trace, the rest draws the blue one',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'seis'), pad = W * 0.07, x0 = pad, x1 = W - pad, y0 = H * 0.2, y1 = H * 0.8, mid = (y0 + y1) / 2;
      ctx.fillStyle = css(th.L ? WHITE : mixC(th.bg, WHITE, 0.06), th.L ? 0.7 : 1); ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.strokeStyle = css(th.fg, 0.12); ctx.lineWidth = Math.max(1, sc);
      const sp = (x1 - x0) / 10, off = (t * sp * 1.5) % sp; for (let x = x1 - off; x > x0; x -= sp) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke(); }
      for (let k = 0; k <= 8; k++) { ctx.beginPath(); ctx.moveTo(x0, y0 + (y1 - y0) * k / 8); ctx.lineTo(x1, y0 + (y1 - y0) * k / 8); ctx.stroke(); }
      ctx.strokeStyle = css(th.fg, 0.4); ctx.lineWidth = Math.max(1, sc); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      const amp = (y1 - y0) * 0.42, n = 220, span = 6, L0 = F.chs && F.chs[0], sr = F.sr; ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
      if (L0) for (const [step, col, a, ph] of [[1, th.a1, 1, 0], [7, th.a0, 0.75, 2]]) {
        ctx.strokeStyle = css(col, 0.95); ctx.lineWidth = Math.max(1.5, 1.8 * sc); ctx.beginPath();
        for (let i = 0; i < n; i++) { const tt = t - span + span * i / (n - 1), i0 = Math.max(0, Math.floor(tt * sr)), i1 = Math.min(L0.length, i0 + Math.floor(0.03 * sr)); let s2 = 0, c = 0, pk = 0; for (let k = i0; k < i1; k += 8 * step) { const v = L0[k]; s2 += v * v; c++; pk = Math.max(pk, Math.abs(v)); } const v = c ? Math.sqrt(s2 / c) : 0, x = x0 + (x1 - x0) * i / (n - 1), y = mid + (i % 2 ? 1 : -1) * Math.min(1.2, (step === 1 ? v * 2.2 : pk * 1.4)) * amp * a; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = css(th.a1, 1); ctx.beginPath(); ctx.arc(x1 - 2 * sc, mid, 4 * sc, 0, TAU); ctx.fill();
    },
  });

  /* ---------------------------------------------------------------- ECG monitor */
  const qrs = (d) => 0.12 * Math.exp(-Math.pow((d + 0.2) / 0.05, 2)) - 0.12 * Math.exp(-Math.pow((d + 0.045) / 0.012, 2)) + 1.0 * Math.exp(-Math.pow(d / 0.014, 2)) - 0.25 * Math.exp(-Math.pow((d - 0.04) / 0.014, 2)) + 0.22 * Math.exp(-Math.pow((d - 0.25) / 0.07, 2));
  audio('ecg', 'Heart Monitor', {
    pal: 'phosphor', font: 'mono', desc: 'A bedside monitor: every bass hit is a heartbeat on the trace, with the beep and a big BPM readout',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'ecg', (g, w, h, tt) => { g.strokeStyle = css(tt.a0, tt.L ? 0.12 : 0.1); g.lineWidth = 1; const s = w / 30; for (let x = 0; x < w; x += s) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += s) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
      const span = 4, pad = W * 0.06, x0 = pad, x1 = W - pad, cy = H * 0.5, amp = H * 0.22, beats = [];
      F.eachEvent(t - span - 0.4, t + 0.1, (te, st, b, i) => { if (b === 0 && hash(i * 1.3) < 0.9) beats.push(te); });
      ctx.lineJoin = 'round'; const n = 260;
      for (const [w, a] of [[9, 0.12], [4, 0.3], [1.6, 1]]) {
        ctx.strokeStyle = css(a === 1 ? K.mixC(th.a0, WHITE, th.L ? 0 : 0.35) : th.a0, a); ctx.lineWidth = w * sc * 0.8; ctx.beginPath();
        for (let k = 0; k <= n; k++) { const u = k / n, tt = t - span + u * span; let v = 0; for (const b of beats) { const d = tt - b; if (d > -0.4 && d < 0.5) v += qrs(d); } v += (hash(k * 1.7 + Math.floor(tt * 30)) - 0.5) * 0.02; const x = x0 + u * (x1 - x0), y = cy - v * amp; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      }
      const lastBeat = beats.filter((b) => b <= t).pop(), pulse = lastBeat != null ? Math.exp(-(t - lastBeat) * 7) : 0;
      ctx.fillStyle = css(th.a0, 1); ctx.font = '700 ' + Math.round(H * 0.11) + 'px ' + R.FONTS.mono; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(F.beat.bpm ? Math.round(F.beat.bpm) : '--', x0, H * 0.86);
      ctx.font = '600 ' + Math.round(H * 0.025) + 'px ' + R.FONTS.mono; ctx.fillStyle = css(th.fg, 0.6); ctx.fillText('BPM', x0 + H * 0.2, H * 0.86);
      const hx = x1 - H * 0.06, hy = H * 0.8, hs = H * 0.035 * (1 + 0.5 * pulse); ctx.fillStyle = css(th.a2, 0.5 + 0.5 * pulse); ctx.beginPath(); ctx.moveTo(hx, hy + hs * 0.9); ctx.bezierCurveTo(hx - hs * 2, hy - hs * 0.2, hx - hs * 0.9, hy - hs * 1.6, hx, hy - hs * 0.5); ctx.bezierCurveTo(hx + hs * 0.9, hy - hs * 1.6, hx + hs * 2, hy - hs * 0.2, hx, hy + hs * 0.9); ctx.fill();
    },
  });

  /* ---------------------------------------------------------------- snow globe */
  audio('snowglobe', 'Snow Globe', {
    pal: 'tide', bands: 8, desc: 'A snow globe: every kick shakes the flakes up, then they drift back down around a little cabin',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'globe'), m = Math.min(W, H), R0 = m * 0.34, cx = W / 2, cy = H * 0.45, burst = bassBurst(F, 0.9);
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R0, 0, TAU); ctx.clip();
      const gr = ctx.createLinearGradient(0, cy - R0, 0, cy + R0); gr.addColorStop(0, css(mixC(th.a1, th.bg, th.L ? 0.6 : 0.5), 1)); gr.addColorStop(1, css(mixC(th.a0, th.bg, 0.75), 1)); ctx.fillStyle = gr; ctx.fillRect(cx - R0, cy - R0, R0 * 2, R0 * 2);
      ctx.fillStyle = css(mixC(th.fg, th.bg, th.L ? 0.85 : 0.4), 1); ctx.beginPath(); ctx.ellipse(cx, cy + R0 * 0.82, R0 * 1.1, R0 * 0.3, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = css(mixC(th.a2, BLACK, 0.5), 1); ctx.fillRect(cx - R0 * 0.18, cy + R0 * 0.42, R0 * 0.36, R0 * 0.3); ctx.beginPath(); ctx.moveTo(cx - R0 * 0.25, cy + R0 * 0.42); ctx.lineTo(cx, cy + R0 * 0.2); ctx.lineTo(cx + R0 * 0.25, cy + R0 * 0.42); ctx.fill();
      ctx.fillStyle = css(mixC(th.a0, WHITE, 0.5), 0.8 + 0.2 * an.pulse); ctx.fillRect(cx - R0 * 0.05, cy + R0 * 0.5, R0 * 0.1, R0 * 0.1);
      for (let k = 0; k < 2; k++) { const tx = cx + (k ? 0.45 : -0.5) * R0; ctx.fillStyle = css(mixC(th.a2, BLACK, 0.6), 1); ctx.beginPath(); ctx.moveTo(tx - R0 * 0.1, cy + R0 * 0.72); ctx.lineTo(tx, cy + R0 * 0.3); ctx.lineTo(tx + R0 * 0.1, cy + R0 * 0.72); ctx.fill(); }
      const N = 110;
      for (let i = 0; i < N; i++) { const h1 = hash(i * 1.37), h2 = hash(i * 2.91), h3 = hash(i * 4.73), fall = 0.05 + 0.08 * h3, yy = ((h2 + t * fall) % 1) * 2 - 1 - burst * 0.5 * h1 * Math.exp(-0 * 1), xx = (h1 * 2 - 1) + Math.sin(t * (0.5 + h3) + i) * 0.05 + burst * (h2 - 0.5) * 0.3, y = clamp(yy, -1, 1); ctx.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.4 * h3).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(cx + xx * R0, cy + y * R0, Math.max(1, (1 + 1.6 * h3) * sc), 0, TAU); ctx.fill(); }
      ctx.restore();
      ctx.strokeStyle = css(th.fg, 0.35); ctx.lineWidth = Math.max(2, 3 * sc); ctx.beginPath(); ctx.arc(cx, cy, R0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = Math.max(2, 4 * sc); ctx.beginPath(); ctx.arc(cx, cy, R0 * 0.88, 3.6, 4.4); ctx.stroke();
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.35), 1); rr(ctx, cx - R0 * 0.85, cy + R0 * 0.92, R0 * 1.7, R0 * 0.34, R0 * 0.06); ctx.fill();
    },
  });

  /* ---------------------------------------------------------------- pixel skyline */
  audio('pixelskyline', 'Pixel Skyline', {
    pal: 'candy', font: 'mono', bands: 32, desc: '16-bit city: a stepped sunset, stripe-sun and towers that grow with each band while the windows flicker on the beat',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = theme(F), raw = (u) => { const st = F.pal.stops, p = clamp(u, 0, 1) * (st.length - 1), i = Math.floor(p); return mixC(K.rgbOf(st[i]), K.rgbOf(st[Math.min(st.length - 1, i + 1)]), p - i); }, cs = Math.max(4, Math.round(W / 96)), cols = Math.ceil(W / cs), rows = Math.ceil(H / cs);
      const bands = 8; for (let r = 0; r < bands; r++) { ctx.fillStyle = css(mixC(K.rgbOf(F.pal.bg[0]), raw(0.45 + 0.5 * r / (bands - 1)), clamp(r / (bands - 1) * 0.95 + 0.05, 0, 1)), 1); ctx.fillRect(0, r * H / bands * 0.78, W, H / bands * 0.78 + 1); }
      ctx.fillStyle = css(th.bg, 1); ctx.fillRect(0, H * 0.78, W, H * 0.22);
      const sx = W * 0.72, sy = H * 0.44, sr = Math.min(W, H) * 0.2; for (let r = 0; r < 14; r++) { const y0 = sy - sr + r * sr * 2 / 14, k = r / 14; if (k > 0.55 && r % 2) continue; const half = Math.sqrt(Math.max(0, sr * sr - Math.pow(y0 + sr / 14 - sy, 2))); ctx.fillStyle = css(mixC(th.a1, WHITE, 0.4), 1); ctx.fillRect(Math.round((sx - half) / cs) * cs, Math.round(y0 / cs) * cs, Math.round(half * 2 / cs) * cs, Math.ceil(sr * 2 / 14 / cs) * cs - (k > 0.5 ? cs : 0)); }
      const base = Math.round(H * 0.82 / cs), bw = 2; for (let c = 0; c < cols; c += bw) {
        const u = c / cols, v = clamp(lvl(an, u) * 1.2, 0, 1), h = Math.round(3 + v * rows * 0.4 + hash(c * 3.1) * 4), dark = mixC(th.bg, BLACK, th.L ? 0.7 : 0.55);
        ctx.fillStyle = css(mixC(dark, th.a0, 0.12 + 0.1 * hash(c)), 1); ctx.fillRect(c * cs, (base - h) * cs, bw * cs, h * cs + H);
        for (let wy = 1; wy < h - 1; wy += 2) { const lit = hash(c * 7.7 + wy * 1.3 + Math.floor(t * 4 * (wy % 3 + 1))) < 0.35 + 0.35 * v; if (lit) { ctx.fillStyle = css(mixC(th.a2, WHITE, 0.5), 1); ctx.fillRect((c) * cs + (bw > 1 ? cs * 0.5 : 0), (base - wy - 1) * cs, cs, cs); } }
      }
      for (let k = 0; k < 40; k++) { if (hash(k * 2.1 + Math.floor(t * 2)) > 0.6) continue; ctx.fillStyle = css(WHITE, 0.8); ctx.fillRect(Math.round(hash(k * 3.3) * cols) * cs, Math.round(hash(k * 5.9) * rows * 0.4) * cs, cs, cs); }
    },
  });

  /* ---------------------------------------------------------------- lissajous */
  const RATIOS = [[3, 2], [5, 4], [3, 4], [2, 3], [5, 6], [7, 4]];
  audio('lissajous', 'Lissajous', {
    pal: 'cyber', bands: 12, desc: 'A phosphor vector curve that changes shape every few beats and breathes with the bass',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'liss'), m = Math.min(W, H), cx = W / 2, cy = H / 2, bpm = F.beat.bpm || 120, bar = Math.floor(t * bpm / 60 / 4), rt = RATIOS[bar % RATIOS.length], rt2 = RATIOS[(bar + 1) % RATIOS.length], mix = clamp((t * bpm / 60 / 4 - bar) * 4 - 3, 0, 1);
      const a = lerp(rt[0], rt2[0], mix), b = lerp(rt[1], rt2[1], mix), Ax = m * (0.26 + 0.1 * an.bass), Ay = m * (0.26 + 0.1 * an.mid), ph = t * 0.35, N = 700;
      if (th.L) ctx.globalCompositeOperation = 'multiply'; else ctx.globalCompositeOperation = 'lighter';
      for (const [w, al] of [[10, 0.07], [5, 0.16], [2, 0.7]]) {
        for (let seg = 0; seg < 4; seg++) {
          ctx.strokeStyle = css(stopAt(th, seg / 3), al); ctx.lineWidth = w * sc * 0.7; ctx.beginPath();
          for (let k = seg * N / 4; k <= (seg + 1) * N / 4; k++) { const u = k / N * TAU, x = cx + Math.sin(a * u + ph) * Ax, y = cy + Math.sin(b * u) * Ay * (1 + 0.1 * Math.sin(u * 7 + t * 2) * an.high); k === seg * N / 4 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
          ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
