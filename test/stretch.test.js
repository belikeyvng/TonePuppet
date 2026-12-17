const assert = require('assert');
const R = require('../renderer/core.js');
require('../renderer/stretch.js');
const sr = 22050, n = sr * 3, x = new Float32Array(n);
for (let i = 0; i < n; i++) x[i] = 0.5 * Math.sin(2 * Math.PI * 440 * i / sr);
const cross = (y) => { let z = 0; for (let i = 1; i < y.length; i++) if (y[i - 1] < 0 && y[i] >= 0) z++; return z / (y.length / sr); };
(async () => {
  const near = (a, b, tol, msg) => assert(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b);
  let y = await R.stretch.process([x], sr, { speed: 1.5, semis: 0 }); near(y[0].length / sr, 2, 0.02, 'speed length'); near(cross(y[0]), 440, 12, 'speed keeps pitch');
  y = await R.stretch.process([x], sr, { speed: 0.5, semis: 0 }); near(y[0].length / sr, 6, 0.02, 'slow length'); near(cross(y[0]), 440, 12, 'slow keeps pitch');
  y = await R.stretch.process([x], sr, { speed: 1, semis: 12 }); near(y[0].length / sr, 3, 0.02, 'pitch keeps length'); near(cross(y[0]), 880, 20, 'octave up');
  y = await R.stretch.process([x], sr, { speed: 1.25, semis: -5 }); near(y[0].length / sr, 2.4, 0.02, 'combined length'); near(cross(y[0]), 440 * Math.pow(2, -5 / 12), 12, 'combined pitch');
  y = await R.stretch.process([x], sr, { speed: 2, tape: true }); near(y[0].length / sr, 1.5, 0.02, 'tape length'); near(cross(y[0]), 880, 20, 'tape pitch follows speed');
  y = await R.stretch.process([x, x], sr, { speed: 1, semis: 0 }); assert.strictEqual(y.length, 2); assert.strictEqual(y[0].length, n);
  for (const c of [await R.stretch.process([x], sr, { speed: 1.3, semis: 2 })]) for (let i = 0; i < c[0].length; i += 97) assert(Number.isFinite(c[0][i]) && Math.abs(c[0][i]) < 1.5, 'finite and in range');
  console.log('stretch tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
