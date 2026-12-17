/* Speed and pitch for audio: independent time-stretch (WSOLA) plus resampling, or tape mode (speed and pitch together).
 * R.stretch.process(channels, sampleRate, {speed, semis, tape}, onProgress, cancel) -> Promise<Float32Array[]>
 *   speed: 0.25..4 (1 = original tempo). semis: pitch shift in semitones (ignored in tape mode, where pitch follows speed).
 * Runs in slices of about 25 ms and yields to the page between them, so the UI stays alive while it works. */
(function (R) {
  'use strict';
  const MAX_OUT = 48000 * 60 * 20; // never build more than about 20 minutes of audio per channel
  const tick = () => new Promise((r) => setTimeout(r, 0));

  /* 4-point cubic (Catmull-Rom) read at fractional index */
  function cubic(x, p) {
    const i = Math.floor(p), f = p - i, n = x.length;
    const a = x[i > 0 ? i - 1 : 0], b = x[i < n ? i : n - 1], c = x[i + 1 < n ? i + 1 : n - 1], d = x[i + 2 < n ? i + 2 : n - 1];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  }

  /* play x back `rate` times faster: duration / rate, pitch * rate */
  async function resample(chs, rate, prog, cancel) {
    const out = [];
    for (let c = 0; c < chs.length; c++) {
      const x = chs[c], n = Math.max(1, Math.floor(x.length / rate)), y = new Float32Array(n);
      let t0 = performance.now();
      for (let i = 0; i < n; i++) {
        y[i] = cubic(x, i * rate);
        if ((i & 8191) === 0 && performance.now() - t0 > 25) { if (cancel && cancel()) throw new Error('cancelled'); prog((c + i / n) / chs.length); await tick(); t0 = performance.now(); }
      }
      out.push(y);
    }
    return out;
  }

  /* WSOLA: output length = input length * f, pitch unchanged */
  async function wsola(chs, sr, f, prog, cancel) {
    const len = chs[0].length, outLen = Math.ceil(len * f);
    let N = 2048; if (sr > 60000) N = 4096; else if (sr < 30000) N = 1024;
    const Hs = N / 2, Ha = Hs / f, tol = N / 4, D = 4;
    const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
    const nch = chs.length, outs = chs.map(() => new Float32Array(outLen + N));
    const mono = new Float32Array(len); for (let c = 0; c < nch; c++) { const x = chs[c]; for (let i = 0; i < len; i++) mono[i] += x[i] / nch; }
    const md = new Float32Array(Math.ceil(len / D)); for (let i = 0; i < md.length; i++) { let s = 0; for (let k = 0; k < D; k++) s += mono[i * D + k] || 0; md[i] = s / D; }
    const M = Hs / D; // correlation length in decimated samples
    const put = (p, o) => { for (let c = 0; c < nch; c++) { const x = chs[c], y = outs[c]; for (let i = 0; i < N; i++) { const s = x[p + i]; if (s !== undefined) y[o + i] += s * win[i]; } } };
    put(0, 0);
    let prev = 0, t0 = performance.now();
    const frames = Math.ceil(outLen / Hs);
    for (let k = 1; k < frames; k++) {
      const o = k * Hs, nominal = Math.round(k * Ha), target = prev + Hs;
      const lo = Math.max(0, Math.round(nominal - tol)), hi = Math.min(len - N, Math.round(nominal + tol));
      let best = Math.min(Math.max(nominal, 0), Math.max(0, len - N));
      if (hi > lo && target + Hs < len) {
        const tq = Math.floor(target / D); let bs = -Infinity;
        for (let c = Math.ceil(lo / D); c <= Math.floor(hi / D); c++) {
          let dot = 0, en = 1e-9;
          for (let i = 0; i < M; i++) { const a = md[tq + i] || 0, b = md[c + i] || 0; dot += a * b; en += b * b; }
          const sc = dot / Math.sqrt(en);
          if (sc > bs) { bs = sc; best = c * D; }
        }
        // refine at full rate around the coarse winner
        let bs2 = -Infinity, bp = best;
        for (let p = Math.max(lo, best - D); p <= Math.min(hi, best + D); p++) {
          let dot = 0, en = 1e-9;
          for (let i = 0; i < Hs; i += 2) { const a = mono[target + i] || 0, b = mono[p + i] || 0; dot += a * b; en += b * b; }
          const sc = dot / Math.sqrt(en);
          if (sc > bs2) { bs2 = sc; bp = p; }
        }
        best = bp;
      }
      put(Math.max(0, best), o);
      prev = best;
      if (performance.now() - t0 > 25) { if (cancel && cancel()) throw new Error('cancelled'); prog(k / frames); await tick(); t0 = performance.now(); }
    }
    return outs.map((y) => y.slice(0, outLen));
  }

  async function process(chs, sr, opt, onProgress, cancel) {
    const speed = Math.min(4, Math.max(0.25, +opt.speed || 1)), semis = opt.tape ? 0 : Math.min(24, Math.max(-24, +opt.semis || 0));
    const r = Math.pow(2, semis / 12), len = chs[0].length;
    const report = (a, b) => (p) => { if (onProgress) onProgress(a + (b - a) * p); };
    if (opt.tape) {
      if (Math.abs(speed - 1) < 1e-4) return chs.map((c) => new Float32Array(c));
      if (len / speed > MAX_OUT) throw new Error('That would make the audio too long.');
      return resample(chs, speed, report(0, 1), cancel);
    }
    const f = r / speed; // stretch factor so that, after resampling by r, the length is len / speed
    if (len * f > MAX_OUT) throw new Error('That would make the audio too long. Try a smaller change.');
    const needStretch = Math.abs(f - 1) > 1e-3, needResample = Math.abs(r - 1) > 1e-4;
    if (!needStretch && !needResample) return chs.map((c) => new Float32Array(c));
    let y = chs;
    if (needStretch) y = await wsola(y, sr, f, report(0, needResample ? 0.8 : 1), cancel);
    if (needResample) y = await resample(y, r, report(needStretch ? 0.8 : 0, 1), cancel);
    return y;
  }

  R.stretch = { process, wsola, resample };
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
