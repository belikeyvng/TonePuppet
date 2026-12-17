/* Autopilot (bump step sequencer auto-fill): recovers a known kick pattern from jittered, noisy events */
const R = require('../renderer/core.js'); const assert = require('assert');
function mk(patStr, bars, bpm, offMs, jit) {
  const spb = 60 / bpm, step = spb / 4, len = patStr.length, t = [], k = [], b = [], s = []; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  for (let bar = 0; bar < bars; bar++) for (let i = 0; i < len; i++) { if (patStr[i] !== '0') { t.push(offMs / 1000 + (bar * len + i) * step + rnd() * jit); k.push(0.8 + 0.1 * rnd()); b.push(0); s.push(0.8); } if (i % 4 === 2) { t.push(offMs / 1000 + (bar * len + i) * step + 0.02); k.push(0.2); b.push(0); s.push(0.5); } }
  return { t: Float64Array.from(t), k: Float64Array.from(k), b: Uint8Array.from(b), s: Float64Array.from(s) };
}
const S = { bpm: 120, beatOffset: 0, bumpGrid: 4 };
let r = R.autoPattern(S, null, null, mk('1000' + '0010' + '1000' + '0000', 40, 120, 0, 0.012));
assert(r.ok && r.bars === 1, 'finds a 1-bar pattern'); assert.strictEqual(r.pat.slice(0, 16).replace(/2/g, '1'), '1000001010000000');
assert(r.matched > 0.9, 'matches most kicks: ' + r.matched);
r = R.autoPattern(S, null, null, mk('1000100010001000' + '1000100010001010', 30, 120, 0, 0.01)); assert(r.ok && r.bars === 2, 'picks 2 bars when the second bar differs: ' + r.bars);
r = R.autoPattern(S, null, null, mk('1000100010001000', 40, 120, 45, 0.008)); assert(r.ok && Math.abs(r.offset - 45) <= 15, 'refines a late start: ' + r.offset);
r = R.autoPattern({ bpm: 0 }, null, null, mk('1000', 10, 120, 0, 0)); assert(!r.ok && /BPM/.test(r.reason), 'asks for a BPM');
r = R.autoPattern(S, null, null, { t: new Float64Array([1, 2]), k: new Float64Array([1, 1]), b: new Uint8Array([0, 0]), s: new Float64Array([1, 1]) }); assert(!r.ok, 'too few kicks');
console.log('autopilot tests passed');
