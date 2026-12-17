// Smoke tests for the pure parts of Resonance: FFT, MIDI parsing, synth, WAV, and a stubbed-canvas draw pass.
const assert = require('assert');
const R = require('../renderer/core.js');

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  ' + name); };

/* ---- FFT: a pure tone lands in the right bin ---- */
test('FFT finds a 1 kHz tone at the right bin', () => {
  const N = 2048, sr = 48000, f = 1000;
  const fft = R.makeFFT(N);
  const re = new Float32Array(N), im = new Float32Array(N);
  for (let i = 0; i < N; i++) re[i] = Math.sin((2 * Math.PI * f * i) / sr);
  fft(re, im);
  let best = 0, bi = 0;
  for (let k = 1; k < N / 2; k++) { const m = Math.hypot(re[k], im[k]); if (m > best) { best = m; bi = k; } }
  assert.ok(Math.abs(bi - (f * N) / sr) <= 1, 'peak bin ' + bi);
});

/* ---- MIDI: build a small file by hand and parse it ---- */
function vlq(n) { const out = [n & 0x7f]; while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80); return out; }
function track(events) {
  const body = [];
  for (const e of events) body.push(...vlq(e[0]), ...e.slice(1));
  body.push(0, 0xff, 0x2f, 0);
  return [0x4d, 0x54, 0x72, 0x6b, (body.length >>> 24) & 255, (body.length >>> 16) & 255, (body.length >>> 8) & 255, body.length & 255, ...body];
}
function makeMidi() {
  const head = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, 2, 0x01, 0xe0]; // format 1, 2 tracks, 480 ppq
  const t0 = track([[0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20], [0, 0xff, 0x58, 4, 4, 2, 24, 8], [0, 0xff, 0x03, 4, 0x54, 0x65, 0x6d, 0x70]]); // 500000 us = 120 BPM
  const t1 = track([
    [0, 0x90, 60, 100], [480, 0x80, 60, 0],         // C4, one beat (0.5 s)
    [0, 0x90, 64, 90], [480, 0x80, 64, 0],          // E4, next beat
    [0, 0x99, 36, 110], [120, 0x89, 36, 0],         // kick on channel 10
    [0, 0x90, 67, 80], [0, 0x90, 67, 80], [240, 0x80, 67, 0], [240, 0x80, 67, 0], // overlapping same-pitch notes
  ]);
  return new Uint8Array([...head, ...t0, ...t1]);
}

test('MIDI parser reads notes, timing, tempo and drums', () => {
  const m = R.parseMidi(makeMidi());
  assert.strictEqual(m.bpm, 120);
  assert.strictEqual(m.notes.length, 5);
  const c4 = m.notes.find((n) => n.pitch === 60);
  assert.ok(Math.abs(c4.t0 - 0) < 1e-6 && Math.abs(c4.t1 - 0.5) < 1e-6, 'C4 ' + c4.t0 + '-' + c4.t1);
  const e4 = m.notes.find((n) => n.pitch === 64);
  assert.ok(Math.abs(e4.t0 - 0.5) < 1e-6 && Math.abs(e4.t1 - 1.0) < 1e-6);
  const kick = m.notes.find((n) => n.pitch === 36);
  assert.ok(kick.drum, 'channel 10 flagged as drum');
  assert.strictEqual(m.notes.filter((n) => n.pitch === 67).length, 2, 'overlapping notes pair up');
  assert.ok(m.beats.length > 2 && m.beats[0].bar, 'beat grid has a downbeat first');
  assert.strictEqual(m.tracks.length, 1);
});

test('MIDI parser follows tempo changes', () => {
  const head = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0];
  const tr = track([
    [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20],             // 120 BPM
    [0, 0x90, 60, 100], [480, 0x80, 60, 0],            // 0 - 0.5 s
    [0, 0xff, 0x51, 3, 0x0f, 0x42, 0x40],              // 60 BPM from tick 480
    [0, 0x90, 62, 100], [480, 0x80, 62, 0],            // 0.5 - 1.5 s
  ]);
  const m = R.parseMidi(new Uint8Array([...head, ...tr]));
  const d = m.notes.find((n) => n.pitch === 62);
  assert.ok(Math.abs(d.t0 - 0.5) < 1e-6 && Math.abs(d.t1 - 1.5) < 1e-6, d.t0 + '-' + d.t1);
});

