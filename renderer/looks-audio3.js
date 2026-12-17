/* Audio looks, round 3: interfaces and machines that the music drives.
 * meterbridge, desk, orrery, transit, splitflap, signal.
 * Same contract as the other audio looks: draw(F) is a pure function of the clock and the analysis;
 * onsets come from F.eachEvent so scrubbing and offline renders match. Colours come from a theme()
 * helper that follows look.light, so every look works in light, dark and vintage tones. */
(function (R) {
  'use strict';
  const U = R.util;
  const { TAU, clamp, lerp, rgbOf, css, mixC, WHITE, BLACK, stopAt, hash, staticLayer } = U;
  const rr = (c, x, y, w, h, r) => U.rrx(c, x, y, w, h, r, r);
  const look = (id, name, o) => R.registerLook(Object.assign({ id, name, kind: 'audio', bands: 40, font: 'sans', tag: 'scene' }, o));
  const pkey = (p) => p.id + p.bg.join() + p.stops.join();
  const lvl = (an, u) => { const p = clamp(u, 0, 1) * (an.bands - 1), i = Math.floor(p), f = p - i; return an.level[i] * (1 - f) + an.level[Math.min(an.bands - 1, i + 1)] * f; };
  const band = (an, a, b) => { let s = 0, n = 0; const i0 = Math.floor(a * (an.bands - 1)), i1 = Math.max(i0, Math.floor(b * (an.bands - 1))); for (let i = i0; i <= i1; i++) { s += an.level[i]; n++; } return n ? s / n : 0; };
  const thin = (F, t0, t1, pBass, pOther, fn) => F.eachEvent(t0, t1, (te, st, b, i, pt) => { if (hash(i * 1.93 + 0.5) < (b === 0 ? pBass : pOther)) fn(te, st, b, i, pt); });
  function theme(F) {
    const { pal, look: lk } = F, L = !!lk.light;
    /* accents are fitted to the ground: pale palettes get darkened on paper, dark ones lifted on black */
    const fit = (hex) => { let c = rgbOf(hex); const l = U.lum(c); if (L && l > 0.42) c = mixC(c, BLACK, clamp((l - 0.42) * 1.6, 0, 0.8)); else if (!L && l < 0.4) c = mixC(c, WHITE, clamp((0.4 - l) * 1.4, 0, 0.6)); return c; };
    const st = pal.stops.map(fit);
    return { L, bg: rgbOf(L ? pal.paper : pal.bg[0]), bg2: rgbOf(L ? pal.paperDeep : pal.bg[1]), fg: rgbOf(L ? pal.ink : '#f4f2f8'), a0: st[0], a1: st[1], a2: st[2], stops: st };
  }
  function ground(F, id, extra) {
    const { ctx, W, H } = F, th = theme(F);
    staticLayer(ctx, 'a3-' + id + ':' + pkey(F.pal) + (th.L ? 'L' : 'D') + Math.round(W) + 'x' + Math.round(H), W, H, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(th.bg, 1)); gr.addColorStop(1, css(th.bg2, 1));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      if (extra) extra(g, w, h, th);
    });
    return th;
  }
  function panel(ctx, x, y, w, h, th, label, sc) {
    ctx.fillStyle = css(mixC(th.bg, th.L ? WHITE : BLACK, th.L ? 0.55 : 0.35), 1); rr(ctx, x, y, w, h, 6 * sc); ctx.fill();
    ctx.strokeStyle = css(th.fg, 0.18); ctx.lineWidth = Math.max(1, sc); ctx.stroke();
    if (label) { ctx.fillStyle = css(th.fg, 0.45); ctx.font = '600 ' + Math.round(8.5 * sc) + 'px ' + R.FONTS.mono; ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.fillText(label, x + 8 * sc, y + 7 * sc); }
  }
  const dB = (v) => (v > 1e-5 ? 20 * Math.log10(v) : -99);

  /* ============================================================ meter bridge */
  function chanAt(F, t, n) {
    const ch = F.chs, sr = F.sr; if (!ch || !ch.length) return null;
    const L = ch[0], Rr = ch[1] || ch[0], i1 = Math.min(L.length, Math.floor(t * sr)), i0 = Math.max(0, i1 - n);
    return { L, R: Rr, i0, i1 };
  }
  look('meterbridge', 'Meter Bridge', {
    pal: 'phosphor', bands: 12, font: 'mono', desc: 'A mastering dashboard: waveform, phase scope, band LEDs and loudness readouts',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'mb'), m = Math.min(W, H), pad = W * 0.07, gap = 12 * sc;
      const x0 = pad, wAll = W - pad * 2, top = H * 0.2, hAll = H * 0.62;
      const h1 = hAll * 0.36, h2 = hAll * 0.34, h3 = hAll - h1 - h2 - gap * 2;
      // wave
      panel(ctx, x0, top, wAll, h1, th, 'WAVE', sc);
      const wv = F.wave(160), cy = top + h1 / 2 + 6 * sc, amp = h1 * 0.38;
      ctx.beginPath();
      for (let i = 0; i < wv.length; i++) { const x = x0 + 8 * sc + (wAll - 16 * sc) * i / (wv.length - 1); ctx.lineTo(x, cy - wv[i] * amp); }
      for (let i = wv.length - 1; i >= 0; i--) { const x = x0 + 8 * sc + (wAll - 16 * sc) * i / (wv.length - 1); ctx.lineTo(x, cy + wv[i] * amp); }
      ctx.closePath(); ctx.fillStyle = css(th.a0, th.L ? 0.85 : 0.9); ctx.fill();
      ctx.fillStyle = css(th.fg, 0.35); ctx.fillRect(x0 + wAll * 0.5, top + 4 * sc, Math.max(1, sc), h1 - 8 * sc);
      // phase scope
      const pw = wAll * 0.36;
      panel(ctx, x0, top + h1 + gap, pw, h2, th, 'PHASE', sc);
      const gx = x0 + pw / 2, gy = top + h1 + gap + h2 / 2 + 6 * sc, gr = Math.min(pw, h2) * 0.36;
      ctx.strokeStyle = css(th.fg, 0.2); ctx.lineWidth = Math.max(1, sc); ctx.strokeRect(gx - gr, gy - gr, gr * 2, gr * 2);
      ctx.beginPath(); ctx.moveTo(gx - gr, gy); ctx.lineTo(gx + gr, gy); ctx.moveTo(gx, gy - gr); ctx.lineTo(gx, gy + gr); ctx.stroke();
      const c = chanAt(F, t, 700); let corr = 1;
      if (c) {
        ctx.fillStyle = css(th.a0, 0.55); let sl = 0, sr2 = 0, slr = 0;
        for (let i = c.i0; i < c.i1; i += 3) { const l = c.L[i], r = c.R[i], mm = (l + r) * 0.7071, ss = (l - r) * 0.7071; ctx.fillRect(gx + ss * gr * 2.2, gy - mm * gr * 2.2, Math.max(1.2, 1.4 * sc), Math.max(1.2, 1.4 * sc)); sl += l * l; sr2 += r * r; slr += l * r; }
        corr = sl * sr2 > 1e-12 ? slr / Math.sqrt(sl * sr2) : 1;
      }
      ctx.fillStyle = css(th.fg, 0.5); ctx.font = Math.round(8.5 * sc) + 'px ' + R.FONTS.mono; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText((corr >= 0 ? '+' : '') + corr.toFixed(2), gx, top + h1 + gap + h2 - 5 * sc);
      // band LEDs
      const bx = x0 + pw + gap, bw = wAll - pw - gap;
      panel(ctx, bx, top + h1 + gap, bw, h2, th, 'BANDS', sc);
      const cols = 12, rows = 7, cw = (bw - 16 * sc) / cols, rh = (h2 - 28 * sc) / rows;
      for (let i = 0; i < cols; i++) {
        const v = clamp(lvl(an, i / (cols - 1)) * 1.15, 0, 1), lit = Math.round(v * rows);
        for (let r = 0; r < rows; r++) {
          const on = r < lit, hot = r >= rows - 2;
          ctx.fillStyle = on ? css(hot ? th.a2 : r > rows - 4 ? th.a1 : th.a0, 1) : css(th.fg, 0.08);
          ctx.fillRect(bx + 8 * sc + i * cw + 1.2 * sc, top + h1 + gap + h2 - 8 * sc - (r + 1) * rh + 1.2 * sc, cw - 2.4 * sc, rh - 2.4 * sc);
        }
      }
      // loudness
      const ly = top + h1 + h2 + gap * 2;
      panel(ctx, x0, ly, wAll, h3, th, 'LOUDNESS', sc);
      let rms = 0, pk = 0; const cc = chanAt(F, t, 17640);
      if (cc) { let s = 0, n = 0; for (let i = cc.i0; i < cc.i1; i += 4) { const v = cc.L[i]; s += v * v; n++; const a = Math.abs(v); if (a > pk) pk = a; } rms = n ? Math.sqrt(s / n) : 0; }
      const items = [['M', dB(rms * 1.4).toFixed(1)], ['PK', dB(pk).toFixed(1)], ['BPM', F.beat.bpm ? F.beat.bpm.toFixed(0) : '--'], ['COR', corr.toFixed(2)]];
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      items.forEach((it, i) => { const x = x0 + 12 * sc + i * (wAll / 4); ctx.fillStyle = css(th.fg, 0.4); ctx.font = '600 ' + Math.round(8 * sc) + 'px ' + R.FONTS.mono; ctx.textBaseline = 'top'; ctx.fillText(it[0], x, ly + 22 * sc); ctx.fillStyle = css(th.fg, 0.95); ctx.font = '500 ' + Math.round(m * 0.05) + 'px ' + R.FONTS.mono; ctx.fillText(it[1], x, ly + 32 * sc); });
      const hs = an.hist, hx = x0 + 10 * sc, hw = wAll - 20 * sc, hy = ly + h3 - 8 * sc, hh = h3 * 0.28;
      ctx.beginPath(); ctx.moveTo(hx, hy);
      for (let i = 0; i < hs.length; i++) { let s = 0; for (let k = 0; k < hs[i].length; k++) s += hs[i][k]; ctx.lineTo(hx + hw * (i / 55), hy - (s / hs[i].length) * hh * 1.6); }
      ctx.lineTo(hx + hw * ((hs.length - 1) / 55), hy); ctx.closePath(); ctx.fillStyle = css(th.a0, 0.28); ctx.fill();
    },
  });

  /* ============================================================ desktop windows */
  const _peaks = new WeakMap();
  function overview(ch, sr, bins) {
    let p = _peaks.get(ch[0]); if (p && p.length === bins) return p;
    const L = ch[0], per = Math.max(1, Math.floor(L.length / bins)), stp = Math.max(1, Math.floor(per / 64));
    p = new Float32Array(bins);
    for (let b = 0; b < bins; b++) { let mx = 0; for (let i = b * per; i < Math.min(L.length, (b + 1) * per); i += stp) { const a = Math.abs(L[i]); if (a > mx) mx = a; } p[b] = mx; }
    let top = 1e-6; for (let b = 0; b < bins; b++) if (p[b] > top) top = p[b];
    for (let b = 0; b < bins; b++) p[b] /= top;
    _peaks.set(L, p); return p;
  }
  function winFrame(ctx, x, y, w, h, th, title, sc) {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,' + (th.L ? 0.18 : 0.5) + ')'; ctx.shadowBlur = 24 * sc; ctx.shadowOffsetY = 8 * sc;
    ctx.fillStyle = css(th.L ? WHITE : mixC(th.bg, WHITE, 0.1), 1); rr(ctx, x, y, w, h, 10 * sc); ctx.fill(); ctx.restore();
    ctx.strokeStyle = css(th.fg, 0.22); ctx.lineWidth = Math.max(1, sc); rr(ctx, x, y, w, h, 10 * sc); ctx.stroke();
    ctx.fillStyle = css(th.fg, 0.09); rr(ctx, x, y, w, 24 * sc, 10 * sc); ctx.fill();
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + (14 + i * 14) * sc, y + 12 * sc, 4 * sc, 0, TAU); ctx.fill(); });
    ctx.fillStyle = css(th.fg, 0.45); ctx.font = Math.round(9.5 * sc) + 'px ' + R.FONTS.mono; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(title, x + 62 * sc, y + 12.5 * sc);
  }
  look('desk', 'Desktop Windows', {
    pal: 'riso', font: 'mono', light: true, desc: 'Two app windows: a track overview with a playhead and a step sequencer that fires on every hit',
    draw(F) {
      const { ctx, W, H, t, an, S, sc } = F, th = ground(F, 'desk', (g, w, h, tt) => {
        for (let i = 0; i < 6; i++) { const gr = g.createRadialGradient(hash(i * 3.1) * w, hash(i * 5.3) * h, 0, hash(i * 3.1) * w, hash(i * 5.3) * h, w * 0.35); const c = [tt.a0, tt.a1, tt.a2][i % 3]; gr.addColorStop(0, css(c, tt.L ? 0.18 : 0.2)); gr.addColorStop(1, css(c, 0)); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
      });
      const pad = W * 0.1, ww = W - pad * 2, ink = css(th.fg, 0.9);
      const dur = F.chs && F.chs[0] ? F.chs[0].length / F.sr : 30;
      // window 1: overview
      const w1y = H * 0.28, w1h = Math.max(120 * sc, H * 0.22);
      winFrame(ctx, pad, w1y, ww, w1h, th, 'listen', sc);
      ctx.fillStyle = css(th.a0, 1); ctx.font = '700 ' + Math.round(Math.min(W, H) * 0.036) + 'px ' + R.FONTS.mono; ctx.textBaseline = 'alphabetic';
      ctx.fillText(((S.title || 'untitled') + '').toLowerCase().slice(0, 28), pad + 18 * sc, w1y + 56 * sc);
      const wx = pad + 18 * sc, wy = w1y + 68 * sc, wwid = ww - 36 * sc, wh = w1h - 68 * sc - 16 * sc;
      ctx.fillStyle = css(mixC(th.bg, BLACK, th.L ? 0.85 : 0.5), 1); rr(ctx, wx, wy, wwid, wh, 5 * sc); ctx.fill();
      if (F.chs && F.chs[0]) {
        const bins = Math.max(40, Math.floor(wwid / (3 * sc))), pk = overview(F.chs, F.sr, bins), ph = clamp(t / dur, 0, 1);
        for (let b = 0; b < bins; b++) { const x = wx + 6 * sc + (wwid - 12 * sc) * b / bins, hh = Math.max(1, pk[b] * wh * 0.8); ctx.fillStyle = b / bins < ph ? css(WHITE, 0.9) : css(WHITE, 0.32); ctx.fillRect(x, wy + wh / 2 - hh / 2, Math.max(1, 2 * sc), hh); }
        ctx.fillStyle = css(th.a1, 1); ctx.fillRect(wx + 6 * sc + (wwid - 12 * sc) * ph, wy + 3 * sc, Math.max(1.5, 1.6 * sc), wh - 6 * sc);
      }
      // window 2: sequencer
      const w2y = w1y + w1h + 22 * sc, w2h = Math.max(150 * sc, H * 0.25);
      winFrame(ctx, pad, w2y, ww, w2h, th, 'current step', sc);
      const sx = pad + 18 * sc, sy = w2y + 38 * sc, swid = ww - 36 * sc, sh = w2h - 38 * sc - 16 * sc;
      ctx.fillStyle = css(mixC(th.bg, BLACK, th.L ? 0.85 : 0.5), 1); rr(ctx, sx, sy, swid, sh, 5 * sc); ctx.fill();
      const rows = 6, rh = sh / rows, span = 4, px = sx + swid * 0.35;
      ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, swid, sh); ctx.clip();
      for (let r = 0; r < rows; r++) { ctx.fillStyle = css(WHITE, r % 2 ? 0.04 : 0.02); ctx.fillRect(sx, sy + r * rh, swid, rh); }
      thin(F, t - span * 0.35, t + span * 0.65, 1, 0.9, (te, st, b, i) => {
        const row = clamp(b * 2 + (i % 2), 0, rows - 1), x = px + (te - t) / span * swid, len = (0.1 + 0.25 * hash(i * 2.7)) / span * swid, on = t >= te && t < te + len / swid * span;
        ctx.fillStyle = css(b === 0 ? th.a0 : b === 1 ? th.a1 : th.a2, on ? 1 : t > te ? 0.5 : 0.85); ctx.fillRect(x, sy + row * rh + rh * 0.28, Math.max(2 * sc, len), rh * 0.44);
      });
      ctx.restore();
      ctx.fillStyle = css(WHITE, 0.9); ctx.fillRect(px, sy, Math.max(1.5, 1.5 * sc), sh);
      ctx.fillStyle = css(th.fg, 0.5); ctx.font = Math.round(9.5 * sc) + 'px ' + R.FONTS.mono; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText((F.beat.bpm ? Math.round(F.beat.bpm) + ' bpm' : ''), pad + ww - 14 * sc, w2y + 12.5 * sc);
    },
  });

  /* ============================================================ orrery */
  look('orrery', 'Orrery', {
    pal: 'gold', bands: 24, desc: 'Planets on brass orbits, each one swelling with its slice of the spectrum; kicks send rings out from the sun',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'orrery', (g, w, h, tt) => { for (let i = 0; i < 70; i++) { g.fillStyle = css(tt.fg, 0.05 + 0.25 * hash(i * 2.9)); const r = 0.5 + hash(i * 4.3); g.fillRect(hash(i * 1.7) * w, hash(i * 3.1) * h, r, r); } });
      const m = Math.min(W, H), cx = W / 2, cy = H * 0.52, R0 = m * 0.07, N = 7, tilt = 0.5;
      thin(F, t - 1.6, t, 0.9, 0, (te) => { const a = (t - te) / 1.6; ctx.strokeStyle = css(th.a1, 0.35 * (1 - a)); ctx.lineWidth = Math.max(1, 2 * sc * (1 - a)); ctx.beginPath(); ctx.ellipse(cx, cy, R0 + a * m * 0.5, (R0 + a * m * 0.5) * tilt, 0, 0, TAU); ctx.stroke(); });
      for (let i = 0; i < N; i++) { const r = R0 * 1.8 + (i + 1) * m * 0.058; ctx.strokeStyle = css(th.fg, 0.14); ctx.lineWidth = Math.max(1, sc); ctx.beginPath(); ctx.ellipse(cx, cy, r, r * tilt, 0, 0, TAU); ctx.stroke(); }
      const sun = R0 * (1 + 0.1 * an.bass + 0.06 * an.pulse), g = ctx.createRadialGradient(cx, cy, 0, cx, cy, sun * 3.4); g.addColorStop(0, css(th.a1, th.L ? 0.5 : 0.65)); g.addColorStop(1, css(th.a1, 0)); ctx.fillStyle = g; ctx.fillRect(cx - sun * 3.4, cy - sun * 3.4, sun * 6.8, sun * 6.8);
      ctx.fillStyle = css(mixC(th.a0, th.L ? th.a1 : WHITE, 0.3), 1); ctx.beginPath(); ctx.arc(cx, cy, sun, 0, TAU); ctx.fill();
      const planets = [];
      for (let i = 0; i < N; i++) {
        const r = R0 * 1.8 + (i + 1) * m * 0.058, sp = 0.55 / Math.pow(i + 1.4, 0.8), a0 = i * 1.37 + t * sp, v = clamp(band(an, i / N, (i + 1) / N) * 1.2, 0, 1);
        planets.push({ i, a0, r, v, x: cx + Math.cos(a0) * r, y: cy + Math.sin(a0) * r * tilt });
        ctx.strokeStyle = css(stopAt(th.stops, i / (N - 1)), 0.35 + 0.4 * v); ctx.lineWidth = Math.max(1.5, 2.4 * sc * (0.5 + v)); ctx.beginPath(); ctx.ellipse(cx, cy, r, r * tilt, 0, a0 - 0.7, a0); ctx.stroke();
      }
      planets.sort((p, q) => p.y - q.y);
      for (const p of planets) {
        const pr = m * (0.011 + 0.02 * p.v) * (0.8 + 0.3 * (p.y - cy) / (m * 0.4)), c = stopAt(F.pal.stops, p.i / (N - 1));
        const gg = ctx.createRadialGradient(p.x - pr * 0.4, p.y - pr * 0.4, pr * 0.1, p.x, p.y, pr); gg.addColorStop(0, css(mixC(c, WHITE, 0.55), 1)); gg.addColorStop(1, css(mixC(c, BLACK, 0.35), 1));
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, pr), 0, TAU); ctx.fill();
        if (p.i === 2 || p.i === 5) { const ma = t * 2.2 + p.i; ctx.fillStyle = css(th.fg, 0.8); ctx.beginPath(); ctx.arc(p.x + Math.cos(ma) * pr * 2.1, p.y + Math.sin(ma) * pr * 0.9, Math.max(1.4, pr * 0.26), 0, TAU); ctx.fill(); }
      }
    },
  });

  /* ============================================================ transit map */
  const LINES = [
    [[0.1, 0.30], [0.34, 0.30], [0.46, 0.42], [0.46, 0.62], [0.62, 0.78], [0.9, 0.78]],
    [[0.1, 0.72], [0.28, 0.72], [0.4, 0.6], [0.6, 0.6], [0.72, 0.48], [0.72, 0.26], [0.9, 0.26]],
    [[0.5, 0.12], [0.5, 0.3], [0.66, 0.46], [0.66, 0.66], [0.5, 0.82], [0.5, 0.92]],
  ];
  const STOPS = ['Downbeat', 'Backbeat', 'Sub Bass', 'Hi-Hat', 'Drop', 'Bridge', 'Chorus', 'Verse', 'Fill', 'Breakdown', 'Hook', 'Outro', 'Intro', 'Build', 'Groove', 'Swing'];
  look('transit', 'Transit Map', {
    pal: 'riso', font: 'sans', light: true, desc: 'A subway diagram: trains run the lines and stations ping with each hit',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'transit', (g, w, h, tt) => { g.strokeStyle = css(tt.fg, 0.05); g.lineWidth = 1; for (let x = 0; x < w; x += w / 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += w / 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
      const px = W * 0.06, py = H * 0.16, pw = W - px * 2, ph = H * 0.7, lw = Math.max(5, Math.min(W, H) * 0.014);
      const accents = [th.a0, th.a1, th.a2];
      LINES.forEach((pts, li) => {
        const P = pts.map((p) => [px + p[0] * pw, py + p[1] * ph]), segs = [], tot = P.reduce((s, p, i) => { if (!i) return 0; const d = Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); segs.push(d); return s + d; }, 0);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = css(accents[li], 1); ctx.lineWidth = lw; ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
        const at = (d) => { d = ((d % tot) + tot) % tot; for (let i = 0; i < segs.length; i++) { if (d <= segs[i]) { const k = d / segs[i]; return [lerp(P[i][0], P[i + 1][0], k), lerp(P[i][1], P[i + 1][1], k)]; } d -= segs[i]; } return P[P.length - 1]; };
        const pings = new Float32Array(P.length).fill(9);
        thin(F, t - 0.9, t, li === 0 ? 1 : 0.0, 0, () => {});
        F.eachEvent(t - 0.9, t, (te, st, b, i) => { if (b === li && hash(i * 1.3) < 0.85) { const s = Math.floor(hash(i * 7.7) * P.length); pings[s] = Math.min(pings[s], t - te); } });
        P.forEach((p, i) => {
          const a = pings[i];
          if (a < 0.9) { ctx.strokeStyle = css(accents[li], 0.7 * (1 - a / 0.9)); ctx.lineWidth = Math.max(1.5, 2.5 * sc); ctx.beginPath(); ctx.arc(p[0], p[1], lw * (0.9 + a * 5), 0, TAU); ctx.stroke(); }
          ctx.fillStyle = css(th.L ? WHITE : th.bg, 1); ctx.strokeStyle = css(th.fg, 0.9); ctx.lineWidth = Math.max(2, 2.4 * sc); ctx.beginPath(); ctx.arc(p[0], p[1], lw * (0.75 + (a < 0.25 ? (0.25 - a) * 1.2 : 0)), 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = css(th.fg, 0.7); ctx.font = '600 ' + Math.round(Math.min(W, H) * 0.019) + 'px ' + R.FONTS.sans; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(STOPS[(li * 5 + i * 3) % STOPS.length], p[0] + lw * 1.3, p[1] - lw * 1.3);
        });
        const v = clamp(band(an, li / 3, (li + 1) / 3) * 1.3, 0, 1);
        for (let k = 0; k < 2; k++) { const d = (t * (60 + li * 14) * sc + k * tot * 0.5) , a = at(d), b2 = at(d - lw * 3); ctx.strokeStyle = css(th.L ? th.fg : WHITE, 1); ctx.lineWidth = lw * (1.5 + 0.5 * v); ctx.beginPath(); ctx.moveTo(b2[0], b2[1]); ctx.lineTo(a[0], a[1]); ctx.stroke(); ctx.strokeStyle = css(accents[li], 1); ctx.lineWidth = lw * 0.7; ctx.beginPath(); ctx.moveTo(b2[0], b2[1]); ctx.lineTo(a[0], a[1]); ctx.stroke(); }
      });
    },
  });

  /* ============================================================ split-flap board */
  const CH = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.:&';
  look('splitflap', 'Split-Flap Board', {
    pal: 'amber', font: 'mono', desc: 'An airport departure board: every hit shuffles a few flaps before they settle on the title',
    draw(F) {
      const { ctx, W, H, t, S, an, sc } = F, th = ground(F, 'flap'), m = Math.min(W, H);
      const rowsTxt = [(S.title || 'NOW PLAYING'), (S.artist || ''), F.beat.bpm ? 'BPM ' + Math.round(F.beat.bpm) : ''].map((s) => s.toUpperCase().replace(/[^A-Z0-9\-.:& ]/g, ' '));
      const cols = W > H ? 20 : 12, cw = (W * 0.84) / cols, chh = cw * 1.45, x0 = W * 0.08, gapY = chh * 0.2;
      const lines = [];
      for (const s of rowsTxt) { if (!s.trim()) continue; for (let i = 0; i < s.length && lines.length < 6; i += cols) lines.push(s.slice(i, i + cols)); if (lines.length >= 6) break; }
      if (!lines.length) lines.push('RESONANCE');
      const total = lines.length * chh + (lines.length - 1) * gapY, y0 = (H - total) / 2;
      const evs = []; thin(F, t - 0.3, t, 0.9, 0.35, (te, st, b, i) => evs.push([te, i]));
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '700 ' + Math.round(cw * 0.82) + 'px ' + R.FONTS.mono;
      const face = th.L ? mixC(th.bg, WHITE, 0.5) : mixC(th.bg2, WHITE, 0.07), txt = th.L ? th.fg : th.a0;
      lines.forEach((ln, r) => {
        for (let c = 0; c < cols; c++) {
          const x = x0 + c * cw, y = y0 + r * (chh + gapY), tgt = ln[c] || ' ', id = r * 31 + c;
          let a = 9; for (const e of evs) if ((e[1] * 7 + id) % 13 === 0) a = Math.min(a, t - e[0]);
          let chx = tgt, flip = 0;
          if (a < 0.3) { const step = Math.floor(a * 28); chx = CH[Math.floor(hash(step * 3.1 + id * 1.7) * CH.length)]; flip = Math.abs(Math.sin(a * 28 * Math.PI)); }
          ctx.fillStyle = css(face, 1); rr(ctx, x + cw * 0.05, y, cw * 0.9, chh, cw * 0.08); ctx.fill();
          ctx.save(); ctx.beginPath(); ctx.rect(x, y, cw, chh); ctx.clip();
          ctx.fillStyle = css(txt, 1); ctx.fillText(chx, x + cw / 2, y + chh * 0.54);
          if (flip > 0) { ctx.fillStyle = css(face, 1); ctx.fillRect(x, y, cw, chh / 2 * flip * 0.9); }
          ctx.restore();
          ctx.fillStyle = 'rgba(0,0,0,' + (th.L ? 0.28 : 0.7) + ')'; ctx.fillRect(x + cw * 0.05, y + chh / 2 - Math.max(0.5, sc * 0.7), cw * 0.9, Math.max(1, sc * 1.4));
          ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(x + cw * 0.05, y, cw * 0.9, chh * 0.5);
        }
      });
      const glowA = 0.05 + 0.12 * an.pulse; ctx.fillStyle = css(th.a0, glowA); ctx.fillRect(0, y0 - gapY * 2, W, 2 * sc);
    },
  });

  /* ============================================================ signal lost (VHS) */
  look('signal', 'Signal Lost', {
    pal: 'cyber', font: 'mono', desc: 'A VHS deck on a CRT: the spectrum drawn in three colour channels, tracking noise on every hit, PLAY and a running timecode',
    draw(F) {
      const { ctx, W, H, t, an, S, sc } = F, th = ground(F, 'signal'), m = Math.min(W, H), L = th.L;
      const chans = L ? [['#00b7ff', 0], ['#ff2d9b', 1], ['#ffe400', 2]] : [['#ff2a3a', 0], ['#2aff7a', 1], ['#2a6aff', 2]];
      let burst = 0; F.eachEvent(t - 0.3, t, (te, st, b) => { if (b === 0) burst = Math.max(burst, Math.exp(-(t - te) * 9)); });
      const cy = H * 0.52, amp = H * 0.28, n = 64;
      ctx.globalCompositeOperation = L ? 'multiply' : 'screen'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const [col, k] of chans) {
        const off = (k - 1) * (m * 0.008 + m * 0.02 * burst);
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, m * 0.007); ctx.globalAlpha = 0.9; ctx.beginPath();
        for (let i = 0; i <= n; i++) { const u = i / n, x = W * 0.06 + u * W * 0.88 + off, jit = (hash(Math.floor(t * 30) * 3.3 + i * 0.37) - 0.5) * m * 0.004 * (1 + 6 * burst); const y = cy - (lvl(an, u) - 0.25) * amp * 1.5 + Math.sin(u * 14 + t * 3 + k) * m * 0.01 + jit; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.stroke();
        ctx.globalAlpha = 0.18; ctx.lineWidth = Math.max(8, m * 0.03); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      // tracking bar and noise
      const tb = ((t * 0.18) % 1.2 - 0.1) * H;
      for (let y = 0; y < 14; y++) { const yy = tb + y * 3 * sc; ctx.fillStyle = css(th.fg, 0.08 + 0.1 * hash(y + Math.floor(t * 30) * 1.1)); const sh = (hash(y * 2.1 + Math.floor(t * 30)) - 0.5) * W * 0.05; ctx.fillRect(sh, yy, W, 2 * sc); }
      const nz = Math.floor(6 + 40 * burst);
      for (let i = 0; i < nz; i++) { const yy = hash(i * 3.7 + Math.floor(t * 24) * 1.9) * H, ww = W * (0.1 + 0.5 * hash(i * 5.1 + Math.floor(t * 24))), xx = hash(i * 9.9 + Math.floor(t * 24) * 2.3) * W; ctx.fillStyle = css(th.fg, 0.12 + 0.3 * hash(i * 1.3)); ctx.fillRect(xx, yy, ww, Math.max(1, sc * (1 + hash(i) * 2))); }
      // OSD
      const f = Math.round(m * 0.045), sec = Math.floor(t), mm = Math.floor(sec / 60), ss = sec % 60, fr = Math.floor((t - sec) * 30);
      ctx.fillStyle = css(th.fg, 0.95); ctx.font = '700 ' + f + 'px ' + R.FONTS.mono; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.textAlign = 'right'; ctx.fillText('PLAY ▶', W * 0.94, H * 0.07);
      if (Math.floor(t * 2) % 2 === 0) { ctx.fillStyle = css(th.a0, 1); ctx.beginPath(); ctx.arc(W * 0.94 - f * 4.3, H * 0.07 + f * 0.5, f * 0.22, 0, TAU); ctx.fill(); }
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = css(th.fg, 0.9);
      ctx.fillText(String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0') + ':' + String(fr).padStart(2, '0'), W * 0.06, H * 0.93);
      ctx.textAlign = 'right'; ctx.font = '600 ' + Math.round(f * 0.6) + 'px ' + R.FONTS.mono; ctx.fillStyle = css(th.fg, 0.6); ctx.fillText('SP  CH 03', W * 0.94, H * 0.93);
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
