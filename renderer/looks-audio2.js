/* More audio-reactive looks, in the spirit of Neon Skyline: little worlds that the spectrum and the beat drive.
 * nightdrive, lanterns, ocean, jellyfish, boombox, thunderstorm, crowd, skyshow.
 * Same contract as looks-audio.js: draw(F); onsets via F.eachEvent so scrubbing and offline render match. */
(function (R) {
  'use strict';
  const U = R.util;
  const { TAU, clamp, lerp, rgbOf, css, mixC, WHITE, BLACK, stopAt, hash, hash2, noise1, staticLayer } = U;
  const look = (id, name, o) => R.registerLook(Object.assign({ id, name, kind: 'audio', bands: 40, font: 'sans' }, o));
  const pkey = (p) => p.id + p.bg.join() + p.stops.join();
  const lvl = (an, u) => { const p = clamp(u, 0, 1) * (an.bands - 1), i = Math.floor(p), f = p - i; return an.level[i] * (1 - f) + an.level[Math.min(an.bands - 1, i + 1)] * f; };
  function glowAt(ctx, x, y, r, col, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, css(col, a)); g.addColorStop(1, css(col, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  /* onsets are dense (hats, ghost notes): thin them deterministically, keeping the bass hits */
  const thin = (F, t0, t1, pBass, pOther, fn) => F.eachEvent(t0, t1, (te, st, b, i, pt) => { if (hash(i * 1.93 + 0.5) < (b === 0 ? pBass : pOther)) fn(te, st, b, i, pt); });
  function sky(F, id, extra) {
    const { ctx, W, H, pal } = F;
    staticLayer(ctx, 'a2-' + id + ':' + pkey(pal) + Math.round(W) + 'x' + Math.round(H), W, H, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(rgbOf(pal.bg[0]), 1)); gr.addColorStop(1, css(mixC(rgbOf(pal.bg[1]), rgbOf(pal.stops[0]), 0.15), 1));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.15 + 0.5 * hash(i * 2.9)).toFixed(2) + ')'; const r = 0.6 + 1.2 * hash(i * 4.3); g.fillRect(hash(i * 1.7) * w, hash(i * 3.1) * h * 0.7, r, r); }
      if (extra) extra(g, w, h);
    });
  }

  /* ---------------------------------------------------------- night drive */
  look('nightdrive', 'Night Drive', {
    pal: 'vapor', bands: 40, desc: 'A retro sun, spectrum mountains and a road that rushes with the bass',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, m = Math.min(W, H), hy = H * 0.56, cx = W / 2;
      sky(F, 'drive');
      const sr = m * 0.2 * (1 + 0.04 * an.pulse), sy = hy - sr * 0.5;
      glowAt(ctx, cx, sy, sr * 2.2, rgbOf(pal.stops[1]), 0.25 + 0.2 * an.pulse);
      const sg = ctx.createLinearGradient(0, sy - sr, 0, sy + sr); sg.addColorStop(0, css(rgbOf(pal.stops[0]), 1)); sg.addColorStop(1, css(rgbOf(pal.stops[1]), 1));
      ctx.save(); ctx.beginPath(); ctx.arc(cx, sy, sr, 0, TAU); ctx.clip(); ctx.fillStyle = sg; ctx.fillRect(cx - sr, sy - sr, sr * 2, sr * 2);
      ctx.fillStyle = css(mixC(rgbOf(pal.bg[1]), BLACK, 0.2), 1);
      const ph = (t * 0.35) % 1;
      for (let k = 0; k < 7; k++) { const u = (k + ph) / 7, y = sy - sr * 0.1 + sr * 0.75 * u, th = sr * 0.025 + sr * 0.1 * u * (0.7 + 0.6 * an.bass); ctx.fillRect(cx - sr, y, sr * 2, th); }
      ctx.restore();
      for (let layer = 0; layer < 2; layer++) {
        ctx.beginPath(); ctx.moveTo(0, hy);
        for (let i = 0; i <= 64; i++) { const u = i / 64; ctx.lineTo(u * W, hy - (0.012 + 0.03 * noise1(u * 7 + layer * 9)) * H - lvl(an, layer ? 1 - u : u) * H * (layer ? 0.04 : 0.06)); }
        ctx.lineTo(W, hy); ctx.lineTo(0, hy); ctx.fillStyle = css(mixC(rgbOf(pal.bg[0]), rgbOf(pal.stops[2]), layer ? 0.08 : 0.16), 1); ctx.fill();
        ctx.beginPath();
        for (let i = 0; i <= 64; i++) { const u = i / 64, y = hy - (0.012 + 0.03 * noise1(u * 7 + layer * 9)) * H - lvl(an, layer ? 1 - u : u) * H * (layer ? 0.04 : 0.06); if (i) ctx.lineTo(u * W, y); else ctx.moveTo(0, y); }
        ctx.strokeStyle = css(rgbOf(pal.stops[layer ? 2 : 1]), 0.7); ctx.lineWidth = Math.max(1, 1.6 * sc); ctx.stroke();
      }
      const gg = ctx.createLinearGradient(0, hy, 0, H); gg.addColorStop(0, css(mixC(rgbOf(pal.bg[1]), rgbOf(pal.stops[1]), 0.2), 1)); gg.addColorStop(1, css(rgbOf(pal.bg[0]), 1));
      ctx.fillStyle = gg; ctx.fillRect(0, hy, W, H - hy);
      ctx.strokeStyle = css(rgbOf(pal.stops[1]), 0.55); ctx.lineWidth = Math.max(1, 1.4 * sc); ctx.beginPath();
      const roll = (t * (0.5 + 0.5 * an.bass)) % 1; // keeps speed continuous: bass only scales the rate of a smooth phase
      for (let k = 0; k < 14; k++) { const z = (k + (t * 0.6) % 1) / 14, y = hy + (H - hy) * z * z; ctx.moveTo(0, y); ctx.lineTo(W, y); }
      for (let k = -9; k <= 9; k++) { ctx.moveTo(cx + k * W * 0.012, hy); ctx.lineTo(cx + k * W * 0.2, H); }
      ctx.stroke();
      ctx.fillStyle = css(mixC(rgbOf(pal.stops[2]), WHITE, 0.3), 0.9);
      for (let k = 0; k < 8; k++) { const z0 = (k + (t * 1.4) % 1) / 8, z1 = z0 + 0.06, y0 = hy + (H - hy) * z0 * z0, y1 = hy + (H - hy) * Math.min(1, z1) * Math.min(1, z1); ctx.beginPath(); ctx.moveTo(cx - W * 0.004 * (1 + z0 * 8), y0); ctx.lineTo(cx + W * 0.004 * (1 + z0 * 8), y0); ctx.lineTo(cx + W * 0.004 * (1 + z1 * 8), y1); ctx.lineTo(cx - W * 0.004 * (1 + z1 * 8), y1); ctx.fill(); }
      // car, rear view
      const bob = an.bass * m * 0.006, cw = m * 0.2, cy = H * 0.86 - bob;
      ctx.fillStyle = '#0a0810'; ctx.beginPath(); ctx.moveTo(cx - cw * 0.5, cy); ctx.lineTo(cx - cw * 0.46, cy - cw * 0.2); ctx.lineTo(cx - cw * 0.28, cy - cw * 0.34); ctx.lineTo(cx + cw * 0.28, cy - cw * 0.34); ctx.lineTo(cx + cw * 0.46, cy - cw * 0.2); ctx.lineTo(cx + cw * 0.5, cy); ctx.closePath(); ctx.fill();
      for (const s of [-1, 1]) { ctx.fillStyle = '#ff2a4a'; ctx.fillRect(cx + s * cw * 0.34 - cw * 0.08, cy - cw * 0.16, cw * 0.16, cw * 0.05); glowAt(ctx, cx + s * cw * 0.34, cy - cw * 0.135, cw * (0.35 + 0.3 * an.pulse), rgbOf('#ff2a4a'), 0.5); }
    },
  });

  /* ---------------------------------------------------------- sky lanterns */
  look('lanterns', 'Sky Lanterns', {
    pal: 'sunset', bands: 40, desc: 'A lantern floats up from the lake on every hit',
    draw(F) {
      const { ctx, W, H, t, an, pal } = F, m = Math.min(W, H), wy = H * 0.8, life = 8;
      sky(F, 'lantern', (g, w, h) => { const wg = g.createLinearGradient(0, h * 0.8, 0, h); wg.addColorStop(0, 'rgba(10,8,20,0.55)'); wg.addColorStop(1, 'rgba(0,0,0,0.75)'); g.fillStyle = wg; g.fillRect(0, h * 0.8, w, h * 0.2); });
      const lant = (x, y, s, col, al, flip) => {
        const w = s, h = s * 1.3, dir = flip ? -1 : 1;
        ctx.save(); ctx.translate(x, y); ctx.scale(1, dir); ctx.globalAlpha = al;
        glowAt(ctx, 0, 0, s * 2.4, col, 0.3);
        const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, css(mixC(col, WHITE, 0.55), 1)); g.addColorStop(1, css(col, 1));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w * 0.55, -h / 2); ctx.lineTo(w * 0.55, -h / 2); ctx.lineTo(w * 0.7, h / 2); ctx.lineTo(-w * 0.7, h / 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(-w * 0.04, -h / 2, w * 0.08, h);
        ctx.restore();
      };
      const draw = (x, y, s, col, al) => { lant(x, y, s, col, al, false); if (y < wy) lant(x, wy + (wy - y), s, col, al * 0.22, true); };
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 7; k++) { const ph = (t * 0.02 + hash(k * 3.3)) % 1; draw(W * (0.1 + 0.8 * hash(k * 5.1)) + Math.sin(t * 0.6 + k) * W * 0.02, lerp(wy, -0.05 * H, ph), m * 0.02, rgbOf(pal.colors[k % 6]), 0.45 * Math.sin(ph * Math.PI)); }
      thin(F, t - life, t, 0.9, 0.12, (te, s, b, i) => {
        const a = t - te, k = a / life, x = W * (0.08 + 0.84 * hash(i * 3.1)) + Math.sin(a * 0.9 + i) * W * 0.03, y = lerp(wy + m * 0.02, -0.08 * H, Math.pow(k, 0.85) * (0.75 + 0.5 * hash(i * 1.3)));
        draw(x, y, m * (0.022 + 0.022 * s), rgbOf(pal.stops[b % 3]), Math.min(1, a * 4) * (1 - Math.pow(k, 3)));
      });
      for (let i = 0; i < 36; i++) { const v = lvl(an, i / 35); ctx.fillStyle = css(rgbOf(pal.colors[i % 6]), 0.12 + 0.3 * v); ctx.fillRect(W * (0.04 + 0.92 * i / 35), wy + H * 0.015, 2 + W * 0.006, H * 0.01 + v * H * 0.12); }
      ctx.restore();
    },
  });

  /* ---------------------------------------------------------- ocean swell */
  look('ocean', 'Ocean Swell', {
    pal: 'ocean', bands: 40, desc: 'Layered waves that rise with the spectrum under a pulsing moon',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, m = Math.min(W, H), hy = H * 0.5;
      sky(F, 'ocean');
      const mx = W * 0.72, my = H * 0.22, mr = m * 0.07 * (1 + 0.05 * an.pulse);
      glowAt(ctx, mx, my, mr * 5, rgbOf(pal.stops[0]), 0.22 + 0.2 * an.pulse);
      ctx.fillStyle = css(mixC(rgbOf(pal.stops[0]), WHITE, 0.7), 1); ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
      ctx.fillStyle = css(rgbOf(pal.stops[0]), 0.15 + 0.2 * an.mid);
      for (let k = 0; k < 14; k++) { const y = hy + k * H * 0.025, w = mr * 2 * (1 - k * 0.04) * (0.6 + 0.8 * hash(k * 3.7 + Math.floor(t * 3))); ctx.fillRect(mx - w / 2, y, w, 2 * sc); }
      const N = 5, step = W / 80;
      for (let k = 0; k < N; k++) {
        const base = hy + (k + 1) * (H - hy) / (N + 0.6) * 0.95, A = H * (0.012 + 0.006 * k), f = 5 + k * 1.6, sp = 0.5 + 0.25 * k, col = rgbOf(pal.colors[k % 6]);
        const yAt = (x) => { const u = x / W; return base + Math.sin(u * f + t * sp + k) * A + Math.sin(u * f * 2.3 - t * sp * 1.4) * A * 0.4 - lvl(an, (u + k * 0.13) % 1) * H * (0.05 + 0.012 * k); };
        const g = ctx.createLinearGradient(0, base - H * 0.1, 0, H); g.addColorStop(0, css(mixC(rgbOf(pal.bg[1]), col, 0.5 - k * 0.06), 1)); g.addColorStop(1, css(mixC(rgbOf(pal.bg[0]), col, 0.12), 1));
        ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W + step; x += step) ctx.lineTo(x, yAt(x)); ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = css(mixC(col, WHITE, 0.6), 0.3 + 0.35 * an.mid); ctx.lineWidth = Math.max(1, 1.5 * sc); ctx.beginPath(); for (let x = 0; x <= W + step; x += step) { if (x) ctx.lineTo(x, yAt(x)); else ctx.moveTo(x, yAt(x)); } ctx.stroke();
        if (k === 2) { // small boat riding the third wave
          const bx = ((t * 0.02) % 1.2 - 0.1) * W, y0 = yAt(bx - 8), y1 = yAt(bx + 8), ang = Math.atan2(y1 - y0, 16);
          ctx.save(); ctx.translate(bx, yAt(bx)); ctx.rotate(ang); ctx.fillStyle = '#0b0a14'; ctx.beginPath(); ctx.moveTo(-m * 0.03, -m * 0.006); ctx.lineTo(m * 0.03, -m * 0.006); ctx.lineTo(m * 0.02, m * 0.01); ctx.lineTo(-m * 0.02, m * 0.01); ctx.closePath(); ctx.fill();
          ctx.fillStyle = css(mixC(col, WHITE, 0.7), 0.95); ctx.beginPath(); ctx.moveTo(0, -m * 0.05); ctx.lineTo(m * 0.02, -m * 0.008); ctx.lineTo(0, -m * 0.008); ctx.closePath(); ctx.fill(); ctx.restore();
        }
      }
    },
  });

  /* ---------------------------------------------------------- jellyfish */
  look('jellyfish', 'Jellyfish', {
    pal: 'orchid', bands: 28, desc: 'Glowing jellyfish that pulse and trail with each part of the spectrum',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, m = Math.min(W, H), J = W < H ? 5 : 7;
      sky(F, 'jelly');
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 40; i++) { const y = ((hash(i * 2.3) - t * (0.01 + 0.02 * hash(i))) % 1 + 1) % 1; ctx.fillStyle = css(rgbOf(pal.stops[i % 3]), 0.25 * hash(i * 5.1)); ctx.beginPath(); ctx.arc(W * hash(i * 1.9) + Math.sin(t * 0.4 + i) * 10 * sc, y * H, (1 + 2 * hash(i * 7.7)) * sc, 0, TAU); ctx.fill(); }
      for (let i = 0; i < J; i++) {
        const u = (i + 0.5) / J, v = lvl(an, 0.04 + u * 0.7), col = rgbOf(pal.colors[i % 6]), r = m * (0.075 + 0.04 * hash(i * 4.4)) * (1 + 0.3 * v);
        const x = W * (0.1 + 0.8 * u) + Math.sin(t * 0.3 + i * 2) * W * 0.03, pulse = Math.sin(t * 2.2 + i * 1.7), y = H * (0.28 + 0.3 * hash(i * 6.1)) + Math.sin(t * 0.5 + i) * H * 0.04 - pulse * r * 0.15;
        const sq = 1 - 0.14 * Math.max(0, pulse) - 0.12 * v;
        for (let k = 0; k < 9; k++) {
          const tx = x + (k / 8 - 0.5) * r * 1.5; ctx.strokeStyle = css(mixC(col, WHITE, 0.3), 0.5); ctx.lineWidth = Math.max(1, 1.6 * sc); ctx.beginPath(); ctx.moveTo(tx, y);
          const L = r * (2.2 + 1.6 * hash(i * 9 + k)) * (0.9 + 0.5 * v);
          for (let s = 1; s <= 8; s++) ctx.lineTo(tx + Math.sin(t * 1.6 + s * 0.7 + k + i) * r * 0.16 * s * 0.4, y + (s / 8) * L);
          ctx.stroke();
        }
        glowAt(ctx, x, y, r * 2.4, col, 0.25 + 0.25 * v);
        const g = ctx.createRadialGradient(x, y - r * 0.2, r * 0.1, x, y, r); g.addColorStop(0, css(mixC(col, WHITE, 0.6), 0.85)); g.addColorStop(1, css(col, 0.45));
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8 * sq, 0, Math.PI, TAU); ctx.quadraticCurveTo(x + r * 0.5, y + r * 0.22, x, y + r * 0.1); ctx.quadraticCurveTo(x - r * 0.5, y + r * 0.22, x - r, y); ctx.fill();
      }
      ctx.restore();
    },
  });

  /* ---------------------------------------------------------- boombox */
  look('boombox', 'Boombox', {
    pal: 'amber', bands: 12, desc: 'A boombox whose woofers pump with the bass and tweeters sing the highs',
    draw(F) {
      const { ctx, W, H, t, an, pal } = F, m = Math.min(W, H), bw = Math.min(W * 0.9, m * 1.55), bh = bw * 0.46, cx = W / 2 + (hash(Math.floor(t * 30)) - 0.5) * an.bass * 3, cy = H * 0.56, x0 = cx - bw / 2, y0 = cy - bh / 2;
      sky(F, 'box', (g, w, h) => { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, h * 0.82, w, h * 0.18); });
      glowAt(ctx, cx, cy, bw * 0.8, rgbOf(pal.stops[0]), 0.1 + 0.15 * an.pulse);
      ctx.strokeStyle = '#7a7f88'; ctx.lineWidth = m * 0.016; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - bw * 0.3, y0); ctx.lineTo(cx - bw * 0.3, y0 - bh * 0.18); ctx.lineTo(cx + bw * 0.3, y0 - bh * 0.18); ctx.lineTo(cx + bw * 0.3, y0); ctx.stroke();
      const bg = ctx.createLinearGradient(0, y0, 0, y0 + bh); bg.addColorStop(0, '#34363d'); bg.addColorStop(1, '#17181c');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, bw, bh, bh * 0.08) : ctx.rect(x0, y0, bw, bh); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.stroke();
      const sr = bh * 0.36, sy = cy + bh * 0.05;
      for (const s of [-1, 1]) {
        const sx = cx + s * bw * 0.34;
        ctx.fillStyle = '#0b0b0d'; ctx.beginPath(); ctx.arc(sx, sy, sr * 1.1, 0, TAU); ctx.fill();
        const push = 1 + 0.12 * an.bass, cone = ctx.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr * push);
        cone.addColorStop(0, '#444851'); cone.addColorStop(0.6, '#23252b'); cone.addColorStop(1, '#141519');
        ctx.fillStyle = cone; ctx.beginPath(); ctx.arc(sx, sy, sr * push, 0, TAU); ctx.fill();
        ctx.strokeStyle = css(rgbOf(pal.stops[0]), 0.25 + 0.5 * an.bass); ctx.lineWidth = 2; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.arc(sx, sy, sr * push * k * 0.24, 0, TAU); ctx.stroke(); }
        ctx.fillStyle = css(mixC(rgbOf(pal.stops[0]), BLACK, 0.5), 1); ctx.beginPath(); ctx.arc(sx, sy, sr * 0.22 * (1 + 0.25 * an.bass), 0, TAU); ctx.fill();
        const tx = sx, ty = y0 + bh * 0.2, tr = bh * 0.09 * (1 + 0.15 * an.high);
        ctx.fillStyle = '#1b1c21'; ctx.beginPath(); ctx.arc(tx, ty, tr * 1.2, 0, TAU); ctx.fill(); ctx.fillStyle = css(rgbOf(pal.stops[2]), 0.5 + 0.5 * an.high); ctx.beginPath(); ctx.arc(tx, ty, tr * 0.7, 0, TAU); ctx.fill();
        F.eachEvent(t - 0.5, t, (te, st, b) => { if (b !== 0) return; const k = (t - te) / 0.5; ctx.strokeStyle = css(rgbOf(pal.stops[0]), (1 - k) * 0.5 * st); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sx, sy, sr * (1.1 + 0.6 * k), 0, TAU); ctx.stroke(); });
      }
      // tape deck and LED meter in the middle
      const dw = bw * 0.26, dh = bh * 0.3, dx = cx - dw / 2, dy = cy - bh * 0.3;
      ctx.fillStyle = '#0c0d10'; ctx.fillRect(dx, dy, dw, dh); ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.strokeRect(dx, dy, dw, dh);
      for (const s of [-1, 1]) { const rx = cx + s * dw * 0.24, rr = dh * 0.26; ctx.fillStyle = '#d9d2bf'; ctx.beginPath(); ctx.arc(rx, dy + dh / 2, rr, 0, TAU); ctx.fill(); ctx.save(); ctx.translate(rx, dy + dh / 2); ctx.rotate(t * 3 * s); ctx.fillStyle = '#222'; for (let k = 0; k < 3; k++) { ctx.fillRect(-rr * 0.12, -rr * 0.85, rr * 0.24, rr * 0.45); ctx.rotate(TAU / 3); } ctx.restore(); }
      const nb = 12, mw = bw * 0.26, mx0 = cx - mw / 2, my1 = cy + bh * 0.34;
      for (let i = 0; i < nb; i++) { const v = an.level[Math.min(an.bands - 1, i)], segs = 8, on = Math.round(v * segs); for (let s = 0; s < segs; s++) { ctx.fillStyle = s < on ? css(s > 5 ? rgbOf('#ff4a3a') : s > 3 ? rgbOf('#ffd04a') : rgbOf('#5dff7a'), 1) : 'rgba(255,255,255,0.07)'; ctx.fillRect(mx0 + (i / nb) * mw, my1 - (s + 1) * bh * 0.03, mw / nb - 2, bh * 0.025); } }
    },
  });

  /* ---------------------------------------------------------- thunderstorm */
  function bolt(ctx, x0, H, seed, col, w, al) {
    ctx.strokeStyle = css(col, al); ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath();
    let x = x0, y = 0; const n = 12, dy = (H * 0.78) / n; ctx.moveTo(x, y);
    const pts = [];
    for (let i = 1; i <= n; i++) { x += (hash(seed + i * 3.1) - 0.5) * H * 0.12; y += dy; ctx.lineTo(x, y); pts.push([x, y]); }
    ctx.stroke();
    const [bx, by] = pts[4]; ctx.lineWidth = w * 0.6; ctx.beginPath(); ctx.moveTo(bx, by);
    let px = bx, py = by; for (let i = 1; i <= 5; i++) { px += (hash(seed + 50 + i) - 0.3) * H * 0.1 * (hash(seed + 9) > 0.5 ? 1 : -1); py += dy * 0.8; ctx.lineTo(px, py); }
    ctx.stroke();
  }
  look('thunderstorm', 'Thunderstorm', {
    pal: 'glacier', bands: 40, desc: 'Lightning strikes on the beat through pulsing storm clouds',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, m = Math.min(W, H);
      sky(F, 'storm');
      for (let k = 0; k < 12; k++) { const x = ((hash(k * 3.3) + t * (0.01 + 0.012 * hash(k))) % 1.3 - 0.15) * W, y = H * (0.06 + 0.2 * hash(k * 7.1)), r = m * (0.12 + 0.12 * hash(k * 2.7)); const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, css(mixC(rgbOf(pal.bg[1]), rgbOf(pal.stops[0]), 0.12 + 0.2 * an.mid), 0.9)); g.addColorStop(1, css(rgbOf(pal.bg[0]), 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
      ctx.strokeStyle = css(mixC(rgbOf(pal.stops[2]), WHITE, 0.4), 0.28); ctx.lineWidth = Math.max(1, 1.2 * sc); ctx.beginPath();
      for (let i = 0; i < 110; i++) { const x = hash(i * 1.3) * W, y = ((hash(i * 2.9) + t * (1.1 + hash(i * 5.3))) % 1) * H, l = m * 0.04 * (0.6 + hash(i * 7)); ctx.moveTo(x, y); ctx.lineTo(x - l * 0.2, y + l); }
      ctx.stroke();
      let flash = 0;
      thin(F, t - 0.6, t, 0.7, 0.05, (te, s, b, i) => {
        const a = t - te, f = a < 0.12 ? 1 : a < 0.2 ? 0.25 : a < 0.28 ? 0.8 : Math.exp(-(a - 0.28) / 0.12);
        flash = Math.max(flash, f * s);
        bolt(ctx, W * (0.1 + 0.8 * hash(i * 3.7)), H, i * 17.3, mixC(rgbOf(pal.stops[0]), WHITE, 0.85), Math.max(2, m * 0.006 * (0.6 + s)), clamp(f, 0, 1));
        bolt(ctx, W * (0.1 + 0.8 * hash(i * 3.7)), H, i * 17.3, rgbOf(pal.stops[1]), Math.max(5, m * 0.016 * (0.6 + s)), clamp(f * 0.18, 0, 1));
      });
      ctx.fillStyle = '#05060a'; ctx.beginPath(); ctx.moveTo(0, H);
      for (let i = 0; i <= 60; i++) { const u = i / 60; ctx.lineTo(u * W, H * 0.9 - lvl(an, u) * H * 0.07 - noise1(u * 12) * H * 0.03); }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      if (flash > 0.01) { ctx.fillStyle = css(mixC(rgbOf(pal.stops[0]), WHITE, 0.8), 0.32 * flash); ctx.fillRect(0, 0, W, H); }
    },
  });

  /* ---------------------------------------------------------- concert crowd */
  look('crowd', 'Concert Crowd', {
    pal: 'cyber', bands: 32, desc: 'Stage beams, an LED wall and a crowd that bounces with the beat',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc, beat } = F, m = Math.min(W, H), hz = H * 0.52;
      sky(F, 'crowd', (g, w, h) => { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, w, h); });
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const bar = Math.max(2, W / 36);
      for (let i = 0; i < 32; i++) { const v = an.level[i], h = v * H * 0.34; const g = ctx.createLinearGradient(0, hz, 0, hz - h - 1); g.addColorStop(0, css(rgbOf(pal.colors[i % 6]), 0.7)); g.addColorStop(1, css(rgbOf(pal.colors[i % 6]), 0.1)); ctx.fillStyle = g; ctx.fillRect(W * 0.08 + i * (W * 0.84 / 32), hz - h, W * 0.84 / 32 - 2, h); }
      for (let i = 0; i < 5; i++) {
        const sx = W * (0.12 + 0.19 * i), ang = Math.PI / 2 + Math.sin(t * 0.7 + i * 1.3) * 0.55, L = H * 0.85, wdt = W * 0.06, ex = sx + Math.cos(ang) * L, ey = Math.sin(ang) * L;
        const g = ctx.createLinearGradient(sx, 0, ex, ey); g.addColorStop(0, css(rgbOf(pal.colors[i % 6]), 0.35 + 0.35 * an.pulse)); g.addColorStop(1, css(rgbOf(pal.colors[i % 6]), 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx - 4, 0); ctx.lineTo(sx + 4, 0); ctx.lineTo(ex + wdt, ey); ctx.lineTo(ex - wdt, ey); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      const bob = beat.bpm ? beat.pulse : an.pulse;
      for (let row = 0; row < 3; row++) {
        const n = 11 + row * 3, sz = m * (0.045 + 0.03 * row), y0 = H * (0.66 + 0.12 * row), shade = 0.04 + 0.03 * (2 - row);
        for (let i = 0; i < n; i++) {
          const x = ((i + 0.5 + (hash(row * 9 + i) - 0.5) * 0.5) / n) * W + (row % 2 ? W / n / 2 : 0) * 0, v = lvl(an, (i / n + row * 0.2) % 1), jump = bob * sz * (0.15 + 0.5 * v) * (0.6 + 0.8 * hash(i * 3 + row)), y = y0 - jump;
          ctx.fillStyle = css(mixC(BLACK, rgbOf(pal.bg[1]), shade * 4), 1);
          ctx.beginPath(); ctx.ellipse(x, y + sz * 1.5, sz * 1.1, sz * 1.1, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(x - sz * 1.1, y + sz * 1.5, sz * 2.2, H);
          ctx.beginPath(); ctx.arc(x, y + sz * 0.45, sz * 0.5, 0, TAU); ctx.fill();
          if (hash(i * 5.1 + row * 2) > 0.55) { const arm = sz * (1.3 + 0.5 * bob), sw = Math.sin(t * 3 + i) * 0.25; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = sz * 0.3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + sz * 0.8, y + sz * 1.6); ctx.lineTo(x + sz * 1.1 + Math.sin(sw) * arm * 0.4, y + sz * 1.6 - arm); ctx.stroke(); }
        }
      }
      let st = 0; F.eachEvent(t - 0.12, t, (te, s) => { st = Math.max(st, s * (1 - (t - te) / 0.12)); });
      if (st > 0.5) { ctx.fillStyle = 'rgba(255,255,255,' + (0.18 * st).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    },
  });

  /* ---------------------------------------------------------- fireworks night */
  look('skyshow', 'Fireworks Night', {
    pal: 'sakura', bands: 36, desc: 'A rocket climbs and bursts exactly on every hit',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, m = Math.min(W, H), fly = 0.9, gy = H * 0.86;
      sky(F, 'show');
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      thin(F, t, t + fly, 0.75, 0.12, (te, s, b, i) => { // rockets still in the air
        const k = 1 - (te - t) / fly, x = W * (0.1 + 0.8 * hash(i * 3.1)), ty = H * (0.14 + 0.32 * hash(i * 7.7)), y = lerp(gy, ty, 1 - Math.pow(1 - k, 2));
        const g = ctx.createLinearGradient(x, y, x, y + m * 0.12); g.addColorStop(0, 'rgba(255,230,180,0.9)'); g.addColorStop(1, 'rgba(255,230,180,0)');
        ctx.strokeStyle = g; ctx.lineWidth = Math.max(1.5, 2 * sc); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + m * 0.12); ctx.stroke();
      });
      const life = 2.2;
      thin(F, t - life, t, 0.75, 0.12, (te, s, b, i) => {
        const a = t - te, k = a / life, x = W * (0.1 + 0.8 * hash(i * 3.1)), y = H * (0.14 + 0.32 * hash(i * 7.7)), col = rgbOf(pal.colors[(i + b) % 6]), alt = mixC(col, WHITE, 0.5), type = i % 3;
        glowAt(ctx, x, y, m * (0.1 + 0.25 * s) * Math.exp(-a / 0.25), mixC(col, WHITE, 0.6), 0.7 * Math.exp(-a / 0.2));
        const N = Math.round(24 + 40 * s), V = m * (0.2 + 0.3 * s), e = 1 - Math.exp(-a * 2.6), grav = m * (type === 2 ? 0.2 : 0.1) * a * a;
        const cc = css(k < 0.5 ? alt : col, Math.pow(1 - k, type === 2 ? 0.8 : 1.3)), e0 = 1 - Math.exp(-Math.max(0, a - 0.09) * 2.6), g0 = m * (type === 2 ? 0.2 : 0.1) * Math.max(0, a - 0.09) * Math.max(0, a - 0.09);
        ctx.fillStyle = cc; ctx.strokeStyle = cc; ctx.lineWidth = Math.max(1.5, 2.2 * sc); ctx.beginPath();
        for (let p = 0; p < N; p++) {
          const ang = (p / N) * TAU + hash(i * 13 + p) * 0.3, sp = type === 1 ? 1 : 0.55 + 0.45 * hash(i * 29 + p), cx0 = Math.cos(ang) * V * sp, cy0 = Math.sin(ang) * V * sp;
          ctx.moveTo(x + cx0 * e0, y + cy0 * e0 + g0); ctx.lineTo(x + cx0 * e, y + cy0 * e + grav);
        }
        ctx.stroke();
        for (let p = 0; p < N; p += 2) {
          const ang = (p / N) * TAU + hash(i * 13 + p) * 0.3, sp = type === 1 ? 1 : 0.55 + 0.45 * hash(i * 29 + p), r = Math.max(2, 4.5 * sc * (1 - k * 0.5));
          ctx.fillRect(x + Math.cos(ang) * V * sp * e - r / 2, y + Math.sin(ang) * V * sp * e + grav - r / 2, r, r);
        }
      });
      ctx.restore();
      ctx.fillStyle = '#06050b'; ctx.fillRect(0, gy, W, H - gy);
      let x = 0, i = 0; while (x < W) { const w = W * (0.025 + 0.04 * hash(i * 2.3)), h = H * (0.03 + 0.1 * hash(i * 5.7)) + lvl(an, x / W) * H * 0.05; ctx.fillStyle = '#0a0812'; ctx.fillRect(x, gy - h, w, h + 1); x += w; i++; }
    },
  });
  /* ---------------------------------------------------------- ringed planet */
  look('planet', 'Ringed Planet', {
    pal: 'ember', bands: 48, desc: 'A banded planet whose rings ripple with the spectrum and a moon that flares on the highs',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, m = Math.min(W, H), cx = W / 2, cy = H * 0.5, R = m * 0.17 * (1 + 0.03 * an.pulse), tilt = -0.38, sq = 0.28;
      sky(F, 'planet');
      glowAt(ctx, cx, cy, R * 3, rgbOf(pal.stops[1]), 0.12 + 0.2 * an.pulse);
      const ring = (front) => {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt);
        for (let k = 0; k < 3; k++) {
          const base = R * (1.4 + 0.34 * k), col = rgbOf(pal.stops[k]), N = 120;
          for (let j = 0; j < N; j++) {
            const a0 = (j / N) * TAU, a1 = ((j + 1) / N) * TAU, mid = (a0 + a1) / 2;
            if ((Math.sin(mid) > 0) !== front) continue;
            const v = lvl(an, Math.abs(Math.cos(mid))), r0 = base * (1 + 0.07 * v), r1 = base * (1 + 0.07 * lvl(an, Math.abs(Math.cos(a1))));
            ctx.strokeStyle = css(mixC(col, WHITE, 0.25 * v), 0.35 + 0.6 * v); ctx.lineWidth = Math.max(1.5, (2 + 5 * v) * sc);
            ctx.beginPath(); ctx.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0 * sq); ctx.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1 * sq); ctx.stroke();
          }
        }
        ctx.restore();
      };
      const moonA = t * 0.45, moonR = R * 2.6, mx = cx + Math.cos(moonA) * moonR, my = cy + Math.sin(moonA) * moonR * 0.32, mFront = Math.sin(moonA) > 0, mr = m * 0.016 * (1 + 0.6 * an.high);
      const moon = () => { glowAt(ctx, mx, my, mr * 4, rgbOf(pal.stops[2]), 0.25 + 0.5 * an.high); ctx.fillStyle = css(mixC(rgbOf(pal.stops[2]), WHITE, 0.6), 1); ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill(); };
      ring(false); if (!mFront) moon();
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
      ctx.fillStyle = css(rgbOf(pal.colors[0]), 1); ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      for (let b = 0; b < 12; b++) {
        const y = cy - R + (b / 12) * R * 2, h = (R * 2) / 12, off = Math.sin(t * 0.3 + b) * R * 0.04 + lvl(an, b / 12) * R * 0.05;
        ctx.fillStyle = css(mixC(rgbOf(pal.colors[b % 6]), rgbOf(pal.bg[1]), 0.25 + 0.25 * hash(b * 3.7)), 0.55 + 0.3 * hash(b * 1.7)); ctx.beginPath(); ctx.moveTo(cx - R, y + off);
        for (let x = 0; x <= 8; x++) ctx.lineTo(cx - R + (x / 8) * R * 2, y + off + Math.sin(x * 0.9 + t * 0.6 + b) * h * 0.18); ctx.lineTo(cx + R, y + h + off); ctx.lineTo(cx - R, y + h + off); ctx.fill();
      }
      const sh = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.4, R * 0.2, cx, cy, R * 1.05); sh.addColorStop(0, 'rgba(255,255,255,0.18)'); sh.addColorStop(0.55, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.72)');
      ctx.fillStyle = sh; ctx.fillRect(cx - R, cy - R, R * 2, R * 2); ctx.restore();
      ring(true); if (mFront) moon();
    },
  });

  /* ---------------------------------------------------------- pixel invaders */
  const INV = [
    ['00100100', '00011000', '00111100', '01111110', '11011011', '11111111', '00100100', '01000010'],
    ['00100100', '10011001', '10111101', '11111111', '01111110', '00111100', '00100100', '01000010'],
    ['00011000', '00111100', '01111110', '11011011', '11111111', '00100100', '01011010', '10100101'],
  ];
  look('invaders', 'Pixel Invaders', {
    pal: 'gameboy', bands: 24, font: 'tech', desc: 'An arcade invasion where every hit fires the cannon',
    draw(F) {
      const { ctx, W, H, t, an, pal } = F, m = Math.min(W, H), px = m * 0.0085, sw = px * 8, cols = 8, rows = 3, gapX = sw * 1.5, gapY = sw * 1.35, gw = cols * gapX;
      sky(F, 'invade');
      const march = Math.abs(((t * 0.09) % 2) - 1), gx = lerp(W * 0.5 - W * 0.3, W * 0.5 + W * 0.3, march) - gw / 2, gy = H * 0.2 + ((t * 0.02) % 1) * H * 0.04, fr = Math.floor(t * 2.5) % 2;
      const hit = new Map(), shots = [];
      F.eachEvent(t - 0.8, t, (te, s, b, i) => { const r = clamp(b, 0, rows - 1), c = Math.floor(hash(i * 7.3) * cols); hit.set(r * cols + c, t - te); shots.push([te, r, c, b]); });
      const cannonX = W / 2 + Math.sin(t * 0.8) * W * 0.3, cyY = H * 0.86;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const v = lvl(an, (c + r * cols) / (rows * cols - 1)), x = gx + c * gapX, y = gy + r * gapY - v * px * 3, age = hit.get(r * cols + c), col = rgbOf(pal.colors[(r * 2) % 6]);
        if (age !== undefined) {
          if (age < 0.28) { ctx.fillStyle = css(mixC(col, WHITE, 0.6), 1 - age / 0.28); const e = 1 + age * 14; for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU; ctx.fillRect(x + sw / 2 + Math.cos(a) * px * 2 * e - px / 2, y + sw / 2 + Math.sin(a) * px * 2 * e - px / 2, px * 1.3, px * 1.3); } }
          if (age < 0.6) continue;
        }
        const spr = INV[r % 3].slice(); if (fr) { spr[6] = spr[6].split('').reverse().join(''); spr[7] = spr[7].split('').reverse().join(''); }
        ctx.fillStyle = css(mixC(col, WHITE, 0.25 * v), 0.75 + 0.25 * v); ctx.beginPath();
        for (let ry = 0; ry < 8; ry++) for (let rc = 0; rc < 8; rc++) if (spr[ry][rc] === '1') ctx.rect(x + rc * px, y + ry * px, px, px);
        ctx.fill();
      }
      ctx.fillStyle = css(rgbOf(pal.stops[1]), 1); ctx.fillRect(cannonX - px * 5, cyY, px * 10, px * 2); ctx.fillRect(cannonX - px * 1.5, cyY - px * 2, px * 3, px * 2);
      for (const [te, r, c] of shots) {
        const k = clamp((t - te) / 0.12, 0, 1), tx = gx + c * gapX + sw / 2, ty = gy + r * gapY + sw / 2;
        if (k < 1) { ctx.fillStyle = css(mixC(rgbOf(pal.stops[2]), WHITE, 0.6), 1); ctx.fillRect(lerp(cannonX, tx, k) - px / 2, lerp(cyY, ty, k) - px * 2, px, px * 3); }
      }
      const n = 32, bw = W * 0.8 / n; for (let i = 0; i < n; i++) { const v = lvl(an, i / (n - 1)), h = Math.round(v * 6); ctx.fillStyle = css(rgbOf(pal.stops[0]), 0.8); for (let s = 0; s < h; s++) ctx.fillRect(W * 0.1 + i * bw + 1, H * 0.95 - (s + 1) * px * 1.6, bw - 2, px * 1.3); }
    },
  });

  /* ---------------------------------------------------------- aquarium */
  look('aquarium', 'Fish Tank', {
    pal: 'ocean', bands: 32, desc: 'Schools of fish swim past seaweed that sways with the spectrum',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, m = Math.min(W, H);
      sky(F, 'tank', (g, w, h) => { g.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(w * (0.1 + 0.2 * i), 0); g.lineTo(w * (0.1 + 0.2 * i) + w * 0.06, 0); g.lineTo(w * (0.1 + 0.2 * i) - w * 0.12, h * 0.85); g.lineTo(w * (0.1 + 0.2 * i) - w * 0.2, h * 0.85); g.fill(); } g.fillStyle = 'rgba(210,190,140,0.35)'; g.fillRect(0, h * 0.92, w, h * 0.08); });
      const sizes = [0.05, 0.034, 0.022], counts = [4, 6, 9], lv = [an.bass, an.mid, an.high];
      for (let s = 0; s < 3; s++) for (let k = 0; k < counts[s]; k++) {
        const id = s * 20 + k, dir = (s + k) % 2 ? 1 : -1, sp = (0.02 + 0.03 * hash(id * 3.1)) * (1 + s * 0.4), u = ((hash(id * 1.7) + dir * t * sp) % 1.3 + 1.3) % 1.3 - 0.15;
        const x = u * W, y = H * (0.12 + 0.62 * hash(id * 5.3)) + Math.sin(t * 0.8 + id) * H * 0.02, sz = m * sizes[s] * (0.8 + 0.4 * hash(id * 9.1)), wag = Math.sin(t * (6 + 6 * lv[s]) + id) * (0.25 + 0.4 * lv[s]), col = rgbOf(pal.colors[(id + s) % 6]);
        ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
        ctx.fillStyle = css(mixC(col, BLACK, 0.2), 1); ctx.beginPath(); ctx.moveTo(-sz * 0.8, 0); ctx.lineTo(-sz * 1.6, -sz * (0.5 + wag)); ctx.lineTo(-sz * 1.6, sz * (0.5 - wag)); ctx.closePath(); ctx.fill();
        ctx.fillStyle = css(col, 1); ctx.beginPath(); ctx.ellipse(0, 0, sz, sz * 0.58, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = css(mixC(col, WHITE, 0.55), 0.9); ctx.beginPath(); ctx.ellipse(sz * 0.05, sz * 0.2, sz * 0.75, sz * 0.25, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = css(mixC(col, BLACK, 0.3), 1); ctx.beginPath(); ctx.moveTo(-sz * 0.2, -sz * 0.5); ctx.lineTo(sz * 0.1, -sz * 0.95 - wag * sz * 0.2); ctx.lineTo(sz * 0.4, -sz * 0.45); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sz * 0.55, -sz * 0.12, sz * 0.14, 0, TAU); ctx.fill(); ctx.fillStyle = '#0b0b10'; ctx.beginPath(); ctx.arc(sz * 0.6, -sz * 0.12, sz * 0.07, 0, TAU); ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < 20; i++) {
        const u = i / 19, x = W * (0.03 + 0.94 * u), v = lvl(an, u), h = H * (0.1 + 0.25 * v), sw = Math.sin(t * 1.4 + i * 0.7) * H * 0.03;
        ctx.strokeStyle = css(mixC(rgbOf(pal.colors[(i + 2) % 6]), rgbOf('#1f8f5a'), 0.5), 0.9); ctx.lineWidth = Math.max(3, m * 0.01); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, H * 0.95); ctx.quadraticCurveTo(x + sw, H * 0.95 - h * 0.5, x + sw * 0.5, H * 0.95 - h); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2;
      for (let i = 0; i < 14; i++) { const p = ((hash(i * 2.1) + t * (0.05 + 0.05 * hash(i * 4.7))) % 1), x = W * hash(i * 6.3) + Math.sin(t * 2 + i) * 6 * sc, r = (2 + 4 * hash(i * 8.3)) * sc; ctx.beginPath(); ctx.arc(x, H * 0.92 - p * H * 0.85, r, 0, TAU); ctx.stroke(); }
    },
  });

  /* ---------------------------------------------------------- campfire */
  look('campfire', 'Campfire', {
    pal: 'ember', bands: 16, desc: 'Flames that leap with the spectrum and sparks that fly on every hit',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, m = Math.min(W, H), fx = W / 2, gy = H * 0.8;
      sky(F, 'fire', (g, w, h) => {
        g.fillStyle = '#06050a'; g.fillRect(0, h * 0.8, w, h * 0.2);
        for (let i = 0; i < 16; i++) { const x = w * (i / 15) + (hash(i * 3.3) - 0.5) * w * 0.04, ph = h * (0.18 + 0.2 * hash(i * 7.1)), bw = w * 0.045; g.fillStyle = '#07060c'; g.beginPath(); g.moveTo(x - bw, h * 0.8); g.lineTo(x, h * 0.8 - ph); g.lineTo(x + bw, h * 0.8); g.fill(); }
      });
      glowAt(ctx, fx, gy, m * (0.55 + 0.15 * an.bass), rgbOf(pal.stops[0]), 0.28 + 0.25 * an.pulse);
      ctx.fillStyle = '#2a1a10'; ctx.save(); ctx.translate(fx, gy + m * 0.01); for (const s of [-1, 1]) { ctx.save(); ctx.rotate(s * 0.22); ctx.fillRect(-m * 0.12, -m * 0.014, m * 0.24, m * 0.03); ctx.restore(); } ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const nF = 9;
      for (let layer = 0; layer < 3; layer++) for (let i = 0; i < nF; i++) {
        const u = i / (nF - 1), x = fx + (u - 0.5) * m * 0.26, v = lvl(an, 0.05 + u * 0.8), flick = 0.85 + 0.15 * Math.sin(t * 9 + i * 1.9 + layer), edge = 1 - Math.abs(u - 0.5) * 1.1;
        const h = m * (0.16 + 0.42 * v) * flick * edge * (1 - layer * 0.28), w = m * 0.07 * (1 - layer * 0.2), sw = Math.sin(t * 5 + i * 1.3) * m * 0.015 * (1 + v);
        const col = rgbOf(pal.stops[Math.min(2, layer)]);
        ctx.fillStyle = css(layer === 2 ? mixC(col, WHITE, 0.6) : col, layer === 0 ? 0.42 : 0.5);
        ctx.beginPath(); ctx.moveTo(x - w, gy); ctx.quadraticCurveTo(x - w * 0.3 + sw, gy - h * 0.55, x + sw * 1.6, gy - h); ctx.quadraticCurveTo(x + w * 0.3 + sw, gy - h * 0.55, x + w, gy); ctx.closePath(); ctx.fill();
      }
      F.eachEvent(t - 2.4, t, (te, s, b, i) => {
        if (hash(i * 1.93 + 0.5) > (b === 0 ? 0.9 : 0.3)) return;
        const a = t - te, x = fx + (hash(i * 3.1) - 0.5) * m * 0.12 + Math.sin(a * 4 + i) * m * 0.02 * a, y = gy - m * 0.1 - a * H * (0.14 + 0.12 * hash(i * 7.7)), al = Math.pow(1 - a / 2.4, 1.3), r = Math.max(1.5, (2 + 2.5 * s) * sc);
        ctx.fillStyle = css(mixC(rgbOf(pal.stops[1]), WHITE, 0.4), al); ctx.fillRect(x - r / 2, y - r / 2, r, r);
      });
      for (let i = 0; i < 14; i++) { const p = ((hash(i * 2.9) + t * (0.08 + 0.08 * hash(i * 5.3))) % 1), x = fx + (hash(i * 6.1) - 0.5) * m * 0.2 + Math.sin(t * 3 + i) * m * 0.02 * p; ctx.fillStyle = css(rgbOf(pal.stops[1]), (1 - p) * 0.7); ctx.fillRect(x, gy - p * H * 0.5, 2 * sc, 2 * sc); }
      ctx.restore();
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