test('MIDI parser rejects non-MIDI input', () => {
  assert.throws(() => R.parseMidi(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])), /MIDI/);
});

/* ---- synth + WAV ---- */
test('Preview synth is audible, finite and normalised', () => {
  const m = R.parseMidi(makeMidi());
  const chs = R.synthNotes(m.notes, 22050, 3);
  let peak = 0;
  for (const c of chs) for (let i = 0; i < c.length; i++) { assert.ok(Number.isFinite(c[i])); peak = Math.max(peak, Math.abs(c[i])); }
  assert.ok(peak > 0.5 && peak <= 0.83, 'peak ' + peak);
});

test('WAV encoder writes a valid header and data size', () => {
  const l = new Float32Array([0, 0.5, -0.5, 1]);
  const buf = R.encodeWav([l, l], 44100);
  const v = new DataView(buf);
  assert.strictEqual(String.fromCharCode(v.getUint8(0), v.getUint8(1), v.getUint8(2), v.getUint8(3)), 'RIFF');
  assert.strictEqual(v.getUint32(40, true), 4 * 2 * 2);
  assert.strictEqual(buf.byteLength, 44 + 16);
  assert.strictEqual(v.getInt16(44 + 2 * 2, true), 16383); // 0.5 on left channel of frame 1... frame index 1 -> offset 44+4
});

/* ---- drawing with a stub canvas ---- */
function stubCtx() {
  const calls = { fill: 0, stroke: 0, fillRect: 0 };
  const grad = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === '__calls') return calls;
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      if (k === 'fill') return () => { calls.fill++; };
      if (k === 'stroke') return () => { calls.stroke++; };
      if (k === 'fillRect') return () => { calls.fillRect++; };
      if (k in t) return t[k];
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  return ctx;
}

const demo = R.makeDemo();
const synth = { channels: R.synthNotes(demo.midi.notes, 22050, 8), sampleRate: 22050 };

for (const [mode, style] of [['reactive', 'bars'], ['reactive', 'radial'], ['reactive', 'wave'], ['midi', 'bars'], ['both', 'bars']]) {
  test('draws a full frame: ' + mode + '/' + style, () => {
    const rr = R.createRenderer({ audio: synth, midi: demo.midi });
    const c = stubCtx();
    const S = { mode, style, palette: 'ember', gain: 0, smooth: 0.5, fall: 3, midiOffset: 0, drums: true, colorBy: 'track', title: 'T' };
    for (let i = 0; i < 90; i++) rr.frame(c, 1280, 720, 4 + i / 30, 1 / 30, S);
    assert.ok(c.__calls.fill + c.__calls.stroke + c.__calls.fillRect > 50);
    const a = rr.analyzer;
    for (let i = 0; i < a.bands; i++) assert.ok(Number.isFinite(a.level[i]) && a.level[i] >= 0 && a.level[i] <= 1.001);
  });
}

test('analyzer reacts: loud section moves bars, silence decays them', () => {
  const sr = 22050;
  const tone = new Float32Array(sr * 2);
  for (let i = 0; i < sr; i++) tone[i] = 0.6 * Math.sin((2 * Math.PI * 440 * i) / sr); // 1 s tone then 1 s silence
  const a = R.createAnalyzer();
  a.configure(48);
  for (let k = 0; k < 20; k++) a.update([tone], sr, 0.5 + k * 0.01, 0.01, { gain: 0, smooth: 0.3 });
  const loud = Math.max(...a.level);
  for (let k = 0; k < 120; k++) a.update([tone], sr, 1.5 + k * 0.005, 0.02, { gain: 0, smooth: 0.3 });
  const quiet = Math.max(...a.level);
  assert.ok(loud > 0.5, 'loud ' + loud);
  assert.ok(quiet < 0.05, 'quiet ' + quiet);
});

test('rendering is deterministic for the same timestamps (offline render guarantee)', () => {
  const run = () => {
    const rr = R.createRenderer({ audio: synth, midi: demo.midi });
    const c = stubCtx();
    const S = { mode: 'reactive', style: 'bars', palette: 'tide', gain: 0, smooth: 0.5 };
    for (let i = 0; i < 60; i++) rr.frame(c, 1920, 1080, i / 30, 1 / 30, S);
    return Array.from(rr.analyzer.level).map((x) => x.toFixed(6)).join(',');
  };
  assert.strictEqual(run(), run());
});

console.log('\n' + passed + ' tests passed');
