/* Audio looks, round 7: games, players and watches.
 * dashrunner, hoopshot, turntable, wavetable, nowplaying, pocketplayer, pingpong, watchtrio, pocketband, patchbay. */
(function (R) {
  'use strict';
  const K = R.KIT, { U, TAU, clamp, lerp, css, mixC, WHITE, BLACK, hash, rr, band, stopAt, ground, soft, audio, bot } = K;
  const line = (c, x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
  const feat = (c) => (U.lum(c) > 0.45 ? mixC(c, BLACK, 0.86) : mixC(c, WHITE, 0.92));
  const blinkAt = (t, k) => { const p = (t + k * 1.7) % 3.3; return p < 0.16 ? Math.sin(p / 0.16 * Math.PI) : 0; };
  const MONO = 'ui-monospace, "Space Mono", Menlo, Consolas, monospace';
  const bassBurst = (F, span) => { let b = 0; F.eachEvent(F.t - span, F.t, (te, st, bd) => { if (bd === 0) b = Math.max(b, Math.exp(-(F.t - te) * (5 / span))); }); return b; };
  const hitAge = (F, b, span) => { let a = span; F.eachEvent(F.t - span, F.t, (te, st, bd) => { if (bd === b) a = Math.min(a, F.t - te); }); return a; };
  /* onsets thinned once over the whole song (so they never flicker as the window moves): {t, s, b} */
  const thinCache = new WeakMap();
  function thin(F, key, pred, gap) {
    let m = thinCache.get(F.events); if (!m) { m = {}; thinCache.set(F.events, m); }
    if (m[key]) return m[key];
    const ev = F.events, o = { t: [], s: [], b: [] }; let last = -9;
    for (let i = 0; i < ev.t.length; i++) { if (!pred(ev.b[i], ev.s[i]) || ev.t[i] - last < gap) continue; last = ev.t[i]; o.t.push(ev.t[i]); o.s.push(ev.s[i]); o.b.push(ev.b[i]); }
    return (m[key] = o);
  }
  function eachThin(L, t0, t1, fn) {
    let lo = 0, hi = L.t.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (L.t[mid] < t0) lo = mid + 1; else hi = mid; }
    for (let i = lo; i < L.t.length && L.t[i] <= t1; i++) fn(L.t[i], L.s[i], L.b[i], i);
  }
  const countThin = (L, t) => { let lo = 0, hi = L.t.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (L.t[mid] <= t) lo = mid + 1; else hi = mid; } return lo; };
  K.thin = thin; K.eachThin = eachThin; K.countThin = countThin;
  const dur = (F) => (F.chs && F.chs[0] && F.sr ? F.chs[0].length / F.sr : 180);
  const fmt = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const dots = () => (g, w, h, th) => { const st = Math.min(w, h) / 22; g.fillStyle = css(th.fg, th.L ? 0.12 : 0.09); for (let y = st / 2; y < h; y += st) for (let x = st / 2; x < w; x += st) { g.beginPath(); g.arc(x, y, Math.max(1, st * 0.055), 0, TAU); g.fill(); } };

  /* ------------------------------------------------------------ dash runner */
  audio('dashrunner', 'Dash Runner', {
    pal: 'sunset', bands: 20, desc: 'A pixel runner dashes across a desert: obstacles arrive on the drum hits (cacti for bass, small cacti for snare, birds for hats) and it jumps each one exactly on the beat',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'dsh'), gy = H * 0.72, spd = W * 0.4, rx = W * 0.2, u = Math.min(W, H) * 0.013, L = thin(F, 'dash', (b, s) => b === 0 || b === 1 || (b === 2 && s > 0.55), 0.5);
      ctx.fillStyle = css(th.fg, 0.12); for (let i = 0; i < 4; i++) { const x = (((i * 0.31 * W - t * spd * 0.15) % (W * 1.3)) + W * 1.3) % (W * 1.3) - W * 0.15, y = H * (0.18 + 0.1 * hash(i + 3)); rr(ctx, x, y, u * 14, u * 3.5, u * 1.7); ctx.fill(); rr(ctx, x + u * 3, y - u * 2, u * 8, u * 3.5, u * 1.7); ctx.fill(); }
      ctx.fillStyle = css(th.fg, 0.9); ctx.fillRect(0, gy, W, Math.max(2, u * 0.5));
      for (let i = 0; i < 46; i++) { const x = (((i * W * 0.071 - t * spd) % (W * 1.2)) + W * 1.2) % (W * 1.2) - W * 0.1; ctx.fillStyle = css(th.fg, 0.5); ctx.fillRect(x, gy + u * (1.8 + hash(i) * 4), u * (1.5 + hash(i + 9) * 4), Math.max(1.5, u * 0.45)); }
      let jump = 0;
      eachThin(L, t - 0.4, t + (W - rx) / spd + 0.1, (te, st, b) => {
        const x = rx + (te - t) * spd, uu = (t - (te - 0.3)) / 0.6; if (uu > 0 && uu < 1) jump = Math.max(jump, 4 * uu * (1 - uu));
        ctx.fillStyle = css(b === 2 ? th.a2 : th.fg, 0.95);
        if (b === 0) { ctx.fillRect(x - u, gy - u * 12, u * 2, u * 12); ctx.fillRect(x - u * 4, gy - u * 8, u * 3, u * 1.6); ctx.fillRect(x - u * 4, gy - u * 8, u * 1.6, u * 4); ctx.fillRect(x + u, gy - u * 6, u * 3, u * 1.6); ctx.fillRect(x + u * 2.4, gy - u * 9, u * 1.6, u * 4); }
        else if (b === 1) { for (const o of [-u * 2.4, u * 2]) { ctx.fillRect(x + o - u * 0.8, gy - u * 7, u * 1.6, u * 7); ctx.fillRect(x + o - u * 2.4, gy - u * 4.6, u * 1.6, u * 1.4); } }
        else { const fl = Math.sin(t * 16 + te * 7) > 0, by = gy - u * 15; ctx.fillRect(x - u * 2, by, u * 4, u * 1.6); ctx.fillRect(x - u * 4, by + u * 0.6, u * 2, u); ctx.fillRect(x - u, by + (fl ? -u * 2.6 : u * 1.4), u * 3, u * 1.2); }
      });
      const s = u * 12, ry = gy - s * 0.5 - u * 3.4 - jump * H * 0.2, onG = jump < 0.02, ph = t * 11;
      ctx.strokeStyle = css(th.fg, 1); ctx.lineWidth = Math.max(2, u * 1.1); ctx.lineCap = 'round';
      for (const d of [0, 1]) { const sw = onG ? Math.sin(ph + d * Math.PI) : 0.2 * (d ? -1 : 1); line(ctx, rx + (d ? 1 : -1) * s * 0.18, ry + s * 0.4, rx + (d ? 1 : -1) * s * 0.18 + sw * s * 0.3, ry + s * 0.4 + s * 0.38 - (onG && Math.cos(ph + d * Math.PI) > 0.4 ? u * 1.5 : 0)); }
      bot(ctx, rx, ry, s, { c: th.a1, mouth: [0.5, 0.8, 0.5], look: [1, 0], blink: blinkAt(t, 5), rot: jump * 0.12 });
      ctx.fillStyle = css(th.fg, 0.9); ctx.font = `bold ${Math.round(u * 3.2)}px ${MONO}`; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
      const sco = Math.floor(t * 12), hi = Math.floor(dur(F) * 12); ctx.fillText('HI ' + String(hi).padStart(5, '0') + '  ' + String(sco).padStart(5, '0'), W - u * 3, u * 3); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    },
  });

  /* ------------------------------------------------------------ hoop shot */
  audio('hoopshot', 'Hoop Shot', {
    pal: 'ember', bands: 20, desc: 'A shooter on a night court sinks a jump shot on every strong beat: the ball arcs into the hoop exactly on the hit, the net ripples and the scoreboard counts',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'hoo'), m = Math.min(W, H), fy = H * 0.82, px = W * 0.2, hx = W * 0.77, hy = H * 0.4, FL = 0.85, L = thin(F, 'hoop', (b, s) => b <= 1 && s > 0.3, 0.7), burst = bassBurst(F, 0.25);
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.9), 1); ctx.fillRect(0, fy, W, H - fy); ctx.strokeStyle = css(th.fg, 0.4); ctx.lineWidth = Math.max(2, 3 * sc); line(ctx, 0, fy, W, fy);
      ctx.beginPath(); ctx.ellipse(hx - m * 0.1, fy + (H - fy) * 0.5, m * 0.34, (H - fy) * 0.7, 0, Math.PI, TAU); ctx.stroke();
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.8), 1); for (let i = 0; i < 26; i++) { const x = W * (i + 0.5) / 26, y = H * 0.17 + hash(i) * m * 0.02 - (burst > 0.3 && i % 3 === 0 ? m * 0.03 * burst : 0); ctx.beginPath(); ctx.arc(x, y, m * 0.03, 0, TAU); ctx.fill(); rr(ctx, x - m * 0.035, y + m * 0.03, m * 0.07, m * 0.09, m * 0.02); ctx.fill(); }
      const n = countThin(L, t); ctx.fillStyle = css(th.fg, 0.85); rr(ctx, W / 2 - m * 0.2, H * 0.03, m * 0.4, m * 0.11, m * 0.02); ctx.fill(); ctx.fillStyle = css(th.bg, 1); ctx.font = `bold ${Math.round(m * 0.07)}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n * 2).padStart(3, '0'), W / 2, H * 0.03 + m * 0.055); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.2), 1); ctx.fillRect(hx + m * 0.05, hy - m * 0.17, m * 0.025, m * 0.3 + (fy - hy) * 0.55); rr(ctx, hx + m * 0.03, hy - m * 0.19, m * 0.07, m * 0.3, m * 0.01); ctx.fill();
      let wob = 0, raise = 0;
      eachThin(L, t - 0.7, t + FL + 0.35, (te) => { const tr = te - FL; if (t > te && t < te + 0.7) wob = Math.max(wob, Math.exp(-(t - te) * 5) * Math.sin((t - te) * 30)); const a = t < tr ? clamp(1 - (tr - t) / 0.3, 0, 1) : clamp(1 - (t - tr) / 0.35, 0, 1); raise = Math.max(raise, a); });
      const jh = Math.sin(clamp(raise, 0, 1) * Math.PI) * m * 0.03, bodyC = css(mixC(th.fg, th.bg, 0.12), 1), py = fy - jh;
      ctx.strokeStyle = bodyC; ctx.fillStyle = bodyC; ctx.lineCap = 'round'; ctx.lineWidth = m * 0.028;
      line(ctx, px - m * 0.025, py - m * 0.12, px - m * 0.04, py); line(ctx, px + m * 0.025, py - m * 0.12, px + m * 0.05, py - m * 0.01); line(ctx, px, py - m * 0.12, px, py - m * 0.24);
      const sy = py - m * 0.23, ang = lerp(1.9, -0.55, clamp(raise, 0, 1)); for (const d of [0, 0.35]) line(ctx, px, sy, px + Math.cos(ang - d * 0.3) * m * 0.12, sy + Math.sin(ang - d * 0.3) * m * 0.12 * 1.0);
      ctx.beginPath(); ctx.arc(px, py - m * 0.29, m * 0.04, 0, TAU); ctx.fill();
      const rim = css(th.a0, 1); ctx.strokeStyle = rim; ctx.lineWidth = Math.max(3, m * 0.01); line(ctx, hx - m * 0.1, hy, hx + m * 0.03, hy);
      ctx.strokeStyle = css(WHITE, 0.55); ctx.lineWidth = Math.max(1.2, 1.5 * sc); for (let k = 0; k <= 5; k++) { const x0 = hx - m * 0.1 + m * 0.13 * k / 5, x1 = hx - m * 0.07 + m * 0.07 * k / 5 + wob * m * 0.012; line(ctx, x0, hy, x1, hy + m * 0.1); } line(ctx, hx - m * 0.085 + wob * m * 0.012, hy + m * 0.05, hx - m * 0.015 + wob * m * 0.012, hy + m * 0.05);
      eachThin(L, t - 0.45, t + FL, (te, st) => {
        const u = (t - (te - FL)) / FL, x0 = px + m * 0.02, y0 = py - m * 0.36, xe = hx - m * 0.035, ye = hy - m * 0.002; let x, y;
        if (u <= 1) { x = lerp(x0, xe, u); y = lerp(y0, ye, u) - 4 * m * 0.22 * u * (1 - u) * (0.9 + 0.3 * st); } else { const d = t - te; if (d > 0.45) return; x = xe + wob * m * 0.004; y = ye + (d * d) * m * 2.2 + d * m * 0.12; }
        const r = m * 0.032; ctx.fillStyle = css(mixC(th.a1, th.bg, 0.05), 1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = css(mixC(th.a1, BLACK, 0.55), 1); ctx.lineWidth = Math.max(1.2, 1.6 * sc); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, r, 0.4, 2.8); ctx.stroke(); line(ctx, x - r, y, x + r, y);
      });
    },
  });

  /* ------------------------------------------------------------ turntable */
  audio('turntable', 'Turntable', {
    pal: 'mono', bands: 24, desc: 'A record spinning at 33 rpm on a deck: the grooves glow with the music, the tonearm slowly tracks inward as the song plays and the level meters bounce',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'tt'), m = Math.min(W, H), cx = W * 0.4, cy = H * 0.52, R = Math.min(W * 0.32, H * 0.4), rot = t * (33.3 / 60) * TAU, prog = clamp(t / dur(F), 0, 1), burst = bassBurst(F, 0.2);
      const plinth = mixC(th.fg, th.bg, th.L ? 0.82 : 0.78); ctx.fillStyle = css(plinth, 1); rr(ctx, W * 0.04, H * 0.06, W * 0.92, H * 0.88, m * 0.04); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.35); ctx.lineWidth = Math.max(2, 3 * sc); ctx.stroke();
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.5), 1); ctx.beginPath(); ctx.arc(cx, cy, R * 1.07, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.fillStyle = css(WHITE, 0.7); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * R * 1.035, Math.sin(a) * R * 1.035, Math.max(1, R * 0.008), 0, TAU); ctx.fill(); } ctx.restore();
      ctx.fillStyle = css(mixC(BLACK, th.a2, 0.08), 1); ctx.beginPath(); ctx.arc(cx, cy, R * 0.97, 0, TAU); ctx.fill();
      for (let k = 0; k < 22; k++) { const rr0 = R * (0.36 + 0.6 * k / 22), v = clamp(band(an, k / 22 * 0.9, k / 22 * 0.9 + 0.1) * 1.5, 0, 1); ctx.strokeStyle = v > 0.12 ? css(stopAt(th, k / 22), 0.25 + 0.6 * v) : css(WHITE, 0.07); ctx.lineWidth = Math.max(1, R * (0.006 + 0.014 * v)); ctx.beginPath(); ctx.arc(cx, cy, rr0, 0, TAU); ctx.stroke(); }
      ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = css(WHITE, 0.07); for (const a0 of [-0.9, Math.PI - 0.9]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * 0.97, a0, a0 + 0.35); ctx.closePath(); ctx.fill(); } ctx.restore();
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.fillStyle = css(th.a0, 1); ctx.beginPath(); ctx.arc(0, 0, R * 0.3, 0, TAU); ctx.fill(); ctx.fillStyle = css(feat(th.a0), 0.9); ctx.beginPath(); ctx.arc(0, 0, R * 0.2, -0.5, 0.6); ctx.arc(0, 0, R * 0.14, 0.6, -0.5, true); ctx.fill(); ctx.fillRect(-R * 0.2, -R * 0.015, R * 0.07, R * 0.03); ctx.fillStyle = css(th.bg, 1); ctx.beginPath(); ctx.arc(0, 0, R * 0.025, 0, TAU); ctx.fill(); ctx.restore();
      const pvx = cx + R * 1.12, pvy = cy - R * 0.78, rt = lerp(0.9, 0.42, prog) * R, ta = -0.35, tx = cx + Math.cos(ta) * rt, ty = cy + Math.sin(ta) * rt + burst * R * 0.004;
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.55), 1); ctx.beginPath(); ctx.arc(pvx, pvy, R * 0.13, 0, TAU); ctx.fill(); ctx.strokeStyle = css(mixC(WHITE, th.fg, 0.35), 1); ctx.lineCap = 'round'; ctx.lineWidth = Math.max(4, R * 0.04); line(ctx, pvx, pvy, tx + R * 0.1, ty - R * 0.2); line(ctx, tx + R * 0.1, ty - R * 0.2, tx, ty); ctx.fillStyle = css(th.a1, 1); ctx.save(); ctx.translate(tx, ty); ctx.rotate(0.7); rr(ctx, -R * 0.04, -R * 0.07, R * 0.09, R * 0.14, R * 0.015); ctx.fill(); ctx.restore();
      const mx = W * 0.8; for (const [i, c0] of [[0, 'bass'], [1, 'mid'], [2, 'high']].map((q, i) => [i, q[1]])) { const v = clamp((c0 === 'bass' ? an.bass : c0 === 'mid' ? an.mid : an.high) * 1.4, 0, 1), x = mx + i * m * 0.07; for (let s = 0; s < 12; s++) { const on = s < Math.round(v * 12); ctx.fillStyle = on ? css(s > 9 ? th.a0 : stopAt(th, s / 12), 1) : css(th.fg, 0.12); rr(ctx, x, H * 0.62 - s * m * 0.036, m * 0.045, m * 0.026, m * 0.006); ctx.fill(); } }
      ctx.strokeStyle = css(th.fg, 0.35); ctx.lineWidth = Math.max(2, 3 * sc); line(ctx, mx + m * 0.22, H * 0.18, mx + m * 0.22, H * 0.46); ctx.fillStyle = css(th.a1, 1); rr(ctx, mx + m * 0.19, H * 0.3 + Math.sin(t * 0.3) * m * 0.02, m * 0.06, m * 0.045, m * 0.01); ctx.fill();
      ctx.fillStyle = css(th.a0, 0.9); ctx.beginPath(); ctx.arc(mx + m * 0.04, H * 0.76, m * 0.02, 0, TAU); ctx.fill(); soft(ctx, mx + m * 0.04, H * 0.76, m * 0.07, th.a0, 0.35);
    },
  });

  /* ------------------------------------------------------------ wavetable */
  audio('wavetable', 'Wavetable', {
    pal: 'cyber', bands: 24, desc: 'A wavetable synth display: a stack of waveforms in perspective, each built from the live spectrum and morphing from slice to slice, with the front slice bright',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'wvt'), NS = 20, PART = 12, amp = []; for (let j = 0; j < PART; j++) amp.push(clamp(band(an, j / PART * 0.8, (j + 1) / PART * 0.8) * 1.5, 0.02, 1) / (1 + j * 0.25));
      const x0 = W * 0.12, x1 = W * 0.88, yTop = H * 0.2, yBot = H * 0.84, pts = 120;
      for (let k = 0; k < NS; k++) {
        const z = 1 - k / (NS - 1), p = k / (NS - 1), base = lerp(yTop, yBot, p * p * 0.35 + p * 0.65), sx = lerp(0.62, 1, p), xa = W / 2 - (W / 2 - x0) * sx, xb = W / 2 + (x1 - W / 2) * sx, hgt = lerp(H * 0.08, H * 0.2, p);
        ctx.beginPath();
        for (let i = 0; i <= pts; i++) { const u = i / pts, ph = u * TAU * 2; let v = 0; for (let j = 0; j < PART; j++) v += amp[j] * Math.sin(ph * (j + 1) + t * 0.6 * (j % 3 + 1) * 0.2 + k * 0.1) * (0.5 + 0.5 * Math.cos(k * 0.38 + j * 0.7 + t * 0.4)); v *= Math.sin(u * Math.PI) ** 0.6; const x = lerp(xa, xb, u), y = base - v * hgt * 0.6; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.lineTo(xb, base + H * 0.4); ctx.lineTo(xa, base + H * 0.4); ctx.closePath(); ctx.fillStyle = css(th.bg, 0.94); ctx.fill();
        ctx.strokeStyle = css(k === NS - 1 ? mixC(stopAt(th, 1), WHITE, 0.4) : stopAt(th, p), k === NS - 1 ? 1 : 0.35 + 0.5 * p); ctx.lineWidth = Math.max(1.2, (k === NS - 1 ? 3.2 : 1.6) * sc); ctx.lineJoin = 'round'; ctx.stroke();
      }
      ctx.fillStyle = css(th.fg, 0.7); ctx.font = `${Math.round(Math.min(W, H) * 0.03)}px ${MONO}`; ctx.fillText('WT POS ' + String(Math.round(((Math.sin(t * 0.2) + 1) / 2) * 255)).padStart(3, '0'), W * 0.12, H * 0.94);
      ctx.textAlign = 'right'; ctx.fillText('OSC 1 / 20 FRAMES', W * 0.88, H * 0.94); ctx.textAlign = 'left';
    },
  });

  /* ------------------------------------------------------------ now playing */
  audio('nowplaying', 'Now Playing', {
    pal: 'orchid', bands: 20, desc: 'A music-player screen: generated cover art that breathes with the bass, the song title and artist, a progress bar that really tracks the song, transport buttons and a little live equalizer',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'npl'), m = Math.min(W, H), cw = Math.min(W * 0.9, m * 0.62 * (W < H ? 1.5 : 1)), cx = W / 2, burst = bassBurst(F, 0.25), d = dur(F), prog = clamp(t / d, 0, 1);
      const art = Math.min(cw, H * 0.5), ax = cx - art / 2, ay = H * 0.08 + (cw > art ? 0 : 0), g = ctx.createLinearGradient(ax, ay, ax + art, ay + art); g.addColorStop(0, css(stopAt(th, 0.05), 1)); g.addColorStop(1, css(stopAt(th, 0.85), 1));
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 24 * sc; ctx.shadowOffsetY = 8 * sc; ctx.fillStyle = g; rr(ctx, ax, ay, art, art, art * 0.04); ctx.fill(); ctx.restore();
      ctx.save(); ctx.beginPath(); rr(ctx, ax, ay, art, art, art * 0.04); ctx.clip();
      for (let k = 0; k < 5; k++) { ctx.fillStyle = css(mixC(stopAt(th, (k * 0.23 + 0.1) % 1), WHITE, 0.1), 0.35); ctx.beginPath(); ctx.arc(ax + art * (0.3 + 0.12 * k), ay + art * (0.7 - 0.08 * k), art * (0.1 + 0.07 * k) * (1 + 0.1 * burst * (k % 2 ? 1 : -1)), 0, TAU); ctx.fill(); }
      ctx.fillStyle = css(WHITE, 0.9); for (let i = 0; i < 9; i++) { const v = clamp(band(an, i / 9 * 0.9, i / 9 * 0.9 + 0.1) * 1.5, 0.04, 1); rr(ctx, ax + art * (0.08 + i * 0.095), ay + art * 0.92 - v * art * 0.3, art * 0.06, v * art * 0.3, art * 0.03); ctx.fill(); }
      ctx.restore();
      const ty = ay + art + H * 0.07, title = (F.S.title || '').trim() || 'Untitled', artist = (F.S.artist || '').trim() || 'Unknown artist', tw = cw;
      let fs = Math.round(m * 0.052); ctx.font = `bold ${fs}px ${MONO}`; while (ctx.measureText(title).width > tw * 0.85 && fs > 10) { fs -= 1; ctx.font = `bold ${fs}px ${MONO}`; }
      ctx.fillStyle = css(th.fg, 1); ctx.textAlign = 'left'; ctx.fillText(title, cx - cw / 2, ty); ctx.font = `${Math.round(m * 0.03)}px ${MONO}`; ctx.fillStyle = css(th.fg, 0.6); ctx.fillText(artist, cx - cw / 2, ty + m * 0.048);
      ctx.fillStyle = css(th.a0, 0.95 - 0.3 * (1 - burst)); const hx = cx + cw / 2 - m * 0.04, hy = ty - m * 0.02; ctx.beginPath(); ctx.moveTo(hx, hy + m * 0.02); ctx.bezierCurveTo(hx - m * 0.05, hy - m * 0.01, hx - m * 0.02, hy - m * 0.05, hx, hy - m * 0.02); ctx.bezierCurveTo(hx + m * 0.02, hy - m * 0.05, hx + m * 0.05, hy - m * 0.01, hx, hy + m * 0.02); ctx.fill();
      const by = ty + m * 0.11, bx0 = cx - cw / 2, bw = cw; ctx.fillStyle = css(th.fg, 0.2); rr(ctx, bx0, by, bw, m * 0.012, m * 0.006); ctx.fill(); ctx.fillStyle = css(th.fg, 0.95); rr(ctx, bx0, by, Math.max(m * 0.012, bw * prog), m * 0.012, m * 0.006); ctx.fill(); ctx.beginPath(); ctx.arc(bx0 + bw * prog, by + m * 0.006, m * 0.016, 0, TAU); ctx.fill();
      ctx.font = `${Math.round(m * 0.024)}px ${MONO}`; ctx.fillStyle = css(th.fg, 0.6); ctx.fillText(fmt(t), bx0, by + m * 0.05); ctx.textAlign = 'right'; ctx.fillText('-' + fmt(Math.max(0, d - t)), bx0 + bw, by + m * 0.05); ctx.textAlign = 'left';
      const cy = by + m * 0.14; ctx.fillStyle = css(th.fg, 0.9); const sz = m * 0.03;
      for (const s of [-1, 1]) { const x = cx + s * m * 0.14; ctx.beginPath(); ctx.moveTo(x + s * sz * 0.8, cy - sz); ctx.lineTo(x + s * sz * 0.8, cy + sz); ctx.lineTo(x - s * sz * 0.5, cy); ctx.fill(); ctx.fillRect(x - s * sz * 0.5 - (s > 0 ? -sz * 0.2 : sz * 0.2 + sz * 0.3), cy - sz, sz * 0.3, sz * 2); }
      ctx.fillStyle = css(th.fg, 1); ctx.beginPath(); ctx.arc(cx, cy, m * 0.055, 0, TAU); ctx.fill(); ctx.fillStyle = css(th.bg, 1); ctx.fillRect(cx - sz * 0.5, cy - sz * 0.8, sz * 0.4, sz * 1.6); ctx.fillRect(cx + sz * 0.1, cy - sz * 0.8, sz * 0.4, sz * 1.6);
    },
  });

  /* ------------------------------------------------------------ pocket player */
  audio('pocketplayer', 'Pocket Player', {
    pal: 'candy', bands: 16, desc: 'A little handheld music player: a chunky LCD with a segmented spectrum, a scrolling title, and a four-way pad whose buttons press down on the bass, snare and hats',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'pkp', dots()), m = Math.min(W, H), dw = Math.min(W * 0.62, H * 0.6), dh = Math.min(H * 0.92, dw * 1.65), dx = W / 2 - dw / 2, dy = H / 2 - dh / 2, body = th.a1;
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 20 * sc; ctx.shadowOffsetY = 8 * sc; ctx.fillStyle = css(body, 1); rr(ctx, dx, dy, dw, dh, dw * 0.12); ctx.fill(); ctx.restore();
      ctx.fillStyle = css(mixC(body, WHITE, 0.2), 0.5); rr(ctx, dx + dw * 0.04, dy + dw * 0.04, dw * 0.92, dh * 0.04, dw * 0.02); ctx.fill();
      const sx = dx + dw * 0.1, sy = dy + dh * 0.07, sw = dw * 0.8, sh = dh * 0.4, lcd = th.L ? mixC(th.a2, WHITE, 0.55) : mixC(th.a2, BLACK, 0.6), ink = th.L ? mixC(th.a2, BLACK, 0.8) : mixC(th.a2, WHITE, 0.8);
      ctx.fillStyle = css(mixC(body, BLACK, 0.5), 1); rr(ctx, sx - dw * 0.025, sy - dw * 0.025, sw + dw * 0.05, sh + dw * 0.05, dw * 0.04); ctx.fill(); ctx.fillStyle = css(lcd, 1); rr(ctx, sx, sy, sw, sh, dw * 0.02); ctx.fill();
      const nb = 14, cols = sw / nb, segs = 10, sh2 = sh * 0.62 / segs; for (let i = 0; i < nb; i++) { const v = clamp(band(an, i / nb * 0.9, i / nb * 0.9 + 0.08) * 1.6, 0, 1), lit = Math.round(v * segs); for (let s = 0; s < segs; s++) { ctx.fillStyle = css(ink, s < lit ? 0.95 : 0.1); ctx.fillRect(sx + i * cols + cols * 0.12, sy + sh * 0.9 - (s + 1) * sh2, cols * 0.76, sh2 * 0.8); } }
      ctx.font = `bold ${Math.round(sh * 0.1)}px ${MONO}`; ctx.fillStyle = css(ink, 1); ctx.textBaseline = 'top'; const ttl = ((F.S.title || '').trim() || 'TonePuppet') + '   ', tw = ctx.measureText(ttl).width; ctx.save(); ctx.beginPath(); ctx.rect(sx + 4, sy, sw - 8, sh * 0.2); ctx.clip(); const off = (t * sh * 0.3) % tw; for (let k = -1; k < 3; k++) ctx.fillText(ttl, sx + sw * 0.04 - off + k * tw, sy + sh * 0.06); ctx.restore(); ctx.textBaseline = 'alphabetic';
      const px = dx + dw / 2, py = dy + dh * 0.74, R0 = dw * 0.3, press = [hitAge(F, 0, 0.2), hitAge(F, 1, 0.2), hitAge(F, 2, 0.2)].map((a) => Math.exp(-a * 18));
      ctx.fillStyle = css(mixC(body, BLACK, 0.2), 1); ctx.beginPath(); ctx.arc(px, py, R0, 0, TAU); ctx.fill(); ctx.fillStyle = css(mixC(body, WHITE, 0.15), 1); ctx.beginPath(); ctx.arc(px, py, R0 * 0.97, 0, TAU); ctx.fill();
      const dirs = [[0, -1, 1], [-1, 0, 0], [1, 0, 2], [0, 1, 1]]; for (const [ux, uy, bi] of dirs) { const p = press[bi], x = px + ux * R0 * 0.62, y = py + uy * R0 * 0.62 + p * dw * 0.01; ctx.fillStyle = css(mixC(th.a0, BLACK, 0.1 + 0.3 * p), 1); ctx.beginPath(); ctx.arc(x, y, R0 * 0.26, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.85); ctx.beginPath(); ctx.moveTo(x + ux * R0 * 0.1 - (ux ? 0 : R0 * 0.09), y + uy * R0 * 0.1 + (ux ? R0 * 0.09 : 0) - (uy ? 0 : 0)); ctx.lineTo(x + ux * R0 * 0.1 + (ux ? 0 : R0 * 0.09), y + uy * R0 * 0.1 - (ux ? R0 * 0.09 : 0)); ctx.lineTo(x - ux * R0 * 0.08, y - uy * R0 * 0.08); ctx.fill(); }
      const c = press[0]; ctx.fillStyle = css(th.a2, 1); ctx.beginPath(); ctx.arc(px, py + c * dw * 0.008, R0 * 0.3, 0, TAU); ctx.fill(); soft(ctx, px, py, R0 * 0.8, th.a2, 0.4 * c);
    },
  });

  /* ------------------------------------------------------------ ping pong */
  audio('pingpong', 'Ping Pong', {
    pal: 'candy', bands: 20, desc: 'A table-tennis rally in time with the music: every strong hit sends the ball across the net, the paddles swing to meet it, and the faster the beat the faster the rally',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'png', dots()), m = Math.min(W, H), ty = H * 0.68, L = thin(F, 'pp', (b, s) => b <= 1 && s > 0.25, 0.18), n = countThin(L, t);
      ctx.fillStyle = css(mixC(th.a2, th.bg, 0.2), 1); rr(ctx, W * 0.06, ty, W * 0.88, m * 0.05, m * 0.01); ctx.fill(); ctx.fillStyle = css(mixC(th.a2, BLACK, 0.4), 1); ctx.fillRect(W * 0.12, ty + m * 0.05, m * 0.03, H * 0.2); ctx.fillRect(W * 0.88 - m * 0.03, ty + m * 0.05, m * 0.03, H * 0.2);
      ctx.fillStyle = css(th.fg, 0.9); ctx.fillRect(W / 2 - m * 0.004, ty - m * 0.1, m * 0.008, m * 0.1); ctx.fillStyle = css(WHITE, 0.4); ctx.fillRect(W / 2 - m * 0.1 * 0.02, ty - m * 0.1, m * 0.002 + 2, m * 0.1); ctx.fillStyle = css(th.fg, 0.35); ctx.fillRect(W / 2 - m * 0.012, ty - m * 0.1, m * 0.024, m * 0.1);
      const xl = W * 0.14, xr = W * 0.86; let bx = W / 2, by = ty - m * 0.25, i1 = n; const te1 = i1 < L.t.length ? L.t[i1] : null, te0 = i1 > 0 ? L.t[i1 - 1] : null;
      let leg = 0.4; if (te1 !== null && te0 !== null) leg = clamp(te1 - te0, 0.18, 0.9); const dirRight = (i1 % 2) === 0; // ball is travelling away from the side it was last hit from
      let u = te0 !== null ? clamp((t - te0) / leg, 0, 1) : 0.5; if (te1 === null) u = 1;
      const x0 = dirRight ? xl : xr, x1 = dirRight ? xr : xl; bx = lerp(x0, x1, u); const arc = 4 * u * (1 - u), bounce = Math.abs(Math.sin(u * Math.PI * 2)); by = ty - m * 0.02 - m * (0.05 + 0.12 * clamp(leg, 0, 0.6)) * (1 - Math.abs(1 - 2 * ((u * 2) % 1))) * (1 - 0.0 * arc) - m * 0.04 * arc;
      for (let k = 1; k <= 5; k++) { const uk = u - k * 0.04; if (uk < 0) break; const bk = lerp(x0, x1, uk); ctx.fillStyle = css(th.a0, 0.18 - k * 0.03); ctx.beginPath(); ctx.arc(bk, ty - m * 0.02 - m * (0.05 + 0.12 * clamp(leg, 0, 0.6)) * (1 - Math.abs(1 - 2 * ((uk * 2) % 1))) - m * 0.04 * 4 * uk * (1 - uk), m * 0.016, 0, TAU); ctx.fill(); }
      for (const [side, px] of [[0, xl - m * 0.05], [1, xr + m * 0.05]]) { const near = (dirRight ? side === 1 : side === 0) ? 1 - u : u, swing = clamp((near - 0.78) * 4.5, 0, 1) * (side ? -1 : 1), py = lerp(ty - m * 0.14, by, 0.6); ctx.save(); ctx.translate(px, py); ctx.rotate(swing * 0.9); ctx.fillStyle = css(mixC(th.fg, th.bg, 0.3), 1); rr(ctx, -m * 0.008, 0, m * 0.016, m * 0.1, m * 0.006); ctx.fill(); ctx.fillStyle = css(side ? th.a0 : th.a1, 1); ctx.beginPath(); ctx.ellipse(0, -m * 0.03, m * 0.05, m * 0.06, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = css(mixC(th.fg, th.bg, 0.2), 1); ctx.lineWidth = Math.max(1.5, 2 * sc); ctx.stroke(); ctx.restore(); }
      ctx.fillStyle = css(WHITE, 1); ctx.beginPath(); ctx.arc(bx, by, m * 0.02, 0, TAU); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.5); ctx.lineWidth = Math.max(1, 1.5 * sc); ctx.stroke();
      ctx.fillStyle = css(th.fg, 0.85); ctx.font = `bold ${Math.round(m * 0.08)}px ${MONO}`; ctx.textAlign = 'center'; ctx.fillText(String(Math.floor(n / 2)).padStart(2, '0') + ' : ' + String(Math.ceil(n / 2)).padStart(2, '0'), W / 2, H * 0.2); ctx.textAlign = 'left';
    },
  });

  /* ------------------------------------------------------------ watch trio */
  audio('watchtrio', 'Watch Trio', {
    pal: 'gold', bands: 24, desc: 'Three premium analog watch dials, one each for bass, snare and hi-hat: every hit ticks that dial\'s hand forward with a little spring, while the red second hands sweep',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'wat'), m = Math.min(W, H), R = Math.min(W * 0.128, H * 0.3), pos = [[0.2, 0.58], [0.5, 0.42], [0.8, 0.58]], names = ['BASS', 'SNARE', 'HAT'], step = [Math.PI / 6, Math.PI / 12, Math.PI / 18];
      for (let k = 0; k < 3; k++) {
        const cx = W * pos[k][0], cy = H * pos[k][1], dial = mixC(stopAt(th, 0.15 + 0.3 * k), th.bg, 0.55), n = (() => { let q = 0, last = -9; F.eachEvent(0, t, (te, st, b) => { if (b === k && st > 0.2 && te - last > 0.09) { q++; last = te; } }); return q; })();
        let lastT = -9, prevN = 0; { let q = 0, last = -9; F.eachEvent(0, t, (te, st, b) => { if (b === k && st > 0.2 && te - last > 0.09) { q++; last = te; lastT = te; } }); prevN = q; }
        const dt = t - lastT, spring = 1 - Math.exp(-dt * 16) * Math.cos(dt * 38), ang = (prevN - 1) * step[k] + step[k] * clamp(spring, -0.4, 1.4) - Math.PI / 2;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18 * sc; ctx.shadowOffsetY = 6 * sc; const bz = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R); bz.addColorStop(0, css(mixC(WHITE, th.a0, 0.45), 1)); bz.addColorStop(0.5, css(mixC(th.a0, BLACK, 0.35), 1)); bz.addColorStop(1, css(mixC(WHITE, th.a0, 0.55), 1)); ctx.fillStyle = bz; ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, TAU); ctx.fill(); ctx.restore();
        ctx.fillStyle = css(mixC(th.a0, BLACK, 0.55), 1); ctx.beginPath(); ctx.arc(cx, cy, R * 1.02, 0, TAU); ctx.fill();
        const sb = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R); sb.addColorStop(0, css(mixC(dial, WHITE, 0.3), 1)); sb.addColorStop(1, css(mixC(dial, BLACK, 0.45), 1)); ctx.fillStyle = sb; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
        ctx.save(); ctx.translate(cx, cy); ctx.strokeStyle = css(WHITE, 0.07); ctx.lineWidth = Math.max(1, sc); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; line(ctx, 0, 0, Math.cos(a) * R, Math.sin(a) * R); }
        for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, big = i % 5 === 0; ctx.strokeStyle = css(WHITE, big ? 0.9 : 0.4); ctx.lineWidth = Math.max(1, (big ? 2.6 : 1) * sc); line(ctx, Math.cos(a) * R * (big ? 0.82 : 0.9), Math.sin(a) * R * (big ? 0.82 : 0.9), Math.cos(a) * R * 0.96, Math.sin(a) * R * 0.96); }
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.fillStyle = css(mixC(WHITE, th.a1, 0.2), 1); ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72, R * 0.03, 0, TAU); ctx.fill(); }
        ctx.fillStyle = css(WHITE, 0.9); ctx.font = `bold ${Math.round(R * 0.16)}px ${MONO}`; ctx.textAlign = 'center'; ctx.fillText(names[k], 0, -R * 0.38); ctx.fillStyle = css(BLACK, 0.4); rr(ctx, R * 0.18, -R * 0.07, R * 0.42, R * 0.17, R * 0.03); ctx.fill(); ctx.fillStyle = css(WHITE, 0.95); ctx.font = `${Math.round(R * 0.13)}px ${MONO}`; ctx.fillText(String(n % 1000).padStart(3, '0'), R * 0.39, R * 0.06); ctx.textAlign = 'left';
        ctx.rotate(ang); ctx.fillStyle = css(WHITE, 1); ctx.beginPath(); ctx.moveTo(-R * 0.14, -R * 0.035); ctx.lineTo(R * 0.62, -R * 0.02); ctx.lineTo(R * 0.7, 0); ctx.lineTo(R * 0.62, R * 0.02); ctx.lineTo(-R * 0.14, R * 0.035); ctx.closePath(); ctx.fill(); ctx.fillStyle = css(th.a0, 0.9); ctx.fillRect(R * 0.15, -R * 0.012, R * 0.4, R * 0.024); ctx.rotate(-ang);
        ctx.rotate((t * (k === 0 ? 0.25 : k === 1 ? 0.5 : 1)) % 1 * TAU - Math.PI / 2); ctx.strokeStyle = css(th.a2, 1); ctx.lineWidth = Math.max(1.5, 2 * sc); line(ctx, -R * 0.2, 0, R * 0.86, 0); ctx.beginPath(); ctx.arc(R * 0.6, 0, R * 0.035, 0, TAU); ctx.fillStyle = css(th.a2, 1); ctx.fill();
        ctx.restore(); ctx.fillStyle = css(WHITE, 1); ctx.beginPath(); ctx.arc(cx, cy, R * 0.05, 0, TAU); ctx.fill(); ctx.fillStyle = css(th.a2, 1); ctx.beginPath(); ctx.arc(cx, cy, R * 0.022, 0, TAU); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip(); const gl = ctx.createLinearGradient(cx - R, cy - R, cx + R * 0.2, cy + R * 0.2); gl.addColorStop(0, 'rgba(255,255,255,0.22)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); ctx.fillStyle = gl; ctx.fillRect(cx - R, cy - R, R * 2, R * 2); ctx.restore();
      }
    },
  });

  /* ------------------------------------------------------------ pocket band */
  audio('pocketband', 'Pocket Band', {
    pal: 'candy', bands: 20, desc: 'A tiny four-piece robot band on a pocket stage: the drummer hits on the snare and hats, the bass player sways on the low end, the guitarist plays the highs and the singer follows the level',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'pbd', dots()), m = Math.min(W, H), sw = Math.min(W * 0.92, m * 1.7), sx = W / 2 - sw / 2, sy = H * 0.1, sh = H * 0.8, fy = sy + sh * 0.78, s = Math.min(sw * 0.14, sh * 0.26), burst = bassBurst(F, 0.2);
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.88), 1); rr(ctx, sx, sy, sw, sh, m * 0.05); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.4); ctx.lineWidth = Math.max(2, 3 * sc); ctx.stroke();
      ctx.save(); ctx.beginPath(); rr(ctx, sx, sy, sw, sh, m * 0.05); ctx.clip();
      for (const [lx, c] of [[0.2, th.a0], [0.5, th.a1], [0.8, th.a2]]) { const gx = sx + sw * lx, g = ctx.createLinearGradient(gx, sy, gx, fy); g.addColorStop(0, css(c, 0.4 + 0.25 * burst)); g.addColorStop(1, css(c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(gx - sw * 0.015, sy); ctx.lineTo(gx + sw * 0.015, sy); ctx.lineTo(gx + sw * 0.12 + (lx - 0.5) * sw * 0.1, fy); ctx.lineTo(gx - sw * 0.12 + (lx - 0.5) * sw * 0.1, fy); ctx.fill(); }
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.7), 1); ctx.fillRect(sx, fy, sw, sy + sh - fy);
      const a = [hitAge(F, 0, 0.3), hitAge(F, 1, 0.3), hitAge(F, 2, 0.3)].map((q) => Math.exp(-q * 14)), lv = clamp(band(an, 0, 1) * 1.8, 0, 1);
      const bx = [0.22, 0.4, 0.62, 0.8].map((q) => sx + sw * q), cols = [th.a0, th.a1, th.a2, mixC(th.a0, th.a2, 0.5)];
      // drummer (left): kit
      const dx = bx[0], dy = fy;
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.3), 1); ctx.beginPath(); ctx.ellipse(dx, dy - s * 0.2, s * (0.34 + 0.03 * a[0]), s * (0.34 + 0.03 * a[0]), 0, 0, TAU); ctx.fill(); ctx.fillStyle = css(cols[0], 1); ctx.beginPath(); ctx.arc(dx, dy - s * 0.2, s * 0.14, 0, TAU); ctx.fill();
      ctx.fillStyle = css(th.a1, 1); ctx.beginPath(); ctx.ellipse(dx + s * 0.55, dy - s * 0.4, s * 0.2, s * 0.07 + a[1] * s * 0.02, 0, 0, TAU); ctx.fill(); ctx.fillStyle = css(th.a2, 1); ctx.beginPath(); ctx.ellipse(dx - s * 0.6, dy - s * 0.85, s * 0.2, s * 0.045, 0.1, 0, TAU); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.7); ctx.lineWidth = Math.max(1.5, 2 * sc); line(ctx, dx - s * 0.6, dy - s * 0.85, dx - s * 0.6, dy);
      bot(ctx, dx, dy - s * 0.95 - a[1] * s * 0.04, s * 0.75, { c: cols[0], mouth: [0.3 + a[1] * 0.6, 0.5 + a[2] * 0.4, 0.3 + a[1] * 0.6], look: [0, 0.3], blink: blinkAt(t, 1) });
      ctx.strokeStyle = css(th.fg, 0.9); ctx.lineWidth = Math.max(2, s * 0.05); const hit1 = a[1], hit2 = a[2]; line(ctx, dx + s * 0.25, dy - s * 0.65, dx + s * 0.55, dy - s * (0.45 + hit1 * 0.15)); line(ctx, dx - s * 0.25, dy - s * 0.65, dx - s * 0.6, dy - s * (0.82 - hit2 * 0.1));
      // bassist, guitarist, singer
      const others = [[1, a[0], 0.2, 0], [2, lv, 0, 2], [3, a[2] * 0.6 + lv * 0.4, -0.2, 1]];
      for (const [i, act, tilt] of others) { const x = bx[i], sway = Math.sin(t * (i === 1 ? 2.2 : 3.1) + i) * 0.06 * (0.3 + act), hy = fy - s * 0.7 - act * s * 0.05; ctx.save(); ctx.translate(x, hy); ctx.rotate(sway); ctx.fillStyle = css(mixC(cols[i], BLACK, 0.35), 1); rr(ctx, -s * 0.2, s * 0.3, s * 0.4, s * 0.55, s * 0.08); ctx.fill(); if (i === 1 || i === 2) { ctx.strokeStyle = css(mixC(WHITE, th.a0, 0.2), 1); ctx.lineWidth = Math.max(2, s * 0.06); const ln = i === 1 ? s * 0.95 : s * 0.7; line(ctx, -s * 0.38, s * 0.55, s * 0.5, s * 0.5 - (i === 1 ? s * 0.18 : s * 0.1)); ctx.fillStyle = css(i === 1 ? th.a0 : th.a2, 1); ctx.beginPath(); ctx.ellipse(-s * 0.15, s * 0.58, s * 0.18, s * 0.12, 0.1, 0, TAU); ctx.fill(); const st = Math.sin(t * 30) * act; ctx.strokeStyle = css(th.fg, 0.8); line(ctx, -s * 0.05, s * (0.52 + 0.03 * st), s * 0.25, s * (0.48 - 0.03 * st)); }
        if (i === 3) { ctx.strokeStyle = css(th.fg, 0.9); ctx.lineWidth = Math.max(2, s * 0.05); line(ctx, s * 0.22, s * 0.35, s * 0.35, s * 0.1); ctx.fillStyle = css(th.fg, 1); ctx.beginPath(); ctx.arc(s * 0.38, s * 0.05, s * 0.06, 0, TAU); ctx.fill(); }
        bot(ctx, 0, 0, s * 0.8, { c: cols[i], mouth: i === 3 ? [lv, lv * 0.7 + 0.2, lv, lv * 0.5 + 0.2, lv] : [0.3 + act * 0.5, 0.6, 0.3 + act * 0.5], look: [tilt * 3, 0], blink: blinkAt(t, i * 2) }); ctx.restore(); }
      ctx.restore();
    },
  });

  /* ------------------------------------------------------------ patch bay */
  audio('patchbay', 'Patch Bay', {
    pal: 'toxic', bands: 24, desc: 'A modular-synth patch bay: coloured cables sag between jacks and swing with the sound, signal pulses run down them on every hit and the knobs and LEDs follow the bands',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'pat'), m = Math.min(W, H), panel = mixC(th.fg, th.bg, th.L ? 0.9 : 0.84), px = W * 0.05, py = H * 0.07, pw = W * 0.9, ph = H * 0.86;
      ctx.fillStyle = css(panel, 1); rr(ctx, px, py, pw, ph, m * 0.03); ctx.fill(); ctx.strokeStyle = css(th.fg, 0.35); ctx.lineWidth = Math.max(2, 3 * sc); ctx.stroke();
      for (const [x, y] of [[px + m * 0.03, py + m * 0.03], [px + pw - m * 0.03, py + m * 0.03], [px + m * 0.03, py + ph - m * 0.03], [px + pw - m * 0.03, py + ph - m * 0.03]]) { ctx.fillStyle = css(th.fg, 0.3); ctx.beginPath(); ctx.arc(x, y, m * 0.01, 0, TAU); ctx.fill(); }
      const cols = 8, jr = m * 0.026, jx = (i) => px + pw * (0.1 + 0.8 * (i % cols) / (cols - 1)), top = (i) => py + ph * (i < cols ? 0.18 : 0.5), bot_ = (i) => py + ph * 0.84;
      const knobs = 6; for (let k = 0; k < knobs; k++) { const v = clamp(band(an, k / knobs, (k + 1) / knobs) * 1.5, 0, 1), x = px + pw * (0.12 + 0.76 * k / (knobs - 1)), y = py + ph * 0.1, r = m * 0.035; ctx.fillStyle = css(mixC(panel, BLACK, 0.3), 1); ctx.beginPath(); ctx.arc(x, y, r * 1.2, 0, TAU); ctx.fill(); ctx.fillStyle = css(mixC(panel, WHITE, 0.25), 1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); const a = -2.3 + v * 4.6 - Math.PI / 2 + Math.PI / 2; ctx.strokeStyle = css(stopAt(th, k / knobs), 1); ctx.lineWidth = Math.max(2, 3 * sc); ctx.lineCap = 'round'; line(ctx, x, y, x + Math.cos(a - Math.PI / 2) * r * 0.85, y + Math.sin(a - Math.PI / 2) * r * 0.85); ctx.fillStyle = css(stopAt(th, k / knobs), 0.3 + 0.7 * v); ctx.beginPath(); ctx.arc(x, y - r * 1.6, m * 0.008, 0, TAU); ctx.fill(); }
      const jacks = []; for (let i = 0; i < 16; i++) { const x = jx(i), y = i < 8 ? py + ph * 0.34 : py + ph * 0.7; jacks.push([x, y]); }
      for (const [x, y] of jacks) { ctx.fillStyle = css(mixC(panel, BLACK, 0.5), 1); ctx.beginPath(); ctx.arc(x, y, jr * 1.3, 0, TAU); ctx.fill(); ctx.fillStyle = css(BLACK, 0.9); ctx.beginPath(); ctx.arc(x, y, jr * 0.7, 0, TAU); ctx.fill(); }
      const pairs = [[0, 9], [1, 12], [2, 8], [3, 14], [4, 10], [5, 15], [6, 11], [7, 13]];
      pairs.forEach(([a, b], k) => { const [x0, y0] = jacks[a], [x1, y1] = jacks[b], v = clamp(band(an, k / 8, (k + 1) / 8) * 1.5, 0, 1), c = stopAt(th, k / 7), sag = m * (0.1 + 0.05 * v) + Math.sin(t * 2.2 + k) * m * 0.01 * (0.4 + v), mx = (x0 + x1) / 2 + Math.sin(t * 1.3 + k * 1.7) * m * 0.015 * (0.3 + v), my = Math.max(y0, y1) + sag;
        ctx.strokeStyle = css(mixC(c, BLACK, 0.4), 1); ctx.lineWidth = Math.max(5, m * 0.014); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke(); ctx.strokeStyle = css(c, 1); ctx.lineWidth = Math.max(3, m * 0.009); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
        for (const [x, y] of [[x0, y0], [x1, y1]]) { ctx.fillStyle = css(mixC(c, WHITE, 0.2), 1); ctx.beginPath(); ctx.arc(x, y, jr * 1.05, 0, TAU); ctx.fill(); ctx.fillStyle = css(mixC(c, BLACK, 0.6), 1); ctx.beginPath(); ctx.arc(x, y, jr * 0.5, 0, TAU); ctx.fill(); }
        const bk = k % 3, age = hitAge(F, bk, 0.55), pu = clamp(age / 0.55, 0, 1); if (age < 0.55) { const q = pu, x = (1 - q) * (1 - q) * x0 + 2 * (1 - q) * q * mx + q * q * x1, y = (1 - q) * (1 - q) * y0 + 2 * (1 - q) * q * my + q * q * y1; soft(ctx, x, y, m * 0.05, c, 0.6 * (1 - q)); ctx.fillStyle = css(WHITE, 1 - q); ctx.beginPath(); ctx.arc(x, y, m * 0.009, 0, TAU); ctx.fill(); } });
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
