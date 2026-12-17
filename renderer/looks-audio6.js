/* Audio looks, round 5: puppet show and toys.
 * marionette, handpuppets, shadowtheatre, papertheatre, audience, marblerun, newtonscradle, windup, jackbox, pinart, dominorun, litebrite, kaleido, spirograph. */
(function (R) {
  'use strict';
  const K = R.KIT, { TAU, clamp, lerp, css, mixC, WHITE, BLACK, hash, rr, lvl, band, thin, stopAt, ground, soft, audio } = K;
  const bassBurst = (F, span) => { let b = 0; F.eachEvent(F.t - span, F.t, (te, st, bd) => { if (bd === 0) b = Math.max(b, Math.exp(-(F.t - te) * (5 / span))); }); return b; };
  const line = (c, x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };

  /* ---------------------------------------------------------------- marionette */
  audio('marionette', 'Marionettes', {
    pal: 'sunset', bands: 20, desc: 'Five string puppets dance under their control bars: arms rise with their band and the legs kick on every bass hit',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'mari'), m = Math.min(W, H), N = 5, burst = bassBurst(F, 0.3), beat = t * (F.beat.bpm || 120) / 60;
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.88), 1); ctx.fillRect(0, H * 0.9, W, H * 0.1);
      ctx.lineCap = 'round';
      for (let p = 0; p < N; p++) {
        const x = W * (0.12 + 0.19 * p), v = clamp(band(an, p / N, (p + 1) / N) * 1.4, 0, 1), c = stopAt(th, p / (N - 1)), s = Math.min(W / 8, H / 6.4) * 0.68, hy = H * 0.3 - v * s * 0.5 + Math.sin(t * 2 + p) * s * 0.06;
        const bar = H * 0.08 + Math.sin(t * 1.3 + p * 1.7) * H * 0.01, tilt = (v - 0.4) * 0.25;
        ctx.strokeStyle = css(mixC(th.fg, th.bg, 0.2), 1); ctx.lineWidth = Math.max(3, s * 0.1);
        const bx0 = x - s * 0.9, bx1 = x + s * 0.9, by0 = bar - Math.sin(tilt) * s * 0.9, by1 = bar + Math.sin(tilt) * s * 0.9; line(ctx, bx0, by0, bx1, by1);
        const sh = [[x - s * 0.55, hy + s * 1.0], [x + s * 0.55, hy + s * 1.0]], hands = sh.map((q, i) => { const d = i ? 1 : -1, a = lerp(1.1, -0.7, v) + Math.sin(t * 3 + p + i) * 0.12; return [q[0] + d * Math.cos(a) * s * 1.15, q[1] + Math.sin(a) * s * 1.15]; });
        const hips = [[x - s * 0.25, hy + s * 2.2], [x + s * 0.25, hy + s * 2.2]], lift = [Math.sin(beat * Math.PI) > 0 ? burst : 0, Math.sin(beat * Math.PI) <= 0 ? burst : 0], feet = hips.map((q, i) => [q[0] + (i ? 1 : -1) * s * 0.2 + Math.sin(t * 2 + i * 2 + p) * s * 0.15, q[1] + s * (1.25 - 0.55 * lift[i])]);
        ctx.strokeStyle = css(th.fg, 0.45); ctx.lineWidth = Math.max(1, sc);
        for (const q of [[x, hy - s * 0.6, bx0 + (bx1 - bx0) * 0.5, (by0 + by1) / 2], [hands[0][0], hands[0][1], bx0, by0], [hands[1][0], hands[1][1], bx1, by1], [feet[0][0], feet[0][1] - s * 0.7, x - s * 0.2, bar], [feet[1][0], feet[1][1] - s * 0.7, x + s * 0.2, bar]]) line(ctx, q[0], q[1], q[2], q[3]);
        ctx.strokeStyle = css(mixC(c, th.fg, 0.35), 1); ctx.lineWidth = Math.max(4, s * 0.2);
        hands.forEach((hd, i) => line(ctx, sh[i][0], sh[i][1], hd[0], hd[1])); hips.forEach((hp, i) => line(ctx, hp[0], hp[1], feet[i][0], feet[i][1]));
        ctx.fillStyle = css(c, 1); rr(ctx, x - s * 0.55, hy + s * 0.8, s * 1.1, s * 1.5, s * 0.3); ctx.fill();
        ctx.fillStyle = css(mixC(th.bg, WHITE, 0.55), 1); ctx.beginPath(); ctx.arc(x, hy, s * 0.55, 0, TAU); ctx.fill();
        ctx.fillStyle = css(th.fg, 1); ctx.beginPath(); ctx.arc(x - s * 0.18, hy - s * 0.05, s * 0.06, 0, TAU); ctx.arc(x + s * 0.18, hy - s * 0.05, s * 0.06, 0, TAU); ctx.fill();
        ctx.strokeStyle = css(th.fg, 0.9); ctx.lineWidth = Math.max(2, s * 0.05); ctx.beginPath(); ctx.ellipse(x, hy + s * 0.18, s * 0.17, s * (0.03 + 0.12 * v), 0, 0, Math.PI); ctx.stroke();
        for (const hd of hands) { ctx.fillStyle = css(mixC(th.bg, WHITE, 0.55), 1); ctx.beginPath(); ctx.arc(hd[0], hd[1], s * 0.14, 0, TAU); ctx.fill(); }
      }
    },
  });

  /* ---------------------------------------------------------------- hand puppets */
  audio('handpuppets', 'Hand Puppets', {
    pal: 'candy', bands: 16, desc: 'Four puppets pop up behind the booth: they rise with their band, their mouths flap with the level and they duck on a bass hit',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'hand'), m = Math.min(W, H), N = 4, burst = bassBurst(F, 0.25), cy = H * 0.74;
      for (let i = 0; i < N; i++) {
        const x = W * (0.16 + 0.226 * i), v = clamp(band(an, i / N, (i + 1) / N) * 1.4, 0, 1), c = stopAt(th, i / (N - 1)), w = Math.min(W * 0.17, m * 0.22), up = (0.28 + 0.5 * v - 0.18 * burst) * H, top = cy - up, sw = Math.sin(t * 1.7 + i * 2) * 0.06 + (v - 0.4) * 0.1;
        ctx.save(); ctx.translate(x, cy); ctx.rotate(sw); ctx.translate(-x, -cy);
        ctx.fillStyle = css(c, 1); rr(ctx, x - w * 0.55, top + w * 0.3, w * 1.1, up + H * 0.1, w * 0.45); ctx.fill();
        ctx.beginPath(); ctx.arc(x, top + w * 0.55, w * 0.62, 0, TAU); ctx.fill();
        ctx.fillStyle = css(mixC(c, th.L ? BLACK : WHITE, 0.2), 1); ctx.beginPath(); ctx.arc(x - w * 0.75, top + w * 1.4 + Math.sin(t * 3 + i) * w * 0.1, w * 0.2, 0, TAU); ctx.arc(x + w * 0.75, top + w * 1.4 - Math.sin(t * 3 + i) * w * 0.1, w * 0.2, 0, TAU); ctx.fill();
        for (const d of [-1, 1]) { ctx.fillStyle = css(WHITE, 1); ctx.beginPath(); ctx.arc(x + d * w * 0.24, top + w * 0.35, w * 0.17, 0, TAU); ctx.fill(); ctx.fillStyle = css(th.fg, 1); ctx.beginPath(); ctx.arc(x + d * w * 0.24 + Math.sin(t + i) * w * 0.04, top + w * 0.37, w * 0.07, 0, TAU); ctx.fill(); }
        ctx.fillStyle = css(mixC(th.fg, th.bg, 0.15), 1); ctx.beginPath(); ctx.ellipse(x, top + w * 0.82, w * 0.27, w * (0.05 + 0.2 * v), 0, 0, TAU); ctx.fill();
        ctx.fillStyle = css(mixC(c, BLACK, 0.0), 1); if (v > 0.3) { ctx.fillStyle = css(th.a2, 0.9); ctx.beginPath(); ctx.ellipse(x, top + w * (0.82 + 0.1 * v), w * 0.14, w * 0.07 * v, 0, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
      ctx.fillStyle = css(mixC(th.a1, th.bg, 0.35), 1); ctx.fillRect(0, cy, W, H - cy); ctx.fillStyle = css(th.fg, 0.55); ctx.fillRect(0, cy, W, m * 0.015);
      for (let k = 0; k < 14; k++) { ctx.fillStyle = css(th.fg, k % 2 ? 0.08 : 0.16); ctx.fillRect(k * W / 14, cy + m * 0.015, W / 14, H - cy); }
      for (let s = 0; s < 2; s++) { const x0 = s ? W * 0.9 : 0; for (let k = 0; k < 5; k++) { ctx.fillStyle = css(k % 2 ? th.a0 : th.a2, 0.9); ctx.fillRect(x0 + k * W * 0.02, 0, W * 0.02, H * 0.74); } }
      ctx.fillStyle = css(th.a1, 1); for (let k = 0; k < 16; k++) { ctx.beginPath(); ctx.arc(W * (k + 0.5) / 16, H * 0.02, W / 32, 0, Math.PI); ctx.fill(); }
    },
  });

  /* ---------------------------------------------------------------- shadow theatre */
  audio('shadowtheatre', 'Shadow Theatre', {
    pal: 'sepia', light: true, bands: 12, desc: 'A backlit paper screen with black cut-outs: trees sway, birds cross the sky on the beat and the sun swells with the bass',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'shad'), m = Math.min(W, H), burst = bassBurst(F, 0.4), ink = mixC(th.fg, BLACK, 0.6), sx = W * 0.07, sy = H * 0.1, sw = W * 0.86, sh = H * 0.78;
      const glow = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, sw * 0.7); glow.addColorStop(0, css(mixC(th.a2, WHITE, 0.75), 1)); glow.addColorStop(1, css(mixC(th.bg, th.a1, 0.2), 1));
      ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip(); ctx.fillStyle = glow; ctx.fillRect(sx, sy, sw, sh);
      ctx.fillStyle = css(mixC(th.a2, WHITE, 0.3), 0.8); ctx.beginPath(); ctx.arc(sx + sw * 0.72, sy + sh * 0.3, m * (0.09 + 0.03 * an.bass + 0.03 * burst), 0, TAU); ctx.fill();
      ctx.fillStyle = css(ink, 1);
      for (let l = 0; l < 2; l++) { ctx.beginPath(); ctx.moveTo(sx, sy + sh); for (let x = 0; x <= sw; x += sw / 50) ctx.lineTo(sx + x, sy + sh * (0.78 - 0.1 * l) - Math.sin(x * 0.01 * (1 + l) + l * 3) * sh * 0.06 - Math.sin(x * 0.027 + l) * sh * 0.02); ctx.lineTo(sx + sw, sy + sh); ctx.fill(); }
      for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6, bx = sx + sw * (0.06 + 0.88 * u), by = sy + sh * 0.76, v = clamp(lvl(an, u) * 1.2, 0, 1), sway = Math.sin(t * 1.5 + i) * (0.03 + 0.12 * v), h = sh * (0.22 + 0.12 * hash(i * 3.3)); ctx.save(); ctx.translate(bx, by); ctx.rotate(sway); ctx.fillRect(-m * 0.006, -h, m * 0.012, h); for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(0, -h + k * h * 0.14, h * (0.3 - k * 0.06), h * 0.11, 0, 0, TAU); ctx.fill(); } ctx.restore(); }
      thin(F, t - 6, t, 0.2, 0.2, (te, st, b, i) => { const a = (t - te) / 6, x = sx + sw * (1.05 - a * 1.2), y = sy + sh * (0.15 + 0.3 * hash(i * 5.1)) + Math.sin(a * 20 + i) * sh * 0.02, w = m * 0.025 * (0.8 + hash(i)), f = Math.sin(t * 10 + i) * w * 0.6; ctx.beginPath(); ctx.moveTo(x - w, y - f); ctx.quadraticCurveTo(x - w * 0.4, y - w * 0.3, x, y); ctx.quadraticCurveTo(x + w * 0.4, y - w * 0.3, x + w, y - f); ctx.quadraticCurveTo(x + w * 0.3, y + w * 0.1, x, y + w * 0.1); ctx.quadraticCurveTo(x - w * 0.3, y + w * 0.1, x - w, y - f); ctx.fill(); });
      ctx.restore();
      ctx.strokeStyle = css(mixC(th.fg, th.bg, 0.3), 1); ctx.lineWidth = m * 0.025; ctx.strokeRect(sx - m * 0.0125, sy - m * 0.0125, sw + m * 0.025, sh + m * 0.025);
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.2), 1); ctx.fillRect(sx - m * 0.03, sy + sh + m * 0.02, sw + m * 0.06, m * 0.03);
    },
  });

  /* ---------------------------------------------------------------- paper theatre */
  audio('papertheatre', 'Paper Theatre', {
    pal: 'candy', light: true, bands: 10, desc: 'Cardboard scenery in a toy proscenium: scalloped waves slide up and down with the music and paper stars bob on strings',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'ptheat'), m = Math.min(W, H), ix = W * 0.08, iy = H * 0.12, iw = W * 0.84, ih = H * 0.76, L = 5;
      ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip(); ctx.fillStyle = css(mixC(th.bg, th.a2, 0.18), 1); ctx.fillRect(ix, iy, iw, ih);
      for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6, v = clamp(lvl(an, u) * 1.2, 0, 1), x = ix + iw * u, y = iy + ih * (0.16 + 0.14 * hash(i * 2.1)) + Math.sin(t * 1.6 + i) * ih * 0.03 - v * ih * 0.05, r = m * (0.03 + 0.012 * v); ctx.strokeStyle = css(th.fg, 0.5); ctx.lineWidth = 1.2; line(ctx, x, iy, x, y - r); ctx.fillStyle = css(th.a2, 1); ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - Math.PI / 2, rr2 = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } ctx.closePath(); ctx.fill(); }
      for (let l = 0; l < L; l++) {
        const k = l / (L - 1), v = clamp(band(an, l / L, (l + 1) / L) * 1.3, 0, 1), base = iy + ih * (0.42 + 0.11 * l) - v * ih * 0.07, col = mixC(stopAt(th, k), th.bg, 0.12 + 0.05 * (L - l) / L), sp = m * 0.07, off = (t * 8 * (l % 2 ? 1 : -1) * (0.4 + k)) % sp;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = -3; ctx.fillStyle = css(col, 1); ctx.beginPath(); ctx.moveTo(ix - sp, iy + ih + 4); for (let x = ix - sp * 2 + off; x < ix + iw + sp; x += sp) { ctx.lineTo(x, base + sp * 0.2); ctx.arc(x + sp / 2, base + sp * 0.2, sp / 2, Math.PI, 0); } ctx.lineTo(ix + iw + sp, iy + ih + 4); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      ctx.restore();
      ctx.fillStyle = css(mixC(th.a0, th.bg, 0.15), 1); ctx.fillRect(0, 0, W, iy); ctx.fillRect(0, iy + ih, W, H - iy - ih); ctx.fillRect(0, iy, ix, ih); ctx.fillRect(ix + iw, iy, W - ix - iw, ih);
      ctx.fillStyle = css(th.a1, 1); for (let k = 0; k < 18; k++) { ctx.beginPath(); ctx.arc(ix + iw * (k + 0.5) / 18, iy, iw / 36, 0, Math.PI); ctx.fill(); }
      ctx.strokeStyle = css(th.fg, 0.5); ctx.lineWidth = 2; ctx.strokeRect(ix, iy, iw, ih);
    },
  });

  /* ---------------------------------------------------------------- audience */
  audio('audience', 'The Audience', {
    pal: 'sunset', bands: 24, desc: 'The view from the stage: stage lights sweep over a crowd that bobs to the beat and throws its hands up on every kick',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'aud'), m = Math.min(W, H), burst = bassBurst(F, 0.3), beat = t * (F.beat.bpm || 120) / 60;
      ctx.globalCompositeOperation = th.L ? 'source-over' : 'lighter';
      for (let i = 0; i < 5; i++) { const v = clamp(lvl(an, i / 4) * 1.3, 0, 1), ax = W * (0.12 + 0.19 * i), a = Math.sin(t * 0.8 + i * 1.3) * 0.35, len = H * 0.8, g = ctx.createLinearGradient(ax, 0, ax + Math.sin(a) * len, len); g.addColorStop(0, css(stopAt(th, i / 4), (th.L ? 0.5 : 0.55) * (0.3 + 0.7 * v))); g.addColorStop(1, css(stopAt(th, i / 4), 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(ax - 4, 0); ctx.lineTo(ax + 4, 0); ctx.lineTo(ax + Math.sin(a) * len + m * 0.16, len); ctx.lineTo(ax + Math.sin(a) * len - m * 0.16, len); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
      const rows = 3, sil = mixC(th.bg, BLACK, 0.85); soft(ctx, W / 2, H * 0.78, W * 0.7, th.a1, th.L ? 0.5 : 0.45);
      for (let r = 0; r < rows; r++) {
        const k = r / (rows - 1), hr = m * (0.045 + 0.03 * k), by = H * (0.72 + 0.14 * k), n = Math.ceil(W / (hr * 2.1)) + 1;
        for (let i = 0; i < n; i++) {
          const x = (i + (r % 2) * 0.5) * hr * 2.1 + hr * 0.2, h1 = hash(i * 3.7 + r * 9.1), bob = Math.sin(beat * Math.PI + h1 * 6) * hr * 0.25 * (0.4 + an.bass), y = by + bob, cheer = burst * (h1 > 0.35 ? 1 : 0), shade = mixC(sil, th.a1, 0.0 + 0.06 * (rows - 1 - r));
          ctx.fillStyle = css(shade, 1); ctx.beginPath(); ctx.arc(x, y - hr * 1.4, hr, 0, TAU); ctx.fill(); rr(ctx, x - hr * 1.2, y - hr * 0.5, hr * 2.4, hr * 3, hr * 0.8); ctx.fill();
          if (cheer > 0.05) { ctx.strokeStyle = css(shade, 1); ctx.lineWidth = hr * 0.45; ctx.lineCap = 'round'; for (const d of [-1, 1]) line(ctx, x + d * hr * 1.0, y, x + d * hr * (1.1 + 0.4 * cheer), y - hr * (1.4 + 2.4 * cheer)); }
        }
      }
    },
  });

  /* ---------------------------------------------------------------- marble run */
  audio('marblerun', 'Marble Run', {
    pal: 'cyber', bands: 12, desc: 'Marbles are released on the beat and tumble down a zig-zag track, lighting each ramp as they pass and ringing the chimes at the bottom',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'marb'), m = Math.min(W, H), rs = 6, x0 = W * 0.14, x1 = W * 0.86, y0 = H * 0.14, y1 = H * 0.7, pts = [];
      for (let i = 0; i <= rs; i++) pts.push([i % 2 ? x1 : x0, lerp(y0, y1, i / rs) + (i % 2 ? m * 0.03 : -m * 0.02)]);
      const seg = []; let tot = 0; for (let i = 0; i < rs; i++) { const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(d); tot += d; }
      const at = (u) => { let d = u * tot; for (let i = 0; i < rs; i++) { if (d <= seg[i] || i === rs - 1) { const f = clamp(d / seg[i], 0, 1); return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f), i]; } d -= seg[i]; } return [pts[rs][0], pts[rs][1], rs - 1]; };
      const lit = new Float32Array(rs), r = m * 0.016, dur = 3.4, marbles = [];
      thin(F, t - dur, t, 0.75, 0.08, (te, st, b, i) => { const u = (t - te) / dur, e = u * u * 0.5 + u * 0.5, p = at(e); marbles.push([p, i, u]); lit[p[2]] = Math.max(lit[p[2]], 1); });
      for (let i = 0; i < rs; i++) { ctx.strokeStyle = css(lit[i] ? th.a0 : th.fg, lit[i] ? 0.95 : 0.35); ctx.lineWidth = Math.max(4, m * 0.012); ctx.lineCap = 'round'; line(ctx, pts[i][0], pts[i][1] + r, pts[i + 1][0], pts[i + 1][1] + r); }
      for (const [p, i, u] of marbles) { const c = stopAt(th, hash(i * 1.3)); soft(ctx, p[0], p[1], r * 3, c, 0.45); ctx.fillStyle = css(mixC(c, WHITE, 0.15), 1); ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.6); ctx.beginPath(); ctx.arc(p[0] - r * 0.3, p[1] - r * 0.3, r * 0.3, 0, TAU); ctx.fill(); }
      const nb = 8, by = H * 0.84, bw = (x1 - x0) / nb;
      for (let i = 0; i < nb; i++) { const v = clamp(lvl(an, i / (nb - 1)) * 1.2, 0, 1); ctx.fillStyle = css(stopAt(th, i / (nb - 1)), 0.35 + 0.65 * v); rr(ctx, x0 + i * bw + 4, by - v * H * 0.05, bw - 8, H * 0.06 + v * H * 0.05, 5); ctx.fill(); }
    },
  });

  /* ---------------------------------------------------------------- newton's cradle */
  audio('newtonscradle', "Newton's Cradle", {
    pal: 'tide', bands: 5, desc: 'Five steel balls on the beat: the outer balls swing out and back in time with the tempo and the harder the music, the wider the swing',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'cradle'), m = Math.min(W, H), bpm = F.beat.bpm || 120, ph = t * bpm / 60 * Math.PI, A = 0.35 + 0.35 * clamp(an.bass * 1.2 + an.mid * 0.5, 0, 1), top = H * 0.2, L = H * 0.42, r = m * 0.06, cx = W / 2;
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.4), 1); rr(ctx, cx - r * 6.5, top - m * 0.03, r * 13, m * 0.03, 6); ctx.fill(); ctx.fillRect(cx - r * 6.5, top - m * 0.03, m * 0.012, H * 0.65 - top + m * 0.03); ctx.fillRect(cx + r * 6.5 - m * 0.012, top - m * 0.03, m * 0.012, H * 0.65 - top + m * 0.03); ctx.fillRect(cx - r * 6.8, H * 0.65, r * 13.6, m * 0.025);
      for (let i = 0; i < 5; i++) {
        const ang = i === 0 ? -A * Math.max(0, Math.sin(ph)) : i === 4 ? A * Math.max(0, -Math.sin(ph)) : 0, px = cx + (i - 2) * r * 2, bx = px + Math.sin(ang) * L, by = top + Math.cos(ang) * L, c = stopAt(th, i / 4);
        ctx.strokeStyle = css(th.fg, 0.6); ctx.lineWidth = Math.max(1.4, sc * 1.4); line(ctx, px - r * 0.5, top, bx, by); line(ctx, px + r * 0.5, top, bx, by);
        const g = ctx.createRadialGradient(bx - r * 0.35, by - r * 0.35, r * 0.1, bx, by, r); g.addColorStop(0, css(mixC(c, WHITE, 0.75), 1)); g.addColorStop(0.55, css(c, 1)); g.addColorStop(1, css(mixC(c, BLACK, 0.5), 1)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fill();
        if (Math.abs(ang) < 0.03 && (i === 1 || i === 3 || i === 2)) { const hit = Math.abs(Math.sin(ph)) < 0.12; if (hit) soft(ctx, bx, by, r * 2.4, c, 0.5); }
      }
      ctx.fillStyle = css(th.fg, 0.14); ctx.beginPath(); ctx.ellipse(cx, H * 0.65 - 2, r * 5, r * 0.4, 0, 0, TAU); ctx.fill();
    },
  });

  /* ---------------------------------------------------------------- wind-up parade */
  audio('windup', 'Wind-Up Parade', {
    pal: 'gold', light: true, bands: 9, desc: 'Three tin robots with turning keys march across the floor: the louder the music the faster they waddle, and the antennas flash on the kick',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'wind'), m = Math.min(W, H), burst = bassBurst(F, 0.3), floor = H * 0.8, spd = 0.04 + 0.08 * an.pulse, n = 3, s = Math.min(W / 6, H / 4.2);
      ctx.fillStyle = css(mixC(th.a1, th.bg, 0.55), 1); ctx.fillRect(0, floor, W, H - floor); ctx.fillStyle = css(th.fg, 0.3); ctx.fillRect(0, floor, W, 3);
      for (let i = 0; i < n; i++) {
        const v = clamp(band(an, i / n, (i + 1) / n) * 1.3, 0, 1), travel = ((t * W * spd * (0.8 + 0.2 * i) + i * W / n) % (W + s * 3)) - s * 1.5, step = Math.sin(t * (5 + 7 * v) + i * 2), bounce = Math.abs(step) * s * 0.07, c = stopAt(th, i / (n - 1)), x = travel, y = floor - s * 0.15 - bounce;
        ctx.save(); ctx.translate(x, y); ctx.rotate(step * 0.05);
        ctx.fillStyle = css(mixC(c, BLACK, 0.45), 1); for (const d of [-1, 1]) { rr(ctx, d * s * 0.18 - s * 0.08, -s * 0.55 + Math.max(0, d * step) * s * 0.06, s * 0.16, s * 0.5, 3); ctx.fill(); rr(ctx, d * s * 0.18 - s * 0.14, -s * 0.1, s * 0.28, s * 0.1, 3); ctx.fill(); }
        ctx.fillStyle = css(c, 1); rr(ctx, -s * 0.3, -s * 1.15, s * 0.6, s * 0.65, s * 0.1); ctx.fill();
        ctx.strokeStyle = css(mixC(c, BLACK, 0.4), 1); ctx.lineWidth = Math.max(3, s * 0.07); ctx.lineCap = 'round'; for (const d of [-1, 1]) line(ctx, d * s * 0.3, -s * 1.05, d * s * (0.45 + 0.05 * step * d), -s * (0.75 + 0.08 * step * d));
        ctx.fillStyle = css(mixC(c, WHITE, 0.25), 1); rr(ctx, -s * 0.24, -s * 1.5, s * 0.48, s * 0.34, s * 0.08); ctx.fill();
        ctx.fillStyle = css(th.fg, 1); ctx.fillRect(-s * 0.14, -s * 1.4, s * 0.08, s * 0.08); ctx.fillRect(s * 0.06, -s * 1.4, s * 0.08, s * 0.08); ctx.fillRect(-s * 0.1, -s * 1.27, s * 0.2, s * 0.03);
        ctx.strokeStyle = css(th.fg, 0.7); ctx.lineWidth = 2; line(ctx, 0, -s * 1.5, 0, -s * 1.68); ctx.fillStyle = css(burst > 0.3 ? th.a2 : mixC(th.a2, th.bg, 0.5), 1); ctx.beginPath(); ctx.arc(0, -s * 1.7, s * 0.05, 0, TAU); ctx.fill(); if (burst > 0.3) soft(ctx, 0, -s * 1.7, s * 0.3, th.a2, 0.6 * burst);
        ctx.save(); ctx.translate(-s * 0.3, -s * 0.85); ctx.rotate(t * 3 + i); ctx.fillStyle = css(th.a1, 1); ctx.fillRect(-s * 0.02, -s * 0.12, s * 0.04, s * 0.24); ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.05, 0, TAU); ctx.arc(0, s * 0.12, s * 0.05, 0, TAU); ctx.fill(); ctx.restore();
        ctx.restore();
      }
    },
  });

  /* ---------------------------------------------------------------- jack in the box */
  audio('jackbox', 'Jack-in-the-Box', {
    pal: 'candy', light: true, bands: 8, desc: 'A crank turns a striped box and the spring-necked jester shoots out on every bass hit, flinging confetti on the big ones',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'jack'), m = Math.min(W, H), burst = bassBurst(F, 0.45), cx = W / 2, by = H * 0.9, bw = m * 0.4, bh = m * 0.3, pop = Math.min(1, burst * 1.15), neck = pop * m * 0.32;
      thin(F, t - 1.6, t, 0.5, 0.05, (te, st, b, i) => { const u = (t - te) / 1.6; for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (hash(i * 7 + k) - 0.5) * 2.2, v = m * (0.5 + 0.8 * hash(i + k * 3)), x = cx + Math.cos(a) * v * u, y = by - bh - neck - m * 0.1 + Math.sin(a) * v * u + u * u * m * 0.7; ctx.save(); ctx.translate(x, y); ctx.rotate(u * 9 + k); ctx.fillStyle = css(stopAt(th, hash(i + k)), 1 - u); ctx.fillRect(-4, -2, 8, 4); ctx.restore(); } });
      const hy = by - bh - neck - m * 0.1;
      ctx.strokeStyle = css(th.fg, 0.7); ctx.lineWidth = Math.max(3, m * 0.01); ctx.beginPath(); const coils = 7; for (let k = 0; k <= coils * 2; k++) { const f = k / (coils * 2), y = lerp(by - bh, hy + m * 0.08, f), x = cx + (k % 2 ? 1 : -1) * m * 0.05; k ? ctx.lineTo(x, y) : ctx.moveTo(cx, y); } ctx.stroke();
      const hr = m * 0.1; ctx.fillStyle = css(mixC(th.bg, WHITE, 0.6), 1); ctx.beginPath(); ctx.arc(cx, hy, hr, 0, TAU); ctx.fill();
      ctx.fillStyle = css(th.a0, 1); ctx.beginPath(); ctx.moveTo(cx - hr, hy - hr * 0.3); ctx.lineTo(cx - hr * 1.3, hy - hr * 1.7); ctx.lineTo(cx - hr * 0.1, hy - hr * 0.9); ctx.lineTo(cx + hr * 0.1, hy - hr * 1.9); ctx.lineTo(cx + hr * 0.5, hy - hr * 0.9); ctx.lineTo(cx + hr * 1.3, hy - hr * 1.7); ctx.lineTo(cx + hr, hy - hr * 0.3); ctx.closePath(); ctx.fill();
      for (const d of [-1, 1]) { ctx.fillStyle = css(th.a2, 1); ctx.beginPath(); ctx.arc(cx + d * hr * 1.3, hy - hr * 1.7, hr * 0.18, 0, TAU); ctx.fill(); ctx.fillStyle = css(th.fg, 1); ctx.beginPath(); ctx.arc(cx + d * hr * 0.38, hy, hr * 0.12, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = css(th.fg, 0.9); ctx.lineWidth = Math.max(2, m * 0.006); ctx.beginPath(); ctx.arc(cx, hy + hr * 0.15, hr * 0.45, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.fillStyle = css(th.a1, 1); ctx.fillRect(cx - bw / 2, by - bh, bw, bh); for (let k = 0; k < 6; k++) { ctx.fillStyle = css(k % 2 ? th.a2 : th.a0, 1); ctx.fillRect(cx - bw / 2 + k * bw / 6, by - bh, bw / 6, bh); }
      ctx.save(); ctx.translate(cx - bw / 2, by - bh); ctx.rotate(-pop * 1.3); ctx.fillStyle = css(mixC(th.a1, BLACK, 0.2), 1); ctx.fillRect(0, -m * 0.025, bw * 0.22, m * 0.025); ctx.restore(); ctx.save(); ctx.translate(cx + bw / 2, by - bh); ctx.rotate(pop * 1.3); ctx.fillStyle = css(mixC(th.a1, BLACK, 0.2), 1); ctx.fillRect(-bw * 0.22, -m * 0.025, bw * 0.22, m * 0.025); ctx.restore();
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.2), 1); ctx.fillRect(cx - bw / 2 - 6, by - 6, bw + 12, 8);
      const kx = cx + bw / 2 + m * 0.07, ky = by - bh * 0.5, ca = t * 2.4; ctx.strokeStyle = css(th.fg, 0.8); ctx.lineWidth = m * 0.012; ctx.lineCap = 'round'; line(ctx, cx + bw / 2, ky, kx, ky); line(ctx, kx, ky, kx + Math.cos(ca) * m * 0.06, ky + Math.sin(ca) * m * 0.06); ctx.fillStyle = css(th.a0, 1); ctx.beginPath(); ctx.arc(kx + Math.cos(ca) * m * 0.06, ky + Math.sin(ca) * m * 0.06, m * 0.018, 0, TAU); ctx.fill();
    },
  });

  /* ---------------------------------------------------------------- pin art */
  audio('pinart', 'Pin Art', {
    pal: 'tide', bands: 48, desc: 'A pin-impression toy: hundreds of metal pins are pushed up into the shape of the spectrum, with a ripple travelling through them on every beat',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'pin'), cols = Math.max(24, Math.round(W / 26)), rows = Math.max(14, Math.round(H / 26)), x0 = W * 0.05, y0 = H * 0.12, gw = W * 0.9, gh = H * 0.8, cw = gw / cols, ch = gh / rows, burst = bassBurst(F, 0.5), r = Math.min(cw, ch) * 0.36;
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.82), 1); rr(ctx, x0 - 8, y0 - 8, gw + 16, gh + 16, 12); ctx.fill();
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1), v = clamp(lvl(an, u) * 1.15, 0, 1), fromBottom = 1 - j / (rows - 1), push = clamp((v - fromBottom) * 6, 0, 1), ripple = Math.max(0, Math.sin(Math.hypot(i - cols / 2, (j - rows / 2) * 1.6) * 0.5 - t * 6)) * burst * 0.5, hgt = clamp(push + ripple, 0, 1), x = x0 + (i + 0.5) * cw, y = y0 + (j + 0.5) * ch;
        const c = mixC(mixC(th.fg, th.bg, 0.45), stopAt(th, u), hgt);
        ctx.fillStyle = css(BLACK, 0.18); ctx.beginPath(); ctx.arc(x + hgt * r * 0.5, y + hgt * r * 0.7, r, 0, TAU); ctx.fill();
        ctx.fillStyle = css(c, 1); ctx.beginPath(); ctx.arc(x - hgt * r * 0.2, y - hgt * r * 0.3, r * (0.85 + 0.2 * hgt), 0, TAU); ctx.fill();
        ctx.fillStyle = css(WHITE, 0.2 + 0.4 * hgt); ctx.beginPath(); ctx.arc(x - hgt * r * 0.2 - r * 0.25, y - hgt * r * 0.3 - r * 0.25, r * 0.22, 0, TAU); ctx.fill();
      }
    },
  });

  /* ---------------------------------------------------------------- domino run */
  audio('dominorun', 'Domino Run', {
    pal: 'cyber', bands: 40, desc: 'A winding line of dominoes: a wave of toppling tiles runs along it at the track tempo and the pips glow with the spectrum under each tile',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'domr'), m = Math.min(W, H), N = 44, bpm = F.beat.bpm || 120, speed = bpm / 60 * 1.5, phase = (t * speed) % (N + 10), tw = m * 0.045, tl = m * 0.11;
      const pos = (i) => { const u = i / (N - 1); return [W * (0.06 + 0.88 * u), H * (0.58 + 0.2 * Math.sin(u * TAU * 1.5) * (0.5 + 0.5 * u)) - H * 0.14 * (1 - u) * 0 ]; };
      ctx.strokeStyle = css(th.fg, 0.12); ctx.lineWidth = m * 0.05; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < N; i++) { const p = pos(i); i ? ctx.lineTo(p[0], p[1] + 4) : ctx.moveTo(p[0], p[1] + 4); } ctx.stroke();
      for (let i = 0; i < N; i++) {
        const p = pos(i), q = pos(Math.min(N - 1, i + 1)), dir = Math.atan2(q[1] - p[1], q[0] - p[0]), d = phase - i; let fall = 0; if (d > 0 && d < 1) fall = d; else if (d >= 1 && d < 6) fall = 1; else if (d >= 6 && d < 8) fall = 1 - (d - 6) / 2; const a = fall * 1.35, v = clamp(lvl(an, i / (N - 1)) * 1.2, 0, 1), c = stopAt(th, i / (N - 1));
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(dir * 0.0); ctx.rotate(a * 0.0); ctx.translate(0, 0); ctx.rotate(0); ctx.save(); ctx.rotate(a); ctx.fillStyle = css(mixC(c, th.bg, 0.2 + 0.25 * (1 - v)), 1); rr(ctx, -tw / 2, -tl, tw, tl, tw * 0.2); ctx.fill(); ctx.strokeStyle = css(mixC(c, BLACK, 0.4), 1); ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = css(mixC(c, WHITE, 0.6), 0.4 + 0.6 * v); ctx.fillRect(-tw / 2 + 3, -tl * 0.52, tw - 6, 1.5); ctx.beginPath(); ctx.arc(0, -tl * 0.76, tw * 0.13, 0, TAU); ctx.arc(0, -tl * 0.28, tw * 0.13, 0, TAU); ctx.fill(); ctx.restore(); ctx.restore();
      }
    },
  });

  /* ---------------------------------------------------------------- Lite-Brite style peg board */
  audio('litebrite', 'Peg Board', {
    pal: 'neon', bands: 40, desc: 'A black peg board with glowing plastic pegs: the spectrum is picked out in colour, sparkles pop on the hits and the board hums warm under it',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'peg'), cols = Math.max(20, Math.round(W / 24)), rows = Math.max(12, Math.round(H / 24)), x0 = W * 0.06, y0 = H * 0.16, gw = W * 0.88, gh = H * 0.74, cw = gw / cols, ch = gh / rows, r = Math.min(cw, ch) * 0.34, burst = bassBurst(F, 0.25);
      ctx.fillStyle = css(mixC(th.bg, BLACK, th.L ? 0.85 : 0.3), 1); rr(ctx, x0 - 10, y0 - 10, gw + 20, gh + 20, 14); ctx.fill();
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1), v = clamp(lvl(an, u) * 1.15, 0, 1), lv = 1 - j / (rows - 1), on = lv < v, x = x0 + (i + 0.5) * cw + (j % 2) * cw * 0.0, y = y0 + (j + 0.5) * ch, c = stopAt(th, lv), spark = hash(i * 13.1 + j * 7.7 + Math.floor(t * 8)) > 1 - 0.03 - 0.1 * burst;
        if (on || spark) { soft(ctx, x, y, r * 3.2, c, 0.55); ctx.fillStyle = css(mixC(c, WHITE, spark ? 0.7 : 0.25), 1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = css(WHITE, 0.55); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.3, 0, TAU); ctx.fill(); }
        else { ctx.fillStyle = css(WHITE, 0.07); ctx.beginPath(); ctx.arc(x, y, r * 0.38, 0, TAU); ctx.fill(); }
      }
    },
  });

  /* ---------------------------------------------------------------- kaleidoscope */
  audio('kaleido', 'Kaleidoscope', {
    pal: 'candy', bands: 24, desc: 'Coloured glass shards mirrored into a turning mandala: the bands set how big each shard is and the bass makes the whole wheel pulse',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'kal'), m = Math.min(W, H), cx = W / 2, cy = H / 2, seg = 8, R0 = m * 0.46, burst = bassBurst(F, 0.35);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.08);
      ctx.beginPath(); ctx.arc(0, 0, R0 * (1 + 0.03 * burst), 0, TAU); ctx.clip();
      ctx.fillStyle = css(mixC(th.bg, th.bg2, 0.5), 1); ctx.fillRect(-R0, -R0, R0 * 2, R0 * 2);
      for (let s = 0; s < seg; s++) {
        ctx.save(); ctx.rotate(s * TAU / seg); if (s % 2) ctx.scale(1, -1);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R0 * 1.2, -Math.PI / seg, Math.PI / seg); ctx.closePath(); ctx.clip();
        for (let k = 0; k < 14; k++) { const u = k / 13, v = clamp(lvl(an, u) * 1.2, 0, 1), rad = R0 * (0.12 + 0.82 * hash(k * 3.1)) , ang = (hash(k * 7.7) - 0.5) * 0.5 + Math.sin(t * 0.4 + k) * 0.08, sz = R0 * (0.05 + 0.13 * v + 0.03 * burst), x = Math.cos(ang) * rad, y = Math.sin(ang) * rad, c = stopAt(th, (u + t * 0.03) % 1);
          ctx.fillStyle = css(c, 0.55 + 0.4 * v); ctx.beginPath(); const sides = 3 + (k % 3); for (let q = 0; q < sides; q++) { const a = q / sides * TAU + k + t * 0.3; ctx.lineTo(x + Math.cos(a) * sz, y + Math.sin(a) * sz); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = css(WHITE, 0.2); ctx.lineWidth = 1; ctx.stroke(); }
        ctx.restore();
      }
      ctx.restore();
      ctx.strokeStyle = css(th.fg, 0.7); ctx.lineWidth = m * 0.012; ctx.beginPath(); ctx.arc(cx, cy, R0 * (1 + 0.03 * burst), 0, TAU); ctx.stroke();
    },
  });

  /* ---------------------------------------------------------------- spirograph */
  audio('spirograph', 'Spirograph', {
    pal: 'tide', light: true, bands: 12, desc: 'A pen riding a rolling gear draws a looping flower: the bands change the gear ratio and the pen reach, so the pattern reshapes with the music',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'spiro'), m = Math.min(W, H), cx = W / 2, cy = H / 2, Rr = m * 0.4, ratio = 0.22 + 0.16 * clamp(an.mid * 1.5, 0, 1) + 0.02 * Math.sin(t * 0.3), r = Rr * ratio, d = r * (0.7 + 0.8 * clamp(an.bass * 1.3, 0, 1)), turns = 14, N = 900, rot = t * 0.2;
      const P = (a) => { const k = (Rr - r) / r; return [(Rr - r) * Math.cos(a) + d * Math.cos(k * a), (Rr - r) * Math.sin(a) - d * Math.sin(k * a)]; };
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); let prev = P(0);
      for (let i = 1; i <= N; i++) { const a = i / N * turns * TAU / 3, p = P(a); ctx.strokeStyle = css(stopAt(th, (i / N + t * 0.05) % 1), 0.75); ctx.lineWidth = Math.max(1.5, 2.2 * sc); ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); prev = p; }
      ctx.restore();
      ctx.strokeStyle = css(th.fg, 0.2); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, Rr + m * 0.02, 0, TAU); ctx.stroke();
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
