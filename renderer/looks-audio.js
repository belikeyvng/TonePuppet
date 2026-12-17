/*
 * Audio-reactive looks. Every look is draw(F) with the frame context F built in core.js:
 *   F.an        analyzer (level[], peak[], hist[], bass/mid/high/pulse)
 *   F.wave(n)   triggered waveform slice          F.eachEvent(t0,t1,fn)  detected onsets
 *   F.beat      {bpm, phase, pulse}                F.state                state that survives between frames
 * Anything that "happens" at an onset is computed from the onset's time, so it is the same on a
 * scrub, a live play and an offline render.
 */
(function (R) {
  'use strict';
  const U = R.util;
  const { TAU, clamp, lerp, rgbOf, css, mixC, WHITE, BLACK, stopAt, rrx, hash, hash2, noise1, smoothstep, spectrumBars, smoothAlpha } = U;
  const { BG } = R.MIDI_INTERNAL;

  const look = (id, name, o) => R.registerLook(Object.assign({ id, name, kind: 'audio', bands: 48, font: 'sans' }, o));

  /* level at u in 0..1 across the bands, interpolated */
  function lvl(an, u) {
    const p = clamp(u, 0, 1) * (an.bands - 1), i = Math.floor(p), f = p - i;
    return an.level[i] * (1 - f) + an.level[Math.min(an.bands - 1, i + 1)] * f;
  }
  function vgrad(F, c0, c1) {
    const g = F.ctx.createLinearGradient(0, 0, 0, F.H);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    F.ctx.fillStyle = g; F.ctx.fillRect(0, 0, F.W, F.H);
  }
  function glowAt(F, x, y, r, col, a) {
    const g = F.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, css(col, a)); g.addColorStop(1, css(col, 0));
    F.ctx.fillStyle = g; F.ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const mmss = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + s.toFixed(2).padStart(5, '0'); };

  /* ---------------------------------------------------------- the classics */

  look('pillars', 'Pillars', {
    pal: 'mono', bands: (S, W, H) => (W < H ? 32 : 48), desc: 'Rounded bars with peak caps and a reflection',
    draw(F) {
      const { ctx, W, H, an, pal, sc } = F, portrait = W < H;
      BG.stars(F);
      const baseY = H * (portrait ? 0.66 : 0.74), maxH = H * (portrait ? 0.42 : 0.56), x0 = W * (portrait ? 0.08 : 0.07), x1 = W - x0;
      spectrumBars(ctx, x0, x1, baseY, maxH, an, pal, { alpha: 1, reflect: true, caps: true, gap: 0.3, sc });
      const lg = ctx.createLinearGradient(x0, 0, x1, 0);
      lg.addColorStop(0, css(rgbOf(pal.stops[0]), 0)); lg.addColorStop(0.5, css(rgbOf(pal.stops[1]), 0.55)); lg.addColorStop(1, css(rgbOf(pal.stops[2]), 0));
      ctx.fillStyle = lg; ctx.fillRect(x0, baseY + 1.5 * sc, x1 - x0, 1.5 * sc);
    },
  });

  look('mirror', 'Mirror Bars', {
    pal: 'tide', bands: 40, desc: 'Bass in the middle, mirrored on all four sides',
    draw(F) {
      const { ctx, W, H, an, pal, sc } = F, n = an.bands, cx = W / 2, cy = H / 2;
      BG.stars(F);
      const w = (W * 0.44) / n, bw = w * 0.68, maxH = H * 0.36;
      for (let i = 0; i < n; i++) {
        const v = an.level[i], h = Math.max(bw * 0.8, v * maxH), c = stopAt(pal.stops, i / (n - 1));
        ctx.fillStyle = css(c, 0.45 + 0.55 * v);
        for (const sx of [-1, 1]) {
          const x = cx + sx * (i + 0.5) * w - bw / 2;
          rrx(ctx, x, cy - h - 3 * sc, bw, h, bw / 2, bw * 0.15); ctx.fill();
          ctx.fillStyle = css(c, (0.45 + 0.55 * v) * 0.5);
          rrx(ctx, x, cy + 3 * sc, bw, h * 0.8, bw * 0.15, bw / 2); ctx.fill();
          ctx.fillStyle = css(c, 0.45 + 0.55 * v);
        }
      }
      ctx.fillStyle = css(rgbOf(pal.stops[0]), 0.5 + 0.3 * an.pulse); ctx.fillRect(W * 0.06, cy - sc, W * 0.88, 2 * sc);
    },
  });

  look('radial', 'Radial Burst', {
    pal: 'orchid', bands: 96, desc: 'A ring of spokes around a pulsing core',
    draw(F) {
      const { ctx, W, H, an, pal, sc } = F, cx = W / 2, cy = H / 2, m = Math.min(W, H), n = an.bands;
      BG.stars(F);
      const r0 = m * 0.2 * (1 + 0.07 * an.pulse), maxL = m * 0.27, lw = Math.max(2 * sc, (Math.PI * r0 * 1.05) / n);
      ctx.lineCap = 'round'; ctx.lineWidth = lw;
      for (let i = 0; i < n; i++) {
        const th = -Math.PI / 2 + ((i + 0.5) / n) * Math.PI, v = an.level[i], len = lw * 0.5 + v * maxL, rin = r0 + lw * 1.1;
        ctx.strokeStyle = css(stopAt(pal.stops, i / (n - 1)), 0.5 + 0.5 * v);
        for (let side = 0; side < 2; side++) {
          const a = side ? Math.PI - th : th, ca = Math.cos(a), sa = Math.sin(a);
          ctx.beginPath(); ctx.moveTo(cx + ca * rin, cy + sa * rin); ctx.lineTo(cx + ca * (rin + len), cy + sa * (rin + len)); ctx.stroke();
        }
      }
      const glow = rgbOf(pal.glow), disc = ctx.createRadialGradient(cx, cy, 0, cx, cy, r0);
      disc.addColorStop(0, css(glow, 0.1 + 0.18 * an.pulse)); disc.addColorStop(1, css(glow, 0.02));
      ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(cx, cy, r0, 0, TAU); ctx.fill();
      ctx.lineWidth = 1.5 * sc; ctx.strokeStyle = css(rgbOf(pal.stops[0]), 0.35 + 0.4 * an.pulse);
      ctx.beginPath(); ctx.arc(cx, cy, r0, 0, TAU); ctx.stroke();
      const wv = F.wave(160), wn = wv.length, steps = wn * 2;
      ctx.lineWidth = 2.2 * sc; ctx.lineJoin = 'round'; ctx.strokeStyle = css(mixC(rgbOf(pal.stops[1]), WHITE, 0.35), 0.9);
      ctx.beginPath();
      for (let i = 0; i < steps; i++) {
        const k = i < wn ? i : steps - 1 - i, a = (i / steps) * TAU - Math.PI / 2, rr = r0 * 0.72 + wv[k] * r0 * 0.22;
        if (i) ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); else ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.stroke();
    },
  });

  /* soft radial sprite (cached per colour) - drawImage is far cheaper than building a gradient per particle */
  const _spr = new Map();
  function sprite(col) {
    const key = col.r + ',' + col.g + ',' + col.b;
    if (_spr.has(key)) return _spr.get(key);
    let cv = null;
    if (typeof document !== 'undefined') { cv = document.createElement('canvas'); cv.width = cv.height = 64; }
    else if (typeof OffscreenCanvas !== 'undefined') cv = new OffscreenCanvas(64, 64);
    if (cv) {
      const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, css(mixC(col, WHITE, 0.6), 1)); gr.addColorStop(1, css(col, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }
    _spr.set(key, cv);
    return cv;
  }

  look('scope', 'Scope', {
    pal: 'tide', bands: 48, desc: 'Oscilloscope trace with a fading trail',
    draw(F) {
      const { ctx, W, H, an, pal, sc } = F, portrait = W < H;
      BG.stars(F);
      const cy = H * (portrait ? 0.45 : 0.46), amp = H * (portrait ? 0.2 : 0.27) * (1 + 0.2 * an.pulse), x0 = W * 0.06, x1 = W * 0.94;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.fillStyle = css(rgbOf(pal.stops[1]), 0.14); ctx.fillRect(x0, cy, x1 - x0, sc);
      for (let k = 3; k >= 0; k--) {
        const wv = F.waveAt(F.t - k * 0.02, 512), grad = ctx.createLinearGradient(x0, 0, x1, 0), al = k === 0 ? 1 : 0.34 / k;
        grad.addColorStop(0, css(rgbOf(pal.stops[0]), al)); grad.addColorStop(0.5, css(rgbOf(pal.stops[1]), al)); grad.addColorStop(1, css(rgbOf(pal.stops[2]), al));
        ctx.strokeStyle = grad; ctx.lineWidth = (k === 0 ? 3.4 : 2) * sc;
        ctx.beginPath();
        for (let i = 0; i < wv.length; i++) { const x = x0 + (i / (wv.length - 1)) * (x1 - x0), y = cy - wv[i] * amp; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        if (k === 0) { // glow as two wide translucent passes instead of shadowBlur
          const gc = rgbOf(pal.glow);
          ctx.lineWidth = 15 * sc; ctx.strokeStyle = css(gc, 0.10); ctx.stroke();
          ctx.lineWidth = 8 * sc; ctx.strokeStyle = css(gc, 0.18); ctx.stroke();
          ctx.lineWidth = 3.4 * sc; ctx.strokeStyle = grad;
        }
        ctx.stroke();
      }
      spectrumBars(ctx, x0, x1, H * (portrait ? 0.78 : 0.9), H * (portrait ? 0.09 : 0.12), an, pal, { alpha: 0.65, gap: 0.45, sc });
    },
  });

  /* ------------------------------------------------------------ new looks */

  look('leds', 'LED Matrix', {
    pal: 'toxic', bands: 32, font: 'mono', desc: 'Dot-matrix level meter with peak hold',
    draw(F) {
      const { ctx, W, H, an, pal, sc } = F, cols = an.bands, rows = 16;
      BG.pads(F);
      const x0 = W * 0.08, cw = (W * 0.84) / cols, ch = (H * 0.52) / rows, r = Math.min(cw, ch) * 0.37, baseY = H * 0.74;
      for (let c = 0; c < cols; c++) {
        const lit = Math.round(an.level[c] * rows), pk = Math.round(an.peak[c] * rows);
        for (let k = 0; k < rows; k++) {
          const x = x0 + (c + 0.5) * cw, y = baseY - (k + 0.5) * ch, col = stopAt(pal.stops, 1 - k / (rows - 1));
          const on = k < lit || k === pk - 1;
          if (on) { ctx.shadowColor = css(col, 0.9); ctx.shadowBlur = 8 * sc; }
          ctx.fillStyle = on ? css(k === pk - 1 && k >= lit ? mixC(col, WHITE, 0.5) : col, 1) : css(col, 0.09);
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
          ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
        }
      }
    },
  });

  look('ripples', 'Ripple Pond', {
    pal: 'ocean', bands: 48, desc: 'Drops land on every beat and spread rings',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F;
      BG.water(F);
      const life = 2.6;
      F.eachEvent(t - life, t, (te, s, b, i) => {
        const age = t - te, k = age / life, cx = W * (0.12 + 0.76 * hash(i * 3.1)), cy = H * (0.4 + 0.46 * hash(i * 7.7));
        const col = rgbOf(pal.stops[b]);
        ctx.lineWidth = Math.max(1, (3 - 2 * k) * sc);
        for (let r = 0; r < 3; r++) {
          const kk = k - r * 0.1;
          if (kk <= 0) continue;
          const R0 = (30 + 190 * s) * sc * Math.pow(kk, 0.7);
          ctx.strokeStyle = css(mixC(col, WHITE, 0.5), Math.pow(1 - kk, 1.4) * 0.8);
          ctx.beginPath(); ctx.ellipse(cx, cy, R0, R0 * 0.3, 0, 0, TAU); ctx.stroke();
        }
      });
      F.eachEvent(t, t + 0.4, (te, s, b, i) => {
        const u = (te - t) / 0.4, cx = W * (0.12 + 0.76 * hash(i * 3.1)), cy = H * (0.4 + 0.46 * hash(i * 7.7)), y = cy - u * u * H * 0.5, col = rgbOf(pal.stops[b]);
        ctx.strokeStyle = css(mixC(col, WHITE, 0.6), 0.35 * (1 - u)); ctx.lineWidth = 1.5 * sc;
        ctx.beginPath(); ctx.moveTo(cx, y - 26 * sc); ctx.lineTo(cx, y); ctx.stroke();
        ctx.fillStyle = css(mixC(col, WHITE, 0.65), 0.9);
        ctx.beginPath(); ctx.ellipse(cx, y, (2 + 3 * s) * sc, (3 + 4 * s) * sc, 0, 0, TAU); ctx.fill();
      });
      ctx.lineWidth = 2.4 * sc; ctx.lineJoin = 'round';
      const grad = ctx.createLinearGradient(0, 0, W, 0);
      grad.addColorStop(0, css(rgbOf(pal.stops[0]), 0.7)); grad.addColorStop(1, css(rgbOf(pal.stops[2]), 0.7));
      ctx.strokeStyle = grad; ctx.beginPath();
      for (let i = 0; i <= 96; i++) { const x = (i / 96) * W, y = H * 0.94 - lvl(an, i / 96) * H * 0.1 + Math.sin(i * 0.5 + F.t * 2) * 2 * sc; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    },
  });

  look('termlog', 'Terminal Log', {
    pal: 'phosphor', bands: 16, font: 'pixel', desc: 'Text spectrum and a live log of every hit',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, rows = an.bands, px = Math.min(22 * sc, H / (rows + 11));
      BG.terminal(F);
      ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      const fam = R.FONTS.pixel, g = rgbOf(pal.stops[0]), g2 = rgbOf(pal.stops[1]);
      ctx.font = px + 'px ' + fam;
      const x0 = W * 0.06, y0 = H * 0.27, lh = px * 1.12, cols = Math.max(12, Math.floor(W * 0.36 / (px * 0.5)));
      ctx.shadowColor = css(g, 0.7); ctx.shadowBlur = 6 * sc;
      ctx.fillStyle = css(g, 0.9);
      ctx.fillText('resonance@studio:~$ play --visualize' + (Math.floor(t * 2) % 2 ? ' _' : ''), x0, y0 - lh * 2);
      for (let i = rows - 1; i >= 0; i--) {
        const v = an.level[i], n = Math.round(v * cols), pk = Math.min(cols - 1, Math.round(an.peak[i] * cols)), fc = an.fc[i];
        const lab = (fc >= 1000 ? (fc / 1000).toFixed(1) + 'k' : Math.round(fc) + '').padStart(5, ' ') + 'Hz ';
        let bar = '#'.repeat(n) + '.'.repeat(Math.max(0, cols - n));
        if (pk >= n) bar = bar.substring(0, pk) + '|' + bar.substring(pk + 1);
        const y = y0 + (rows - 1 - i) * lh;
        ctx.fillStyle = css(g2, 0.65); ctx.fillText(lab, x0, y);
        ctx.fillStyle = css(mixC(g, WHITE, v * 0.4), 0.55 + 0.45 * v); ctx.fillText('[' + bar + ']', x0 + px * 0.5 * 9, y);
      }
      const lines = [];
      F.eachEvent(t - 3.6, t, (te, s, b) => lines.push([te, s, b]));
      const names = ['KICK ', 'SNARE', 'HAT  '], lx = W * 0.62;
      ctx.fillStyle = css(g, 0.9); ctx.fillText('--- onset log ---', lx, y0 - lh * 2);
      const last = lines.slice(-Math.floor(rows + 2));
      for (let i = 0; i < last.length; i++) {
        const [te, s, b] = last[last.length - 1 - i], age = t - te;
        ctx.fillStyle = css(mixC(g, WHITE, s * 0.5), clamp(1 - age / 3.6, 0.15, 1));
        ctx.fillText('[' + mmss(te) + '] ' + names[b] + ' ' + String(Math.round(s * 100)).padStart(3, ' '), lx, y0 + i * lh);
      }
      ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
    },
  });

  look('cybergrid', 'Cyber Grid', {
    pal: 'cyber', bands: 40, font: 'tech', desc: 'Neon bars on a scrolling synth grid',
    draw(F) {
      const { ctx, W, H, an, pal, sc, t } = F;
      BG.cyber(F);
      const n = an.bands, x0 = W * 0.07, w = (W * 0.86) / n, bw = w * 0.62, baseY = H * 0.64, maxH = H * 0.4;
      const glitch = an.pulse > 0.35 ? (hash(Math.floor(t * 40)) - 0.5) * 8 * sc : 0;
      for (let pass = 0; pass < 3; pass++) {
        ctx.save();
        if (pass < 2) { ctx.globalCompositeOperation = 'lighter'; ctx.translate(pass ? glitch : -glitch, 0); }
        for (let i = 0; i < n; i++) {
          const v = an.level[i], h = Math.max(3 * sc, v * maxH), x = x0 + i * w + (w - bw) / 2;
          const col = pass === 0 ? rgbOf(pal.stops[0]) : pass === 1 ? rgbOf(pal.stops[1]) : mixC(stopAt(pal.stops, i / n), WHITE, 0.55);
          ctx.fillStyle = css(col, pass === 2 ? 0.95 : 0.28 + 0.3 * v);
          if (pass === 2) { ctx.fillRect(x, baseY - h, bw, h); ctx.fillStyle = css(col, 0.25); ctx.fillRect(x, baseY, bw, h * 0.45); } else ctx.fillRect(x, baseY - h, bw, h);
        }
        ctx.restore();
      }
    },
  });

  function vuMeter(F, cx, cy, w, h, val, label) {
    const { ctx, pal, sc } = F, ink = rgbOf(pal.ink);
    ctx.save();
    ctx.shadowColor = 'rgba(40,25,5,0.35)'; ctx.shadowBlur = 16 * sc; ctx.shadowOffsetY = 6 * sc;
    rrx(ctx, cx - w / 2, cy - h / 2, w, h, 14 * sc, 14 * sc); ctx.fillStyle = css(mixC(rgbOf(pal.paper), WHITE, 0.35), 1); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 3 * sc; ctx.strokeStyle = css(ink, 0.8); rrx(ctx, cx - w / 2, cy - h / 2, w, h, 14 * sc, 14 * sc); ctx.stroke();
    ctx.save();
    rrx(ctx, cx - w / 2, cy - h / 2, w, h, 14 * sc, 14 * sc); ctx.clip();
    const px = cx, py = cy + h * 0.44, Rr = w * 0.62, a0 = -Math.PI / 2 - 0.88, a1 = -Math.PI / 2 + 0.88, ang = (v) => lerp(a0, a1, v);
    ctx.lineCap = 'butt'; ctx.lineWidth = 3 * sc; ctx.strokeStyle = css(ink, 0.85);
    ctx.beginPath(); ctx.arc(px, py, Rr, a0, ang(0.72)); ctx.stroke();
    ctx.strokeStyle = '#b3261e'; ctx.lineWidth = 7 * sc; ctx.beginPath(); ctx.arc(px, py, Rr, ang(0.72), a1); ctx.stroke();
    ctx.strokeStyle = css(ink, 0.85); ctx.lineWidth = 1.6 * sc; ctx.fillStyle = css(ink, 0.9);
    ctx.font = (12 * sc) + 'px ' + R.FONTS.type; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const labels = ['-20', '-10', '-7', '-5', '-3', '0', '+3'];
    for (let i = 0; i <= 20; i++) {
      const v = i / 20, a = ang(v), major = i % 3 === 0 || i === 20, l = major ? 13 * sc : 7 * sc;
      ctx.beginPath(); ctx.moveTo(px + Math.cos(a) * (Rr - l), py + Math.sin(a) * (Rr - l)); ctx.lineTo(px + Math.cos(a) * Rr, py + Math.sin(a) * Rr); ctx.stroke();
    }
    for (let i = 0; i < labels.length; i++) { const a = ang(i / 6); ctx.fillText(labels[i], px + Math.cos(a) * (Rr - 30 * sc), py + Math.sin(a) * (Rr - 30 * sc)); }
    ctx.font = (22 * sc) + 'px ' + R.FONTS.type; ctx.fillText('VU', cx, cy + h * 0.1);
    ctx.font = (11 * sc) + 'px ' + R.FONTS.type; ctx.fillStyle = css(ink, 0.6); ctx.fillText(label, cx, cy + h * 0.34);
    const na = ang(clamp(val, 0, 1.04));
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 4 * sc; ctx.beginPath(); ctx.moveTo(px + 3 * sc, py + 3 * sc); ctx.lineTo(px + Math.cos(na) * Rr * 1.05 + 3 * sc, py + Math.sin(na) * Rr * 1.05 + 3 * sc); ctx.stroke();
    ctx.strokeStyle = '#1b1208'; ctx.lineWidth = 2.6 * sc; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(na) * Rr * 1.05, py + Math.sin(na) * Rr * 1.05); ctx.stroke();
    ctx.restore();
  }
  look('vu', 'Analog VU', {
    pal: 'sepia', bands: 24, light: true, font: 'type', desc: 'Two swinging needles on a worn paper dial',
    draw(F) {
      const { ctx, W, H, t, dt, chs, sr, state, gainDb } = F;
      BG.vintage(F);
      const rms = (ch) => {
        const s0 = Math.max(0, Math.round(t * sr) - 1100), s1 = Math.min(ch.length, s0 + 2205);
        let a = 0;
        for (let i = s0; i < s1; i++) a += ch[i] * ch[i];
        return Math.sqrt(a / Math.max(1, s1 - s0));
      };
      const tgt = (ch) => clamp((20 * Math.log10(rms(ch) * Math.pow(10, gainDb / 20) + 1e-5) + 30) / 33, 0, 1.03);
      const tl = tgt(chs[0]), tr = tgt(chs[1] || chs[0]);
      state.vl = state.vl == null ? 0 : state.vl; state.vr = state.vr == null ? 0 : state.vr;
      state.vl += (tl - state.vl) * smoothAlpha(dt, tl > state.vl ? 0.08 : 0.22);
      state.vr += (tr - state.vr) * smoothAlpha(dt, tr > state.vr ? 0.08 : 0.22);
      const portrait = W < H, mw = portrait ? W * 0.8 : W * 0.38, mh = mw * 0.72;
      if (portrait) { vuMeter(F, W / 2, H * 0.3, mw, mh, state.vl, 'LEFT'); vuMeter(F, W / 2, H * 0.7, mw, mh, state.vr, 'RIGHT'); }
      else { vuMeter(F, W * 0.27, H * 0.52, mw, mh, state.vl, 'LEFT'); vuMeter(F, W * 0.73, H * 0.52, mw, mh, state.vr, 'RIGHT'); }
    },
  });

  look('hills', 'Paper Hills', {
    pal: 'sunset', bands: 40, light: true, font: 'hand', desc: 'Layered paper ridges that rise with the music',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F;
      BG.paper(F);
      const sunR = Math.min(W, H) * 0.12 * (1 + 0.08 * an.pulse);
      ctx.fillStyle = css(rgbOf(pal.stops[0]), 0.95);
      ctx.save(); ctx.shadowColor = css(rgbOf(pal.ink), 0.25); ctx.shadowBlur = 10 * sc; ctx.shadowOffsetY = 4 * sc;
      ctx.beginPath(); ctx.arc(W * 0.72, H * 0.24, sunR, 0, TAU); ctx.fill(); ctx.restore();
      const layers = 5;
      for (let L = 0; L < layers; L++) {
        const base = H * (0.46 + 0.105 * L), A = H * (0.12 + 0.02 * L);
        const col = mixC(rgbOf(pal.colors[L % 6]), rgbOf(pal.paper), 0.18 * (layers - 1 - L) / (layers - 1));
        const ridge = (dy) => {
          ctx.beginPath(); ctx.moveTo(0, H);
          for (let x = 0; x <= W + 1; x += W / 48) {
            const u = x / W, y = base - lvl(an, (u * 0.8 + L * 0.07) % 1) * A * 0.9 - noise1(u * 3.2 + L * 5 + t * 0.04 * (L + 1)) * A * 0.6;
            ctx.lineTo(x, y + dy);
          }
          ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
        };
        // paper-layer shadow as two stepped offsets (shadowBlur on five full-width shapes was the heaviest thing here)
        ctx.fillStyle = css(rgbOf(pal.ink), 0.10); ridge(-9 * sc);
        ctx.fillStyle = css(rgbOf(pal.ink), 0.16); ridge(-5 * sc);
        ctx.fillStyle = css(col, 1); ridge(0);
      }
    },
  });

  look('sketch', 'Sketchbook', {
    pal: 'crimson', bands: 24, light: true, font: 'hand', desc: 'Hand-drawn hatched bars that never sit still',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F;
      BG.paper(F);
      const n = an.bands, x0 = W * 0.08, w = (W * 0.84) / n, bw = w * 0.7, baseY = H * 0.78, maxH = H * 0.55, slot = Math.floor(t * 8), ink = rgbOf(pal.ink);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const h = Math.max(8 * sc, an.level[i] * maxH), x = x0 + i * w + (w - bw) / 2, col = rgbOf(pal.colors[i % 6]);
        const j = (k) => (hash(i * 9 + k + slot * 0.37) - 0.5) * 3.2 * sc;
        ctx.fillStyle = css(col, 0.28); ctx.fillRect(x, baseY - h, bw, h);
        // hatching clipped analytically to the bar (a canvas clip per bar is slow)
        ctx.strokeStyle = css(mixC(col, ink, 0.3), 0.7); ctx.lineWidth = 1.2 * sc; ctx.beginPath();
        const top = baseY - h;
        for (let yy = top - bw; yy < baseY; yy += 7 * sc) {
          const ys = yy + bw, u0 = Math.max(0, (ys - baseY) / bw), u1 = Math.min(1, (ys - top) / bw);
          if (u1 > u0) { ctx.moveTo(x + u0 * bw, ys - u0 * bw); ctx.lineTo(x + u1 * bw, ys - u1 * bw); }
        }
        ctx.stroke();
        ctx.strokeStyle = css(ink, 0.85); ctx.lineWidth = 2 * sc; ctx.beginPath();
        ctx.moveTo(x + j(1), baseY + j(2)); ctx.lineTo(x + j(3), baseY - h + j(4)); ctx.lineTo(x + bw + j(5), baseY - h + j(6)); ctx.lineTo(x + bw + j(7), baseY + j(8)); ctx.stroke();
      }
      ctx.strokeStyle = css(ink, 0.8); ctx.lineWidth = 2.4 * sc; ctx.beginPath(); ctx.moveTo(x0 - 10 * sc, baseY + 4 * sc);
      for (let x = x0 - 10 * sc; x <= W * 0.92 + 10 * sc; x += 30 * sc) ctx.lineTo(x, baseY + 4 * sc + (hash(x + slot) - 0.5) * 3 * sc);
      ctx.stroke();
    },
  });

  look('aurora', 'Aurora', {
    pal: 'forest', bands: 32, desc: 'Slow glowing ribbons shaped by the spectrum',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F;
      vgrad(F, pal.bg[0], pal.bg[1]);
      for (const s of F.stars) { ctx.fillStyle = 'rgba(255,255,255,' + (0.1 + 0.25 * s.r / 2).toFixed(3) + ')'; ctx.fillRect(s.x * W, s.y * H * 0.7, s.r * sc, s.r * sc); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let r = 0; r < 5; r++) {
        const col = rgbOf(pal.colors[r % 6]);
        for (const [wid, al] of [[70 * sc, 0.05], [34 * sc, 0.09], [12 * sc, 0.16], [3 * sc, 0.5]]) {
          ctx.lineWidth = wid; ctx.strokeStyle = css(col, al * (0.7 + 0.6 * an.mid));
          ctx.beginPath();
          for (let x = 0; x <= W + 20; x += 14 * sc) {
            const u = x / W, y = H * (0.28 + 0.1 * r) + Math.sin(u * 5 + t * 0.35 + r * 1.7) * 36 * sc + Math.sin(u * 11 - t * 0.5 + r) * 12 * sc - lvl(an, (u + r * 0.13) % 1) * H * 0.22;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    },
  });

  look('embers', 'Embers', {
    pal: 'ember', bands: 32, desc: 'Sparks fly up from every onset',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F;
      BG.stars(F);
      glowAt(F, W / 2, H, W * 0.7, rgbOf(pal.stops[1]), 0.12 + 0.2 * an.bass);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const life = 3;
      F.eachEvent(t - life, t, (te, s, b, i) => {
        const age = t - te, k = age / life, n = 3 + Math.round(s * 7);
        for (let p = 0; p < n; p++) {
          const sd = i * 17 + p * 3.3, x0 = W * (0.08 + 0.84 * hash(sd)), sp = (60 + 190 * hash(sd + 1)) * sc * (0.5 + s);
          const x = x0 + Math.sin(age * 2.2 + p) * 24 * sc + (hash(sd + 2) - 0.5) * 60 * sc * k;
          const y = H * 1.02 - sp * age * (1 - 0.35 * k);
          const col = rgbOf(pal.colors[Math.floor(hash(sd + 4) * 3)]), r0 = (1.6 + 3.6 * hash(sd + 5)) * sc * (1 - k * 0.7);
          const sp2 = sprite(col);
          if (sp2) { ctx.globalAlpha = (1 - k) * 0.95; ctx.drawImage(sp2, x - r0 * 4, y - r0 * 4, r0 * 8, r0 * 8); ctx.globalAlpha = 1; }
          else {
            const g = ctx.createRadialGradient(x, y, 0, x, y, r0 * 4);
            g.addColorStop(0, css(mixC(col, WHITE, 0.6), (1 - k) * 0.95)); g.addColorStop(1, css(col, 0));
            ctx.fillStyle = g; ctx.fillRect(x - r0 * 4, y - r0 * 4, r0 * 8, r0 * 8);
          }
        }
      });
      ctx.restore();
      spectrumBars(ctx, 0, W, H, H * 0.09, an, pal, { alpha: 0.28, gap: 0.2, sc });
    },
  });

  look('pulselines', 'Pulse Lines', {
    pal: 'mono', bands: 64, desc: 'Stacked ridgelines, one per moment in time',
    draw(F) {
      const { ctx, W, H, an, pal, sc } = F;
      vgrad(F, pal.bg[0], pal.bg[1]);
      const hist = an.hist, n = Math.min(hist.length, 34), x0 = W * 0.2, x1 = W * 0.8, top = H * 0.16, step = (H * 0.7) / 34, amp = H * 0.16;
      ctx.lineJoin = 'round';
      for (let k = 0; k < n; k++) {
        const snap = hist[hist.length - n + k], y = top + (34 - n + k) * step + step * 0.4, bn = snap.length;
        ctx.beginPath();
        for (let i = 0; i <= bn; i++) {
          const u = i / bn, env = Math.sin(clamp(u, 0, 1) * Math.PI), v = (i === 0 || i === bn ? 0 : snap[i - 1]) * env + noise1(i * 1.3 + k * 7) * 0.05 * env;
          const x = lerp(x0, x1, u), yy = y - v * amp;
          if (i) ctx.lineTo(x, yy); else ctx.moveTo(x, yy);
        }
        ctx.lineTo(x1, y + 2); ctx.lineTo(x0, y + 2); ctx.closePath();
        ctx.fillStyle = css(rgbOf(pal.bg[0]), 1); ctx.fill();
        ctx.strokeStyle = css(mixC(rgbOf(pal.stops[2]), rgbOf(pal.stops[0]), k / Math.max(1, n - 1)), 0.35 + 0.65 * (k / Math.max(1, n - 1)));
        ctx.lineWidth = (1 + 0.9 * (k / Math.max(1, n - 1))) * sc; ctx.stroke();
      }
    },
  });

  look('orbs', 'Lava Orbs', {
    pal: 'candy', bands: 24, desc: 'Three blobs for bass, mids and highs that merge and part',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, m = Math.min(W, H);
      vgrad(F, pal.bg[0], pal.bg[1]);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const orbs = [[an.bass, 0, 0.26], [an.mid, 1, 0.2], [an.high, 2, 0.14]];
      orbs.forEach(([v, ci, base], i) => {
        const x = W * (0.5 + 0.22 * Math.sin(t * (0.23 + i * 0.11) + i * 2)), y = H * (0.5 + 0.2 * Math.cos(t * (0.19 + i * 0.07) + i * 3));
        const r = m * (base + 0.2 * v), col = rgbOf(pal.stops[ci]);
        glowAt(F, x, y, r * 1.8, col, 0.1 + 0.2 * v);
        const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
        g.addColorStop(0, css(mixC(col, WHITE, 0.22), 0.55)); g.addColorStop(0.7, css(col, 0.3)); g.addColorStop(1, css(col, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      });
      F.eachEvent(t - 0.9, t, (te, s, b, i) => {
        const age = t - te, k = age / 0.9, x = W * (0.2 + 0.6 * hash(i * 2.9)), y = H * (0.2 + 0.6 * hash(i * 5.3));
        glowAt(F, x, y, (20 + 60 * s) * sc * (1 + k), rgbOf(pal.stops[b]), 0.5 * (1 - k));
      });
      ctx.restore();
    },
  });

  look('vinyl', 'Vinyl', {
    pal: 'sepia', bands: 32, light: true, font: 'serif', desc: 'A spinning record with a pulsing groove ring',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc, S } = F, m = Math.min(W, H);
      BG.vintage(F);
      const cx = W * 0.5, cy = H * 0.5, R0 = m * 0.4 * (1 + 0.015 * an.pulse), rot = t * (33.3 / 60) * TAU;
      ctx.save(); ctx.shadowColor = 'rgba(30,15,0,0.45)'; ctx.shadowBlur = 30 * sc; ctx.shadowOffsetY = 12 * sc;
      ctx.fillStyle = '#121014'; ctx.beginPath(); ctx.arc(cx, cy, R0, 0, TAU); ctx.fill(); ctx.restore();
      ctx.lineWidth = 1;
      for (let i = 0; i < 42; i++) {
        const r = R0 * (0.36 + 0.62 * (i / 42)), band = lvl(an, i / 42);
        ctx.strokeStyle = i % 7 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,' + (0.035 + 0.07 * band).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      }
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
      const sh = ctx.createLinearGradient(-R0, 0, R0, 0);
      sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,255,0.1)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R0 * 0.98, -0.35, 0.35); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R0 * 0.98, Math.PI - 0.35, Math.PI + 0.35); ctx.closePath(); ctx.fill();
      ctx.fillStyle = pal.stops[1]; ctx.beginPath(); ctx.arc(0, 0, R0 * 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = css(mixC(rgbOf(pal.stops[1]), BLACK, 0.25), 1); ctx.beginPath(); ctx.arc(0, 0, R0 * 0.3, 0, Math.PI); ctx.fill();
      ctx.fillStyle = css(rgbOf(pal.paper), 0.9); ctx.beginPath(); ctx.arc(0, 0, R0 * 0.045, 0, TAU); ctx.fill();
      ctx.fillStyle = css(rgbOf(pal.ink), 0.9); ctx.font = '700 ' + (R0 * 0.075) + 'px ' + R.FONTS.serif; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(((S.title || 'RESONANCE') + '').toUpperCase().slice(0, 18), 0, -R0 * 0.14);
      ctx.font = (R0 * 0.05) + 'px ' + R.FONTS.serif; ctx.fillText('33 1/3 RPM', 0, R0 * 0.15);
      ctx.restore();
      ctx.save(); ctx.translate(W * 0.88, H * 0.14);
      const arm = -0.62 - 0.012 * an.bass; ctx.rotate(arm);
      ctx.strokeStyle = '#8c8c92'; ctx.lineWidth = 7 * sc; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-m * 0.25, m * 0.62); ctx.stroke();
      ctx.fillStyle = '#2a2a30'; ctx.fillRect(-m * 0.25 - 10 * sc, m * 0.62 - 6 * sc, 22 * sc, 30 * sc);
      ctx.fillStyle = '#b8b8c0'; ctx.beginPath(); ctx.arc(0, 0, 18 * sc, 0, TAU); ctx.fill();
      ctx.restore();
    },
  });

  look('kaleido', 'Kaleidoscope', {
    pal: 'vapor', bands: 40, desc: 'Eight-way mirrored petals that spin with the mids',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, m = Math.min(W, H);
      BG.stars(F);
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(t * 0.12 + an.mid * 0.5); ctx.globalCompositeOperation = 'lighter';
      const n = an.bands, wedge = TAU / 16, lw = Math.max(1.5 * sc, m * 0.006);
      // one path per band (16 mirrored copies share a colour) instead of 640 separate strokes
      for (let i = 0; i < n; i++) {
        const v = an.level[i], u = i / (n - 1), a = u * wedge, r0 = m * 0.07 + u * m * 0.12, len = (m * 0.05 + v * m * 0.26) * (0.6 + 0.8 * (1 - u * 0.5));
        const sc0 = stopAt(pal.stops, u), dots = i % 4 === 0;
        ctx.strokeStyle = css(sc0, 0.2 + 0.6 * v); ctx.lineWidth = lw; ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          for (const flip of [1, -1]) {
            const th = k * (TAU / 8) + flip * a, c = Math.cos(th), sn = Math.sin(th);
            ctx.moveTo(c * r0, sn * r0); ctx.lineTo(c * (r0 + len), sn * (r0 + len));
          }
        }
        ctx.stroke();
        if (dots) {
          ctx.fillStyle = css(mixC(sc0, WHITE, 0.4), 0.3 + 0.5 * v); ctx.beginPath();
          const dr = (2 + 5 * v) * sc;
          for (let k = 0; k < 8; k++) for (const flip of [1, -1]) { const th = k * (TAU / 8) + flip * a, x = Math.cos(th) * (r0 + len), y = Math.sin(th) * (r0 + len); ctx.moveTo(x + dr, y); ctx.arc(x, y, dr, 0, TAU); }
          ctx.fill();
        }
      }
      ctx.restore();
      glowAt(F, W / 2, H / 2, m * 0.12 * (1 + an.pulse), rgbOf(pal.stops[1]), 0.5);
    },
  });

  look('strings', 'Strings', {
    pal: 'gold', bands: 12, desc: 'Twelve strings that ring at their own frequency',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, n = an.bands, x0 = W * 0.06, x1 = W * 0.94;
      BG.stars(F);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 0; i < n; i++) {
        const v = an.level[i], y0 = H * (0.14 + 0.72 * (i / (n - 1))), amp = (4 + 50 * v) * sc, col = stopAt(pal.stops, i / (n - 1)), f = 6 + i * 0.9, mode = 1 + (i % 3);
        for (const [wid, al] of [[7 * sc, 0.12], [2 * sc, 0.9]]) {
          ctx.lineWidth = wid; ctx.strokeStyle = css(wid > 3 * sc ? col : mixC(col, WHITE, 0.4), al * (0.4 + 0.6 * v) );
          ctx.beginPath();
          for (let k = 0; k <= 64; k++) {
            const u = k / 64, y = y0 + Math.sin(u * Math.PI * mode) * Math.cos(t * f * 2 + i) * amp;
            if (k) ctx.lineTo(lerp(x0, x1, u), y); else ctx.moveTo(lerp(x0, x1, u), y);
          }
          ctx.stroke();
        }
      }
    },
  });

  look('skyline', 'Neon Skyline', {
    pal: 'cyber', bands: 36, font: 'tech', desc: 'Towers whose windows light up with the spectrum',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, n = an.bands;
      vgrad(F, pal.bg[0], css(mixC(rgbOf(pal.bg[1]), rgbOf(pal.stops[0]), 0.22), 1));
      glowAt(F, W * 0.75, H * 0.2, H * 0.3, rgbOf(pal.stops[1]), 0.18 + 0.1 * an.pulse);
      ctx.fillStyle = css(mixC(rgbOf(pal.stops[1]), WHITE, 0.6), 0.9); ctx.beginPath(); ctx.arc(W * 0.75, H * 0.2, H * 0.06, 0, TAU); ctx.fill();
      const baseY = H * 0.8, bw = W / n;
      for (let i = 0; i < n; i++) {
        const v = an.level[i], h = H * (0.1 + 0.18 * hash(i * 2.1)) + v * H * 0.34, x = i * bw, col = rgbOf(pal.colors[i % 6]);
        ctx.fillStyle = css(mixC(rgbOf(pal.bg[0]), col, 0.12), 1); ctx.fillRect(x + 1, baseY - h, bw - 2, h);
        ctx.fillStyle = css(col, 0.6 + 0.4 * v); ctx.fillRect(x + 1, baseY - h, bw - 2, 2 * sc);
        const ww = 5 * sc, wg = 9 * sc, cols = Math.max(1, Math.floor((bw - 6 * sc) / wg)), rows = Math.floor(h / wg);
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const lit = hash2(i * 13 + c, r) < 0.25 + 0.7 * v * (1 - r / rows * 0.4) && hash2(i, r * 7 + c + Math.floor(t * 2 * (1 + v))) > 0.3;
          if (lit) { ctx.fillStyle = css(mixC(col, WHITE, 0.4), 0.85); ctx.fillRect(x + 4 * sc + c * wg, baseY - h + 8 * sc + r * wg, ww, ww); }
        }
      }
      ctx.fillStyle = css(rgbOf(pal.stops[1]), 0.12); ctx.fillRect(0, baseY, W, H - baseY);
      for (let i = 0; i < n; i++) { const v = an.level[i]; ctx.fillStyle = css(rgbOf(pal.colors[i % 6]), 0.1 + 0.2 * v); ctx.fillRect(i * bw + 2, baseY + 2, bw - 4, v * H * 0.12 + 2); }
    },
  });

  look('tunnel', 'Neon Tunnel', {
    pal: 'vapor', bands: 32, desc: 'Rings rush at you, warped by the spectrum',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, m = Math.min(W, H), N = 16, seg = 24;
      vgrad(F, pal.bg[0], pal.bg[1]);
      glowAt(F, W / 2, H / 2, m * 0.5, rgbOf(pal.stops[2]), 0.15 + 0.25 * an.pulse);
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
      const ph = (t * 0.4 + an.bass * 0.05) % 1;
      for (let i = N - 1; i >= 0; i--) {
        const z = (i + ph) / N, s = Math.pow(z, 2.1), r = m * (0.03 + 0.72 * s), rot = t * 0.15 + i * 0.12 + an.mid * 0.3;
        ctx.strokeStyle = css(stopAt(pal.stops, (i / N + t * 0.05) % 1), clamp(0.15 + 0.85 * z, 0, 1) * 0.9);
        ctx.lineWidth = Math.max(1, (1 + 5 * s) * sc);
        ctx.beginPath();
        for (let k = 0; k <= seg; k++) {
          const a = (k / seg) * TAU + rot, v = lvl(an, Math.abs(((k % seg) / seg) * 2 - 1)), rr = r * (1 + 0.28 * v * z);
          const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.82;
          if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.closePath(); ctx.stroke();
      }
      ctx.restore();
    },
  });

  look('warp', 'Warp Stars', {
    pal: 'glacier', bands: 24, desc: 'A starfield streaking past, longer on the bass',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F, m = Math.max(W, H);
      vgrad(F, pal.bg[0], pal.bg[1]);
      glowAt(F, W / 2, H / 2, m * 0.35, rgbOf(pal.stops[1]), 0.08 + 0.2 * an.pulse);
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.lineCap = 'round';
      const stretch = 0.012 + 0.06 * an.bass + 0.03 * F.beat.pulse;
      for (let i = 0; i < 240; i++) {
        const a = hash(i) * TAU, z = (hash(i + 0.5) + t * (0.12 + 0.2 * hash(i + 3))) % 1, z2 = Math.max(0, z - stretch);
        const r1 = Math.pow(z, 2.6) * m * 0.75, r2 = Math.pow(z2, 2.6) * m * 0.75;
        ctx.strokeStyle = css(mixC(stopAt(pal.stops, hash(i + 7)), WHITE, 0.4), clamp(z * 1.3, 0, 1));
        ctx.lineWidth = Math.max(1, (0.6 + 2.6 * z) * sc);
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
      }
      ctx.restore();
    },
  });

  look('rain', 'Rain on Glass', {
    pal: 'tide', bands: 24, desc: 'Drops form on the pane with every hit and slide down',
    draw(F) {
      const { ctx, W, H, t, an, pal, sc } = F;
      vgrad(F, pal.bg[0], pal.bg[1]);
      for (let i = 0; i < 22; i++) {
        const x = W * hash(i), y = H * (0.25 + 0.6 * hash(i + 9)), r = (40 + 90 * hash(i + 17)) * sc * (1 + 0.1 * an.pulse);
        glowAt(F, x, y, r, rgbOf(pal.colors[i % 6]), 0.16 + 0.1 * an.bass * hash(i + 4));
      }
      const life = 5;
      F.eachEvent(t - life, t, (te, s, b, i) => {
        const age = t - te, x = W * (0.04 + 0.92 * hash(i * 4.7)), y0 = H * (0.05 + 0.6 * hash(i * 9.1)), r = (3 + 11 * s * (0.5 + hash(i))) * sc;
        const slide = Math.pow(age, 1.6) * (14 + 36 * hash(i + 2)) * sc * (r / (8 * sc)), y = y0 + slide, grow = smoothstep(0, 0.25, age), a = 1 - smoothstep(life - 1.2, life, age);
        if (slide > 8 * sc) { const g = ctx.createLinearGradient(0, y0, 0, y); g.addColorStop(0, css(WHITE, 0)); g.addColorStop(1, css(WHITE, 0.16 * a)); ctx.fillStyle = g; ctx.fillRect(x - r * 0.25, y0, r * 0.5, slide); }
        ctx.fillStyle = css(rgbOf(pal.stops[b]), 0.18 * a * grow); ctx.beginPath(); ctx.ellipse(x, y, r * grow, r * 1.25 * grow, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = css(WHITE, 0.45 * a * grow); ctx.lineWidth = Math.max(1, sc); ctx.stroke();
        ctx.fillStyle = css(WHITE, 0.8 * a * grow); ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.4, r * 0.22, r * 0.3, 0.4, 0, TAU); ctx.fill();
      });
      spectrumBars(ctx, W * 0.06, W * 0.94, H * 0.97, H * 0.07, an, pal, { alpha: 0.35, gap: 0.45, sc });
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
