const assert = require('assert');
const R = require('../renderer/core.js');
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const sr = 44100, dur = 14, n = sr * dur, x = new Float32Array(n), beat = 0.5;
const kicks = [], bass = [];
for (let t = 0.25; t < dur - 0.5; t += beat) { kicks.push(t); bass.push([t + beat / 2, 0.22, 48 + ((t * 4) | 0) % 5 * 3]); bass.push([t + beat * 0.75, 0.3, 41]); }
const add = (t0, len, fn) => { const i0 = Math.floor(t0 * sr), L = Math.floor(len * sr); for (let i = 0; i < L && i0 + i < n; i++) x[i0 + i] += fn(i / sr); };
for (const t of kicks) add(t, 0.35, (u) => Math.sin(2 * Math.PI * (50 * u + 90 * (1 - Math.exp(-u * 40)) / 40)) * Math.exp(-u * 14) * 0.9 + (u < 0.006 ? rnd() * 0.5 : 0));
for (const [t, l, m] of bass) add(t, l, (u) => { const f = 440 * Math.pow(2, (m - 69) / 12); return (Math.sin(2 * Math.PI * f * u) + 0.4 * Math.sin(4 * Math.PI * f * u)) * Math.min(1, u * 200) * Math.exp(-u * 2.5) * 0.55; });
const ev = R.createRenderer({ audio: { real: true, channels: [x], sampleRate: sr } }).events;
assert(ev.k && ev.k.length === ev.t.length, 'events carry a kick score');
const near = (t, l) => l.some((q) => Math.abs((Array.isArray(q) ? q[0] : q) - t) < 0.06);
let kSum = 0, kN = 0, bSum = 0, bN = 0;
for (let i = 0; i < ev.t.length; i++) { if (ev.b[i] !== 0) continue; if (near(ev.t[i], kicks)) { kSum += ev.k[i]; kN++; } else if (near(ev.t[i], bass)) { bSum += ev.k[i]; bN++; } }
if (process.env.DBG) for (let i = 0; i < Math.min(ev.t.length, 70); i++) if (ev.b[i] === 0) console.log(ev.t[i].toFixed(3), ev.k[i].toFixed(2), ev.s[i].toFixed(2), near(ev.t[i], kicks) ? 'KICK' : near(ev.t[i], bass) ? 'bass' : '?');
assert(kN > 15 && bN > 15, 'found hits');
assert(kSum / kN > 0.7, 'kicks score high: ' + kSum / kN);
assert(kSum / kN - bSum / bN > 0.25, 'kicks score clearly higher than bass: ' + (kSum / kN).toFixed(2) + ' vs ' + (bSum / bN).toFixed(2));
console.log('kick tests passed');
