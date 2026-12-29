(() => {
  'use strict';

  const App = (window.SudeApp = window.SudeApp || {});

  const ROSE_COLORS = ['#ff4d6d', '#ff1744', '#e0103a', '#b0002a', '#8a0020'];
  const GREEN_COLORS = ['#66bb6a', '#43a047', '#2e7d32', '#1b5e20'];
  const RIBBON_COLORS = ['#ff8fa3', '#ff5c8a'];
  const WRAP_COLORS = ['#f6e7da', '#ead2c3', '#d8b7a6', '#c99a86'];
  const WHITE_COLORS = ['#ffffff', '#ffe4ec'];
  const GOLD_COLORS = ['#ffd166', '#ffb703', '#fff1c1'];
  const ALL_COLORS = [
    ...ROSE_COLORS,
    ...GREEN_COLORS,
    ...RIBBON_COLORS,
    ...WRAP_COLORS,
    ...WHITE_COLORS,
    ...GOLD_COLORS
  ];

  App.CFG = {
    W: 1080,
    H: 1920,
    DEFAULT_NAME: 'Sude',
    DEFAULT_MSG: 'İyiki Varsın',
    DEFAULT_MSG2: 'Mutlu Yıllar',
    ROSE_COLORS,
    GREEN_COLORS,
    RIBBON_COLORS,
    WRAP_COLORS,
    WHITE_COLORS,
    GOLD_COLORS,
    ALL_COLORS,
    GLYPH_H: 96,
    ATLAS_GUTTER: 12,
    GOLDEN_ANGLE: 2.399963229728653,
    NUM_BUCKETS: 1024,
    INST_FLOATS: 16,
    VALID_SHAPES: ['bouquet', 'heart', 'butterfly', 'star', 'infinity', 'crown', 'dome'],
    VALID_FRAMES: ['rect', 'heart', 'circle', 'oval', 'diamond', 'arch', 'star', 'butterfly', 'infinity']
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function nextPow2(n) {
    let p = 1;
    while (p < n) p <<= 1;
    return p;
  }

  function easeInOutCubic(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutCubic(t) {
    t = clamp(t, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }

  function easeOutBack(t) {
    t = clamp(t, 0, 1);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function vecNormalize(x, y, z) {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  }

  function vecCross(ax, ay, az, bx, by, bz) {
    return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
  }

  function makeBasis(nx, ny, nz) {
    const up = vecNormalize(nx, ny, nz);
    const ref = Math.abs(up[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const r = vecCross(ref[0], ref[1], ref[2], up[0], up[1], up[2]);
    const right = vecNormalize(r[0], r[1], r[2]);
    const fwd = vecCross(up[0], up[1], up[2], right[0], right[1], right[2]);
    return { right, up, fwd };
  }

  function sanitizeFilename(s) {
    const map = {
      'ç': 'c', 'Ç': 'C',
      'ğ': 'g', 'Ğ': 'G',
      'ı': 'i', 'İ': 'I',
      'ö': 'o', 'Ö': 'O',
      'ş': 's', 'Ş': 'S',
      'ü': 'u', 'Ü': 'U'
    };
    const replaced = s.replace(/[çÇğĞıİöÖşŞüÜ]/g, ch => map[ch] || ch);
    const clean = replaced.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
    return clean || 'sude';
  }

  const bucketCounts = new Int32Array(App.CFG.NUM_BUCKETS);
  const bucketOffsets = new Int32Array(App.CFG.NUM_BUCKETS);

  function bucketSortFarToNear(n, depths, orderOut) {
    if (n <= 0) return;
    const numBuckets = App.CFG.NUM_BUCKETS;
    let minD = depths[0];
    let maxD = depths[0];
    for (let i = 1; i < n; i++) {
      const d = depths[i];
      if (d < minD) minD = d;
      if (d > maxD) maxD = d;
    }
    const span = maxD - minD;
    if (span < 1e-6) {
      for (let i = 0; i < n; i++) orderOut[i] = i;
      return;
    }
    bucketCounts.fill(0);
    const invSpan = (numBuckets - 1) / span;
    for (let i = 0; i < n; i++) {
      const b = ((maxD - depths[i]) * invSpan) | 0;
      bucketCounts[b < 0 ? 0 : b >= numBuckets ? numBuckets - 1 : b]++;
    }
    let sum = 0;
    for (let b = 0; b < numBuckets; b++) {
      bucketOffsets[b] = sum;
      sum += bucketCounts[b];
    }
    for (let i = 0; i < n; i++) {
      const b = ((maxD - depths[i]) * invSpan) | 0;
      const bi = b < 0 ? 0 : b >= numBuckets ? numBuckets - 1 : b;
      orderOut[bucketOffsets[bi]++] = i;
    }
  }

  App.util = {
    clamp,
    lerp,
    smoothstep,
    nextPow2,
    easeInOutCubic,
    easeOutCubic,
    easeOutBack,
    mulberry32,
    vecNormalize,
    vecCross,
    makeBasis,
    sanitizeFilename,
    bucketSortFarToNear
  };
})();
