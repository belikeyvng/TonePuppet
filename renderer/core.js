/*
 * Resonance core: audio analysis, MIDI parsing, preview synth, WAV encoding, palettes, onsets, HUD and the looks registry.
 * No DOM and no Web Audio in here, so the exact same code drives the live preview,
 * the offline FFmpeg render and the Node tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Resonance = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothAlpha = (dt, tau) => (dt >= 1 ? 1 : 1 - Math.exp(-dt / tau));
  const isBlack = (p) => p % 12 === 1 || p % 12 === 3 || p % 12 === 6 || p % 12 === 8 || p % 12 === 10;

  /* ------------------------------------------------------------------ FFT */

  function makeFFT(n) {
    const levels = Math.round(Math.log2(n));
    if (1 << levels !== n) throw new Error('FFT size must be a power of two');
    const cos = new Float32Array(n / 2);
    const sin = new Float32Array(n / 2);
    for (let i = 0; i < n / 2; i++) {
      cos[i] = Math.cos((TAU * i) / n);
      sin[i] = Math.sin((TAU * i) / n);
    }
    const rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      let r = 0;
      for (let b = 0; b < levels; b++) r |= ((i >> b) & 1) << (levels - 1 - b);
      rev[i] = r;
    }
    return function transform(re, im) {
      for (let i = 0; i < n; i++) {
        const j = rev[i];
        if (j > i) {
          let t = re[i]; re[i] = re[j]; re[j] = t;
          t = im[i]; im[i] = im[j]; im[j] = t;
        }
      }
      for (let size = 2; size <= n; size <<= 1) {
        const half = size >> 1;
        const step = n / size;
        for (let i = 0; i < n; i += size) {
          for (let j = i, k = 0; j < i + half; j++, k += step) {
            const l = j + half;
            const tre = re[l] * cos[k] + im[l] * sin[k];
            const tim = -re[l] * sin[k] + im[l] * cos[k];
            re[l] = re[j] - tre;
            im[l] = im[j] - tim;
            re[j] += tre;
            im[j] += tim;
          }
        }
      }
    };
  }

  /* -------------------------------------------------------------- colours */

  const _rgb = {};
  function rgbOf(hex) {
    let c = _rgb[hex];
    if (!c) {
      const n = parseInt(hex.slice(1), 16);
      c = _rgb[hex] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    return c;
  }
  function css(c, a) {
    return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : Math.round(a * 1000) / 1000) + ')';
  }
  const mixC = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const WHITE = [255, 255, 255];
  const BLACK = [0, 0, 0];
  const toHex = (c) => '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const lum = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
  function stopAt(stops, t) {
    const n = stops.length - 1;
    const p = clamp(t, 0, 1) * n;
    const i = Math.min(n - 1, Math.floor(p));
    return mixC(rgbOf(stops[i]), rgbOf(stops[i + 1]), p - i);
  }

  /*
   * A palette is three accent colours on a two-tone background. Everything else
   * (note colours, paper tone, ink for text on light surfaces) is derived, so a
   * custom palette of four colours behaves like a built-in one in every look.
   */
  function makePalette(id, name, bg0, bg1, c1, c2, c3) {
    const C = [c1, c2, c3].map(rgbOf);
    return {
      id, name, bg: [bg0, bg1], glow: c2, stops: [c1, c2, c3],
      colors: [c1, c2, c3, toHex(mixC(C[0], C[1], 0.5)), toHex(mixC(C[1], C[2], 0.5)), toHex(mixC(C[2], C[0], 0.5))],
      paper: toHex(mixC(rgbOf('#f3ead7'), C[1], 0.09)),
      paperDeep: toHex(mixC(rgbOf('#ddd0b4'), C[1], 0.14)),
      ink: toHex(mixC(rgbOf(bg0), BLACK, 0.35)),
    };
  }

  const PALETTE_DEFS = [
    ['ember', 'Ember', '#140a0c', '#26110f', '#ffb454', '#ff6a4d', '#d6336c'],
    ['tide', 'Tide', '#050f17', '#0a2230', '#5eead4', '#38bdf8', '#818cf8'],
    ['orchid', 'Orchid', '#10091d', '#221238', '#f0abfc', '#c084fc', '#60a5fa'],
    ['mono', 'Mono', '#0c0c0e', '#1b1b20', '#fafaf9', '#d6d3d1', '#a8a29e'],
    ['sunset', 'Sunset', '#1a0b1e', '#3a1330', '#ffd166', '#ff7a59', '#ef476f'],
    ['forest', 'Forest', '#07120b', '#10261a', '#bef264', '#4ade80', '#2dd4bf'],
    ['sakura', 'Sakura', '#1c0f16', '#341a27', '#ffd1e3', '#ff8fb8', '#c77dff'],
    ['glacier', 'Glacier', '#07131c', '#10283a', '#e0f2fe', '#7dd3fc', '#a5b4fc'],
    ['gold', 'Gold', '#120e06', '#241a0a', '#fff1b8', '#f5c451', '#c98a1b'],
    ['candy', 'Candy', '#170d22', '#2b1640', '#ff9ad5', '#7df9ff', '#fff56b'],
    ['toxic', 'Toxic', '#0a0f06', '#16200b', '#d9ff3d', '#7cff6b', '#00e5a0'],
    ['sepia', 'Sepia', '#1a130c', '#2e2216', '#e8d3a5', '#c99a5b', '#8a5a2b'],
    ['phosphor', 'Phosphor', '#020a04', '#04180a', '#6bff8a', '#2fe05c', '#b4ffc7'],
    ['amber', 'Amber CRT', '#0d0700', '#1c0f00', '#ffcf66', '#ffa322', '#ff7a00'],
    ['vapor', 'Vapor', '#12072a', '#2a0f4a', '#ff71ce', '#01cdfe', '#b967ff'],
    ['cyber', 'Cyberpunk', '#0a0614', '#1a0a2e', '#ff2a6d', '#05d9e8', '#fcee0a'],
    ['ocean', 'Ocean', '#031219', '#06303f', '#67e8f9', '#22d3ee', '#2563eb'],
    ['crimson', 'Crimson', '#12060a', '#2b0a14', '#ff9aa2', '#ff3b5c', '#b0123a'],
    ['blueprint', 'Blueprint', '#0b2a55', '#0f3d78', '#ffffff', '#9fd0ff', '#5aa9ff'],
    ['gameboy', 'Handheld', '#0f380f', '#1d4a1d', '#9bbc0f', '#8bac0f', '#c8e04a'],
    ['riso', 'Riso', '#14161f', '#1f2a44', '#0078bf', '#ff48b0', '#ffd400'],
  ];
  const PALETTES = {};
  const PALETTE_ORDER = [];
  for (const d of PALETTE_DEFS) { PALETTES[d[0]] = makePalette.apply(null, d); PALETTE_ORDER.push(d[0]); }

  const _customCache = {};
  function getPalette(S) {
    if (S.palette === 'custom' && S.custom) {
      const c = S.custom;
      const key = [c.bg0, c.bg1, c.c1, c.c2, c.c3].join();
      return _customCache[key] || (_customCache[key] = makePalette('custom', 'Custom', c.bg0, c.bg1, c.c1, c.c2, c.c3));
    }
    return PALETTES[S.palette] || PALETTES.ember;
  }

  /* Tone re-skins any palette as light, dark or vintage without losing its hue family. */
  const TONE_DEFS = {
    light: { bg: ['#f6f5f1', '#e8e6de'], paper: '#f6f5f1', paperDeep: '#e6e2d6', ink: '#141414', lightLook: true },
    dark: { bg: ['#09090b', '#15151a'], paper: '#17171b', paperDeep: '#0e0e11', ink: '#ecece8', lightLook: false },
    vintage: { bg: ['#eadfc4', '#d8c8a2'], paper: '#eadfc4', paperDeep: '#d3c298', ink: '#3b2a1a', lightLook: true },
  };
  const VINTAGE_INKS = ['#8c2f1b', '#2d5560', '#c08a2b', '#5a6b3a', '#6b3b5e', '#a8552b'];
  const _toneCache = {};
  function toneOf(S) { return TONE_DEFS[S.tone] ? S.tone : 'auto'; }
  function applyTone(pal, tone) {
    if (tone === 'auto' || !TONE_DEFS[tone]) return pal;
    const key = tone + '|' + pal.id + pal.bg.join() + pal.stops.join();
    if (_toneCache[key]) return _toneCache[key];
    const T = TONE_DEFS[tone];
    const fit = (hex, i) => {
      let c = rgbOf(hex);
      if (tone === 'vintage') return toHex(mixC(rgbOf(VINTAGE_INKS[i % VINTAGE_INKS.length]), c, 0.18));
      const L = lum(c);
      if (tone === 'light' && L > 0.42) c = mixC(c, BLACK, clamp((L - 0.42) * 1.5, 0, 0.78));
      if (tone === 'dark' && L < 0.5) c = mixC(c, WHITE, clamp((0.5 - L) * 1.3, 0, 0.7));
      return toHex(c);
    };
    const st = pal.stops.map(fit);
    const out = makePalette(pal.id + ':' + tone, pal.name, T.bg[0], T.bg[1], st[0], st[1], st[2]);
    out.paper = T.paper; out.paperDeep = T.paperDeep; out.ink = T.ink; out.light = T.lightLook; out.tone = tone;
    return (_toneCache[key] = out);
  }


  /* rounded rect with separate top / bottom radii */
  function rrx(ctx, x, y, w, h, rt, rb) {
    rt = Math.max(0, Math.min(rt, w / 2, h / 2));
    rb = Math.max(0, Math.min(rb, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rt, y);
    ctx.lineTo(x + w - rt, y);
    if (rt) ctx.arcTo(x + w, y, x + w, y + rt, rt);
    ctx.lineTo(x + w, y + h - rb);
    if (rb) ctx.arcTo(x + w, y + h, x + w - rb, y + h, rb);
    ctx.lineTo(x + rb, y + h);
    if (rb) ctx.arcTo(x, y + h, x, y + h - rb, rb);
    ctx.lineTo(x, y + rt);
    if (rt) ctx.arcTo(x, y, x + rt, y, rt);
    ctx.closePath();
  }

  /* ------------------------------------------------------------- analyzer */

  const FLOOR_DB = -78;
  const CEIL_DB = -16;

  function createAnalyzer() {
    const N = 2048;
    const H = N / 2;
    const fft = makeFFT(N);
    const re = new Float32Array(N);
    const im = new Float32Array(N);
    const win = new Float32Array(N);
    const amp = new Float32Array(H);
    for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((TAU * i) / (N - 1));

    const a = {
      bands: 0, level: null, peak: null, peakV: null, target: null,
      edges: null, tilt: null, fc: null, _sr: 0,
      bass: 0, mid: 0, high: 0, bassSlow: 0, pulse: 0,
      hist: [], histAcc: 0, // spectrum snapshots at 24 per second, newest last (for waterfall-style looks)
    };

    a.configure = function (bands) {
      a.bands = bands;
      a.level = new Float32Array(bands);
      a.peak = new Float32Array(bands);
      a.peakV = new Float32Array(bands);
      a.target = new Float32Array(bands);
      a._sr = 0;
      a.reset();
    };

    a.reset = function () {
      if (a.level) { a.level.fill(0); a.peak.fill(0); a.peakV.fill(0); a.target.fill(0); }
      a.bass = a.mid = a.high = a.bassSlow = a.pulse = 0;
      a.hist.length = 0;
      a.histAcc = 0;
    };

    function buildEdges(sr) {
      const n = a.bands;
      const fmin = 35;
      const fmax = Math.min(16000, sr * 0.47);
      a.edges = new Float32Array(n + 1);
      a.fc = new Float32Array(n);
      a.tilt = new Float32Array(n);
      for (let b = 0; b <= n; b++) a.edges[b] = (fmin * Math.pow(fmax / fmin, b / n) * N) / sr;
      for (let b = 0; b < n; b++) {
        const c = ((a.edges[b] + a.edges[b + 1]) / 2) * (sr / N);
        a.fc[b] = c;
        a.tilt[b] = 2.5 * Math.log2(c / 250);
      }
      a._sr = sr;
    }

    a.update = function (chs, sr, t, dt, o) {
      if (a._sr !== sr) buildEdges(sr);
      const L = chs[0];
      const Rr = chs[1] || chs[0];
      const len = L.length;
      const start = Math.round(t * sr) - N / 2;
      for (let i = 0; i < N; i++) {
        const idx = start + i;
        re[i] = idx >= 0 && idx < len ? (L[idx] + Rr[idx]) * 0.5 * win[i] : 0;
        im[i] = 0;
      }
      fft(re, im);
      for (let k = 0; k < H; k++) amp[k] = (Math.sqrt(re[k] * re[k] + im[k] * im[k]) * 4) / N;

      const gainDb = o.gain || 0;
      const smooth = o.smooth == null ? 0.5 : o.smooth;
      const aa = smoothAlpha(dt, 0.012 + 0.05 * smooth);
      const ar = smoothAlpha(dt, 0.06 + 0.35 * smooth);
      let sb = 0, nb = 0, sm = 0, nm = 0, sh = 0, nh = 0;

      for (let b = 0; b < a.bands; b++) {
        const b0 = a.edges[b];
        const b1 = a.edges[b + 1];
        let m;
        if (b1 - b0 < 1) {
          const c = (b0 + b1) / 2;
          const k = Math.floor(c);
          const f = c - k;
          m = amp[k] * (1 - f) + amp[Math.min(H - 1, k + 1)] * f;
        } else {
          m = 0;
          const kEnd = Math.min(H - 1, Math.ceil(b1) - 1);
          for (let k = Math.floor(b0); k <= kEnd; k++) if (amp[k] > m) m = amp[k];
        }
        const db = 20 * Math.log10(m + 1e-7) + gainDb + a.tilt[b];
        const v = Math.pow(clamp((db - FLOOR_DB) / (CEIL_DB - FLOOR_DB), 0, 1), 1.3);
        a.target[b] = v;
        const lv = a.level[b];
        a.level[b] = lv + (v - lv) * (v > lv ? aa : ar);
        // peak caps: hold, then fall with gravity
        if (a.level[b] >= a.peak[b]) { a.peak[b] = a.level[b]; a.peakV[b] = 0; }
        else {
          a.peakV[b] += dt >= 1 ? 0 : dt * 2.2;
          a.peak[b] = Math.max(a.level[b], a.peak[b] - a.peakV[b] * (dt >= 1 ? 1 : dt));
        }
        const fc = a.fc[b];
        if (fc < 160) { sb += v; nb++; } else if (fc < 2500) { sm += v; nm++; } else { sh += v; nh++; }
      }
      const eb = nb ? sb / nb : 0, em = nm ? sm / nm : 0, eh = nh ? sh / nh : 0;
      a.bass += (eb - a.bass) * smoothAlpha(dt, eb > a.bass ? 0.015 : 0.12);
      a.mid += (em - a.mid) * smoothAlpha(dt, em > a.mid ? 0.02 : 0.15);
      a.high += (eh - a.high) * smoothAlpha(dt, eh > a.high ? 0.015 : 0.1);
      a.bassSlow += (a.bass - a.bassSlow) * smoothAlpha(dt, 0.45);
      const rawPulse = clamp((a.bass - a.bassSlow) * 3.2, 0, 1);
      a.pulse += (rawPulse - a.pulse) * smoothAlpha(dt, rawPulse > a.pulse ? 0.01 : 0.1);
      a.histAcc += dt;
      if (a.histAcc >= 1 / 24 - 1e-6) {
        a.histAcc = dt >= 1 ? 0 : a.histAcc - 1 / 24;
        a.hist.push(Float32Array.from(a.level));
        if (a.hist.length > 56) a.hist.shift();
      }
    };

    a.configure(64);
    return a;
  }

  /* Waveform slice with a rising zero-crossing trigger so the trace holds still. */
  function getWave(chs, sr, t, out, scale) {
    const L = chs[0];
    const Rr = chs[1] || chs[0];
    const len = L.length;
    const span = Math.round(sr * 0.03);
    const base = Math.round(t * sr) - span;
    const at = (i) => (i >= 0 && i < len ? (L[i] + Rr[i]) * 0.5 : 0);
    let origin = base + span / 2;
    for (let i = base + 1; i < base + span; i++) {
      if (at(i - 1) < 0 && at(i) >= 0) { origin = i; break; }
    }
    const n = out.length;
    for (let i = 0; i < n; i++) out[i] = clamp(at(Math.round(origin + (i * span) / (n - 1))) * scale, -1, 1);
    return out;
  }

  /* Picks a gain that puts the loud parts of a track near the top of the display. */
  function computeAutoGain(chs) {
    const L = chs[0];
    const frame = 4096;
    const frames = Math.floor(L.length / frame);
    if (!frames) return 0;
    const stride = Math.max(1, Math.floor(frames / 1500));
    const peaks = [];
    for (let f = 0; f < frames; f += stride) {
      let m = 0;
      const s = f * frame;
      for (let i = s; i < s + frame; i += 2) { const v = Math.abs(L[i]); if (v > m) m = v; }
      peaks.push(m);
    }
    peaks.sort((x, y) => x - y);
    const p95 = peaks[Math.min(peaks.length - 1, Math.floor(peaks.length * 0.95))];
    return clamp(20 * Math.log10(0.7 / (p95 + 1e-6)), -12, 30);
  }

  /* ----------------------------------------------------------------- MIDI */

  function groupNotes(notes) {
    const order = [];
    const seen = new Map();
    for (const n of notes) {
      if (n.drum) { n.ci = 0; continue; }
      const key = n.track * 16 + n.ch;
      if (!seen.has(key)) { seen.set(key, true); order.push(key); }
    }
    order.sort((x, y) => x - y);
    const idx = new Map(order.map((k, i) => [k, i]));
    for (const n of notes) if (!n.drum) n.ci = idx.get(n.track * 16 + n.ch);
    return order.length;
  }

  function buildMidiObject(o) {
    const notes = o.notes;
    notes.sort((a, b) => a.t0 - b.t0 || a.pitch - b.pitch);
    const groups = groupNotes(notes);
    let maxDur = 0, duration = 0, lo = 127, hi = 0;
    for (const n of notes) {
      maxDur = Math.max(maxDur, n.t1 - n.t0);
      duration = Math.max(duration, n.t1);
      if (!n.drum) { lo = Math.min(lo, n.pitch); hi = Math.max(hi, n.pitch); }
    }
    return {
      notes, beats: o.beats || [], tracks: o.tracks || [], groups,
      duration, maxDur, pitchLo: lo > hi ? 48 : lo, pitchHi: lo > hi ? 84 : hi,
      bpm: o.bpm || null, ppq: o.ppq || null, format: o.format == null ? null : o.format,
    };
  }

  function parseMidi(buf) {
    const d = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let p = 0;
    const u16 = () => { const v = (d[p] << 8) | d[p + 1]; p += 2; return v; };
    const u32 = () => { const v = ((d[p] << 24) | (d[p + 1] << 16) | (d[p + 2] << 8) | d[p + 3]) >>> 0; p += 4; return v; };
    const tag = () => { const s = String.fromCharCode(d[p], d[p + 1], d[p + 2], d[p + 3]); p += 4; return s; };
    const readVar = () => {
      let v = 0, b;
      do { b = d[p++]; v = (v << 7) | (b & 0x7f); } while (b & 0x80 && p < d.length);
      return v;
    };

    if (d.length < 14 || tag() !== 'MThd') throw new Error('This does not look like a MIDI file (no MThd header).');
    const headLen = u32();
    const format = u16();
    const ntrks = u16();
    const division = u16();
    p = 8 + headLen;

    const smpte = (division & 0x8000) !== 0;
    const ppq = smpte ? 0 : division;
    const tempos = [];
    let sig = null;
    const raw = [];
    const trackNames = [];
    let tracksRead = 0;
    let endTick = 0;

    while (p + 8 <= d.length && tracksRead < ntrks) {
      const id = tag();
      const len = u32();
      const end = Math.min(d.length, p + len);
      if (id !== 'MTrk') { p = end; continue; }
      const ti = tracksRead++;
      let tick = 0, chanStatus = 0, name = '';
      const open = new Map();
      while (p < end) {
        tick += readVar();
        let ev;
        const s = d[p];
        if (s >= 0x80) { p++; ev = s; if (s < 0xf0) chanStatus = s; }
        else { ev = chanStatus; if (!ev) throw new Error('Corrupt MIDI data (running status without a status byte).'); }

        if (ev === 0xff) {
          const type = d[p++];
          const mlen = readVar();
          if (type === 0x51 && mlen === 3) tempos.push({ tick, us: (d[p] << 16) | (d[p + 1] << 8) | d[p + 2] });
          else if (type === 0x58 && mlen >= 2 && !sig) sig = { num: d[p], den: 1 << d[p + 1] };
          else if (type === 0x03 && !name) name = String.fromCharCode.apply(null, d.subarray(p, p + mlen)).replace(/[^\x20-\x7e]/g, '').trim();
          p += mlen;
          if (type === 0x2f) break;
        } else if (ev === 0xf0 || ev === 0xf7) {
          const slen = readVar();
          p += slen;
        } else {
          const hi = ev & 0xf0;
          const ch = ev & 0x0f;
          if (hi === 0x90 || hi === 0x80) {
            const pitch = d[p++];
            const vel = d[p++];
            const key = ch * 128 + pitch;
            if (hi === 0x90 && vel > 0) {
              let list = open.get(key);
              if (!list) open.set(key, (list = []));
              list.push({ tick, vel });
            } else {
              const list = open.get(key);
              if (list && list.length) {
                const on = list.shift();
                raw.push({ k0: on.tick, k1: tick, pitch, vel: on.vel, ch, track: ti });
              }
            }
          } else if (hi === 0xc0 || hi === 0xd0) p += 1;
          else p += 2;
        }
      }
      endTick = Math.max(endTick, tick);
      open.forEach((list, key) => {
        for (const on of list) raw.push({ k0: on.tick, k1: Math.max(tick, on.tick + 1), pitch: key % 128, vel: on.vel, ch: (key / 128) | 0, track: ti });
      });
      trackNames[ti] = name;
      p = end;
    }

    // tempo map
    tempos.sort((a, b) => a.tick - b.tick);
    const segs = [];
    if (!tempos.length || tempos[0].tick > 0) segs.push({ tick: 0, us: 500000, sec: 0 });
    for (const tp of tempos) {
      const last = segs[segs.length - 1];
      if (last && last.tick === tp.tick) { last.us = tp.us; continue; }
      const sec = last ? last.sec + ((tp.tick - last.tick) * last.us) / Math.max(1, ppq) / 1e6 : 0;
      segs.push({ tick: tp.tick, us: tp.us, sec });
    }
    function toSec(tk) {
      if (smpte) {
        const fps = 256 - (division >> 8);
        return tk / (fps * (division & 0xff));
      }
      let lo = 0, hi = segs.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (segs[mid].tick <= tk) lo = mid; else hi = mid - 1;
      }
      const sg = segs[lo];
      return sg.sec + ((tk - sg.tick) * sg.us) / ppq / 1e6;
    }

    const notes = raw.map((r) => {
      const t0 = toSec(r.k0);
      return { t0, t1: Math.max(toSec(r.k1), t0 + 0.03), pitch: r.pitch, vel: r.vel, ch: r.ch, track: r.track, drum: r.ch === 9 };
    });

    const tracksUsed = [];
    for (let i = 0; i < trackNames.length; i++) {
      const count = notes.filter((n) => n.track === i).length;
      if (count) tracksUsed.push({ name: trackNames[i] || 'Track ' + (i + 1), noteCount: count, index: i });
    }

    const out = buildMidiObject({
      notes, tracks: tracksUsed, ppq: ppq || null, format,
      bpm: Math.round((6e7 / segs[0].us) * 10) / 10,
    });
    out.duration = Math.max(out.duration, toSec(endTick));

    // beat grid
    if (!smpte) {
      const num = sig ? sig.num : 4;
      const tpb = (ppq * 4) / (sig ? sig.den : 4);
      for (let k = 0; k < 20000; k++) {
        const t = toSec(k * tpb);
        if (t > out.duration) break;
        out.beats.push({ t, bar: k % num === 0 });
      }
    }
    return out;
  }

  /* ---------------------------------------------------- preview synthesizer */

  function makeTables() {
    const TS = 2048;
    const mk = (harm) => {
      const t = new Float32Array(TS + 1);
      let peak = 0;
      for (let i = 0; i < TS; i++) {
        let v = 0;
        for (let h = 0; h < harm.length; h++) v += harm[h] * Math.sin((TAU * (h + 1) * i) / TS);
        t[i] = v;
        peak = Math.max(peak, Math.abs(v));
      }
      for (let i = 0; i < TS; i++) t[i] /= peak;
      t[TS] = t[0];
      return t;
    };
    const saw = [];
    for (let h = 1; h <= 12; h++) saw.push(1 / h);
    return { TS, soft: mk([1, 0.35, 0.12, 0.06, 0.03, 0.02]), bright: mk(saw) };
  }

  function synthNotes(notes, sr, duration) {
    const n = Math.ceil(duration * sr);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    const tb = makeTables();
    const TS = tb.TS;
    let seed = 1337;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed / 4294967296) * 2 - 1; };

    const drums = [];
    for (const nt of notes) {
      if (nt.drum) { drums.push(nt); continue; }
      const s0 = Math.floor(nt.t0 * sr);
      if (s0 >= n) continue;
      const f = 440 * Math.pow(2, (nt.pitch - 69) / 12);
      const durS = Math.max(1, Math.floor((nt.t1 - nt.t0) * sr));
      const relS = Math.floor(0.2 * sr);
      const total = durS + relS;
      const amp = 0.17 * Math.pow(nt.vel / 127, 1.3);
      const tab = nt.track % 2 === 0 || nt.pitch < 50 ? tb.soft : tb.bright;
      const pan = (((nt.track * 37 + nt.ch * 11) % 100) / 100 - 0.5) * 0.7;
      const gl = Math.cos((pan + 0.5) * Math.PI / 2) * amp;
      const gr = Math.sin((pan + 0.5) * Math.PI / 2) * amp;
      const inc = (f / sr) * TS;
      const att = Math.max(1, Math.floor(0.006 * sr));
      const decTau = 0.16 * sr;
      let ph = 0;
      const dk = Math.exp(-1 / decTau); // decay by recurrence: one multiply per sample instead of Math.exp
      let dec = 1;
      const end = Math.min(total, n - s0);
      for (let i = 0; i < end; i++) {
        const idx = s0 + i;
        let e;
        if (i < att) e = i / att;
        else { e = 0.62 + 0.38 * dec; dec *= dk; }
        if (i > durS) { const x = 1 - (i - durS) / relS; e *= x * x; }
        const i0 = ph | 0;
        const v = tab[i0] + (tab[i0 + 1] - tab[i0]) * (ph - i0);
        ph += inc;
        if (ph >= TS) ph -= TS;
        L[idx] += v * e * gl;
        R[idx] += v * e * gr;
      }
    }

    // ping-pong echo for space
    const d = Math.round(0.33 * sr);
    for (let i = d; i < n; i++) {
      L[i] += 0.26 * R[i - d];
      R[i] += 0.26 * L[i - d];
    }

    // drums go in after the echo so hats stay crisp
    for (const nt of drums) {
      const s0 = Math.floor(nt.t0 * sr);
      const v = Math.pow(nt.vel / 127, 1.1);
      const p = nt.pitch;
      let len, kind;
      if (p === 35 || p === 36) { kind = 0; len = 0.28; }
      else if (p === 38 || p === 40) { kind = 1; len = 0.22; }
      else if (p === 46) { kind = 2; len = 0.28; }
      else { kind = 2; len = 0.07; }
      const ln = Math.floor(len * sr);
      let ph = 0, prev = 0;
      for (let i = 0; i < ln; i++) {
        const idx = s0 + i;
        if (idx >= n) break;
        const t = i / sr;
        let s;
        if (kind === 0) {
          ph += (TAU * (46 + 110 * Math.exp(-t / 0.035))) / sr;
          s = Math.sin(ph) * Math.exp(-t / 0.11) * 0.95;
        } else if (kind === 1) {
          ph += (TAU * 188) / sr;
          s = (rnd() * Math.exp(-t / 0.07) * 0.55 + Math.sin(ph) * Math.exp(-t / 0.05) * 0.4);
        } else {
          const x = rnd();
          const hp = x - prev;
          prev = x;
          s = hp * Math.exp(-t / (len * 0.28)) * 0.34;
        }
        s *= v * 0.8;
        L[idx] += s;
        R[idx] += s;
      }
    }

    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    if (peak > 0) {
      const k = 0.82 / peak;
      for (let i = 0; i < n; i++) { L[i] *= k; R[i] *= k; }
    }
    return [L, R];
  }

  /* ------------------------------------------------------------------ WAV */

  function encodeWav(chs, sr) {
    const nch = Math.min(2, chs.length);
    const len = chs[0].length;
    const buf = new ArrayBuffer(44 + len * nch * 2);
    const v = new DataView(buf);
    const wr = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    wr(0, 'RIFF'); v.setUint32(4, 36 + len * nch * 2, true); wr(8, 'WAVE'); wr(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nch, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * nch * 2, true); v.setUint16(32, nch * 2, true);
    v.setUint16(34, 16, true); wr(36, 'data'); v.setUint32(40, len * nch * 2, true);
    let o = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < nch; c++) {
        const s = clamp(chs[c][i], -1, 1);
        v.setInt16(o, s < 0 ? s * 32768 : s * 32767, true);
        o += 2;
      }
    }
    return buf;
  }

  /* ----------------------------------------------------------------- demo */

  function makeDemo() {
    const bpm = 104;
    const beat = 60 / bpm;
    const bars = 16;
    const notes = [];
    const add = (track, ch, tb, db, pitch, vel, drum) =>
      notes.push({ t0: tb * beat, t1: (tb + db) * beat, pitch, vel, ch, track, drum: !!drum });
    const chords = [
      { root: 45, tones: [57, 60, 64] },
      { root: 41, tones: [53, 57, 60] },
      { root: 48, tones: [55, 60, 64] },
      { root: 43, tones: [55, 59, 62] },
    ];
    const phrase = [
      [[0, 76, 1.5], [1.5, 74, 0.5], [2, 72, 1], [3, 69, 1]],
      [[0, 69, 1], [1, 72, 1], [2, 77, 1.5], [3.5, 76, 0.5]],
      [[0, 76, 2], [2, 79, 1], [3, 76, 1]],
      [[0, 74, 1.5], [1.5, 71, 0.5], [2, 67, 2]],
    ];
    for (let b = 0; b < bars; b++) {
      const c = chords[b % 4];
      const t = b * 4;
      for (const p of c.tones) add(0, 0, t, 3.9, p, 62);
      [[0, 1.25], [1.5, 0.5], [2, 1.25], [3.25, 0.6]].forEach((x, i) => add(1, 1, t + x[0], x[1], c.root + (i === 3 ? 12 : 0), 92, false));
      if (b >= 2) {
        const seq = [c.tones[0], c.tones[1], c.tones[2], c.tones[1] + 12, c.tones[2] + 12, c.tones[1] + 12, c.tones[2], c.tones[1]];
        for (let s = 0; s < 16; s++) add(2, 2, t + s * 0.25, 0.22, seq[s % 8], s % 4 === 0 ? 88 : 60, false);
      }
      if (b >= 4) for (const x of phrase[(b - 4) % 4]) add(3, 3, t + x[0], x[2] * 0.92, x[1], 96, false);
      if (b >= 1) {
        add(4, 9, t, 0.2, 36, 110, true);
        add(4, 9, t + 2, 0.2, 36, 100, true);
        if (b % 2 === 1) add(4, 9, t + 2.75, 0.2, 36, 84, true);
        add(4, 9, t + 1, 0.2, 38, 96, true);
        add(4, 9, t + 3, 0.2, 38, 96, true);
        for (let h = 0; h < 8; h++) add(4, 9, t + h * 0.5, 0.1, 42, h % 2 ? 58 : 84, true);
      }
    }
    const beats = [];
    for (let k = 0; k <= bars * 4; k++) beats.push({ t: k * beat, bar: k % 4 === 0 });
    const midi = buildMidiObject({
      notes, beats, bpm, ppq: 480, format: 1,
      tracks: [{ name: 'Pad' }, { name: 'Bass' }, { name: 'Arp' }, { name: 'Lead' }, { name: 'Drums' }],
    });
    return { midi, duration: midi.duration + 2.5 };
  }

  /* ------------------------------------------------------------- utilities */

  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); };
  const hash2 = (a, b) => hash(a * 57.31 + b * 113.77);
  const noise1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u); };
  const smoothstep = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

  function lowerBound(arr, v, f) {
    let lo = 0, hi = arr.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((f ? f(arr[mid]) : arr[mid]) < v) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  /*
   * Static layers (paper grain, grids, blueprint lines) are drawn once into an offscreen
   * canvas and blitted. Where no offscreen canvas exists (Node tests) the layer is drawn directly.
   */
  const _layers = new Map();
  function staticLayer(ctx, key, W, H, draw) {
    W = Math.round(W); H = Math.round(H);
    let e = _layers.get(key);
    if (!e || e.W !== W || e.H !== H) {
      let cv = null;
      if (typeof document !== 'undefined') { cv = document.createElement('canvas'); cv.width = W; cv.height = H; }
      else if (typeof OffscreenCanvas !== 'undefined') cv = new OffscreenCanvas(W, H);
      if (!cv) { draw(ctx, W, H); return; }
      draw(cv.getContext('2d'), W, H);
      e = { W, H, cv };
      _layers.set(key, e);
      if (_layers.size > 40) _layers.delete(_layers.keys().next().value);
    }
    ctx.drawImage(e.cv, 0, 0);
  }

  /* log-spaced spectrum bars standing on baseY; used by several looks */
  function spectrumBars(ctx, x0, x1, baseY, maxH, an, pal, o) {
    const n = an.bands;
    const w = (x1 - x0) / n;
    const bw = w * (1 - (o.gap == null ? 0.3 : o.gap));
    const minH = bw * 0.8;
    const sc = o.sc || 1;
    for (let i = 0; i < n; i++) {
      const v = an.level[i];
      const h = minH + v * (maxH - minH);
      const x = x0 + i * w + (w - bw) / 2;
      const c = stopAt(pal.stops, n > 1 ? i / (n - 1) : 0);
      ctx.fillStyle = css(c, (o.alpha == null ? 1 : o.alpha) * (0.5 + 0.5 * v));
      rrx(ctx, x, baseY - h, bw, h, bw / 2, bw * 0.15);
      ctx.fill();
      if (o.reflect) {
        ctx.fillStyle = css(c, (o.alpha == null ? 1 : o.alpha) * 0.13 * (0.4 + v));
        rrx(ctx, x, baseY + 5 * sc, bw, h * 0.42, bw * 0.15, bw / 2);
        ctx.fill();
      }
      if (o.caps) {
        const py = baseY - minH - an.peak[i] * (maxH - minH) - bw * 0.9;
        ctx.fillStyle = css(mixC(c, WHITE, 0.55), (o.alpha == null ? 1 : o.alpha) * 0.9);
        rrx(ctx, x, py, bw, Math.max(2 * sc, bw * 0.3), bw * 0.15, bw * 0.15);
        ctx.fill();
      }
    }
  }

  /* ---------------------------------------------- onsets and tempo analysis */

  function computeOnsets(chs, sr) {
    const L = chs[0], Rr = chs[1] || chs[0];
    const N = 1024;
    let hop = 512;
    if (L.length / hop > 70000) hop = 1024;
    const frames = Math.max(0, Math.floor((L.length - N) / hop));
    const out = { t: [], s: [], b: [], k: [], env: new Float32Array(frames), hopSec: hop / sr };
    if (frames < 8) return pack(out);
    const fft = makeFFT(N);
    const re = new Float32Array(N), im = new Float32Array(N), win = new Float32Array(N);
    for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((TAU * i) / (N - 1));
    const bins = N / 2, hz = sr / N;
    const edges = [Math.max(1, Math.round(30 / hz)), Math.round(180 / hz), Math.round(2500 / hz), Math.min(bins - 1, Math.round(10000 / hz))];
    const prev = new Float32Array(bins);
    const flux = [new Float32Array(frames), new Float32Array(frames), new Float32Array(frames)];
    const lowE = new Float32Array(frames); // raw 30-180 Hz energy, used to tell a short kick from a held bass note
    for (let f = 0; f < frames; f++) {
      const s0 = f * hop;
      for (let i = 0; i < N; i++) { re[i] = (L[s0 + i] + Rr[s0 + i]) * 0.5 * win[i]; im[i] = 0; }
      fft(re, im);
      for (let b = 0; b < 3; b++) {
        let sum = 0;
        for (let k = edges[b]; k < edges[b + 1]; k++) {
          const mg = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
          if (b === 0) lowE[f] += mg;
          const m = Math.log10(1 + (60 * 4 * mg) / N);
          const d = m - prev[k];
          if (d > 0) sum += d;
          prev[k] = m;
        }
        flux[b][f] = sum / (edges[b + 1] - edges[b]);
      }
    }
    const win2 = Math.max(4, Math.round(0.4 / (hop / sr)));
    const gap = [0.1, 0.09, 0.06];
    const ev = [];
    for (let b = 0; b < 3; b++) {
      const fx = flux[b];
      const sorted = Float32Array.from(fx).sort();
      const p95 = sorted[Math.floor(sorted.length * 0.95)] || 1e-6;
      const p50 = sorted[Math.floor(sorted.length * 0.5)] || 0;
      const pre = new Float64Array(frames + 1);
      for (let i = 0; i < frames; i++) pre[i + 1] = pre[i] + fx[i];
      let last = -1;
      for (let f = 2; f < frames - 2; f++) {
        const v = fx[f];
        if (v < fx[f - 1] || v < fx[f + 1] || v <= fx[f - 2] || v < fx[f + 2]) continue;
        const a0 = Math.max(0, f - win2), a1 = Math.min(frames, f + win2);
        const thr = 1.5 * ((pre[a1] - pre[a0]) / (a1 - a0)) + 0.6 * p50;
        if (v <= thr || v < p95 * 0.12) continue;
        const tt = (f * hop + N / 2 - hop) / sr;
        if (last >= 0 && tt - last < gap[b]) continue;
        last = tt;
        ev.push([tt, clamp(v / p95, 0.15, 1), b, f, b === 1 ? p95 : 0]);
      }
      for (let f = 0; f < frames; f++) out.env[f] += fx[f] / p95;
    }
    ev.sort((x, y) => x[0] - y[0]);
    /* kick score 0..1 for the low-band hits: a kick is a short thump (the low energy dies away fast) with a click on top, a bass note keeps ringing */
    const p95mid = (() => { const so = Float32Array.from(flux[1]).sort(); return so[Math.floor(so.length * 0.95)] || 1e-6; })();
    const fr = hop / sr, at = (ms) => Math.max(1, Math.round(ms / 1000 / fr));
    const lowPeak = (() => { const so = Float32Array.from(lowE).sort(); return so[Math.floor(so.length * 0.95)] || 1e-6; })();
    const kickScore = (f, s0) => {
      let e0 = 0, pk = f; for (let i = f; i <= Math.min(frames - 1, f + at(50)); i++) if (lowE[i] > e0) { e0 = lowE[i]; pk = i; }
      if (e0 < lowPeak * 0.08) return 0;
      const a1 = Math.min(frames - 1, pk + at(30)), a2 = Math.min(frames - 1, pk + at(90));
      let late = 0, nL = 0; for (let i = a1; i <= a2; i++) { late += lowE[i]; nL++; }
      const r = nL ? late / nL / e0 : 1;
      const decay = clamp((0.95 - r) / 0.5, 0, 1);
      let click = 0; for (let i = Math.max(0, f - 1); i <= Math.min(frames - 1, f + 1); i++) click = Math.max(click, flux[1][i]);
      click = clamp(click / (p95mid * 0.6), 0, 1);
      return clamp(0.74 * decay + 0.14 * click + 0.12 * s0, 0, 1);
    };
    for (const e of ev) { out.t.push(e[0]); out.s.push(e[1]); out.b.push(e[2]); out.k.push(e[2] === 0 ? kickScore(e[3], e[1]) : 0); }
    return pack(out);
    function pack(o) {
      return { t: Float64Array.from(o.t), s: Float32Array.from(o.s), b: Uint8Array.from(o.b), k: Float32Array.from(o.k || []), p: new Int16Array(o.t.length).fill(-1), env: o.env, hopSec: o.hopSec };
    }
  }

  function eventsFromNotes(notes) {
    const t = [], s = [], b = [], p = [], k = [];
    const hasKick = notes.some((n) => n.drum && n.pitch <= 36); // without a drum track, the low notes are the only thing to bump on
    for (const n of notes) {
      t.push(n.t0); s.push(n.vel / 127); p.push(n.pitch); k.push(n.drum ? (n.pitch <= 36 ? 1 : 0) : hasKick ? 0.25 : 0.8);
      b.push(n.drum ? (n.pitch <= 36 ? 0 : n.pitch <= 40 ? 1 : 2) : (n.pitch < 48 ? 0 : n.pitch < 72 ? 1 : 2));
    }
    return { t: Float64Array.from(t), s: Float32Array.from(s), b: Uint8Array.from(b), k: Float32Array.from(k), p: Int16Array.from(p), env: null, hopSec: 0 };
  }

  /* Tempo from the onset envelope: autocorrelation over 60..200 BPM, folded into 80..160, then the best beat phase. */
  function estimateBpm(env, hopSec) {
    const n = env ? env.length : 0;
    if (n < 200 || !hopSec) return null;
    let mean = 0;
    for (let i = 0; i < n; i++) mean += env[i];
    mean /= n;
    const e = new Float32Array(n);
    for (let i = 0; i < n; i++) e[i] = env[i] - mean;
    const lagMin = Math.max(2, Math.round(0.3 / hopSec)), lagMax = Math.min(n >> 1, Math.round(1.0 / hopSec));
    const ac = new Float64Array(lagMax * 2 + 2);
    for (let lag = lagMin >> 1; lag <= Math.min(lagMax * 2, n - 1); lag++) {
      let s = 0;
      for (let i = 0; i + lag < n; i++) s += e[i] * e[i + lag];
      ac[lag] = s / (n - lag);
    }
    let best = 0, bl = lagMin;
    for (let lag = lagMin; lag <= lagMax; lag++) {
      const sc = ac[lag] + 0.5 * ac[lag * 2] + 0.25 * ac[lag >> 1];
      if (sc > best) { best = sc; bl = lag; }
    }
    if (best <= 0) return null;
    // parabolic refinement
    const y0 = ac[bl - 1], y1 = ac[bl], y2 = ac[bl + 1];
    const den = y0 - 2 * y1 + y2;
    const lagF = bl + (den ? clamp((0.5 * (y0 - y2)) / den, -1, 1) : 0);
    let bpm = 60 / (lagF * hopSec);
    while (bpm < 80) bpm *= 2;
    while (bpm > 160) bpm /= 2;
    // Autocorrelation only resolves whole frames (~0.5% at 120 BPM), which smears the beat phase over a long clip.
    // Refine: scan tempos near the estimate and keep the one whose folded phase histogram has the sharpest peak.
    const fold = (b) => {
      const P = 60 / b / hopSec, nb = Math.max(8, Math.round(P) * 2);
      const hist = new Float64Array(nb);
      for (let i = 0; i < n; i++) hist[Math.min(nb - 1, Math.floor(((i % P) / P) * nb))] += env[i];
      let bp = 0, bs = -1;
      for (let k = 0; k < nb; k++) {
        const s = hist[(k + nb - 1) % nb] * 0.25 + hist[k] * 0.5 + hist[(k + 1) % nb] * 0.25;
        if (s > bs) { bs = s; bp = k; }
      }
      return { score: bs, offset: ((bp + 0.5) / nb) * P * hopSec };
    };
    let fb = bpm, fr = fold(bpm);
    for (let d = -0.02; d <= 0.0201; d += 0.0005) {
      const c = bpm * (1 + d), r = fold(c);
      if (r.score > fr.score) { fr = r; fb = c; }
    }
    return { bpm: Math.round(fb * 10) / 10, offset: fr.offset, conf: clamp(best / (ac[0] || 1), 0, 1) };
  }


  /* Autopilot for the bump step sequencer: read the detected kicks, snap them to the tempo grid and keep the steps that repeat.
   * Returns { ok, pat (64 chars), bars, offset (ms), matched (0..1), kicks, reason }. Pure: no DOM, same result every run. */
  function autoPattern(S, midi, est, events, opts) {
    const grid = S.bumpGrid === 2 ? 2 : 4, out = { ok: false, pat: '', bars: 1, offset: S.beatOffset || 0, matched: 0, kicks: 0, reason: '' };
    if (!events || !events.t || !events.t.length) { out.reason = 'No hits were found in this song.'; return out; }
    const probe = beatInfo(S, midi, est, 1);
    if (!probe || !(probe.bpm > 0)) { out.reason = 'Set a BPM on the Text tab first.'; return out; }
    const pick = (thr) => { const a = []; for (let i = 0; i < events.t.length; i++) if (events.b[i] === 0 && (events.k ? events.k[i] >= thr : events.s[i] >= 0.3)) a.push([events.t[i], events.k ? events.k[i] : events.s[i]]); return a; };
    const kv = []; for (let i = 0; i < events.t.length; i++) if (events.b[i] === 0 && events.k) kv.push(events.k[i]); kv.sort((a, b) => a - b);
    const p90 = kv.length ? kv[Math.floor(kv.length * 0.9)] : 0.7; /* judge kicks against the song's own loudest kicks, so tails and bass notes stay out */
    const merge = (a) => { const o = []; for (const e of a) { const l = o[o.length - 1]; if (l && e[0] - l[0] < 0.16) { if (e[1] > l[1]) o[o.length - 1] = e; } else o.push(e); } return o; }; /* one kick per cluster: drops double detections and bass notes inside a kick's tail */
    let ks = merge(pick(clamp(p90 * 0.82, 0.4, 0.78))); if (ks.length < 8) ks = merge(pick(0.35));
    if (ks.length < 8) { out.reason = 'Not enough kicks were found. Try Kick mode, or draw the pattern by hand.'; return out; }
    out.kicks = ks.length;
    const spb = 60 / probe.bpm;
    const fit = (offMs) => { /* fraction of kicks that sit on a grid step with this beat offset, plus their step numbers */
      const S2 = Object.assign({}, S, { beatOffset: offMs }), pos = []; let on = 0;
      let se = 0;
      for (const [t] of ks) { const bt = beatInfo(S2, midi, est, t), x = bt.idx * grid + bt.phase * grid, n = Math.round(x), err = Math.abs(x - n); if (err <= 0.25) { on++; se += err; pos.push(n); } else pos.push(null); }
      return { on: on / ks.length, pos, sc: on / ks.length - 0.5 * (on ? se / on : 0.25) };
    };
    let best = { off: S.beatOffset || 0, f: fit(S.beatOffset || 0) };
    if (!opts || opts.refine !== false) {
      const stepMs = spb / grid * 1000;
      for (let k = -5; k <= 5; k++) { if (!k) continue; const off = (S.beatOffset || 0) + k * stepMs * 0.1, f = fit(off); if (f.sc - Math.abs(k) * 0.002 > best.f.sc + 0.01) best = { off, f }; } /* keep the current offset unless another is clearly tighter */
    }
    if (best.f.on < 0.45) { out.reason = 'The kicks do not line up with the tempo grid. Check the BPM and offset, then try again.'; return out; }
    const span = ks[ks.length - 1][0] - ks[0][0]; let bestRes = null;
    for (const bars of [1, 2, 4]) {
      const len = bars * 4 * grid, w = new Float64Array(len), c = new Float64Array(len); let cycles = Math.max(1, Math.floor(span / (spb * 4 * bars)));
      best.f.pos.forEach((n, i) => { if (n === null) return; const q = ((n % len) + len) % len; w[q] += ks[i][1]; c[q]++; });
      const freq = Array.from(c, (v) => Math.min(1, v / cycles)), on = freq.map((f) => f >= 0.5);
      let landed = 0, total = 0, prec = 0, nOn = 0; best.f.pos.forEach((n) => { total++; if (n === null) return; if (on[((n % len) + len) % len]) landed++; });
      on.forEach((o, q) => { if (o) { prec += freq[q]; nOn++; } });
      const score = (landed / total) * (nOn ? prec / nOn : 0);
      if (!bestRes || score > bestRes.score + 0.06) bestRes = { bars, len, w, c, freq, on, score, landed, total };
    }
    const r = bestRes, avg = r.w.map((v, q) => (r.c[q] ? v / r.c[q] : 0)), mx = Math.max.apply(null, avg.filter((v, q) => r.on[q])), pat = new Array(64).fill('0');
    for (let q = 0; q < r.len; q++) if (r.on[q]) pat[q] = r.freq[q] >= 0.8 && avg[q] >= mx * 0.93 && avg.some((v, j) => r.on[j] && v < mx * 0.93) ? '2' : '1';
    if (!pat.includes('2') && r.on[0]) pat[0] = '2';
    out.ok = pat.includes('1') || pat.includes('2'); out.pat = pat.join(''); out.bars = r.bars; out.offset = Math.round(best.off); out.matched = r.landed / r.total;
    if (!out.ok) out.reason = 'No repeating kick pattern was found.';
    return out;
  }

  function beatInfo(S, midi, est, t) {
    const user = S.bpm > 0 ? +S.bpm : 0;
    const off = (S.beatOffset || 0) / 1000;
    if (!user && midi && midi.beats && midi.beats.length > 1) {
      const bs = midi.beats;
      let i = lowerBound(bs, t - off, (b) => b.t) - 1;
      i = clamp(i, 0, bs.length - 2);
      const span = Math.max(0.05, bs[i + 1].t - bs[i].t);
      const ph = clamp((t - off - bs[i].t) / span, 0, 1);
      return { bpm: midi.bpm || 60 / span, phase: ph, pulse: Math.exp(-ph * 4.5), idx: i, bar: i % 4, spb: span };
    }
    const bpm = user || (midi && midi.bpm) || (est && est.bpm) || 0;
    if (!bpm) return { bpm: 0, phase: 0, pulse: 0, idx: 0, bar: 0, spb: 0 };
    const o2 = off + (!user && est ? est.offset || 0 : 0);
    const spb = 60 / bpm, x = (t - o2) / spb, idx = Math.floor(x), ph = x - idx;
    return { bpm, phase: ph, pulse: Math.exp(-ph * 4.5), idx, bar: ((idx % 4) + 4) % 4, spb };
  }

  /* ------------------------------------------------------------ title / HUD */

  const FONTS = {
    sans: '"Instrument Sans", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, Menlo, monospace',
    serif: '"Playfair Display", Georgia, serif',
    type: '"Special Elite", "Courier New", monospace',
    pixel: '"VT323", "Courier New", monospace',
    tech: '"Orbitron", "Instrument Sans", sans-serif',
    hand: '"Caveat", "Comic Sans MS", cursive',
  };

  function hudBlock(F, cx, cy, k, alpha, align, ink, soft, fam) {
    const { ctx, S, sc, W, pal, beat } = F;
    const title = (S.title || '').trim(), artist = (S.artist || '').trim();
    const showBpm = S.showBpm && beat.bpm > 0;
    const kk = ({ s: 0.8, m: 1, l: 1.35 }[S.hudSize] || 1) * k * sc;
    const maxW = W * (k > 1.2 ? 0.8 : 0.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    const rows = [];
    if (title) {
      let px = 30 * kk;
      ctx.font = '700 ' + px + 'px ' + fam;
      const w = ctx.measureText(title).width || 1;
      if (w > maxW) { px *= maxW / w; ctx.font = '700 ' + px + 'px ' + fam; }
      rows.push({ txt: title, px, font: ctx.font, color: ink, gap: 6 * kk });
    }
    if (artist) rows.push({ txt: artist, px: 17 * kk, font: '500 ' + 17 * kk + 'px ' + fam, color: soft, gap: 8 * kk });
    if (showBpm) {
      const label = (Math.round(beat.bpm * 10) / 10) + ' BPM';
      rows.push({ txt: label, px: 14 * kk, font: '500 ' + 14 * kk + 'px ' + FONTS.mono, color: soft, gap: 0, bpm: true });
    }
    let total = 0, bw = 0;
    for (const r of rows) {
      total += r.px * 1.15 + r.gap;
      ctx.font = r.font; r.w = ctx.measureText(r.txt).width + (r.bpm ? 14 * kk : 0); bw = Math.max(bw, r.w);
    }
    let y = cy;
    if (F.hudV === 'bottom') y = cy - total;
    else if (F.hudV === 'middle') y = cy - total / 2;
    /* the block sits at its anchor (left edge, centre or right edge); the text lines are aligned inside the block */
    const bx = align === 'left' ? cx : align === 'right' ? cx - bw : cx - bw / 2;
    const ta = (S.hudAlign && S.hudAlign !== 'auto' && k <= 1.2) ? S.hudAlign : align;
    ctx.shadowColor = F.look.light ? 'rgba(255,250,235,0.5)' : 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 8 * sc;
    for (const r of rows) {
      ctx.font = r.font;
      ctx.fillStyle = r.color;
      const rx = ta === 'left' ? bx : ta === 'right' ? bx + bw - r.w : bx + (bw - r.w) / 2;
      let x = rx;
      if (r.bpm) {
        const dotR = 4 * kk * (1 + 0.9 * beat.pulse);
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = css(rgbOf(F.look.light ? pal.stops[1] : pal.stops[0]), 0.5 + 0.5 * beat.pulse);
        ctx.beginPath();
        ctx.arc(rx + 5 * kk, y + r.px * 0.6, dotR, 0, TAU);
        ctx.fill();
        ctx.restore();
        x = rx + 14 * kk;
      }
      ctx.fillText(r.txt, x, y);
      y += r.px * 1.15 + r.gap;
    }
    ctx.restore();
  }

  /* ---- logo / cover art (S.logo = { img, w, h }, set by the app; img may be an image or a canvas) ---- */
  function logoMetrics(F) {
    const { W, H, S, sc } = F;
    if (!S.logo || !S.logo.img) return null;
    return { sz: Math.min(W, H) * ({ s: 0.09, m: 0.13, l: 0.19 }[S.logoSize] || 0.13), pad: 34 * sc };
  }
  function paintLogo(F, cx, cy, size, alpha, shapeOverride) {
    const { ctx, S } = F, L = S.logo;
    if (!L || !L.img || alpha <= 0.005) return;
    const shape = shapeOverride || S.logoShape || 'none';
    ctx.save();
    ctx.globalAlpha *= alpha;
    if (shape === 'none') {
      const k = size / Math.max(L.w, L.h), w = L.w * k, h = L.h * k;
      ctx.drawImage(L.img, cx - w / 2, cy - h / 2, w, h);
    } else {
      ctx.beginPath();
      if (shape === 'round') ctx.arc(cx, cy, size / 2, 0, TAU);
      else { const r = size * 0.18; ctx.moveTo(cx - size / 2 + r, cy - size / 2); ctx.arcTo(cx + size / 2, cy - size / 2, cx + size / 2, cy + size / 2, r); ctx.arcTo(cx + size / 2, cy + size / 2, cx - size / 2, cy + size / 2, r); ctx.arcTo(cx - size / 2, cy + size / 2, cx - size / 2, cy - size / 2, r); ctx.arcTo(cx - size / 2, cy - size / 2, cx + size / 2, cy - size / 2, r); ctx.closePath(); }
      ctx.clip();
      const k = size / Math.min(L.w, L.h), w = L.w * k, h = L.h * k;
      ctx.drawImage(L.img, cx - w / 2, cy - h / 2, w, h);
    }
    ctx.restore();
  }
  function drawLogoMark(F) {
    const { W, H, S, t } = F, M = logoMetrics(F);
    if (!M || S.logoMark === false) return;
    const hasCard = S.titleCard && ((S.title || '').trim() || (S.artist || '').trim());
    const a = (S.logoOpacity == null ? 0.9 : S.logoOpacity) * (hasCard ? smoothstep(3.6, 4.6, t) : 1);
    if (a < 0.01) return;
    const pos = S.logoPos || 'tr'; /* vertical t / m / b, then horizontal l / c / r */
    const lx = pos[1] === 'l' ? M.pad + M.sz / 2 : pos[1] === 'c' ? W / 2 : W - M.pad - M.sz / 2;
    const ly = pos[0] === 't' ? M.pad + M.sz / 2 : pos[0] === 'm' ? H / 2 : H - M.pad - M.sz / 2;
    paintLogo(F, lx, ly, M.sz, a);
  }

  function drawHud(F) {
    const { ctx, W, H, S, t, sc, look, pal } = F;
    const has = (S.title || '').trim() || (S.artist || '').trim() || (S.showBpm && F.beat.bpm > 0);
    if (!has) return;
    const light = !!look.light;
    const ink = light ? pal.ink : '#f6f4fb';
    const soft = light ? css(rgbOf(pal.ink), 0.68) : 'rgba(246,244,251,0.72)';
    const fam = FONTS[S.font && S.font !== 'auto' ? S.font : look.font || 'sans'] || FONTS.sans;
    const card = S.titleCard ? 4.2 : 0;
    const cardA = card ? smoothstep(0, 0.7, t) * (1 - smoothstep(3.3, card, t)) : 0;
    const hudA = card ? smoothstep(3.6, card + 0.4, t) : 1;
    if (cardA > 0.01) {
      ctx.save();
      ctx.fillStyle = light ? css(rgbOf(pal.paper), 0.62 * cardA) : 'rgba(4,3,10,' + (0.5 * cardA).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      F.hudV = 'middle';
      const LM = logoMetrics(F);
      if (LM) { paintLogo(F, W / 2, H * 0.36, Math.min(W, H) * 0.3, cardA); hudBlock(F, W / 2, H * 0.68, 1.9, cardA, 'center', ink, soft, fam); }
      else hudBlock(F, W / 2, H / 2, 1.9, cardA, 'center', ink, soft, fam);
    }
    if (hudA > 0.01) {
      const pos = S.hudPos || 'tl';
      const pad = 34 * sc;
      const left = pos[1] === 'l', right = pos[1] === 'r';
      F.hudV = pos[0] === 'b' ? 'bottom' : 'top';
      let x = left ? pad : right ? W - pad : W / 2;
      const LM2 = logoMetrics(F); // share a corner with the watermark: step the text aside
      if (LM2 && S.logoMark !== false && (S.logoPos || 'tr') === pos && (left || right)) x += (left ? 1 : -1) * (LM2.sz + 14 * sc);
      x += (left ? 1 : right ? -1 : 0) * (S.hudX || 0) / 100 * W;
      let y = pos[0] === 'b' ? H - pad - (S.hudY || 0) / 100 * H : pad + (S.hudY || 0) / 100 * H;
      if (LM2 && S.logoMark !== false && (S.logoPos || 'tr') === pos && !left && !right) y += (pos[0] === 'b' ? -1 : 1) * (LM2.sz + 14 * sc); // centred logo and text share an edge: stack the text beside it
      hudBlock(F, x, y, 1, hudA, left ? 'left' : right ? 'right' : 'center', ink, soft, fam);
    }
  }

  /* ------------------------------------------------------- looks registry */

  const LOOKS = {};
  const LOOK_ORDER = [];
  function registerLook(def) {
    if (!LOOKS[def.id]) LOOK_ORDER.push(def.id);
    LOOKS[def.id] = def;
  }

  /* -------------------------------------------------------------- renderer */


  /* ------------------------------------------------------------ finishing effects
   * Grain, CRT, glitch and vignette are drawn on top of the finished frame.
   * Everything is a function of the clock (and onset times), so scrubbing and offline renders match. */
  const _fx = { tile: null, scan: {}, vig: {}, bloom: null };
  function grainTile() {
    if (_fx.tile) return _fx.tile;
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d'), im = g.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const v = 128 + Math.round((hash(i * 0.37 + 1.1) - 0.5) * 255); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
    return (_fx.tile = c);
  }
  function fxLevels(S) {
    const f = S.fx || {};
    const v = S.tone === 'vintage';
    return {
      grain: Math.max(f.grain || 0, v ? 28 : 0) / 100,
      crt: (f.crt || 0) / 100,
      glitch: (f.glitch || 0) / 100,
      vig: Math.max(f.vignette || 0, v ? 38 : 0) / 100,
    };
  }
  function drawFx(F) {
    const { ctx, W, H, t, S, pal } = F;
    if (S.noFx || typeof document === 'undefined') return;
    const L = fxLevels(S);
    if (L.grain + L.crt + L.glitch + L.vig < 0.01) return;
    const cv = ctx.canvas;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const w = cv.width, h = cv.height, k = w / W;
    // glitch: slices of the frame slide sideways on bass hits, with a brief colour split
    if (L.glitch > 0.01) {
      let burst = 0;
      F.eachEvent(t - 0.22, t, (te, st, b) => { if (b === 0 || b === 1) burst = Math.max(burst, Math.exp(-(t - te) * 14) * (b === 0 ? 1 : 0.6)); });
      const fl = Math.floor(t * 12), idle = hash(fl * 3.7) > 0.93 ? hash(fl * 1.9) : 0;
      const amt = L.glitch * Math.max(burst, idle * 0.7);
      if (amt > 0.04) {
        const seed = Math.floor(t * 30), n = 2 + Math.floor(amt * 7);
        const snap = _fx.bloom && _fx.bloom.snap;
        for (let i = 0; i < n; i++) {
          const y = Math.floor(hash(seed * 7.1 + i * 3.3) * h), sh = Math.max(2, Math.floor(hash(seed * 2.3 + i * 5.7) * h * 0.09 * (0.4 + amt)));
          const dx = Math.round((hash(seed * 5.9 + i * 1.7) - 0.5) * w * 0.14 * amt);
          ctx.drawImage(cv, 0, y, w, sh, dx, y, w, sh);
        }
        const sp = Math.round(w * 0.006 * amt);
        if (sp > 0) {
          ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.5 * Math.min(1, amt * 1.4);
          ctx.fillStyle = 'rgba(255,0,60,0.35)'; ctx.fillRect(0, Math.floor(hash(seed * 1.1) * h), w, Math.max(2, h * 0.012 * amt));
          ctx.fillStyle = 'rgba(0,220,255,0.3)'; ctx.fillRect(0, Math.floor(hash(seed * 2.2) * h), w, Math.max(2, h * 0.01 * amt));
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
        }
      }
    }
    // CRT: soft bloom, scanlines, phosphor flicker
    if (L.crt > 0.01) {
      const bw = Math.max(16, w >> 3), bh = Math.max(16, h >> 3);
      let b = _fx.bloom;
      if (!b || b.w !== bw || b.h !== bh) { const c = document.createElement('canvas'); c.width = bw; c.height = bh; b = _fx.bloom = { c, g: c.getContext('2d'), w: bw, h: bh }; }
      b.g.drawImage(cv, 0, 0, bw, bh);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.32 * L.crt; ctx.imageSmoothingEnabled = true;
      ctx.drawImage(b.c, 0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      const q = Math.max(1, Math.round(L.crt * 10)), ok = q + ':' + w + 'x' + h;
      let ov = _fx.scan[ok];
      if (!ov) { // scanlines and corner darkening baked once per size and strength
        _fx.scan = {};
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), pitch = Math.max(2, Math.round(3 * k)), lh = Math.max(1, Math.round(pitch / 3));
        g.fillStyle = 'rgba(0,0,0,' + (0.14 + 0.034 * q).toFixed(3) + ')';
        for (let y = pitch - lh; y < h; y += pitch) g.fillRect(0, y, w, lh);
        const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.55); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (0.18 + 0.05 * q).toFixed(2) + ')');
        g.fillStyle = vg; g.fillRect(0, 0, w, h);
        ov = _fx.scan[ok] = c;
      }
      ctx.drawImage(ov, 0, 0);
      const roll = ((t * 0.09) % 1) * (h + h * 0.3) - h * 0.15; // slow bright roll bar
      const rg = ctx.createLinearGradient(0, roll - h * 0.08, 0, roll + h * 0.08); rg.addColorStop(0, 'rgba(255,255,255,0)'); rg.addColorStop(0.5, 'rgba(255,255,255,' + (0.05 * L.crt).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg; ctx.fillRect(0, roll - h * 0.08, w, h * 0.16);
      ctx.fillStyle = 'rgba(0,0,0,' + (0.05 * L.crt * hash(Math.floor(t * 60) * 1.3)).toFixed(3) + ')'; ctx.fillRect(0, 0, w, h);
    }
    // vignette
    const vg = L.vig;
    if (vg > 0.01) {
      const vk = w + 'x' + h;
      let g = _fx.vig[vk];
      if (!g) { _fx.vig = {}; g = _fx.vig[vk] = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.hypot(w, h) * 0.56); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); }
      ctx.globalAlpha = Math.min(0.85, vg * 0.8); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
    }
    // film grain, dust and the odd scratch
    if (L.grain > 0.01) {
      const tile = grainTile(), n = 256, fr = Math.floor(t * 24), ox = Math.floor(hash(fr * 1.7) * n), oy = Math.floor(hash(fr * 2.9) * n), sz = Math.max(1, Math.round(k * 1.0)) * n;
      ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = Math.min(0.9, 0.12 + 0.62 * L.grain);
      for (let y = -oy * sz / n; y < h; y += sz) for (let x = -ox * sz / n; x < w; x += sz) ctx.drawImage(tile, x, y, sz, sz);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      const light = lum(rgbOf(pal.bg[0])) > 0.5, dust = light ? '20,14,8' : '240,235,225';
      const nd = 2 + Math.floor(L.grain * 7);
      for (let i = 0; i < nd; i++) { const hh = hash(fr * 5.3 + i * 9.1); if (hh > 0.45) continue; ctx.fillStyle = 'rgba(' + dust + ',' + (0.12 + 0.35 * hash(fr + i * 3.1)).toFixed(2) + ')'; const r = Math.max(1, k * (0.6 + 1.6 * hash(fr * 2 + i * 7.7))); ctx.fillRect(hash(fr * 3.1 + i * 2.3) * w, hash(fr * 1.3 + i * 6.1) * h, r, r * (hash(i + fr) > 0.7 ? 4 : 1)); }
      if (hash(Math.floor(t * 9) * 4.1) > 0.82 - 0.1 * L.grain) { ctx.fillStyle = 'rgba(' + dust + ',0.2)'; ctx.fillRect(hash(Math.floor(t * 9) * 8.3) * w, 0, Math.max(1, k * 0.8), h); }
      if (S.tone === 'vintage') { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(214,170,110,' + (0.10 + 0.08 * hash(fr * 0.7)).toFixed(3) + ')'; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over'; }
    }
    ctx.restore();
  }

  function createRenderer(src) {
    const audio = src.audio;
    const midi = src.midi || null;
    const chs = audio.channels;
    const sr = audio.sampleRate;
    const an = createAnalyzer();
    const autoGainDb = computeAutoGain(chs);

    let events, est = null;
    if (audio.real) {
      events = computeOnsets(chs, sr);
      est = estimateBpm(events.env, events.hopSec);
    } else if (midi) events = eventsFromNotes(midi.notes);
    else events = { t: new Float64Array(0), s: new Float32Array(0), b: new Uint8Array(0), k: new Float32Array(0), p: new Int16Array(0), env: null, hopSec: 0 };
    if (!est && midi && midi.bpm) est = { bpm: midi.bpm, offset: 0, conf: 1 };

    const waveBufs = {};
    const state = {}; // per-look memory (needle positions etc.); cleared on reset so renders stay deterministic
    const stars = [];
    {
      let s = 99;
      const r = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
      for (let i = 0; i < 90; i++) stars.push({ x: r(), y: r(), v: 0.004 + r() * 0.012, r: 0.6 + r() * 1.3, f: 0.8 + r() * 2.4, p: r() * TAU });
    }

    function pickLook(S) {
      let look = LOOKS[S.look];
      if (!look || (look.kind === 'midi' && !midi)) look = LOOKS.pillars || LOOKS[LOOK_ORDER[0]];
      return look;
    }

    const toneLooks = {};
    const seqInfo = { pos: -1 };
    function frame(ctx, W, H, t, dt, S) {
      const tone = toneOf(S);
      const pal = applyTone(getPalette(S), tone);
      let look = pickLook(S);
      if (look && tone !== 'auto' && !!look.light !== TONE_DEFS[tone].lightLook) {
        const k = look.id + tone;
        look = toneLooks[k] || (toneLooks[k] = Object.assign({}, look, { light: TONE_DEFS[tone].lightLook }));
      }
      if (!look) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); return; }
      const want = typeof look.bands === 'function' ? look.bands(S, W, H) : look.bands || 48;
      if (an.bands !== want) an.configure(want);
      const gainDb = (S.gain || 0) + autoGainDb;
      an.update(chs, sr, t, dt, { gain: gainDb, smooth: S.smooth });
      const F = {
        ctx, W, H, t, dt, S, pal, an, look, midi, stars, chs, sr, est, state,
        VW: W, VH: H, o: { vertical: false, inv: [1, 0, 0, 1] },
        sc: Math.min(W, H) / 720,
        gainDb, ampLin: Math.pow(10, gainDb / 20) * 0.75,
        beat: beatInfo(S, midi, est, t),
        events: events,
        wave(n, scale) {
          const b = waveBufs[n] || (waveBufs[n] = new Float32Array(n));
          return getWave(chs, sr, t, b, scale == null ? F.ampLin : scale);
        },
        waveAt(tt, n, scale) {
          const b = new Float32Array(n);
          return getWave(chs, sr, Math.max(0, tt), b, scale == null ? F.ampLin : scale);
        },
        /* calls fn(time, strength, band, index, pitch) for every onset in [t0, t1] */
        eachEvent(t0, t1, fn) {
          const et = events.t;
          for (let i = lowerBound(et, t0); i < et.length && et[i] <= t1; i++) fn(et[i], events.s[i], events.b[i], i, events.p[i]);
        },
      };
      /* bass bump: the whole picture (style, text and logo) punches in on bass events; a pure function of the clock, so scrubbing and offline renders match */
      let zoom = 1;
      seqInfo.pos = -1;
      /* optional section breaks: from a break onward, that section's mode and strength replace the base settings ('off' silences the bump) */
      let bMode = S.bumpMode, bAmt = S.bumpAmt, bRamp = 1;
      if (S.bumpSecOn && Array.isArray(S.bumpSecs)) {
        let sec = null;
        for (let i = 0; i < S.bumpSecs.length; i++) { const q = S.bumpSecs[i]; if (q && q.t <= t && (!sec || q.t >= sec.t)) sec = q; }
        if (sec) { bMode = sec.mode; if (sec.amt > 0) bAmt = sec.amt; bRamp = clamp((t - sec.t) / 0.2, 0, 1); }
      }
      if (S.bump && !S.noFx && bMode === 'pattern') {
        /* step sequencer: a hand-programmed row of steps locked to the song tempo (S.bpm / MIDI tempo / estimate plus the beat offset) */
        const bt = F.beat, grid = S.bumpGrid === 2 ? 2 : 4, len = Math.max(1, Math.min(64, (S.bumpBars === 2 ? 2 : S.bumpBars === 4 ? 4 : 1) * 4 * grid)), pat = typeof S.bumpPat === 'string' ? S.bumpPat : '';
        if (bt && bt.bpm > 0 && bt.spb > 0) {
          const x = clamp(bt.phase, 0, 1) * grid, sub = Math.min(grid - 1, Math.floor(x)), step = bt.spb / grid, dStep = (x - sub) * step, g = bt.idx * grid + sub, md = (n) => ((n % len) + len) % len, pos = md(g);
          seqInfo.pos = pos;
          const lv = (q, d) => { const c = pat.charAt(q); const a = c === '2' ? 1 : c === '1' ? 0.7 : 0; return a ? a * (1 - Math.exp(-d * 70)) * Math.exp(-d * 12) : 0; };
          const pulse = Math.max(lv(pos, dStep), lv(md(g - 1), dStep + step));
          zoom = 1 + bRamp * clamp((bAmt || 50) / 100, 0.05, 1) * 0.07 * pulse;
        }
      } else if (S.bump && !S.noFx && bMode === 'metro') {
        /* metronome: one pulse per beat from the song tempo (S.bpm, the MIDI file or the estimate, plus the beat offset), the first beat of each bar a little stronger */
        const bt = F.beat;
        if (bt && bt.bpm > 0 && bt.spb > 0) {
          const d = clamp(bt.phase, 0, 1) * bt.spb, acc = bt.bar === 0 ? 1 : 0.72;
          zoom = 1 + bRamp * clamp((bAmt || 50) / 100, 0.05, 1) * 0.07 * (1 - Math.exp(-d * 70)) * Math.exp(-d * 12) * acc;
        }
      } else if (S.bump && !S.noFx && bMode !== 'off') {
        let p = 0;
        const et = events.t, ek = events.k, eb = events.b, es = events.s, kickOnly = bMode !== 'all', thr = 0.9 - 0.008 * clamp(S.bumpSens == null ? 50 : S.bumpSens, 0, 100), GAP = kickOnly ? 0.16 : 0;
        const qual = (j) => eb[j] === 0 && (!kickOnly || !ek || ek[j] >= thr);
        const val = (j) => (kickOnly && ek ? ek[j] + 0.1 * es[j] : es[j]);
        for (let i = lowerBound(et, t - 0.3); i < et.length && et[i] <= t; i++) {
          if (!qual(i)) continue;
          if (GAP) { /* one bump per cluster: skip a hit if a better kick sits within GAP of it (decided from the event list alone, so scrubbing and renders agree) */
            let drop = false;
            for (let j = i - 1; j >= 0 && et[i] - et[j] < GAP; j--) if (qual(j) && val(j) >= val(i)) { drop = true; break; }
            for (let j = i + 1; !drop && j < et.length && et[j] - et[i] < GAP; j++) if (qual(j) && val(j) > val(i)) drop = true;
            if (drop) continue;
          }
          const d = t - et[i];
          p = Math.max(p, (1 - Math.exp(-d * 70)) * Math.exp(-d * 12) * (0.55 + 0.45 * clamp(es[i], 0, 1)));
        }
        zoom = 1 + bRamp * clamp((bAmt || 50) / 100, 0.05, 1) * 0.07 * p;
      }
      if (zoom > 1.0005) { ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2); }
      if (look.kind === 'midi') api.drawMidiScene(F);
      else look.draw(F);
      drawHud(F);
      drawLogoMark(F);
      if (zoom > 1.0005) ctx.restore();
      drawFx(F);
    }

    return { frame, get seqPos() { return seqInfo.pos; }, reset: () => { an.reset(); for (const k in state) delete state[k]; }, autoGainDb, analyzer: an, events, estimate: est };
  }

  const api = {
    PALETTES, PALETTE_ORDER, makePalette, getPalette, applyTone, TONE_DEFS, LOOKS, LOOK_ORDER, registerLook, FONTS, paintLogo,
    makeFFT, createAnalyzer, createRenderer, parseMidi, makeDemo, synthNotes,
    encodeWav, getWave, computeAutoGain, buildMidiObject, computeOnsets, estimateBpm, eventsFromNotes, beatInfo, autoPattern,
    drawMidiScene: null,
    util: {
      TAU, clamp, lerp, smoothAlpha, isBlack, rgbOf, css, mixC, WHITE, BLACK, toHex, lum, stopAt, rrx,
      hash, hash2, noise1, smoothstep, lowerBound, staticLayer, spectrumBars,
    },
  };
  return api;
});
