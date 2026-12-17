/*
 * MIDI engine and the falling-note looks.
 *
 * Everything is drawn in a "virtual" space where notes fall downward onto a keyboard at the bottom.
 * The scene is then rotated or flipped onto the screen for the other orientations:
 *   down  : keys at the bottom, notes fall            up   : keys at the top, notes rise
 *   left  : keys on the left, notes scroll leftwards  (DAW piano roll)
 *   right : keys on the right, notes scroll rightwards
 * Hit effects are stateless: they are computed from the note start times, so scrubbing and
 * offline rendering give exactly the same picture as live playback.
 */
(function (R) {
  'use strict';
  const U = R.util;
  const { TAU, clamp, lerp, rgbOf, css, mixC, WHITE, BLACK, stopAt, rrx, hash, hash2, noise1, smoothstep, lowerBound, staticLayer, spectrumBars, isBlack } = U;

  /* ------------------------------------------------------------ orientation */

  function orientOf(orient, W, H) {
    let o;
    if (orient === 'up') o = { VW: W, VH: H, m: [1, 0, 0, -1, 0, H], vertical: false };
    else if (orient === 'left') o = { VW: H, VH: W, m: [0, -1, -1, 0, W, H], vertical: true };
    else if (orient === 'right') o = { VW: H, VH: W, m: [0, -1, 1, 0, 0, H], vertical: true };
    else o = { VW: W, VH: H, m: [1, 0, 0, 1, 0, 0], vertical: false };
    const [a, b, c, d] = o.m;
    const det = a * d - b * c;
    o.inv = [d / det, -b / det, -c / det, a / det]; // undoes the rotation so text stays upright
    return o;
  }

  /* upright text inside the rotated scene */
  function vtext(F, txt, x, y, font, fill, align, base) {
    const ctx = F.ctx, i = F.o.inv;
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(i[0], i[1], i[2], i[3], 0, 0);
    ctx.font = font;
    ctx.fillStyle = fill;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = base || 'alphabetic';
    ctx.fillText(txt, 0, 0);
    ctx.restore();
  }

  /* ----------------------------------------------------------------- layout */

  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  function layoutFor(midi, VW, S, geom) {
    const key = Math.round(VW) + ':' + (S.drums ? 1 : 0) + ':' + geom;
    if (midi._lay && midi._lay.key === key) return midi._lay;
    let lo = 127, hi = 0;
    for (const n of midi.notes) {
      if (n.drum && !S.drums) continue;
      if (n.pitch < lo) lo = n.pitch;
      if (n.pitch > hi) hi = n.pitch;
    }
    if (lo > hi) { lo = 48; hi = 84; }
    lo -= 1; hi += 1;
    while (hi - lo < 35) { lo--; if (hi - lo < 35) hi++; }
    lo = clamp(lo, 0, 127); hi = clamp(hi, 0, 127);
    const keys = new Array(128).fill(null);
    if (geom === 'piano') {
      while (isBlack(lo) && lo > 0) lo--;
      while (isBlack(hi) && hi < 127) hi++;
      let whites = 0;
      for (let p = lo; p <= hi; p++) if (!isBlack(p)) whites++;
      const ww = VW / whites, bw = ww * 0.62;
      let cnt = 0;
      for (let p = lo; p <= hi; p++) {
        if (isBlack(p)) keys[p] = { p, black: true, x: cnt * ww - bw / 2, w: bw };
        else { keys[p] = { p, black: false, x: cnt * ww, w: ww }; cnt++; }
      }
      return (midi._lay = { key, lo, hi, keys, ww });
    }
    const w = VW / (hi - lo + 1);
    for (let p = lo; p <= hi; p++) keys[p] = { p, black: isBlack(p), x: (p - lo) * w, w };
    return (midi._lay = { key, lo, hi, keys, ww: w });
  }

  function gridBeats(F) {
    const { S, midi } = F;
    if (!(S.bpm > 0)) return midi.beats;
    const key = S.bpm + ':' + (S.beatOffset || 0);
    if (midi._grid && midi._grid.key === key) return midi._grid.beats;
    const spb = 60 / S.bpm, off = (S.beatOffset || 0) / 1000, beats = [];
    for (let k = 0; k < 20000; k++) {
      const t = off + k * spb;
      if (t > midi.duration + 2) break;
      if (t >= 0) beats.push({ t, bar: k % 4 === 0 });
    }
    midi._grid = { key, beats };
    return beats;
  }

  /* ------------------------------------------------------------------ skins */
  /* key colours per look; each returns { w0, w1, b0, b1, base, edge, line, label, outline } */

  const SKIN = {
    ivory: () => ({ w0: '#fbfaff', w1: '#cdcad8', b0: '#2f2d38', b1: '#0b0a0f', base: '#0b0b0f', edge: 'rgba(0,0,0,.28)' }),
    glass: (p) => ({ w0: '#e6eef8', w1: '#a4b6cc', b0: '#1b2433', b1: '#05080d', base: '#05080d', edge: css(rgbOf(p.stops[0]), 0.35) }),
    pearl: () => ({ w0: '#f8fcff', w1: '#c3d8ec', b0: '#1f3b54', b1: '#07141f', base: '#06121c', edge: 'rgba(0,30,60,.25)' }),
    paper: (p) => ({ w0: p.paper, w1: p.paperDeep, b0: p.ink, b1: p.ink, base: p.paperDeep, edge: css(rgbOf(p.ink), 0.55), line: p.ink, label: css(rgbOf(p.ink), 0.6) }),
    brass: () => ({ w0: '#f3e8cb', w1: '#cdb983', b0: '#3d2b17', b1: '#150e06', base: '#2a1c0d', edge: '#8a6a2f' }),
    mono: (p) => ({ w0: null, b0: null, base: p.bg[0], line: p.stops[0], label: css(rgbOf(p.stops[0]), 0.75), outline: true }),
    darkneon: (p) => ({ w0: null, b0: null, base: '#05030a', line: p.stops[1], label: null, outline: true, glow: true }),
    chrome: () => ({ w0: '#fff4ff', w1: '#b6a2d8', b0: '#2c1248', b1: '#0e0521', base: '#0e0521', edge: 'rgba(255,255,255,.4)' }),
    pixel: (p) => ({ w0: '#ffffff', w1: '#d3d3e6', b0: '#34345a', b1: '#34345a', base: p.bg[0], edge: '#14142c', chunky: true }),
    blueprint: (p) => ({ w0: null, b0: null, base: p.bg[0], line: p.stops[0], label: css(rgbOf(p.stops[0]), 0.8), outline: true, thin: true }),
    candy: (p) => ({ w0: '#ffffff', w1: '#ffdcee', b0: p.colors[0], b1: css(mixC(rgbOf(p.colors[0]), BLACK, 0.25), 1), base: p.bg[1], edge: 'rgba(255,255,255,.6)' }),
    chalk: () => ({ w0: null, b0: 'rgba(255,255,255,.55)', base: 'rgba(255,255,255,0)', line: 'rgba(255,255,255,.7)', outline: true, solidBlack: true }),
    lcd: (p) => ({ w0: p.stops[0], w1: css(mixC(rgbOf(p.stops[0]), rgbOf(p.bg[1]), 0.25), 1), b0: p.bg[1], b1: p.bg[0], base: p.bg[0], edge: p.bg[1], chunky: true }),
  };

  /* ---------------------------------------------------------------- hit fx */
  /* h = { x, y, w, age, life, c, vel, seed } in virtual space */

  const FX = {
    none() {},
    sparks(F, h) {
      const { ctx, sc } = F, k = h.age / h.life, a = 1 - k;
      ctx.fillStyle = css(mixC(h.c, WHITE, 0.5), a);
      for (let i = 0; i < 9; i++) {
        const ang = -Math.PI / 2 + (hash(h.seed + i) - 0.5) * 2.4;
        const sp = (90 + 190 * hash(h.seed + i * 3.1)) * h.vel * sc;
        const x = h.x + Math.cos(ang) * sp * h.age;
        const y = h.y + Math.sin(ang) * sp * h.age + 260 * sc * h.age * h.age;
        const s = (2.4 + 2 * hash(h.seed + i * 7)) * sc * (1 - k * 0.6);
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
    },
    ripples(F, h) {
      const { ctx, sc } = F, k = h.age / h.life;
      ctx.lineWidth = 2 * sc;
      for (let i = 0; i < 3; i++) {
        const kk = k - i * 0.14;
        if (kk <= 0) continue;
        const r = (h.w * 0.6 + kk * 150 * sc) * (0.6 + h.vel * 0.6);
        ctx.strokeStyle = css(mixC(h.c, WHITE, 0.55), (1 - kk) * 0.7);
        ctx.beginPath();
        ctx.ellipse(h.x, h.y, r, r * 0.26, 0, 0, TAU);
        ctx.stroke();
      }
      // a short splash of droplets
      ctx.fillStyle = css(mixC(h.c, WHITE, 0.7), (1 - k) * 0.8);
      for (let i = 0; i < 5; i++) {
        const sx = (hash(h.seed + i) - 0.5) * 2;
        const x = h.x + sx * 34 * sc * k * 2;
        const y = h.y - Math.sin(Math.min(1, k * 1.6) * Math.PI) * (26 + 40 * hash(h.seed + i * 5)) * sc * h.vel;
        ctx.beginPath();
        ctx.arc(x, y, (1.4 + hash(h.seed + i * 9)) * sc, 0, TAU);
        ctx.fill();
      }
    },
    ring(F, h) {
      const { ctx, sc } = F, k = h.age / h.life;
      ctx.lineWidth = (3 - 2 * k) * sc;
      ctx.strokeStyle = css(mixC(h.c, WHITE, 0.4), (1 - k) * 0.85);
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.w * 0.4 + k * 70 * sc * (0.7 + h.vel * 0.5), 0, TAU);
      ctx.stroke();
    },
    pixels(F, h) {
      const { ctx, sc } = F, k = h.age / h.life, P = Math.max(3, Math.round(6 * sc));
      ctx.fillStyle = css(mixC(h.c, WHITE, 0.35), 1 - k);
      for (let i = 0; i < 8; i++) {
        const ang = -Math.PI / 2 + (hash(h.seed + i) - 0.5) * 2.8;
        const sp = (70 + 150 * hash(h.seed + i * 3.7)) * sc;
        const x = Math.round((h.x + Math.cos(ang) * sp * h.age) / P) * P;
        const y = Math.round((h.y + Math.sin(ang) * sp * h.age + 200 * sc * h.age * h.age) / P) * P;
        ctx.fillRect(x, y, P, P);
      }
    },
    ink(F, h) {
      const { ctx, sc } = F, k = h.age / h.life;
      ctx.fillStyle = css(mixC(h.c, rgbOf(F.pal.ink), 0.5), (1 - k) * 0.55);
      for (let i = 0; i < 6; i++) {
        const ang = hash(h.seed + i) * TAU;
        const d = (8 + 26 * hash(h.seed + i * 4.3)) * sc * Math.sqrt(k + 0.05) * (0.6 + h.vel);
        const r = (2 + 7 * hash(h.seed + i * 8.1)) * sc * (0.5 + k * 0.7);
        ctx.beginPath();
        ctx.arc(h.x + Math.cos(ang) * d, h.y - Math.abs(Math.sin(ang)) * d, r, 0, TAU);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(h.x, h.y, h.w * (0.5 + k), h.w * 0.22 * (0.5 + k), 0, 0, TAU);
      ctx.fill();
    },
    binary(F, h) {
      const k = h.age / h.life, sc = F.sc;
      for (let i = 0; i < 6; i++) {
        const x = h.x + (hash(h.seed + i) - 0.5) * h.w * 2.4;
        const y = h.y - (14 + k * 90 * (0.6 + hash(h.seed + i * 2))) * sc;
        vtext(F, hash(h.seed + i * 11 + Math.floor(F.t * 8)) > 0.5 ? '1' : '0', x, y, (13 * sc) + 'px ' + R.FONTS.mono, css(mixC(h.c, WHITE, 0.4), (1 - k) * 0.9), 'center', 'middle');
      }
    },
    confetti(F, h) {
      const { ctx, sc } = F, k = h.age / h.life;
      for (let i = 0; i < 7; i++) {
        const ang = -Math.PI / 2 + (hash(h.seed + i) - 0.5) * 2.2;
        const sp = (70 + 120 * hash(h.seed + i * 2.2)) * sc;
        const x = h.x + Math.cos(ang) * sp * h.age;
        const y = h.y + Math.sin(ang) * sp * h.age + 300 * sc * h.age * h.age;
        const col = rgbOf(F.pal.colors[Math.floor(hash(h.seed + i * 6) * 6)]);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(hash(h.seed + i * 5) * TAU + h.age * (4 + 6 * hash(h.seed + i)));
        ctx.fillStyle = css(col, 1 - k * k);
        ctx.fillRect(-4 * sc, -2.5 * sc, 8 * sc, 5 * sc);
        ctx.restore();
      }
    },
    bubbles(F, h) {
      const { ctx, sc } = F, k = h.age / h.life;
      ctx.lineWidth = 1.6 * sc;
      for (let i = 0; i < 5; i++) {
        const x = h.x + (hash(h.seed + i) - 0.5) * h.w * 1.6 + Math.sin(h.age * 6 + i) * 4 * sc;
        const y = h.y - (10 + k * 120 * (0.5 + hash(h.seed + i * 3))) * sc;
        const r = (3 + 5 * hash(h.seed + i * 9)) * sc;
        ctx.strokeStyle = css(mixC(h.c, WHITE, 0.6), (1 - k) * 0.8);
        ctx.fillStyle = css(WHITE, (1 - k) * 0.15);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    },
    burst(F, h) {
      const { ctx, sc } = F, k = h.age / h.life;
      const cx = h.x, cy = h.y - 40 * sc * Math.min(1, h.age * 3) - 70 * sc * h.vel;
      const n = 22, R0 = (90 + 90 * h.vel) * sc * (1 - Math.pow(1 - Math.min(1, k * 1.4), 2));
      ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * TAU + hash(h.seed) * 6;
        const r = R0 * (0.75 + 0.25 * hash(h.seed + i));
        const droop = 40 * sc * k * k;
        const x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r + droop;
        ctx.strokeStyle = css(mixC(h.c, WHITE, 0.45 * (1 - k)), (1 - k) * 0.95);
        ctx.lineWidth = Math.max(1, (2.6 - 1.8 * k) * sc);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r * 0.7, cy + Math.sin(ang) * r * 0.7 + droop * 0.7);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    },
  };

  /* ------------------------------------------------------------ note shapes */
  /* (F, n, r:{x,y,w,h}, c:[r,g,b], st:{active,age,vel,black,prog}) */

  const NOTE = {
    neon(F, n, r, c, st) {
      const { ctx, sc } = F;
      const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
      g.addColorStop(0, css(c, 0.74));
      g.addColorStop(1, css(mixC(c, WHITE, 0.25), 1));
      ctx.fillStyle = g;
      if (st.active) { ctx.shadowColor = css(c, 0.85); ctx.shadowBlur = 16 * sc; }
      rrx(ctx, r.x, r.y, r.w, r.h, Math.min(r.w * 0.3, 7 * sc), Math.min(r.w * 0.3, 5 * sc));
      ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.max(1, sc * 0.9);
      ctx.stroke();
    },
    glass(F, n, r, c, st) {
      const { ctx, sc } = F;
      const g = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0);
      g.addColorStop(0, css(c, st.active ? 0.62 : 0.4));
      g.addColorStop(0.5, css(mixC(c, WHITE, 0.3), st.active ? 0.5 : 0.26));
      g.addColorStop(1, css(c, st.active ? 0.62 : 0.4));
      ctx.fillStyle = g;
      if (st.active) { ctx.shadowColor = css(c, 0.8); ctx.shadowBlur = 18 * sc; }
      rrx(ctx, r.x, r.y, r.w, r.h, Math.min(r.w * 0.25, 6 * sc), Math.min(r.w * 0.25, 6 * sc));
      ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
      ctx.strokeStyle = css(WHITE, 0.55);
      ctx.lineWidth = Math.max(1, sc);
      ctx.stroke();
      ctx.fillStyle = css(WHITE, 0.4);
      ctx.fillRect(r.x + r.w * 0.16, r.y + 4 * sc, Math.max(1.5, r.w * 0.08), Math.max(0, r.h - 8 * sc));
    },
    drop(F, n, r, c, st) {
      const { ctx, sc } = F, { x, y, w, h } = r, cx = x + w / 2, R = w / 2;
      ctx.beginPath();
      if (h <= w * 1.15) ctx.ellipse(cx, y + h / 2, w / 2, Math.max(1, h / 2), 0, 0, TAU);
      else {
        const yb = y + h;
        ctx.moveTo(cx, y);
        ctx.bezierCurveTo(cx, y + h * 0.4, x, yb - R * 1.8, x, yb - R);
        ctx.arc(cx, yb - R, R, Math.PI, 0, true);
        ctx.bezierCurveTo(x + w, yb - R * 1.8, cx, y + h * 0.4, cx, y);
      }
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, css(c, 0.08));
      g.addColorStop(0.55, css(c, 0.55));
      g.addColorStop(1, css(mixC(c, WHITE, 0.2), 0.95));
      ctx.fillStyle = g;
      if (st.active) { ctx.shadowColor = css(c, 0.8); ctx.shadowBlur = 14 * sc; }
      ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
      ctx.strokeStyle = css(WHITE, 0.4);
      ctx.lineWidth = Math.max(1, sc);
      ctx.stroke();
      ctx.fillStyle = css(WHITE, 0.6);
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.2, Math.min(y + h - R * 1.2, y + h * 0.9) , Math.max(1, w * 0.1), Math.max(1, w * 0.2), 0.3, 0, TAU);
      ctx.fill();
    },
    paper(F, n, r, c, st) {
      const { ctx, sc, pal } = F, { x, y, w, h } = r;
      const seed = n.t0 * 31 + n.pitch, j = (i) => (hash(seed + i) - 0.5) * 2.4 * sc;
      const sx = clamp(Math.round(h / (18 * sc)), 1, 28);
      const path = (ox, oy) => {
        ctx.beginPath();
        ctx.moveTo(x + ox + j(0), y + oy + j(1));
        ctx.lineTo(x + ox + w + j(2), y + oy + j(3));
        for (let i = 1; i <= sx; i++) ctx.lineTo(x + ox + w + j(4 + i), y + oy + (h * i) / sx + (i < sx ? j(50 + i) : j(5)));
        ctx.lineTo(x + ox + j(6), y + oy + h + j(7));
        for (let i = sx - 1; i >= 1; i--) ctx.lineTo(x + ox + j(100 + i), y + oy + (h * i) / sx);
        ctx.closePath();
      };
      const lift = st.active ? 3 * sc : 0;
      path(3 * sc + lift, 4 * sc + lift);
      ctx.fillStyle = css(rgbOf(pal.ink), 0.2);
      ctx.fill();
      path(-lift * 0.4, -lift * 0.4);
      ctx.fillStyle = css(mixC(c, rgbOf(pal.paper), 0.1), 1);
      ctx.fill();
      ctx.strokeStyle = css(mixC(c, WHITE, 0.4), 0.9);
      ctx.lineWidth = Math.max(1, sc);
      ctx.stroke();
      ctx.fillStyle = css(WHITE, 0.16);
      ctx.fillRect(x + w * 0.12, y + 3 * sc, Math.max(1, w * 0.1), Math.max(0, h - 6 * sc));
    },
    punch(F, n, r, c, st) {
      const { ctx, sc, pal } = F;
      rrx(ctx, r.x, r.y, r.w, r.h, Math.min(r.w * 0.4, 4 * sc), Math.min(r.w * 0.4, 4 * sc));
      ctx.fillStyle = st.active ? css(mixC(c, WHITE, 0.55), 1) : css(rgbOf(pal.ink), 0.9);
      if (st.active) { ctx.shadowColor = css(c, 0.9); ctx.shadowBlur = 14 * sc; }
      ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
      ctx.strokeStyle = css(mixC(c, rgbOf(pal.paperDeep), 0.4), 0.75);
      ctx.lineWidth = Math.max(1.2, 1.6 * sc);
      ctx.stroke();
    },
    ascii(F, n, r, c, st) {
      const { ctx, sc } = F, cell = Math.max(9, 14 * sc);
      ctx.fillStyle = css(c, st.active ? 0.3 : 0.14);
      ctx.fillRect(r.x, r.y, r.w, r.h);
      const rows = Math.max(1, Math.floor(r.h / cell));
      const px = Math.min(cell * 1.05, r.w * 1.15);
      const font = '700 ' + px + 'px ' + R.FONTS.mono;
      const slot = Math.floor(F.t * 6);
      for (let i = 0; i < rows; i++) {
        const head = i === rows - 1;
        const ch = head ? NOTE_NAMES[n.pitch % 12][0] : hash(n.pitch * 13 + i + (st.active ? slot : 0)) > 0.5 ? '1' : '0';
        vtext(F, ch, r.x + r.w / 2, r.y + (i + 0.5) * (r.h / rows), font, css(head ? mixC(c, WHITE, 0.6) : c, head ? 1 : 0.78), 'center', 'middle');
      }
      ctx.strokeStyle = css(c, 0.55);
      ctx.lineWidth = Math.max(1, sc);
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    },
    tube(F, n, r, c, st) {
      const { ctx, sc } = F;
      const fl = hash(n.t0 * 7 + Math.floor(F.t * 16)) > 0.965 ? 0.35 : 1;
      const lw = Math.max(1, Math.min(r.w * 0.28, 7 * sc));
      const x = r.x + lw / 2, y = r.y + lw / 2, w = r.w - lw, h = r.h - lw;
      if (w < 0.5 || h < 0.5) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [wid, al] of [[lw * 3.2, 0.1], [lw * 1.8, 0.28]]) {
        ctx.lineWidth = wid;
        ctx.strokeStyle = css(c, al * fl * (st.active ? 1.5 : 1));
        rrx(ctx, x, y, w, h, Math.min(w / 2, 10 * sc), Math.min(w / 2, 10 * sc));
        ctx.stroke();
      }
      ctx.restore();
      ctx.lineWidth = lw * 0.55;
      ctx.strokeStyle = css(mixC(c, WHITE, 0.82), fl);
      rrx(ctx, x, y, w, h, Math.min(w / 2, 10 * sc), Math.min(w / 2, 10 * sc));
      ctx.stroke();
      ctx.fillStyle = css(c, st.active ? 0.3 : 0.08);
      ctx.fill();
    },
    glitch(F, n, r, c, st) {
      const { ctx, sc, pal } = F, { x, y, w, h } = r;
      const j = st.active ? (hash(n.t0 + Math.floor(F.t * 30)) - 0.5) * 8 * sc : 0;
      ctx.fillStyle = css(c, st.active ? 0.34 : 0.14);
      ctx.fillRect(x, y, w, h);
      ctx.lineWidth = Math.max(1.4, 2 * sc);
      ctx.strokeStyle = css(rgbOf(pal.stops[0]), 0.8);
      ctx.strokeRect(x - 2 * sc + j, y, w, h);
      ctx.strokeStyle = css(rgbOf(pal.stops[1]), 0.8);
      ctx.strokeRect(x + 2 * sc - j, y, w, h);
      ctx.strokeStyle = css(mixC(c, WHITE, 0.7), 0.95);
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = css(WHITE, 0.35);
      ctx.fillRect(x, y + h - 3 * sc, w, 3 * sc);
    },
    chrome(F, n, r, c, st) {
      const { ctx, sc, pal } = F;
      const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
      const a = rgbOf(pal.stops[0]), b = rgbOf(pal.stops[2]);
      g.addColorStop(0, css(mixC(a, WHITE, 0.45), 1));
      g.addColorStop(0.48, css(mixC(c, WHITE, 0.7), 1));
      g.addColorStop(0.5, css(mixC(b, BLACK, 0.2), 1));
      g.addColorStop(1, css(mixC(c, b, 0.5), 1));
      ctx.fillStyle = g;
      if (st.active) { ctx.shadowColor = css(c, 0.9); ctx.shadowBlur = 18 * sc; }
      rrx(ctx, r.x, r.y, r.w, r.h, Math.min(r.w * 0.2, 5 * sc), Math.min(r.w * 0.2, 5 * sc));
      ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
      ctx.strokeStyle = css(WHITE, 0.6);
      ctx.lineWidth = Math.max(1, sc);
      ctx.stroke();
    },
    pixel(F, n, r, c, st) {
      const { ctx, sc } = F, P = Math.max(4, Math.round(7 * sc));
      const x0 = Math.round(r.x / P) * P, y0 = Math.round(r.y / P) * P;
      const w = Math.max(P, Math.round(r.w / P) * P), h = Math.max(P, Math.round(r.h / P) * P);
      ctx.fillStyle = css(mixC(c, BLACK, 0.45), 1);
      ctx.fillRect(x0, y0, w, h);
      ctx.fillStyle = css(c, 1);
      ctx.fillRect(x0 + P / 2, y0 + P / 2, Math.max(P / 2, w - P), Math.max(P / 2, h - P));
      ctx.fillStyle = css(mixC(c, WHITE, st.active ? 0.8 : 0.5), 1);
      ctx.fillRect(x0 + P / 2, y0 + P / 2, Math.max(P / 2, w - P), P / 2);
      ctx.fillRect(x0 + P / 2, y0 + P / 2, P / 2, Math.max(P / 2, h - P));
    },
    jelly(F, n, r, c, st) {
      const { ctx, sc } = F;
      const sq = st.active ? 1 + 0.14 * Math.sin(Math.min(1, st.age * 5) * Math.PI) : 1;
      const w = r.w * sq, x = r.x - (w - r.w) / 2;
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, css(mixC(c, BLACK, 0.12), 1));
      g.addColorStop(0.45, css(mixC(c, WHITE, 0.2), 1));
      g.addColorStop(1, css(mixC(c, BLACK, 0.2), 1));
      ctx.fillStyle = g;
      rrx(ctx, x, r.y, w, r.h, w / 2, w / 2);
      ctx.fill();
      ctx.fillStyle = css(WHITE, 0.5);
      rrx(ctx, x + w * 0.16, r.y + w * 0.3, Math.max(2, w * 0.14), Math.max(0, r.h - w * 0.9), w * 0.07, w * 0.07);
      ctx.fill();
      ctx.strokeStyle = css(WHITE, 0.45);
      ctx.lineWidth = Math.max(1, sc);
      rrx(ctx, x, r.y, w, r.h, w / 2, w / 2);
      ctx.stroke();
    },
    gem(F, n, r, c, st) {
      const { ctx, sc } = F, { x, y, w, h } = r, cut = Math.min(w * 0.35, h * 0.3, 10 * sc);
      ctx.beginPath();
      ctx.moveTo(x + cut, y); ctx.lineTo(x + w - cut, y); ctx.lineTo(x + w, y + cut);
      ctx.lineTo(x + w, y + h - cut); ctx.lineTo(x + w - cut, y + h); ctx.lineTo(x + cut, y + h);
      ctx.lineTo(x, y + h - cut); ctx.lineTo(x, y + cut); ctx.closePath();
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, css(mixC(c, WHITE, 0.45), 1));
      g.addColorStop(0.5, css(c, 1));
      g.addColorStop(1, css(mixC(c, BLACK, 0.4), 1));
      ctx.fillStyle = g;
      if (st.active) { ctx.shadowColor = css(c, 0.9); ctx.shadowBlur = 16 * sc; }
      ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
      ctx.strokeStyle = css(WHITE, 0.55);
      ctx.lineWidth = Math.max(1, sc);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + cut, y); ctx.lineTo(x + w * 0.5, y + Math.min(h * 0.5, w * 0.7)); ctx.lineTo(x + w - cut, y);
      ctx.moveTo(x + w * 0.5, y + Math.min(h * 0.5, w * 0.7)); ctx.lineTo(x + w * 0.5, y + h);
      ctx.strokeStyle = css(WHITE, 0.25);
      ctx.stroke();
      const sweep = (((n.t0 * 3 + F.t * 0.6) % 1) + 1) % 1;
      ctx.fillStyle = css(WHITE, 0.22 * Math.sin(sweep * Math.PI));
      ctx.fillRect(x + w * 0.1, y + sweep * h * 0.9, w * 0.8, Math.max(2, 4 * sc));
    },
    chalk(F, n, r, c, st) {
      const { ctx, sc } = F, { x, y, w, h } = r;
      const col = mixC(c, WHITE, 0.45);
      ctx.fillStyle = css(col, st.active ? 0.3 : 0.16);
      ctx.fillRect(x, y, w, h);
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.strokeStyle = css(col, 0.5);
      ctx.lineWidth = Math.max(1, 1.4 * sc);
      const gap = 9 * sc;
      ctx.beginPath();
      for (let yy = y - w; yy < y + h; yy += gap) { ctx.moveTo(x, yy + w); ctx.lineTo(x + w, yy); }
      ctx.stroke();
      ctx.restore();
      const seed = n.t0 * 17 + n.pitch, j = (i) => (hash(seed + i) - 0.5) * 2 * sc;
      ctx.strokeStyle = css(col, 0.95);
      ctx.lineWidth = Math.max(1.4, 2.2 * sc);
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x + j(1), y + j(2)); ctx.lineTo(x + w + j(3), y + j(4));
      ctx.lineTo(x + w + j(5), y + h + j(6)); ctx.lineTo(x + j(7), y + h + j(8)); ctx.closePath();
      ctx.stroke();
    },
    lcd(F, n, r, c, st) {
      const { ctx, pal, sc } = F, cell = Math.max(5, r.w);
      const dark = rgbOf(pal.bg[1]), darkest = rgbOf(pal.bg[0]);
      const rows = Math.max(1, Math.round(r.h / cell));
      const rh = r.h / rows;
      for (let i = 0; i < rows; i++) {
        ctx.fillStyle = css(i === rows - 1 && st.active ? darkest : mixC(dark, darkest, i / rows * 0.6), 1);
        ctx.fillRect(r.x + 0.5, r.y + i * rh + 0.5, r.w - 1, Math.max(1, rh - 1.5 * Math.max(1, sc)));
      }
    },
    cell(F, n, r, c, st) {
      const { ctx, sc } = F, cell = Math.max(6, r.w), g = Math.max(1.5, 2.5 * sc);
      const rows = Math.max(1, Math.round(r.h / cell));
      const rh = r.h / rows;
      for (let i = 0; i < rows; i++) {
        const head = i === rows - 1;
        ctx.fillStyle = css(mixC(c, WHITE, head ? 0.5 : 0), 0.35 + 0.65 * (i + 1) / rows);
        if (head && st.active) { ctx.shadowColor = css(c, 0.9); ctx.shadowBlur = 14 * sc; }
        rrx(ctx, r.x + g / 2, r.y + i * rh + g / 2, r.w - g, rh - g, 4 * sc, 4 * sc);
        ctx.fill();
        ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
      }
    },
    stroke(F, n, r, c, st) {
      const { ctx, sc, pal } = F, { x, y, w, h } = r, cx = x + w / 2;
      const ink = mixC(c, rgbOf(pal.ink), 0.55);
      for (let pass = 0; pass < 3; pass++) {
        const o = (pass - 1) * 1.6 * sc, ww = w * (1 - pass * 0.1);
        ctx.fillStyle = css(ink, pass === 0 ? 0.22 : pass === 1 ? 0.55 : 0.9);
        ctx.beginPath();
        ctx.moveTo(cx + o, y);
        ctx.quadraticCurveTo(cx + ww * 0.5 + o + noise1(n.t0 * 9) * 3 * sc, y + h * 0.35, cx + ww * 0.5 + o, y + h - ww * 0.4);
        ctx.arc(cx + o, y + h - ww * 0.4, ww * 0.5, 0, Math.PI);
        ctx.quadraticCurveTo(cx - ww * 0.5 + o - noise1(n.t0 * 5) * 3 * sc, y + h * 0.35, cx + o, y);
        ctx.fill();
      }
      if (st.active) {
        ctx.fillStyle = css(c, 0.5);
        ctx.beginPath();
        ctx.ellipse(cx, y + h, w * 0.8, w * 0.35, 0, 0, TAU);
        ctx.fill();
      }
    },
    comet(F, n, r, c, st) {
      const { ctx, sc } = F, { x, y, w, h } = r, cx = x + w / 2;
      const tw = Math.max(2, w * 0.28);
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, css(c, 0));
      g.addColorStop(1, css(mixC(c, WHITE, 0.4), 0.95));
      ctx.fillStyle = g;
      ctx.fillRect(cx - tw / 2, y, tw, h);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const hr = Math.max(3, w * 0.5);
      const rg = ctx.createRadialGradient(cx, y + h, 0, cx, y + h, hr * 2.6);
      rg.addColorStop(0, css(mixC(c, WHITE, 0.7), 0.95));
      rg.addColorStop(0.4, css(c, 0.4));
      rg.addColorStop(1, css(c, 0));
      ctx.fillStyle = rg;
      ctx.fillRect(cx - hr * 2.6, y + h - hr * 2.6, hr * 5.2, hr * 5.2);
      ctx.restore();
      void sc;
    },
    draft(F, n, r, c, st) {
      const { ctx, sc, pal } = F, { x, y, w, h } = r;
      const line = rgbOf(pal.stops[0]);
      ctx.fillStyle = css(line, st.active ? 0.3 : 0.1);
      ctx.fillRect(x, y, w, h);
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.strokeStyle = css(line, 0.4);
      ctx.lineWidth = Math.max(1, sc);
      ctx.beginPath();
      for (let yy = y - w; yy < y + h; yy += 7 * sc) { ctx.moveTo(x, yy + w); ctx.lineTo(x + w, yy); }
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = css(line, 0.95);
      ctx.lineWidth = Math.max(1, 1.4 * sc);
      ctx.strokeRect(x, y, w, h);
      ctx.beginPath();
      ctx.moveTo(x - 5 * sc, y); ctx.lineTo(x + w + 5 * sc, y);
      ctx.moveTo(x - 5 * sc, y + h); ctx.lineTo(x + w + 5 * sc, y + h);
      ctx.stroke();
    },
  };

  /* ------------------------------------------------------------ backgrounds */

  const palKey = (p) => p.id + p.bg.join() + p.stops.join();

  function vgrad(F, c0, c1) {
    const g = F.ctx.createLinearGradient(0, 0, 0, F.VH);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    F.ctx.fillStyle = g;
    F.ctx.fillRect(0, 0, F.VW, F.VH);
  }
  function glowAt(F, x, y, r, col, a) {
    const g = F.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, css(col, a)); g.addColorStop(1, css(col, 0));
    F.ctx.fillStyle = g;
    F.ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function scanlines(g, W, H, step, a) {
    g.fillStyle = 'rgba(0,0,0,' + a + ')';
    for (let y = 0; y < H; y += step) g.fillRect(0, y, W, Math.max(1, step * 0.4));
  }
  function vignette(g, W, H, a) {
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,' + a + ')');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
  }
  function perspectiveGrid(F, horizonY, colRgb, alpha, speed) {
    const { ctx, VW, VH, sc, t } = F;
    const vx = VW / 2;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, horizonY, VW, VH - horizonY); ctx.clip();
    ctx.lineWidth = Math.max(1, 1.4 * sc);
    ctx.strokeStyle = css(colRgb, alpha);
    ctx.beginPath();
    for (let i = -14; i <= 14; i++) { ctx.moveTo(vx + i * 8 * sc, horizonY); ctx.lineTo(vx + i * 150 * sc, VH); }
    const ph = (t * speed) % 1;
    for (let i = 0; i < 12; i++) {
      const z = (i + ph) / 12, y = horizonY + (VH - horizonY) * Math.pow(z, 2.2);
      ctx.moveTo(0, y); ctx.lineTo(VW, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  const ACT = {}; // scene actors, filled by looks-scenes.js

  const BG = {
    stars(F) {
      const { ctx, VW, VH, pal, an, sc, t, stars } = F;
      vgrad(F, pal.bg[0], pal.bg[1]);
      glowAt(F, VW / 2, VH * 0.42, Math.max(VW, VH) * 0.75, rgbOf(pal.glow), 0.07 + 0.2 * an.pulse + 0.05 * an.bass);
      for (const s of stars) {
        const y = (((s.y - t * s.v) % 1) + 1) % 1, tw = 0.5 + 0.5 * Math.sin(t * s.f + s.p);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.1 * (0.35 + 0.65 * tw) * (0.6 + 0.9 * an.high)).toFixed(3) + ')';
        const sz = s.r * sc * 1.4;
        ctx.fillRect(s.x * VW, y * VH, sz, sz);
      }
    },
    orbs(F) {
      const { ctx, VW, VH, pal, an, t, sc } = F;
      vgrad(F, pal.bg[0], pal.bg[1]);
      for (let i = 0; i < 7; i++) {
        const x = VW * (0.5 + 0.42 * Math.sin(t * (0.05 + hash(i) * 0.06) + i * 2.1));
        const y = VH * (0.45 + 0.35 * Math.cos(t * (0.04 + hash(i + 9) * 0.05) + i * 1.3));
        glowAt(F, x, y, (170 + 150 * hash(i + 3)) * sc * (1 + 0.25 * an.pulse), rgbOf(pal.colors[i % 6]), 0.16);
      }
    },
    water(F) {
      const { ctx, VW, VH, pal, an, sc, t } = F;
      vgrad(F, css(mixC(rgbOf(pal.bg[0]), rgbOf(pal.stops[1]), 0.1), 1), pal.bg[1]);
      ctx.lineWidth = 2.4 * sc;
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = css(rgbOf(pal.stops[i % 3]), 0.05 + 0.012 * i);
        ctx.beginPath();
        for (let x = 0; x <= VW; x += 16 * sc) {
          const y = VH * (0.12 + i * 0.14) + Math.sin(x * 0.011 + t * (0.4 + i * 0.07) + i) * 16 * sc + Math.sin(x * 0.027 - t * 0.5) * 6 * sc;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.lineWidth = 1.2 * sc;
      for (let i = 0; i < 26; i++) {
        const sp = 0.015 + hash(i) * 0.03, y = VH - (((t * sp + hash(i + 5)) % 1) * VH * 1.1);
        const x = VW * hash(i + 11) + Math.sin(t * 0.6 + i) * 8 * sc;
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath(); ctx.arc(x, y, (2 + 5 * hash(i + 20)) * sc, 0, TAU); ctx.stroke();
      }
      glowAt(F, VW / 2, VH * 0.1, VW * 0.6, rgbOf(pal.stops[0]), 0.07 + 0.1 * an.pulse);
    },
    paper(F) {
      const { ctx, VW, VH, pal } = F;
      staticLayer(ctx, 'bg-paper:' + pal.paper + (F.o.vertical ? 'v' : 'h'), VW, VH, (g, W, H) => {
        g.fillStyle = pal.paper; g.fillRect(0, 0, W, H);
        const n = (W * H) / 700;
        for (let i = 0; i < n; i++) {
          g.fillStyle = hash(i * 1.7) > 0.5 ? 'rgba(90,70,40,0.05)' : 'rgba(255,255,255,0.18)';
          g.fillRect(hash(i) * W, hash(i + 0.5) * H, 1 + hash(i + 2) * 1.6, 1 + hash(i + 3) * 1.6);
        }
        g.lineWidth = 1;
        for (let i = 0; i < 160; i++) {
          g.strokeStyle = 'rgba(110,85,50,0.07)';
          const x = hash(i + 100) * W, y = hash(i + 200) * H, a = hash(i + 300) * TAU, l = 6 + hash(i + 400) * 18;
          g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 3, y + Math.sin(a) * l * 0.5 - 3, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
        }
        vignette(g, W, H, 0.12);
      });
    },
    vintage(F) {
      const { ctx, VW, VH, pal, sc, t } = F;
      staticLayer(ctx, 'bg-vintage:' + pal.paper + pal.paperDeep + (F.o.vertical ? 'v' : 'h'), VW, VH, (g, W, H) => {
        const gr = g.createLinearGradient(0, 0, W, 0);
        gr.addColorStop(0, pal.paperDeep); gr.addColorStop(0.5, pal.paper); gr.addColorStop(1, pal.paperDeep);
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        const n = (W * H) / 500;
        for (let i = 0; i < n; i++) {
          g.fillStyle = hash(i * 2.3) > 0.55 ? 'rgba(80,55,20,0.06)' : 'rgba(255,245,215,0.12)';
          g.fillRect(hash(i) * W, hash(i + 0.5) * H, 1 + hash(i + 2) * 2, 1 + hash(i + 3));
        }
        g.fillStyle = 'rgba(70,45,15,0.18)';
        for (let y = 14; y < H; y += 34) { g.fillRect(8, y, 7, 14); g.fillRect(W - 15, y, 7, 14); }
        g.fillStyle = 'rgba(70,45,15,0.28)'; g.fillRect(0, 0, 3, H); g.fillRect(W - 3, 0, 3, H);
        vignette(g, W, H, 0.38);
      });
      ctx.fillStyle = 'rgba(255,240,200,' + (0.03 * hash(Math.floor(t * 18))).toFixed(3) + ')';
      ctx.fillRect(0, 0, VW, VH);
      for (let i = 0; i < 14; i++) {
        const s = Math.floor(t * 12);
        ctx.fillStyle = 'rgba(40,25,10,' + (0.25 * hash(s + i * 3)).toFixed(3) + ')';
        ctx.fillRect(hash(s + i) * VW, hash(s * 2 + i) * VH, (1 + 2 * hash(i)) * sc, (1 + 6 * hash(i + 7)) * sc);
      }
    },
    terminal(F) {
      const { ctx, VW, VH, pal, sc, t, an } = F;
      staticLayer(ctx, 'bg-term:' + palKey(pal), VW, VH, (g, W, H) => {
        g.fillStyle = pal.bg[0]; g.fillRect(0, 0, W, H);
        scanlines(g, W, H, Math.max(3, 3.5 * sc), 0.2);
        vignette(g, W, H, 0.45);
      });
      const y = (t * 70 * sc) % (VH + 120 * sc) - 60 * sc;
      const g = ctx.createLinearGradient(0, y - 60 * sc, 0, y + 60 * sc);
      g.addColorStop(0, css(rgbOf(pal.stops[0]), 0)); g.addColorStop(0.5, css(rgbOf(pal.stops[0]), 0.05 + 0.05 * an.pulse)); g.addColorStop(1, css(rgbOf(pal.stops[0]), 0));
      ctx.fillStyle = g; ctx.fillRect(0, y - 60 * sc, VW, 120 * sc);
    },
    cyber(F) {
      const { ctx, VW, VH, pal, sc, t, an } = F;
      vgrad(F, pal.bg[0], pal.bg[1]);
      const hy = VH * 0.3;
      glowAt(F, VW / 2, hy, VW * 0.5, rgbOf(pal.stops[0]), 0.12 + 0.16 * an.pulse);
      perspectiveGrid(F, hy, rgbOf(pal.stops[1]), 0.3, 0.35 + 0.5 * an.bass);
      ctx.fillStyle = css(rgbOf(pal.stops[1]), 0.5); ctx.fillRect(0, hy, VW, 1.5 * sc);
      staticLayer(ctx, 'bg-scan:' + VW + ':' + VH, VW, VH, (g, W, H) => scanlines(g, W, H, Math.max(3, 3.5 * sc), 0.13));
      const slot = Math.floor(t * 3);
      if (hash(slot) > 0.88) {
        ctx.fillStyle = css(rgbOf(pal.stops[hash(slot + 1) > 0.5 ? 0 : 1]), 0.09);
        ctx.fillRect(0, hash(slot + 2) * VH, VW, (6 + 24 * hash(slot + 3)) * sc);
      }
    },
    sun(F) {
      const { ctx, VW, VH, pal, sc, t, an } = F;
      const hy = VH * 0.36;
      const g = ctx.createLinearGradient(0, 0, 0, hy);
      g.addColorStop(0, pal.bg[0]); g.addColorStop(1, css(mixC(rgbOf(pal.bg[1]), rgbOf(pal.stops[0]), 0.28), 1));
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, hy);
      ctx.fillStyle = pal.bg[1]; ctx.fillRect(0, hy, VW, VH - hy);
      const R0 = Math.min(VW, VH) * 0.24 * (1 + 0.04 * an.pulse), cx = VW / 2;
      const sg = ctx.createLinearGradient(0, hy - R0 * 1.6, 0, hy);
      sg.addColorStop(0, pal.stops[0]); sg.addColorStop(1, pal.stops[2]);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, VW, hy); ctx.clip();
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(cx, hy - R0 * 0.55, R0, 0, TAU); ctx.fill();
      ctx.fillStyle = css(mixC(rgbOf(pal.bg[1]), rgbOf(pal.stops[0]), 0.28), 1);
      for (let i = 0; i < 6; i++) { const yy = hy - R0 * 0.05 - i * R0 * 0.2; ctx.fillRect(cx - R0, yy - (1 + i) * 1.6 * sc, R0 * 2, (1 + i) * 1.6 * sc); }
      ctx.restore();
      glowAt(F, cx, hy, R0 * 2.4, rgbOf(pal.stops[1]), 0.14 + 0.12 * an.pulse);
      perspectiveGrid(F, hy, rgbOf(pal.stops[2]), 0.35, 0.3 + 0.4 * an.bass);
      ctx.fillStyle = css(rgbOf(pal.stops[2]), 0.7); ctx.fillRect(0, hy, VW, 1.6 * sc);
    },
    pixel(F) {
      const { ctx, VW, VH, pal, sc, t, an } = F, P = Math.max(4, Math.round(6 * sc));
      staticLayer(ctx, 'bg-pixel:' + palKey(pal) + P, VW, VH, (g, W, H) => {
        const b0 = rgbOf(pal.bg[0]), b1 = rgbOf(pal.bg[1]);
        const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
        for (let y = 0; y * P < H; y++) {
          const ratio = (y * P) / H;
          for (let x = 0; x * P < W; x++) {
            g.fillStyle = (bayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16 < ratio ? css(b1, 1) : css(mixC(b0, b1, 0.35), 1);
            g.fillRect(x * P, y * P, P, P);
          }
        }
      });
      for (let i = 0; i < 40; i++) {
        const tw = Math.floor(t * 2 + i * 0.7) % 2;
        ctx.fillStyle = css(WHITE, (tw ? 0.7 : 0.25) * (0.5 + 0.5 * an.high));
        ctx.fillRect(Math.round((hash(i) * VW) / P) * P, Math.round((((hash(i + 3) - t * 0.01 * (1 + hash(i))) % 1 + 1) % 1) * VH / P) * P, P / 2 + 1, P / 2 + 1);
      }
    },
    blueprint(F) {
      const { ctx, VW, VH, pal, sc } = F;
      staticLayer(ctx, 'bg-bp:' + palKey(pal), VW, VH, (g, W, H) => {
        const gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, pal.bg[0]); gr.addColorStop(1, pal.bg[1]);
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        const line = rgbOf(pal.stops[1]);
        g.lineWidth = 1;
        const step = 24 * sc;
        g.strokeStyle = css(line, 0.12);
        g.beginPath();
        for (let x = 0; x <= W; x += step) { g.moveTo(x, 0); g.lineTo(x, H); }
        for (let y = 0; y <= H; y += step) { g.moveTo(0, y); g.lineTo(W, y); }
        g.stroke();
        g.strokeStyle = css(line, 0.26);
        g.beginPath();
        for (let x = 0; x <= W; x += step * 5) { g.moveTo(x, 0); g.lineTo(x, H); }
        for (let y = 0; y <= H; y += step * 5) { g.moveTo(0, y); g.lineTo(W, y); }
        g.stroke();
        g.strokeStyle = css(rgbOf(pal.stops[0]), 0.6);
        g.lineWidth = 1.5;
        g.strokeRect(14 * sc, 14 * sc, W - 28 * sc, H - 28 * sc);
      });
    },
    candy(F) {
      const { ctx, VW, VH, pal, an, t, sc } = F;
      vgrad(F, css(mixC(rgbOf(pal.bg[0]), rgbOf(pal.stops[0]), 0.1), 1), css(mixC(rgbOf(pal.bg[1]), rgbOf(pal.stops[2]), 0.18), 1));
      for (let i = 0; i < 16; i++) {
        const x = VW * ((hash(i) + t * 0.004 * (1 + hash(i + 1))) % 1), y = VH * (0.1 + 0.8 * hash(i + 4) + 0.03 * Math.sin(t * 0.4 + i));
        const r = (30 + 80 * hash(i + 8)) * sc * (1 + 0.12 * an.pulse);
        glowAt(F, x, y, r, rgbOf(pal.colors[i % 6]), 0.12);
      }
    },
    crystal(F) {
      const { ctx, VW, VH, pal, t, sc } = F;
      staticLayer(ctx, 'bg-crystal:' + palKey(pal), VW, VH, (g, W, H) => {
        const gr = g.createLinearGradient(0, 0, W, H);
        gr.addColorStop(0, pal.bg[0]); gr.addColorStop(1, pal.bg[1]);
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 46; i++) {
          const x = hash(i) * W, y = hash(i + 50) * H, s = (60 + 170 * hash(i + 90)) * sc;
          const a = hash(i + 120) * TAU;
          g.fillStyle = css(rgbOf(pal.colors[i % 6]), 0.025 + 0.05 * hash(i + 150));
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); g.lineTo(x + Math.cos(a + 1.1) * s * 0.8, y + Math.sin(a + 1.1) * s * 0.8); g.closePath(); g.fill();
        }
      });
      const x = ((t * 0.05) % 1.6 - 0.3) * VW;
      const g = ctx.createLinearGradient(x - 120 * sc, 0, x + 120 * sc, VH * 0.4);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    },
    chalk(F) {
      const { ctx, VW, VH, pal, sc } = F;
      staticLayer(ctx, 'bg-chalk:' + palKey(pal) + (F.o.vertical ? 'v' : 'h'), VW, VH, (g, W, H) => {
        g.fillStyle = css(mixC(rgbOf(pal.bg[0]), [44, 60, 58], 0.8), 1); g.fillRect(0, 0, W, H);
        for (let i = 0; i < 60; i++) {
          const x = hash(i) * W, y = hash(i + 70) * H, r = (60 + 200 * hash(i + 140)) * sc;
          const rg = g.createRadialGradient(x, y, 0, x, y, r);
          rg.addColorStop(0, 'rgba(255,255,255,0.035)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
        }
        for (let i = 0; i < (W * H) / 900; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.03 + 0.05 * hash(i + 9)).toFixed(3) + ')'; g.fillRect(hash(i + 0.3) * W, hash(i + 0.9) * H, 1.5, 1.5); }
        g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 2; g.strokeRect(10 * sc, 10 * sc, W - 20 * sc, H - 20 * sc);
        vignette(g, W, H, 0.3);
      });
    },
    tubes(F) {
      const { ctx, VW, VH, pal, an, sc } = F;
      staticLayer(ctx, 'bg-brick:' + palKey(pal) + (F.o.vertical ? 'v' : 'h'), VW, VH, (g, W, H) => {
        g.fillStyle = pal.bg[0]; g.fillRect(0, 0, W, H);
        const bw = 52 * sc, bh = 22 * sc;
        g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1.2;
        for (let r = 0; r * bh < H; r++) {
          g.beginPath(); g.moveTo(0, r * bh); g.lineTo(W, r * bh);
          for (let x = (r % 2) * bw / 2; x < W; x += bw) { g.moveTo(x, r * bh); g.lineTo(x, (r + 1) * bh); }
          g.stroke();
        }
        vignette(g, W, H, 0.55);
      });
      glowAt(F, VW / 2, VH * 0.75, VW * 0.55, rgbOf(pal.stops[0]), 0.05 + 0.1 * an.pulse);
    },
    lcd(F) {
      const { ctx, VW, VH, pal, sc } = F;
      staticLayer(ctx, 'bg-lcd:' + palKey(pal), VW, VH, (g, W, H) => {
        g.fillStyle = pal.stops[0]; g.fillRect(0, 0, W, H);
        const px = Math.max(3, 4 * sc);
        g.fillStyle = css(rgbOf(pal.bg[1]), 0.07);
        for (let x = 0; x < W; x += px) g.fillRect(x, 0, 1, H);
        for (let y = 0; y < H; y += px) g.fillRect(0, y, W, 1);
        vignette(g, W, H, 0.12);
      });
    },
    matrix(F) {
      const { ctx, VW, VH, pal, sc, t } = F;
      ctx.fillStyle = pal.bg[0]; ctx.fillRect(0, 0, VW, VH);
      const cw = 17 * sc, ch = 17 * sc, cols = Math.ceil(VW / cw), len = 16;
      for (let i = 0; i < cols; i++) {
        const sp = 3 + 6 * hash(i * 3.1), off = hash(i + 0.2) * 40;
        const head = (t * sp + off) % (VH / ch + len);
        for (let k = 0; k < len; k++) {
          const row = head - k;
          if (row < 0 || row * ch > VH) continue;
          const a = (1 - k / len) * (k === 0 ? 0.9 : 0.32);
          ctx.fillStyle = css(k === 0 ? mixC(rgbOf(pal.stops[0]), WHITE, 0.6) : rgbOf(pal.stops[1]), a);
          const gl = hash(i * 7 + Math.floor(row) + Math.floor(t * 4 * hash(i)));
          ctx.fillRect(i * cw + cw * 0.28, row * ch + ch * 0.2, cw * 0.44, ch * (0.3 + 0.5 * gl));
          if (gl > 0.55) ctx.fillRect(i * cw + cw * 0.1, row * ch + ch * 0.45, cw * 0.8, ch * 0.12);
        }
      }
    },
    night(F) {
      const { ctx, VW, VH, pal, sc, t, an } = F;
      staticLayer(ctx, 'bg-night:' + palKey(pal) + (F.o.vertical ? 'v' : 'h'), VW, VH, (g, W, H) => {
        const gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, pal.bg[0]); gr.addColorStop(1, pal.bg[1]);
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 120; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.1 + 0.4 * hash(i + 3)).toFixed(2) + ')'; const s = (0.8 + 1.4 * hash(i + 9)) * sc; g.fillRect(hash(i) * W, hash(i + 40) * H * 0.85, s, s); }
      });
      // faint distant fireworks
      const slotLen = 1.9, slot = Math.floor(t / slotLen), age = (t % slotLen) / slotLen;
      for (let s = slot - 1; s <= slot; s++) {
        const a = s === slot ? age : age + 1;
        if (a > 1) continue;
        const cx = VW * (0.12 + 0.76 * hash(s)), cy = VH * (0.1 + 0.3 * hash(s + 7)), r = (50 + 60 * hash(s + 3)) * sc * Math.min(1, a * 1.6);
        ctx.strokeStyle = css(rgbOf(pal.colors[Math.abs(s) % 6]), 0.35 * (1 - a));
        ctx.lineWidth = 1.5 * sc; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i < 16; i++) { const an2 = (i / 16) * TAU; ctx.moveTo(cx + Math.cos(an2) * r * 0.6, cy + Math.sin(an2) * r * 0.6); ctx.lineTo(cx + Math.cos(an2) * r, cy + Math.sin(an2) * r + 10 * sc * a); }
        ctx.stroke();
      }
      glowAt(F, VW / 2, VH, VW * 0.6, rgbOf(pal.glow), 0.05 + 0.1 * an.pulse);
    },
    pads(F) {
      const { ctx, VW, VH, pal, sc } = F;
      staticLayer(ctx, 'bg-pads:' + palKey(pal) + (F.o.vertical ? 'v' : 'h'), VW, VH, (g, W, H) => {
        g.fillStyle = pal.bg[0]; g.fillRect(0, 0, W, H);
        const cell = 46 * sc, gap = 4 * sc;
        g.fillStyle = 'rgba(255,255,255,0.035)';
        for (let y = 0; y < H; y += cell) for (let x = 0; x < W; x += cell) { rrx(g, x + gap, y + gap, cell - gap * 2, cell - gap * 2, 5 * sc, 5 * sc); g.fill(); }
        vignette(g, W, H, 0.4);
      });
    },
    sumi(F) {
      const { ctx, VW, VH, pal } = F;
      BG.paper(F);
      staticLayer(ctx, 'bg-sumi:' + pal.paper + pal.ink + VW, VW, VH, (g, W, H) => {
        for (let i = 0; i < 7; i++) {
          const x = hash(i + 5) * W, y = hash(i + 15) * H, r = (140 + 260 * hash(i + 25)) * (W / 1280);
          const rg = g.createRadialGradient(x, y, 0, x, y, r);
          rg.addColorStop(0, css(rgbOf(pal.ink), 0.07)); rg.addColorStop(1, css(rgbOf(pal.ink), 0));
          g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
        }
      });
    },
  };

  /* ------------------------------------------------------------ keys drawing */

  function drawKeys(F, lay, hitY, kbH, down, style, skinFn) {
    const { ctx, VW, VH, sc, pal } = F;
    const sk = skinFn(pal);
    if (style === 'none' || kbH <= 0) return;
    const gap = Math.max(1, sc * 1.4);
    const act = (p) => down[p];

    if (style === 'piano') {
      ctx.fillStyle = sk.base || '#000';
      ctx.fillRect(0, hitY, VW, kbH);
      const wg = sk.w0 && sk.w1 ? (() => { const g = ctx.createLinearGradient(0, hitY, 0, VH); g.addColorStop(0, sk.w0); g.addColorStop(1, sk.w1); return g; })() : null;
      const bg = sk.b0 ? (() => { const g = ctx.createLinearGradient(0, hitY, 0, hitY + kbH * 0.62); g.addColorStop(0, sk.b0); g.addColorStop(1, sk.b1 || sk.b0); return g; })() : null;
      const ch = sk.chunky ? Math.max(3, 4 * sc) : 0;
      for (let p = lay.lo; p <= lay.hi; p++) {
        const k = lay.keys[p];
        if (k.black) continue;
        const dn = act(p), yy = hitY + (dn ? 2 * sc : 0), hh = kbH - (dn ? 2 * sc : 0);
        rrx(ctx, k.x + gap / 2, yy, k.w - gap, hh, 0, sk.chunky ? 0 : 5 * sc);
        if (sk.outline) {
          if (dn) { ctx.fillStyle = css(dn.c, 0.55); ctx.fill(); }
          ctx.strokeStyle = sk.line; ctx.lineWidth = sk.thin ? Math.max(1, sc) : Math.max(1.4, 1.8 * sc); ctx.stroke();
        } else {
          ctx.fillStyle = dn ? css(mixC(dn.c, WHITE, 0.3), 1) : wg;
          ctx.fill();
          if (ch) { ctx.fillStyle = sk.edge; ctx.fillRect(k.x + k.w - gap - ch / 2, yy, ch / 2, hh); ctx.fillRect(k.x + gap / 2, yy + hh - ch, k.w - gap, ch); }
          else if (sk.edge) { ctx.strokeStyle = sk.edge; ctx.lineWidth = Math.max(1, sc * 0.8); ctx.stroke(); }
        }
        if (sk.label && p % 12 === 0) vtext(F, 'C' + (Math.floor(p / 12) - 1), k.x + k.w / 2, hitY + kbH - 5 * sc, (10 * sc) + 'px ' + R.FONTS.mono, sk.label, 'center', 'alphabetic');
      }
      for (let p = lay.lo; p <= lay.hi; p++) {
        const k = lay.keys[p];
        if (!k.black) continue;
        const dn = act(p);
        rrx(ctx, k.x, hitY, k.w, kbH * 0.62, 0, sk.chunky ? 0 : 3 * sc);
        if (sk.outline) {
          ctx.fillStyle = dn ? css(dn.c, 0.9) : (sk.solidBlack ? sk.b0 : sk.base);
          ctx.fill();
          ctx.strokeStyle = sk.line; ctx.lineWidth = sk.thin ? Math.max(1, sc) : Math.max(1.4, 1.8 * sc); ctx.stroke();
        } else {
          ctx.fillStyle = dn ? css(dn.c, 1) : bg;
          ctx.fill();
        }
      }
      if (sk.glow) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = css(rgbOf(pal.stops[1]), 0.35); ctx.fillRect(0, hitY, VW, 2 * sc);
        ctx.restore();
      }
      return;
    }

    // chromatic layouts share a flat strip
    const line = sk.line ? sk.line : 'rgba(255,255,255,0.5)';
    ctx.fillStyle = sk.base && sk.base !== 'rgba(255,255,255,0)' ? sk.base : css(rgbOf(pal.bg[0]), 1);
    ctx.fillRect(0, hitY, VW, kbH);
    for (let p = lay.lo; p <= lay.hi; p++) {
      const k = lay.keys[p], dn = act(p), x = k.x, w = k.w;
      if (style === 'lanes') {
        ctx.fillStyle = k.black ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)';
        ctx.fillRect(x + 0.5, hitY + 2 * sc, w - 1, kbH - 2 * sc);
        if (dn) { ctx.fillStyle = css(dn.c, 0.95); ctx.fillRect(x + 0.5, hitY + 2 * sc, w - 1, kbH - 2 * sc); }
        if (p % 12 === 0) vtext(F, 'C' + (Math.floor(p / 12) - 1), x + w / 2, hitY + kbH - 5 * sc, (9 * sc) + 'px ' + R.FONTS.mono, 'rgba(255,255,255,0.7)', 'center', 'alphabetic');
      } else if (style === 'pads') {
        const s = Math.min(w, kbH) - 4 * sc;
        const cx = x + w / 2, cy = hitY + kbH / 2;
        ctx.fillStyle = dn ? css(mixC(dn.c, WHITE, 0.25), 1) : css(k.black ? mixC(rgbOf(pal.stops[2]), BLACK, 0.7) : mixC(rgbOf(pal.stops[1]), BLACK, 0.62), 1);
        if (dn) { ctx.shadowColor = css(dn.c, 0.9); ctx.shadowBlur = 14 * sc; }
        rrx(ctx, cx - s / 2, cy - s / 2, s, s, 4 * sc, 4 * sc);
        ctx.fill();
        ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
      } else if (style === 'strip') {
        const th = Math.max(5 * sc, kbH * 0.5);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(x + 0.5, hitY + (kbH - th) / 2, w - 1, th);
        if (dn) {
          ctx.shadowColor = css(dn.c, 0.9); ctx.shadowBlur = 12 * sc;
          ctx.fillStyle = css(mixC(dn.c, WHITE, 0.2), 1);
          ctx.fillRect(x + 0.5, hitY + (kbH - th) / 2, w - 1, th);
          ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
        }
      }
    }
    if (style !== 'strip') { ctx.fillStyle = line; ctx.globalAlpha = 0.35; ctx.fillRect(0, hitY, VW, Math.max(1, sc)); ctx.globalAlpha = 1; }
  }

  /* -------------------------------------------------------------- the scene */

  function scene(F) {
    const { ctx, VW, VH, S, t, midi, look, pal, an, sc } = F;
    const T = t - (S.midiOffset || 0) / 1000;
    const Lk = clamp(S.fall || 3, 1, 8);
    const keysStyle = S.keys && S.keys !== 'auto' ? S.keys : look.keys || 'piano';
    const geom = keysStyle === 'piano' ? 'piano' : 'chromatic';
    const lay = layoutFor(midi, VW, S, geom);
    const base = F.o.vertical ? Math.min(VH * 0.1, 120 * sc) : VW < VH ? VH * 0.12 : VH * 0.19;
    const kbH = { piano: base, lanes: Math.max(26 * sc, base * 0.45), pads: Math.max(30 * sc, base * 0.55), strip: Math.max(22 * sc, base * 0.22), none: look.reserve ? VH * look.reserve : 0 }[keysStyle];
    const hitY = VH - kbH;
    const pps = hitY / Lk;
    F.T = T; F.hitY = hitY; F.pps = pps; F.lay = lay;

    (BG[look.bg] || BG.stars)(F);
    if (S.spectrumBehind) spectrumBars(ctx, 0, VW, hitY, hitY * 0.45, an, pal, { alpha: look.light ? 0.12 : 0.2, gap: 0.35, sc });

    const ink = look.light ? rgbOf(pal.ink) : WHITE;
    const lineA = look.light ? 1.7 : 1;
    // octave guides
    ctx.fillStyle = css(ink, 0.045 * lineA);
    for (let p = lay.lo; p <= lay.hi; p++) if (p % 12 === 0 && lay.keys[p]) ctx.fillRect(lay.keys[p].x, 0, Math.max(1, sc), hitY);
    // beat and bar lines
    const bs = gridBeats(F);
    for (let i = lowerBound(bs, T, (b) => b.t); i < bs.length; i++) {
      const b = bs[i];
      if (b.t > T + Lk) break;
      ctx.fillStyle = css(ink, (b.bar ? 0.1 : 0.04) * lineA);
      ctx.fillRect(0, hitY - (b.t - T) * pps, VW, Math.max(1, (b.bar ? 1.4 : 1) * sc));
    }

    // visible notes
    const vis = midi._vis || (midi._vis = []);
    vis.length = 0;
    const notes = midi.notes;
    for (let i = lowerBound(notes, T - midi.maxDur - 0.1, (n) => n.t0); i < notes.length; i++) {
      const n = notes[i];
      if (n.t0 > T + Lk) break;
      if (n.drum && !S.drums) continue;
      if (Math.max(n.t1, n.t0 + 0.09) < T) continue;
      vis.push(n);
    }
    const down = new Array(128).fill(null);
    const noteShape = NOTE[look.note] || NOTE.neon;
    const colorOf = (n) => {
      const c = S.colorBy === 'pitch' ? stopAt(pal.stops, (n.pitch % 12) / 11) : rgbOf(pal.colors[n.ci % pal.colors.length]);
      return look.light ? c : mixC(c, WHITE, (n.vel / 127) * 0.22);
    };
    for (let pass = 0; pass < 2; pass++) {
      for (const n of vis) {
        const k = lay.keys[n.pitch];
        if (!k || k.black !== (pass === 1)) continue;
        const t1e = Math.max(n.t1, n.t0 + 0.09);
        const yb = Math.min(hitY, hitY - (n.t0 - T) * pps);
        const yt = hitY - (t1e - T) * pps;
        if (yb <= 0 || yt >= hitY) continue;
        const h = Math.max(3 * sc, yb - yt);
        const inset = k.w * (geom === 'piano' ? 0.08 : 0.1);
        const r = { x: k.x + inset, y: yb - h, w: k.w - inset * 2, h };
        const c = colorOf(n);
        const active = n.t0 <= T && t1e > T;
        if (active) down[n.pitch] = { c, vel: n.vel };
        ctx.globalAlpha = clamp(yb / (0.1 * hitY), 0, 1);
        noteShape(F, n, r, c, { active, age: T - n.t0, vel: n.vel / 127, black: k.black, prog: active ? (T - n.t0) / Math.max(0.01, t1e - n.t0) : 0 });
        ctx.globalAlpha = 1;
      }
    }

    // light spilling from pressed keys
    if (look.glow !== false) {
      ctx.save();
      if (!look.light) ctx.globalCompositeOperation = 'lighter';
      for (let p = lay.lo; p <= lay.hi; p++) {
        const dn = down[p];
        if (!dn) continue;
        const k = lay.keys[p], cx = k.x + k.w / 2, bh = hitY * 0.3;
        const bg = ctx.createLinearGradient(0, hitY, 0, hitY - bh);
        bg.addColorStop(0, css(dn.c, look.light ? 0.16 : 0.3)); bg.addColorStop(1, css(dn.c, 0));
        ctx.fillStyle = bg; ctx.fillRect(k.x + k.w * 0.1, hitY - bh, k.w * 0.8, bh);
        const rg = ctx.createRadialGradient(cx, hitY, 0, cx, hitY, k.w * 2.6);
        rg.addColorStop(0, css(dn.c, look.light ? 0.25 : 0.45)); rg.addColorStop(1, css(dn.c, 0));
        ctx.fillStyle = rg; ctx.fillRect(cx - k.w * 2.6, hitY - k.w * 2.6, k.w * 5.2, k.w * 2.6);
      }
      ctx.restore();
    }

    // hit line, hit effects, keyboard
    ctx.fillStyle = css(rgbOf(look.light ? pal.ink : pal.stops[0]), (look.light ? 0.35 : 0.5) + 0.4 * an.pulse);
    ctx.fillRect(0, hitY - 1 * sc, VW, 2 * sc);
    const fx = FX[look.fx] || FX.none, life = look.fxLife || 0.65;
    if (fx !== FX.none) {
      for (let i = lowerBound(notes, T - life, (n) => n.t0); i < notes.length; i++) {
        const n = notes[i];
        if (n.t0 > T) break;
        if (n.drum && !S.drums) continue;
        const k = lay.keys[n.pitch];
        if (!k) continue;
        fx(F, { x: k.x + k.w / 2, y: hitY, w: k.w, age: T - n.t0, life, c: colorOf(n), vel: n.vel / 127, seed: n.t0 * 91 + n.pitch, n });
      }
    }
    drawKeys(F, lay, hitY, kbH, down, keysStyle, SKIN[look.skin] || SKIN.ivory);
    // scenes: characters, a ball, a comb... drawn over the keys; positions depend only on T and the notes
    const act = ACT[look.act];
    if (act) act(F, { lay, hitY, kbH, down, colorOf, T, Lk, pps, notes, keysStyle });
  }

  /* Orbit: notes spiral inward toward a ring. It ignores orientation and key layout. */
  function orbit(F) {
    const { ctx, W, H, S, t, midi, pal, an, sc } = F;
    const T = t - (S.midiOffset || 0) / 1000, Lk = clamp(S.fall || 3, 1, 8);
    F.VW = W; F.VH = H; F.o = orientOf('down', W, H);
    BG.stars(F);
    const cx = W / 2, cy = H / 2, m = Math.min(W, H), R0 = m * 0.16 * (1 + 0.05 * an.pulse), R1 = m * 0.48;
    const lay = layoutFor(midi, W, S, 'chromatic');
    const span = lay.hi - lay.lo + 1;
    ctx.lineCap = 'round';
    for (let r = 1; r <= 3; r++) { ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, R0 + ((R1 - R0) * r) / 3, 0, TAU); ctx.stroke(); }
    const lw = Math.max(3 * sc, Math.min(14 * sc, (TAU * R1) / span * 0.62));
    const notes = midi.notes, glow = [];
    for (let i = lowerBound(notes, T - midi.maxDur - 0.1, (n) => n.t0); i < notes.length; i++) {
      const n = notes[i];
      if (n.t0 > T + Lk) break;
      if (n.drum && !S.drums) continue;
      const t1e = Math.max(n.t1, n.t0 + 0.09);
      if (t1e < T) continue;
      const ang = ((n.pitch - lay.lo) / span) * TAU - Math.PI / 2;
      const rHead = R0 + clamp((n.t0 - T) / Lk, 0, 1) * (R1 - R0);
      const rTail = R0 + clamp((t1e - T) / Lk, 0, 1) * (R1 - R0);
      const c = S.colorBy === 'pitch' ? stopAt(pal.stops, (n.pitch % 12) / 11) : rgbOf(pal.colors[n.ci % pal.colors.length]);
      const act = n.t0 <= T;
      ctx.lineWidth = lw;
      ctx.strokeStyle = css(mixC(c, WHITE, act ? 0.35 : 0.12), clamp((1 - (rHead - R0) / (R1 - R0)) * 0.3 + 0.65, 0, 1));
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rHead, cy + Math.sin(ang) * rHead);
      ctx.lineTo(cx + Math.cos(ang) * Math.max(rHead, rTail), cy + Math.sin(ang) * Math.max(rHead, rTail));
      ctx.stroke();
      if (act) glow.push([ang, c]);
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [ang, c] of glow) glowAt(F, cx + Math.cos(ang) * R0, cy + Math.sin(ang) * R0, 56 * sc, c, 0.6);
    ctx.restore();
    ctx.lineWidth = 3 * sc;
    ctx.strokeStyle = css(rgbOf(pal.stops[0]), 0.55 + 0.4 * an.pulse);
    ctx.beginPath(); ctx.arc(cx, cy, R0, 0, TAU); ctx.stroke();
    const dg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R0);
    dg.addColorStop(0, css(rgbOf(pal.glow), 0.2 + 0.2 * an.pulse)); dg.addColorStop(1, css(rgbOf(pal.glow), 0.03));
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(cx, cy, R0, 0, TAU); ctx.fill();
  }

  R.drawMidiScene = function (F) {
    const { ctx, W, H, S, look } = F;
    if (look.custom) { (typeof look.custom === 'function' ? look.custom : orbit)(F); return; }
    const o = orientOf(S.orient || 'down', W, H);
    F.o = o; F.VW = o.VW; F.VH = o.VH;
    ctx.save();
    ctx.transform(o.m[0], o.m[1], o.m[2], o.m[3], o.m[4], o.m[5]);
    scene(F);
    ctx.restore();
  };

  /* ---------------------------------------------------------------- looks */

  const midiLook = (id, name, o) => R.registerLook(Object.assign({ id, name, kind: 'midi', bands: 40, keys: 'piano', skin: 'ivory', fx: 'sparks', font: 'sans' }, o));

  midiLook('neon', 'Neon Fall', { bg: 'stars', note: 'neon', fx: 'sparks', skin: 'ivory', pal: 'orchid', desc: 'Glowing notes onto ivory keys' });
  midiLook('glass', 'Glass Blocks', { bg: 'orbs', note: 'glass', fx: 'ring', skin: 'glass', pal: 'glacier', desc: 'Frosted blocks over drifting colour' });
  midiLook('drops', 'Water Drops', { bg: 'water', note: 'drop', fx: 'ripples', fxLife: 0.9, skin: 'pearl', pal: 'ocean', desc: 'Falling droplets that splash and ripple' });
  midiLook('paper', 'Paper Cutout', { bg: 'paper', note: 'paper', fx: 'confetti', skin: 'paper', pal: 'sunset', light: true, font: 'hand', glow: false, desc: 'Cut paper with torn edges and shadows' });
  midiLook('vintage', 'Player Piano', { bg: 'vintage', note: 'punch', fx: 'sparks', skin: 'brass', pal: 'sepia', light: true, font: 'type', desc: 'Punched paper roll and brass keys' });
  midiLook('terminal', 'Terminal', { bg: 'terminal', note: 'ascii', fx: 'binary', skin: 'mono', pal: 'phosphor', font: 'pixel', desc: 'Green phosphor, scanlines and 1s and 0s' });
  midiLook('cyber', 'Cyberpunk', { bg: 'cyber', note: 'glitch', fx: 'ring', skin: 'darkneon', pal: 'cyber', font: 'tech', desc: 'Neon grid, RGB-split notes, glitches' });
  midiLook('synthwave', 'Synthwave Sun', { bg: 'sun', note: 'chrome', fx: 'sparks', skin: 'chrome', pal: 'vapor', font: 'tech', desc: 'Striped sunset and chrome blocks' });
  midiLook('pixel', '8-Bit', { bg: 'pixel', note: 'pixel', fx: 'pixels', skin: 'pixel', pal: 'candy', font: 'pixel', desc: 'Chunky pixels and dithered sky' });
  midiLook('blueprint', 'Blueprint', { bg: 'blueprint', note: 'draft', fx: 'ring', skin: 'blueprint', pal: 'blueprint', font: 'mono', glow: false, desc: 'Drafting grid, hatching and thin lines' });
  midiLook('jelly', 'Jelly', { bg: 'candy', note: 'jelly', fx: 'bubbles', skin: 'candy', pal: 'candy', font: 'sans', desc: 'Glossy squishy notes on soft bokeh' });
  midiLook('gem', 'Crystal', { bg: 'crystal', note: 'gem', fx: 'ring', skin: 'glass', pal: 'sakura', font: 'serif', desc: 'Faceted gems with a moving glint' });
  midiLook('chalk', 'Chalkboard', { bg: 'chalk', note: 'chalk', fx: 'sparks', skin: 'chalk', pal: 'mono', font: 'hand', glow: false, desc: 'Hatched chalk on a smudged slate' });
  midiLook('tubes', 'Neon Sign', { bg: 'tubes', note: 'tube', fx: 'ring', skin: 'darkneon', pal: 'crimson', font: 'tech', desc: 'Glowing glass tubes on a brick wall' });
  midiLook('lcd', 'Handheld LCD', { bg: 'lcd', note: 'lcd', fx: 'pixels', skin: 'lcd', pal: 'gameboy', light: true, font: 'pixel', glow: false, desc: 'Four-shade green screen with a pixel grid' });
  midiLook('matrix', 'Digital Rain', { bg: 'matrix', note: 'ascii', fx: 'binary', skin: 'mono', pal: 'toxic', font: 'pixel', desc: 'Falling code behind glowing columns' });
  midiLook('fireworks', 'Fireworks', { bg: 'night', note: 'comet', fx: 'burst', fxLife: 1.1, keys: 'lanes', skin: 'ivory', pal: 'gold', font: 'sans', desc: 'Comets that burst into sparks' });
  midiLook('launchpad', 'Launchpad', { bg: 'pads', note: 'cell', fx: 'ring', keys: 'pads', skin: 'ivory', pal: 'vapor', font: 'tech', desc: 'Lit pad cells on a dark grid' });
  midiLook('ink', 'Ink Wash', { bg: 'sumi', note: 'stroke', fx: 'ink', skin: 'paper', pal: 'crimson', light: true, font: 'serif', glow: false, desc: 'Brush strokes bleeding into paper' });
  midiLook('orbit', 'Orbit', { bg: 'stars', custom: true, fx: 'none', pal: 'tide', desc: 'Notes spiral in toward a glowing ring' });

  R.MIDI_INTERNAL = { NOTE, FX, BG, SKIN, ACT, H: { vtext, layoutFor, orientOf, gridBeats, vgrad, glowAt, vignette, NOTE_NAMES } };
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
