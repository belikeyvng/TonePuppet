const assert = require('assert');
const R = require('../renderer/core.js');
require('../renderer/looks-midi.js');
require('../renderer/looks-scenes.js');
require('../renderer/looks-nature.js');
require('../renderer/looks-vintage.js');
require('../renderer/looks-audio.js');
require('../renderer/looks-audio2.js');
require('../renderer/looks-audio3.js');
require('../renderer/looks-midi3.js');
require('../renderer/looks-kit.js');
require('../renderer/looks-audio4.js');
require('../renderer/looks-audio5.js');
require('../renderer/looks-midi4.js');
require('../renderer/looks-midi5.js');
require('../renderer/looks-audio6.js');
require('../renderer/looks-midi6.js');
require('../renderer/looks-audio7.js');
require('../renderer/looks-midi7.js');
require('../renderer/looks-audio8.js');
require('../renderer/looks-midi8.js');
require('../renderer/looks-audio9.js');
require('../renderer/looks-midi9.js');
function stubCtx() {
  const calls = { n: 0 };
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, k) {
      if (k === '__calls') return calls;
      if (k === 'measureText') return (s) => ({ width: String(s).length * 8 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      if (k in t) return t[k];
      return () => { calls.n++; };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
const demo = R.makeDemo();
const audio = { channels: R.synthNotes(demo.midi.notes, 22050, 10), sampleRate: 22050 };
const base = { palette: 'ember', gain: 0, smooth: 0.5, fall: 3, midiOffset: 0, drums: true, colorBy: 'track', title: 'T', artist: 'A', showBpm: true, titleCard: true, hudPos: 'bl', hudSize: 'm' };
let n = 0;
const audioLooks = R.LOOK_ORDER.filter((id) => R.LOOKS[id].kind === 'audio');
const midiLooks = R.LOOK_ORDER.filter((id) => R.LOOKS[id].kind === 'midi');
console.log('looks:', audioLooks.length, 'audio +', midiLooks.length, 'midi =', R.LOOK_ORDER.length);
assert.ok(R.LOOK_ORDER.length >= 30);
const rr = R.createRenderer({ audio, midi: demo.midi });
for (const id of R.LOOK_ORDER) {
  const pals = ['ember', 'phosphor', 'blueprint', 'custom'];
  for (const palette of pals) {
    const orients = R.LOOKS[id].kind === 'midi' ? ['down', 'up', 'left', 'right'] : ['down'];
    const keyss = R.LOOKS[id].kind === 'midi' ? ['auto', 'piano', 'lanes', 'pads', 'strip', 'none'] : ['auto'];
    for (const orient of orients) for (const keys of keyss) {
      if (palette !== 'ember' && (orient !== 'down' || keys !== 'auto')) continue;
      const S = Object.assign({}, base, { look: id, palette, orient, keys, custom: { bg0: '#101010', bg1: '#202020', c1: '#ff0000', c2: '#00ff00', c3: '#0000ff' } });
      const c = stubCtx();
      rr.reset();
      for (let i = 0; i < 20; i++) rr.frame(c, i % 2 ? 1280 : 720, i % 2 ? 720 : 1280, 5 + i / 30, 1 / 30, S);
      for (let i = 0; i < rr.analyzer.bands; i++) assert.ok(Number.isFinite(rr.analyzer.level[i]), id);
      n++;
    }
  }
}
for (const id of R.LOOK_ORDER) for (const tone of ['light', 'dark', 'vintage']) {
  const S = Object.assign({}, base, { look: id, palette: 'tide', tone, fx: { grain: 50, crt: 50, glitch: 50, vignette: 50 } });
  const c = stubCtx(); rr.reset();
  for (let i = 0; i < 6; i++) rr.frame(c, 1280, 720, 5 + i / 30, 1 / 30, S);
  n++;
}
console.log('rendered', n, 'combinations without errors');

/* ---- onset detection and tempo estimate on a synthetic click track ---- */
{
  const sr = 22050, bpm = 124, secs = 30, n = sr * secs, ch = new Float32Array(n);
  const spb = 60 / bpm;
  for (let b = 0; b * spb < secs - 0.2; b++) {
    const s0 = Math.round((0.31 + b * spb) * sr); // first beat 0.31 s in
    for (let i = 0; i < 1500 && s0 + i < n; i++) ch[s0 + i] += Math.sin(i * 0.12) * Math.exp(-i / 260) * 0.8;
    if (b % 2 === 0) for (let i = 0; i < 2600 && s0 + i < n; i++) ch[s0 + i] += Math.sin(i * 0.02) * Math.exp(-i / 900) * 0.9; // kick on every other beat
  }
  const ev = R.computeOnsets([ch], sr);
  assert.ok(ev.t.length >= 30, 'found ' + ev.t.length + ' onsets');
  const est = R.estimateBpm(ev.env, ev.hopSec);
  assert.ok(est && Math.abs(est.bpm - bpm) < 2.5, 'estimated ' + (est && est.bpm));
  const spb2 = 60 / est.bpm, ph = ((est.offset - 0.31) % spb2 + spb2) % spb2;
  assert.ok(Math.min(ph, spb2 - ph) < 0.06, 'beat phase off by ' + ph);
  console.log('onsets:', ev.t.length, 'bpm:', est.bpm, 'offset:', est.offset.toFixed(3));
  const S = { bpm: 0, beatOffset: 0 }, b = R.beatInfo(S, null, est, est.offset + spb2 * 3);
  assert.ok(b.pulse > 0.9, 'pulse at a beat is ' + b.pulse);
}
console.log('tempo tests passed');

/* ---- logo, title card and track-following characters ---- */
{
  const logo = { img: { stub: true }, w: 600, h: 400 };
  const rr2 = R.createRenderer({ audio, midi: demo.midi });
  let frames = 0;
  for (const id of R.LOOK_ORDER) {
    for (const o of [{ logoPos: 'tl', logoShape: 'none', hudPos: 'tl' }, { logoPos: 'br', logoShape: 'round', hudPos: 'br', titleCard: true }, { logoPos: 'tr', logoShape: 'rounded', logoMark: false, titleCard: true }]) {
      const ctx = stubCtx();
      rr2.reset();
      for (const t of [0.5, 2.0, 5.0, 17.9]) { rr2.frame(ctx, 640, 360, t, 0.05, Object.assign({}, base, { look: id, palette: 'ember', orient: 'down', keys: 'auto', logo, logoSize: 'm', logoOpacity: 0.9 }, o)); frames++; }
    }
  }
  console.log('logo frames drawn without errors:', frames);
  for (const actors of ['auto', 'track', 'register']) for (const look of ['blockies', 'cats', 'bounce']) for (const orient of ['down', 'left']) {
    rr2.reset();
    rr2.frame(stubCtx(), 640, 360, 17.9, 0.05, Object.assign({}, base, { look, palette: 'candy', orient, keys: 'auto', actors }));
  }
  // track mode really follows tracks: demo has Pad / Bass / Arp / Lead, so three named walkers
  const calls = [];
  const spy = stubCtx();
  const proxy = new Proxy(spy, { get(t, k) { if (k === 'fillText') return (s) => { calls.push(String(s)); }; return spy[k]; }, set(t, k, v) { spy[k] = v; return true; } });
  rr2.reset();
  rr2.frame(proxy, 960, 540, 17.9, 0.05, Object.assign({}, base, { look: 'blockies', palette: 'candy', orient: 'down', keys: 'auto', actors: 'track', title: '', artist: '', showBpm: false, titleCard: false }));
  assert.ok(calls.some((c) => /^(Pad|Bass|Arp|Lead)$/.test(c)), 'instrument labels drawn: ' + calls.join(','));
  rr2.reset(); calls.length = 0;
  rr2.frame(proxy, 960, 540, 17.9, 0.05, Object.assign({}, base, { look: 'blockies', palette: 'candy', orient: 'down', keys: 'auto', actors: 'register', title: '', artist: '', showBpm: false, titleCard: false }));
  assert.ok(!calls.some((c) => /^(Pad|Bass|Arp|Lead)$/.test(c)), 'register mode draws no instrument labels');
  console.log('track-following characters ok');
}
