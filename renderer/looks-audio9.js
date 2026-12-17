/* Audio looks, round 8: doodles, pixel art and stained glass.
 * doodlebars, scribblesun, stainedglass, glassrose, pixelnight, pixelzoo, pixelwave, crayonhills, mosaic. Pure functions of (t, audio). */
(function (R) {
  'use strict';
  const K = R.KIT, { U, TAU, clamp, lerp, css, mixC, WHITE, BLACK, hash, rr, band, stopAt, ground, soft, audio } = K;
  const line = (c, x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
  const lvl = (an, a, b, g) => clamp(band(an, a, b) * (g || 1.5), 0, 1);
  const bassBurst = (F, span) => { let b = 0; F.eachEvent(F.t - span, F.t, (te, st, bd) => { if (bd === 0) b = Math.max(b, Math.exp(-(F.t - te) * (5 / span))); }); return b; };
  const hitAge = (F, b, span) => { let a = span; F.eachEvent(F.t - span, F.t, (te, st, bd) => { if (bd === b) a = Math.min(a, F.t - te); }); return a; };
  /* hand-drawn wobble: jitter changes ~8 times a second ("boiling" lines) but is a pure function of time */
  const boil = (t) => Math.floor(t * 8);
  const jit = (seed, k) => hash(seed * 12.9898 + k * 78.233) - 0.5;
  function wobLine(ctx, x0, y0, x1, y1, seed, t, amp) {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 24)), b = boil(t); ctx.beginPath();
    for (let i = 0; i <= n; i++) { const u = i / n, x = lerp(x0, x1, u) + jit(seed + i, b) * amp, y = lerp(y0, y1, u) + jit(seed + i + 50, b) * amp; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  }
  function wobCircle(ctx, x, y, r, seed, t, amp) { const n = 22, b = boil(t); ctx.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * TAU + 0.3, rr0 = r + jit(seed + i % n, b) * amp; const px = x + Math.cos(a) * rr0, py = y + Math.sin(a) * rr0; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
  const paper = (g, w, h, th) => { g.fillStyle = css(th.fg, th.L ? 0.05 : 0.04); for (let i = 0; i < 600; i++) { g.fillRect(hash(i) * w, hash(i + 777) * h, 1.5, 1.5); } const st = Math.min(w, h) / 20; g.strokeStyle = css(th.fg, th.L ? 0.06 : 0.05); g.lineWidth = 1; for (let y = st; y < h; y += st) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } };
  const fmtN = (n) => String(n).padStart(2, '0');

  /* stained-glass cells: Voronoi on a coarse grid, cached per size. cell ids + lead-line mask */
  const glassCache = new Map();
  function glassCells(W, H, seeds, g) {
    const key = Math.round(W) + 'x' + Math.round(H) + ':' + seeds, hit = glassCache.get(key); if (hit) return hit;
    const cols = Math.ceil(W / g), rows = Math.ceil(H / g), pts = [], per = Math.ceil(Math.sqrt(seeds * W / H)), py = Math.ceil(seeds / per);
    for (let j = 0; j < py; j++) for (let i = 0; i < per; i++) pts.push([(i + 0.15 + hash(i * 7 + j * 13) * 0.7) / per * W, (j + 0.15 + hash(i * 3 + j * 11 + 99) * 0.7) / py * H]);
    const id = new Int16Array(cols * rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { let bi = 0, bd = 1e12; const cx = (x + 0.5) * g, cy = (y + 0.5) * g; for (let k = 0; k < pts.length; k++) { const d = (pts[k][0] - cx) ** 2 + (pts[k][1] - cy) ** 2; if (d < bd) { bd = d; bi = k; } } id[y * cols + x] = bi; }
    /* horizontal runs of one pane and the lead-line rectangles, built once per size so a frame is a few hundred fills, not one per grid cell */
    const runs = pts.map(() => []), lead = [], lw = Math.max(1.6, g * 0.55);
    for (let y = 0; y < rows; y++) { let x0 = 0; for (let x = 1; x <= cols; x++) if (x === cols || id[y * cols + x] !== id[y * cols + x0]) { runs[id[y * cols + x0]].push(x0 * g, y * g, (x - x0) * g + 0.6, g + 0.6); x0 = x; } }
    for (let y = 0; y < rows - 1; y++) { let x0 = -1; for (let x = 0; x < cols - 1; x++) { const a = id[y * cols + x]; if (a !== id[y * cols + x + 1]) lead.push((x + 1) * g - lw / 2, y * g, lw, g + 0.6); if (a !== id[(y + 1) * cols + x]) { if (x0 < 0) x0 = x; } else if (x0 >= 0) { lead.push(x0 * g, (y + 1) * g - lw / 2, (x - x0) * g + 0.6, lw); x0 = -1; } } if (x0 >= 0) lead.push(x0 * g, (y + 1) * g - lw / 2, (cols - 1 - x0) * g + 0.6, lw); }
    const out = { cols, rows, g, id, pts, runs, lead }; if (glassCache.size > 6) glassCache.clear(); glassCache.set(key, out); return out;
  }
  K.glassCells = glassCells;
  /* window outline: gothic arch. returns path function */
  function archPath(ctx, x, y, w, h) { const r = w / 2; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.closePath(); }
  K.archPath = archPath;
  /* paint the cells; litFn(k) in 0..1 gives each pane its brightness */
  function paintGlass(ctx, cells, ox, oy, th, litFn, hueFn, sc) {
    const { runs, lead } = cells;
    for (let k = 0; k < runs.length; k++) {
      const r = runs[k]; if (!r.length) continue;
      const lit = litFn(k), c = hueFn(k);
      ctx.fillStyle = css(mixC(mixC(c, BLACK, 0.62 - 0.5 * lit), WHITE, 0.55 * lit * lit), 1);
      ctx.beginPath(); for (let i = 0; i < r.length; i += 4) ctx.rect(ox + r[i], oy + r[i + 1], r[i + 2], r[i + 3]); ctx.fill();
    }
    ctx.fillStyle = css(mixC(BLACK, th.bg, 0.15), 1);
    ctx.beginPath(); for (let i = 0; i < lead.length; i += 4) ctx.rect(ox + lead[i], oy + lead[i + 1], lead[i + 2], lead[i + 3]); ctx.fill();
  }
  K.paintGlass = paintGlass;

  /* ------------------------------------------------------------ doodle bars */
  audio('doodlebars', 'Doodle Bars', {
    pal: 'riso', light: true, bands: 16, desc: 'A notebook page: the spectrum is drawn as wobbly felt-tip bars with scribbled fill, little doodle stars and arrows popping on the beat',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'dbr', paper), N = 14, bw = W * 0.8 / N, x0 = W * 0.1, base = H * 0.86, burst = bassBurst(F, 0.25);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 0; i < N; i++) {
        const v = lvl(an, i / N * 0.85, (i + 1) / N * 0.85, 1.6), h = Math.max(H * 0.03, v * H * 0.66), x = x0 + i * bw + bw * 0.12, w = bw * 0.76, c = stopAt(th, i / (N - 1)), seed = i * 17;
        ctx.strokeStyle = css(c, 0.85); ctx.lineWidth = Math.max(1.5, 2.2 * sc);
        for (let y = base - 4; y > base - h; y -= Math.max(7, 9 * sc)) wobLine(ctx, x + 3, y, x + w - 3, y - w * 0.28, seed + y, t, 3);
        ctx.strokeStyle = css(th.fg, 0.9); ctx.lineWidth = Math.max(2, 3 * sc);
        wobLine(ctx, x, base, x, base - h, seed + 1, t, 2.5); wobLine(ctx, x + w, base, x + w, base - h, seed + 2, t, 2.5); wobLine(ctx, x, base - h, x + w, base - h, seed + 3, t, 2.5); wobLine(ctx, x - 6, base, x + w + 6, base, seed + 4, t, 2);
        if (v > 0.62) { const sx = x + w / 2, sy = base - h - Math.min(W, H) * 0.05; ctx.strokeStyle = css(th.a0, 1); for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI + 0.3, r = Math.min(W, H) * 0.022; wobLine(ctx, sx - Math.cos(a) * r, sy - Math.sin(a) * r, sx + Math.cos(a) * r, sy + Math.sin(a) * r, seed + k + 9, t, 1.5); } }
      }
      ctx.strokeStyle = css(th.a0, 1); ctx.lineWidth = Math.max(2, 3 * sc); const cx = W * 0.5, cy = H * 0.15, r = Math.min(W, H) * (0.05 + 0.03 * burst); wobCircle(ctx, cx, cy, r, 5, t, 3);
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; wobLine(ctx, cx + Math.cos(a) * r * 1.4, cy + Math.sin(a) * r * 1.4, cx + Math.cos(a) * r * (1.9 + burst), cy + Math.sin(a) * r * (1.9 + burst), 30 + k, t, 2); }
    },
  });

  /* ------------------------------------------------------------ scribble sun */
  audio('scribblesun', 'Scribble Sun', {
    pal: 'sunset', light: true, bands: 24, desc: 'A child\'s crayon drawing of a sun: its rays are scribbled spikes that grow with the spectrum, the sun grows a bigger scribbled face on the bass and wobbly clouds drift by',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'ssn', paper), m = Math.min(W, H), cx = W * 0.5, cy = H * 0.5, burst = bassBurst(F, 0.25), r = m * (0.17 + 0.03 * burst), NR = 24;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = css(th.a1, 0.7); ctx.lineWidth = Math.max(2, 3 * sc);
      for (let k = 0; k < 7; k++) { const rad = r * (0.2 + k * 0.14); ctx.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU * 1.0, rr0 = rad + jit(k * 40 + i, boil(F.t)) * 3; const x = cx + Math.cos(a) * rr0, y = cy + Math.sin(a) * rr0; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
      ctx.strokeStyle = css(th.a0, 1); ctx.lineWidth = Math.max(2.5, 4 * sc);
      for (let i = 0; i < NR; i++) { const v = lvl(an, i / NR * 0.9, (i + 1) / NR * 0.9, 1.5), a = i / NR * TAU, len = r * (0.35 + 1.0 * v); wobLine(ctx, cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r * 1.15, cx + Math.cos(a) * (r * 1.15 + len), cy + Math.sin(a) * (r * 1.15 + len), i * 9, t, 4); }
      ctx.strokeStyle = css(th.fg, 0.95); ctx.lineWidth = Math.max(3, 4.5 * sc); wobCircle(ctx, cx, cy, r, 77, t, 4);
      const blink = (t % 3.5) < 0.12 ? 0.15 : 1, mo = clamp(band(an, 0, 1) * 2, 0, 1);
      for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + d * r * 0.33, cy - r * 0.2, r * 0.07, r * 0.11 * blink, 0, 0, TAU); ctx.fillStyle = css(th.fg, 1); ctx.fill(); }
      ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.28, r * 0.28, r * (0.03 + 0.2 * mo), 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = css(th.a2, 0.9); ctx.lineWidth = Math.max(2, 3 * sc);
      for (const [px, py, s0] of [[0.16, 0.22, 1], [0.82, 0.3, 0.8], [0.7, 0.78, 0.9]]) { const x = (((px * W + t * m * 0.02 * s0) % (W * 1.2)) + W * 1.2) % (W * 1.2) - W * 0.1, y = py * H, q = m * 0.05 * s0; ctx.beginPath(); for (let i = 0; i <= 3; i++) { ctx.arc(x + i * q * 0.9, y - (i % 2) * q * 0.3, q * (0.7 + 0.2 * (i % 2)), Math.PI, 0); } ctx.stroke(); }
    },
  });

  /* ------------------------------------------------------------ stained glass */
  audio('stainedglass', 'Stained Glass', {
    pal: 'cyber', bands: 24, desc: 'A gothic arch window in leaded coloured glass: every pane is tied to a slice of the spectrum and glows when its sound plays, with light blooming from the middle on the bass',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'sgl'), ww = Math.min(W * 0.62, H * 0.82), wh = Math.min(H * 0.92, ww * 1.5), wx = (W - ww) / 2, wy = (H - wh) / 2, g = Math.max(3, Math.round(wh / 150)), cells = glassCells(ww, wh, 70, g), burst = bassBurst(F, 0.3);
      ctx.save(); archPath(ctx, wx, wy, ww, wh); ctx.clip();
      const lit = new Float32Array(cells.pts.length); for (let k = 0; k < lit.length; k++) { const u = (hash(k * 3.7) * 0.9), v = lvl(an, u, u + 0.08, 1.7); lit[k] = clamp(0.12 + v * 0.95 + burst * 0.25 * (1 - Math.hypot(cells.pts[k][0] / ww - 0.5, cells.pts[k][1] / wh - 0.45)), 0, 1); }
      paintGlass(ctx, cells, wx, wy, th, (k) => lit[k], (k) => stopAt(th, (hash(k * 5.1) * 0.999)), sc);
      soft(ctx, wx + ww / 2, wy + wh * 0.4, ww * 0.7, WHITE, 0.08 + 0.3 * burst);
      ctx.restore();
      ctx.strokeStyle = css(mixC(th.fg, th.bg, 0.4), 1); ctx.lineWidth = Math.max(4, ww * 0.025); archPath(ctx, wx, wy, ww, wh); ctx.stroke(); ctx.strokeStyle = css(BLACK, 0.5); ctx.lineWidth = Math.max(1.5, 2 * sc); archPath(ctx, wx - ww * 0.015, wy - ww * 0.015, ww + ww * 0.03, wh + ww * 0.015); ctx.stroke();
    },
  });

  /* ------------------------------------------------------------ rose window */
  audio('glassrose', 'Rose Window', {
    pal: 'ember', bands: 24, desc: 'A round cathedral rose window: three rings of petal panes in coloured glass that light up from the centre outward as bass, mids and highs play, turning slowly',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'rsw'), cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.46, burst = bassBurst(F, 0.3), rot = t * 0.04;
      ctx.fillStyle = css(mixC(th.fg, th.bg, 0.3), 1); ctx.beginPath(); ctx.arc(cx, cy, R * 1.06, 0, TAU); ctx.fill();
      const rings = [[0.1, 0.36, 12, 0], [0.36, 0.68, 24, 0.5], [0.68, 1, 36, 0]];
      rings.forEach(([r0, r1, n, off], ri) => {
        for (let i = 0; i < n; i++) {
          const a0 = (i + off) / n * TAU + rot * (ri % 2 ? -1 : 1), a1 = a0 + TAU / n, u = ((i / n) * 0.8 + ri * 0.05), v = lvl(an, ri * 0.28, ri * 0.28 + 0.25, 1.6) * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + ri))) + (ri === 0 ? burst * 0.5 : 0), lit = clamp(0.15 + v, 0, 1), c = stopAt(th, (i / n * 0.7 + ri * 0.15) % 1);
          ctx.fillStyle = css(mixC(mixC(c, BLACK, 0.62 - 0.5 * lit), WHITE, 0.5 * lit * lit), 1); ctx.beginPath(); ctx.arc(cx, cy, R * r1, a0, a1); ctx.arc(cx, cy, R * r0, a1, a0, true); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = css(BLACK, 0.85); ctx.lineWidth = Math.max(2, R * 0.014); ctx.stroke();
          if (ri === 1) { ctx.beginPath(); ctx.arc(cx + Math.cos((a0 + a1) / 2) * R * (r0 + r1) / 2, cy + Math.sin((a0 + a1) / 2) * R * (r0 + r1) / 2, R * 0.03, 0, TAU); ctx.fillStyle = css(mixC(WHITE, c, 0.4), 0.3 + 0.6 * lit); ctx.fill(); }
        }
      });
      ctx.fillStyle = css(mixC(th.a0, WHITE, 0.25 + 0.3 * burst), 1); ctx.beginPath(); ctx.arc(cx, cy, R * 0.1, 0, TAU); ctx.fill(); ctx.strokeStyle = css(BLACK, 0.85); ctx.lineWidth = Math.max(2, R * 0.016); ctx.stroke();
      ctx.strokeStyle = css(mixC(th.fg, th.bg, 0.3), 1); ctx.lineWidth = Math.max(4, R * 0.05); ctx.beginPath(); ctx.arc(cx, cy, R * 1.03, 0, TAU); ctx.stroke(); soft(ctx, cx, cy, R, WHITE, 0.07 + 0.25 * burst);
    },
  });

  /* ------------------------------------------------------------ pixel night */
  audio('pixelnight', 'Pixel Night', {
    pal: 'phosphor', bands: 24, desc: 'A chunky pixel-art city at night: each building is a slice of the spectrum and grows with it, windows switch on and off with the music and a pixel moon rides above',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'pxn'), px = Math.max(3, Math.round(Math.min(W, H) / 54)), cols = Math.floor(W / px), rows = Math.floor(H / px), gy = rows - 3, burst = bassBurst(F, 0.2), b = (c, r, w, h, col, a) => { ctx.fillStyle = css(col, a == null ? 1 : a); ctx.fillRect(c * px, r * px, w * px, h * px); };
      for (let i = 0; i < 40; i++) { const tw = Math.sin(t * 2 + i) > 0.6 ? 0.9 : 0.4; b(Math.floor(hash(i) * cols), Math.floor(hash(i + 50) * rows * 0.5), 1, 1, th.fg, tw); }
      const mx = Math.floor(cols * 0.78), my = Math.floor(rows * 0.16), mr = Math.max(4, Math.floor(rows * 0.09)); for (let y = -mr; y <= mr; y++) for (let x = -mr; x <= mr; x++) { if (x * x + y * y <= mr * mr && !((x + 2) ** 2 + (y - 1) ** 2 <= mr * mr * 0.7)) b(mx + x, my + y, 1, 1, mixC(th.fg, th.a2, 0.2), 1); }
      let x = 0, i = 0; while (x < cols) {
        const w = 5 + Math.floor(hash(i * 3.1) * 5), v = lvl(an, (i % 12) / 12 * 0.85, (i % 12) / 12 * 0.85 + 0.09, 1.6), h = Math.floor(rows * (0.12 + 0.12 * hash(i + 9)) + v * rows * 0.34 + burst * 1.5), c = stopAt(th, (i * 0.17) % 1), top = gy - h;
        b(x, top, Math.min(w, cols - x), h, mixC(c, th.bg, 0.55)); b(x, top, Math.min(w, cols - x), 1, mixC(c, WHITE, 0.15)); b(x + w - 1, top, 1, h, mixC(c, BLACK, 0.4));
        if (hash(i * 7.7) > 0.6) { b(x + Math.floor(w / 2), top - 3, 1, 3, th.fg); b(x + Math.floor(w / 2), top - 3, 1, 1, th.a0, (Math.floor(t * 2) + i) % 2 ? 1 : 0.2); }
        for (let r = top + 2; r < gy - 1; r += 3) for (let c2 = x + 1; c2 < x + w - 1 && c2 < cols; c2 += 2) { const on = hash(i * 31 + r * 7 + c2 * 3 + Math.floor(t * 1.5 + v * 3)) < 0.35 + 0.5 * v; if (on) b(c2, r, 1, 2, th.a2); else b(c2, r, 1, 2, mixC(c, BLACK, 0.5)); }
        x += w + (hash(i * 5.3) > 0.7 ? 1 : 0); i++;
      }
      b(0, gy, cols, rows - gy, mixC(th.bg, BLACK, 0.4)); for (let c = 0; c < cols; c += 4) b(c + (Math.floor(t * 6) % 4), gy + 1, 2, 1, th.fg, 0.5);
    },
  });

  /* ------------------------------------------------------------ pixel zoo */
  const SPR = {
    blob: ['..####..', '.######.', '########', '#.##.###', '########', '########', '.######.', '..#..#..'],
    cat: ['#......#', '##....##', '########', '#.####.#', '########', '###..###', '.######.', '.#....#.'],
    bird: ['...##...', '..####..', '.######.', '##.##.##', '########', '.######.', '..#..#..', '.##..##.'],
  };
  audio('pixelzoo', 'Pixel Zoo', {
    pal: 'candy', bands: 20, desc: 'A pen of little pixel critters: blobs hop on the bass, cats on the snare and birds flutter up on the hats, each in its own colour and bouncing in steps like an old handheld game',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'pzo'), px = Math.max(3, Math.round(Math.min(W, H) / 70)), kinds = ['blob', 'cat', 'bird'], age = [hitAge(F, 0, 0.5), hitAge(F, 1, 0.5), hitAge(F, 2, 0.5)], per = Math.max(4, Math.floor(W / (px * 14)));
      const floors = [Math.round(H * 0.5 / px) * px, Math.round(H * 0.86 / px) * px];
      floors.forEach((gy, r) => {
        ctx.fillStyle = css(mixC(th.fg, th.bg, 0.8), 1); ctx.fillRect(0, gy, W, r ? H - gy : px * 2); for (let x = 0; x < W; x += px * 6) { ctx.fillStyle = css(th.fg, 0.2); ctx.fillRect(x, gy + px, px * 3, px); }
        for (let i = 0; i < per; i++) {
          const k = (i + r) % 3, spr = SPR[kinds[k]], sx = Math.round(W * (0.06 + 0.88 * (i + 0.5 + (r ? 0.3 : 0)) / (per + 0.5)) / px) * px - 4 * px;
          const ag = age[k] + hash(i * 3 + r * 5) * 0.05, hop = Math.exp(-ag * 6) * Math.sin(Math.min(1, ag / 0.45) * Math.PI), lift = Math.round((k === 2 ? 7 : 5) * hop), by = gy - 8 * px - lift * px, c = stopAt(th, (k * 0.33 + i * 0.07) % 1), blink = (Math.floor(t * 2) + i) % 6 === 0;
          ctx.fillStyle = css(BLACK, 0.22); ctx.fillRect(sx + px * (1 + lift * 0.1), gy, px * (6 - lift * 0.2), px);
          for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { if (spr[y][x] !== '#') continue; ctx.fillStyle = css(y >= 6 && k !== 2 ? mixC(c, BLACK, 0.25) : c, 1); ctx.fillRect(sx + x * px, by + y * px, px, px); }
          ctx.fillStyle = css(BLACK, 0.85); const eh = blink ? Math.max(1, px * 0.3) : px; ctx.fillRect(sx + 2 * px, by + 3 * px, px, eh); ctx.fillRect(sx + 5 * px, by + 3 * px, px, eh);
        }
      });
    },
  });

  /* ------------------------------------------------------------ pixel wave */
  audio('pixelwave', 'Pixel Wave', {
    pal: 'gameboy', bands: 24, desc: 'A pixel oscilloscope: the waveform is drawn in chunky stepped blocks on a dot grid, with a pixel level meter and a blinking cursor, like an old handheld display',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'pxw'), px = Math.max(4, Math.round(Math.min(W, H) / 48)), cols = Math.floor(W / px), rows = Math.floor(H / px), mid = Math.floor(rows / 2), burst = bassBurst(F, 0.2);
      ctx.fillStyle = css(th.fg, 0.14); for (let y = 0; y < rows; y += 4) for (let x = 0; x < cols; x += 4) ctx.fillRect(x * px + px * 0.35, y * px + px * 0.35, px * 0.3, px * 0.3);
      ctx.fillStyle = css(th.fg, 0.3); ctx.fillRect(0, mid * px, W, px * 0.5);
      const wv = F.wave(cols); let prev = mid; for (let x = 0; x < cols; x++) {
        const u = x / (cols - 1), v = clamp((wv[x] || 0) * 2.4, -1, 1);
        const y = clamp(mid - Math.round(v * rows * 0.4 * (1 + burst * 0.3)), 2, rows - 3), a = Math.min(y, prev), bb = Math.max(y, prev), c = stopAt(th, u);
        for (let r = a; r <= bb; r++) { ctx.fillStyle = css(c, 1); ctx.fillRect(x * px, r * px, px, px); } ctx.fillStyle = css(WHITE, 0.25); ctx.fillRect(x * px, y * px, px, Math.max(1, px * 0.3)); prev = y;
      }
      const mh = 3, lv = Math.round(lvl(an, 0, 1, 1.6) * (cols - 8)); for (let x = 0; x < cols - 8; x++) { ctx.fillStyle = css(x < lv ? (x > (cols - 8) * 0.8 ? th.a0 : th.a2) : th.fg, x < lv ? 1 : 0.15); if (x % 2 === 0) ctx.fillRect((x + 4) * px, (rows - 5) * px, px, mh * px * 0.6); }
      if (Math.floor(t * 2) % 2 === 0) { ctx.fillStyle = css(th.fg, 1); ctx.fillRect(4 * px, (rows - 9) * px, px * 2, px); }
      ctx.fillStyle = css(th.fg, 0.9); ctx.font = `bold ${Math.round(px * 1.8)}px ui-monospace, "Space Mono", Menlo, monospace`; ctx.fillText('CH1  ' + fmtN(Math.round(lvl(an, 0, 1, 1.6) * 99)), 4 * px, (rows - 10.5) * px);
    },
  });

  /* ------------------------------------------------------------ crayon hills */
  audio('crayonhills', 'Crayon Hills', {
    pal: 'forest', light: true, bands: 20, desc: 'Layers of rolling hills coloured in with crayon: each hill swells with a slice of the spectrum, shaded with scribbled strokes, under a wobbly sun that pulses on the bass',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'chl', paper), burst = bassBurst(F, 0.25), m = Math.min(W, H);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = css(th.a1, 1); ctx.lineWidth = Math.max(2, 3 * sc); wobCircle(ctx, W * 0.8, H * 0.2, m * (0.07 + 0.02 * burst), 3, t, 3);
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; ctx.strokeStyle = css(th.a1, 0.8); wobLine(ctx, W * 0.8 + Math.cos(a) * m * 0.1, H * 0.2 + Math.sin(a) * m * 0.1, W * 0.8 + Math.cos(a) * m * (0.13 + 0.03 * burst), H * 0.2 + Math.sin(a) * m * (0.13 + 0.03 * burst), 20 + k, t, 2); }
      const LAY = 5;
      for (let l = 0; l < LAY; l++) {
        const base = H * (0.42 + l * 0.12), c = stopAt(th, l / (LAY - 1)), v = lvl(an, l / LAY * 0.85, (l + 1) / LAY * 0.85, 1.6), amp = H * (0.04 + 0.09 * v), f = 1.3 + l * 0.4, ph = l * 1.9, b = boil(t), pts = [];
        for (let x = 0; x <= W; x += 14) pts.push([x, base - amp * Math.sin(x / W * TAU * f * 0.5 + ph) - amp * 0.4 * Math.sin(x / W * TAU * f * 1.3 + ph * 2) + jit(x + l * 99, b) * 2]);
        ctx.beginPath(); ctx.moveTo(0, H); pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = css(mixC(c, th.bg, 0.45), 0.6); ctx.fill();
        ctx.strokeStyle = css(c, 0.8); ctx.lineWidth = Math.max(1.5, 2 * sc); for (let x = 0; x < W; x += 13) { const yy = pts[Math.min(pts.length - 1, Math.floor(x / 14))][1]; wobLine(ctx, x, yy + 8, x + 12, yy + 8 + (H - yy) * 0.16, l * 200 + x, t, 2); }
        ctx.strokeStyle = css(th.fg, 0.85); ctx.lineWidth = Math.max(2, 3 * sc); ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      }
    },
  });

  /* ------------------------------------------------------------ mosaic */
  audio('mosaic', 'Mosaic', {
    pal: 'vapor', bands: 24, desc: 'A tiled mosaic floor: hundreds of small glazed tiles in rows, each tied to the spectrum, tilting and brightening in a ripple that spreads from the middle on every bass hit',
    draw(F) {
      const { ctx, W, H, t, an, sc } = F, th = ground(F, 'mos'), n = Math.max(14, Math.round(Math.min(W, H) / 34)), tw = W / Math.ceil(W / (Math.min(W, H) / n)), cols = Math.ceil(W / tw), rows = Math.ceil(H / tw), gap = Math.max(1.5, tw * 0.09), age = hitAge(F, 0, 0.9);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const dx = x / cols - 0.5, dy = (y / rows - 0.5) * (H / W), d = Math.hypot(dx, dy), ring = Math.exp(-Math.pow((d * 3 - age * 2.6), 2) * 14) * Math.exp(-age * 2.2), v = lvl(an, (x / cols) * 0.85, (x / cols) * 0.85 + 0.06, 1.6) * (1 - y / rows * 0.4), lit = clamp(0.18 + v * 0.7 + ring * 0.8, 0, 1), c = stopAt(th, (x * 0.07 + y * 0.05 + hash(x + y * 91) * 0.2) % 1), s = 1 - 0.1 * (1 - lit);
        const cx = (x + 0.5) * tw, cy = (y + 0.5) * tw, w = (tw - gap) * s; ctx.fillStyle = css(mixC(mixC(c, BLACK, 0.6 - 0.45 * lit), WHITE, 0.4 * lit * lit), 1); rr(ctx, cx - w / 2, cy - w / 2, w, w, tw * 0.12); ctx.fill();
        ctx.fillStyle = css(WHITE, 0.08 + 0.2 * lit); ctx.beginPath(); ctx.moveTo(cx - w / 2, cy - w / 2); ctx.lineTo(cx + w / 2, cy - w / 2); ctx.lineTo(cx - w / 2, cy + w / 2); ctx.closePath(); ctx.fill();
      }
    },
  });
})(typeof module === 'object' && module.exports ? require('./core.js') : window.Resonance);
