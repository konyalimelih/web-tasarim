(() => {
  'use strict';

  const App = (window.SudeApp = window.SudeApp || {});
  const { W, H, ROSE_COLORS, GREEN_COLORS, GOLD_COLORS, GOLDEN_ANGLE } = App.CFG;
  const { clamp, lerp } = App.util;

  const bfLeftWingCanvas = document.createElement('canvas');
  const bfRightWingCanvas = document.createElement('canvas');
  const bfBodyCanvas = document.createElement('canvas');

  function samplePolylineEvenly(poly, count) {
    const n = poly.length;
    const cum = new Float64Array(n + 1);
    cum[0] = 0;
    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      cum[i + 1] = cum[i] + Math.hypot(b.x - a.x, b.y - a.y);
    }
    const total = cum[n] || 1;
    const out = [];
    let seg = 0;
    for (let k = 0; k < count; k++) {
      const target = (k / count) * total;
      while (seg < n - 1 && cum[seg + 1] < target) seg++;
      const segLen = Math.max(1e-6, cum[seg + 1] - cum[seg]);
      const u = (target - cum[seg]) / segLen;
      const a = poly[seg];
      const b = poly[(seg + 1) % n];
      out.push({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) });
    }
    return out;
  }

  function buildInnerFrameGeometry(frameType) {
    const cx = W * 0.5;
    const cy = H * 0.5;

    if (frameType === 'heart') {
      const dense = [];
      const outline = [];
      const samples = 180;
      for (let i = 0; i < samples; i++) {
        const a = (i / samples) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(a), 3);
        const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
        dense.push({ x: cx + hx * 30.5, y: cy - 60 + hy * 40.0 });
        outline.push({ x: cx + hx * 26.2, y: cy - 60 + hy * 34.4 });
      }
      return {
        framePoints: samplePolylineEvenly(dense, 32),
        outlinePoints: outline,
        maxTextW: 480,
        maxStackH: 430,
        textOffsetY: 95
      };
    }

    if (frameType === 'circle') {
      const pts = [];
      const outline = [];
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2 - Math.PI * 0.5;
        pts.push({ x: cx + Math.cos(a) * 455, y: cy + Math.sin(a) * 455 });
      }
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * Math.PI * 2;
        outline.push({ x: cx + Math.cos(a) * 392, y: cy + Math.sin(a) * 392 });
      }
      return { framePoints: pts, outlinePoints: outline, maxTextW: 600, maxStackH: 620, textOffsetY: 0 };
    }

    if (frameType === 'oval') {
      const dense = [];
      const outline = [];
      for (let i = 0; i < 160; i++) {
        const a = (i / 160) * Math.PI * 2 - Math.PI * 0.5;
        dense.push({ x: cx + Math.cos(a) * 445, y: cy + Math.sin(a) * 710 });
        outline.push({ x: cx + Math.cos(a) * 385, y: cy + Math.sin(a) * 645 });
      }
      return {
        framePoints: samplePolylineEvenly(dense, 30),
        outlinePoints: outline,
        maxTextW: 650,
        maxStackH: 940,
        textOffsetY: 0
      };
    }

    if (frameType === 'diamond') {
      const poly = [
        { x: cx, y: cy - 760 },
        { x: cx + 465, y: cy },
        { x: cx, y: cy + 760 },
        { x: cx - 465, y: cy }
      ];
      const outline = [
        { x: cx, y: cy - 680 },
        { x: cx + 400, y: cy },
        { x: cx, y: cy + 680 },
        { x: cx - 400, y: cy }
      ];
      return {
        framePoints: samplePolylineEvenly(poly, 28),
        outlinePoints: outline,
        maxTextW: 480,
        maxStackH: 560,
        textOffsetY: 0
      };
    }

    if (frameType === 'arch') {
      const dense = [];
      const outline = [];
      const archCy = 695;
      const rOut = 430;
      const rIn = 370;
      const yBotOut = 1650;
      const yBotIn = 1585;
      for (let i = 0; i <= 60; i++) {
        const a = Math.PI + (i / 60) * Math.PI;
        dense.push({ x: cx + Math.cos(a) * rOut, y: archCy + Math.sin(a) * rOut });
        outline.push({ x: cx + Math.cos(a) * rIn, y: archCy + Math.sin(a) * rIn });
      }
      dense.push({ x: cx + rOut, y: yBotOut }, { x: cx - rOut, y: yBotOut });
      outline.push({ x: cx + rIn, y: yBotIn }, { x: cx - rIn, y: yBotIn });
      return {
        framePoints: samplePolylineEvenly(dense, 30),
        outlinePoints: outline,
        maxTextW: 640,
        maxStackH: 920,
        textOffsetY: 70
      };
    }

    if (frameType === 'star') {
      const poly = [];
      const outline = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI * 0.5 + (i / 10) * Math.PI * 2;
        const r = i % 2 === 0 ? 495 : 295;
        poly.push({ x: cx + Math.cos(a) * r, y: cy + 20 + Math.sin(a) * r * 1.24 });
        outline.push({ x: cx + Math.cos(a) * r * 0.84, y: cy + 20 + Math.sin(a) * r * 1.24 * 0.84 });
      }
      return {
        framePoints: samplePolylineEvenly(poly, 30),
        outlinePoints: outline,
        maxTextW: 440,
        maxStackH: 480,
        textOffsetY: 16
      };
    }

    if (frameType === 'butterfly') {
      const rightCtrl = [
        { x: cx,       y: cy - 460 },
        { x: cx + 185, y: cy - 615 },
        { x: cx + 395, y: cy - 625 },
        { x: cx + 462, y: cy - 420 },
        { x: cx + 450, y: cy - 165 },
        { x: cx + 358, y: cy + 20  },
        { x: cx + 442, y: cy + 215 },
        { x: cx + 418, y: cy + 455 },
        { x: cx + 255, y: cy + 595 },
        { x: cx + 100, y: cy + 535 },
        { x: cx,       y: cy + 465 }
      ];
      const ctrl = [...rightCtrl];
      for (let i = rightCtrl.length - 2; i >= 1; i--) {
        ctrl.push({ x: 2 * cx - rightCtrl[i].x, y: rightCtrl[i].y });
      }

      const dense = [];
      const outline = [];
      const m = ctrl.length;
      const sub = 10;
      for (let i = 0; i < m; i++) {
        const p0 = ctrl[(i - 1 + m) % m];
        const p1 = ctrl[i];
        const p2 = ctrl[(i + 1) % m];
        const p3 = ctrl[(i + 2) % m];
        for (let s = 0; s < sub; s++) {
          const u = s / sub;
          const u2 = u * u;
          const u3 = u2 * u;
          const x = 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * u + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3);
          const y = 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * u + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3);
          dense.push({ x, y });
          outline.push({ x: cx + (x - cx) * 0.84, y: cy + (y - cy) * 0.84 });
        }
      }

      return {
        framePoints: samplePolylineEvenly(dense, 32),
        outlinePoints: outline,
        maxTextW: 480,
        maxStackH: 500,
        textOffsetY: 5
      };
    }

    if (frameType === 'infinity') {
      const dense = [];
      const outline = [];
      const samples = 180;
      for (let i = 0; i < samples; i++) {
        const a = (i / samples) * Math.PI * 2;
        const waist = 0.78 + 0.26 * Math.sin(a) * Math.sin(a);
        const rx = 445 * waist;
        const ry = 715;
        dense.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
        outline.push({ x: cx + Math.cos(a) * rx * 0.85, y: cy + Math.sin(a) * ry * 0.88 });
      }
      return {
        framePoints: samplePolylineEvenly(dense, 32),
        outlinePoints: outline,
        maxTextW: 580,
        maxStackH: 880,
        textOffsetY: 0
      };
    }

    // Default: 'rect' (Kutu)
    const frameW = 840;
    const frameH = 1400;
    const left = (W - frameW) / 2;
    const right = left + frameW;
    const top = (H - frameH) / 2;
    const bottom = top + frameH;
    const nHoriz = 6;
    const nVert = 10;
    const framePoints = [];
    for (let i = 0; i < nHoriz; i++) framePoints.push({ x: lerp(left, right, i / nHoriz), y: top });
    for (let i = 0; i < nVert; i++) framePoints.push({ x: right, y: lerp(top, bottom, i / nVert) });
    for (let i = 0; i < nHoriz; i++) framePoints.push({ x: lerp(right, left, i / nHoriz), y: bottom });
    for (let i = 0; i < nVert; i++) framePoints.push({ x: left, y: lerp(bottom, top, i / nVert) });

    const inL = (W - 760) / 2;
    const inT = (H - 1310) / 2;
    const outlinePoints = [
      { x: inL, y: inT },
      { x: inL + 760, y: inT },
      { x: inL + 760, y: inT + 1310 },
      { x: inL, y: inT + 1310 }
    ];
    return { framePoints, outlinePoints, maxTextW: 720, maxStackH: 1080, textOffsetY: 0 };
  }

  function buildWingCanvas(targetCanvas, side) {
    const atlasCanvas = App.atlas.canvas;
    const getWordGlyph = App.atlas.getWordGlyph;
    const wordAspect = App.atlas.getWordAspect();

    targetCanvas.width = 520;
    targetCanvas.height = 700;
    const wctx = targetCanvas.getContext('2d');
    wctx.clearRect(0, 0, 520, 700);
    const ox = side === 1 ? 20 : 500;
    const oy = 350;

    function traceWingPaths(c) {
      c.beginPath();
      c.moveTo(ox, oy - 34);
      c.bezierCurveTo(ox + side * 95, oy - 210, ox + side * 260, oy - 320, ox + side * 392, oy - 246);
      c.bezierCurveTo(ox + side * 468, oy - 196, ox + side * 442, oy - 40, ox + side * 316, oy + 18);
      c.bezierCurveTo(ox + side * 215, oy + 52, ox + side * 92, oy + 32, ox, oy + 16);
      c.moveTo(ox, oy + 14);
      c.bezierCurveTo(ox + side * 140, oy + 24, ox + side * 318, oy + 72, ox + side * 316, oy + 174);
      c.bezierCurveTo(ox + side * 312, oy + 276, ox + side * 165, oy + 312, ox + side * 82, oy + 242);
      c.bezierCurveTo(ox + side * 32, oy + 196, ox + side * 10, oy + 115, ox, oy + 65);
      c.closePath();
    }

    wctx.save();
    traceWingPaths(wctx);
    const wg = wctx.createRadialGradient(ox + side * 150, oy - 40, 20, ox + side * 180, oy, 420);
    wg.addColorStop(0, 'rgba(255, 195, 92, 0.72)');
    wg.addColorStop(0.28, 'rgba(255, 48, 92, 0.78)');
    wg.addColorStop(0.72, 'rgba(176, 0, 42, 0.84)');
    wg.addColorStop(1, 'rgba(95, 0, 24, 0.88)');
    wctx.fillStyle = wg;
    wctx.fill();
    wctx.clip();

    for (let row = -270; row <= 270; row += 34) {
      for (let col = 36; col <= 410; col += 74) {
        const px = ox + side * (col + ((Math.abs(row) / 34) % 2) * 32);
        const py = oy + row;
        const distFrac = clamp(col / 400, 0, 1);
        const color = distFrac < 0.25 ? GOLD_COLORS[0] : (distFrac < 0.65 ? ROSE_COLORS[0] : ROSE_COLORS[1]);
        const g = getWordGlyph(color);
        if (!g) continue;
        const fh = 18 + distFrac * 8;
        const fw = fh * wordAspect;
        wctx.globalAlpha = 0.68;
        wctx.drawImage(atlasCanvas, g.sx, g.sy, g.sw, g.sh, px - fw * 0.5, py - fh * 0.5, fw, fh);
      }
    }
    wctx.globalAlpha = 1;

    const spots = [
      { x: ox + side * 270, y: oy - 135, r: 44 },
      { x: ox + side * 192, y: oy + 160, r: 30 }
    ];
    for (const sp of spots) {
      const sg = wctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, sp.r);
      sg.addColorStop(0, 'rgba(255, 246, 200, 0.92)');
      sg.addColorStop(0.45, 'rgba(255, 209, 102, 0.55)');
      sg.addColorStop(1, 'rgba(255, 77, 109, 0)');
      wctx.fillStyle = sg;
      wctx.beginPath();
      wctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      wctx.fill();
    }

    wctx.strokeStyle = 'rgba(255, 224, 140, 0.52)';
    wctx.lineWidth = 2.5;
    const veinEnds = [
      [370, -230], [405, -135], [355, -45], [275, 10],
      [295, 145], [245, 232], [148, 260]
    ];
    for (const [vx, vy] of veinEnds) {
      wctx.beginPath();
      wctx.moveTo(ox + side * 8, oy + (vy < 20 ? -10 : 35));
      wctx.quadraticCurveTo(ox + side * (vx * 0.55), oy + vy * 0.45, ox + side * vx, oy + vy);
      wctx.stroke();
    }
    wctx.restore();

    wctx.save();
    traceWingPaths(wctx);
    wctx.strokeStyle = 'rgba(255, 220, 130, 0.78)';
    wctx.lineWidth = 3.5;
    wctx.shadowColor = 'rgba(255, 185, 65, 0.85)';
    wctx.shadowBlur = 14;
    wctx.stroke();
    wctx.restore();
  }

  function buildBodyCanvas() {
    bfBodyCanvas.width = 260;
    bfBodyCanvas.height = 700;
    const bctx = bfBodyCanvas.getContext('2d');
    bctx.clearRect(0, 0, 260, 700);
    const bx = 130;
    const by = 350;

    bctx.save();
    bctx.strokeStyle = '#ffd166';
    bctx.lineWidth = 4;
    bctx.lineCap = 'round';
    bctx.shadowColor = 'rgba(255, 209, 102, 0.9)';
    bctx.shadowBlur = 14;
    for (const s of [-1, 1]) {
      bctx.beginPath();
      bctx.moveTo(bx + s * 6, by - 96);
      bctx.bezierCurveTo(bx + s * 22, by - 178, bx + s * 64, by - 230, bx + s * 96, by - 216);
      bctx.stroke();
      bctx.fillStyle = '#fff5cc';
      bctx.beginPath();
      bctx.arc(bx + s * 96, by - 216, 6.5, 0, Math.PI * 2);
      bctx.fill();
    }
    bctx.restore();

    bctx.save();
    bctx.shadowColor = 'rgba(255, 185, 70, 0.85)';
    bctx.shadowBlur = 18;
    const bodyGrad = bctx.createLinearGradient(bx - 22, by - 110, bx + 22, by + 200);
    bodyGrad.addColorStop(0, '#fff1c1');
    bodyGrad.addColorStop(0.32, '#ffd166');
    bodyGrad.addColorStop(0.75, '#e85d75');
    bodyGrad.addColorStop(1, '#8a0020');
    bctx.fillStyle = bodyGrad;

    bctx.beginPath();
    bctx.arc(bx, by - 90, 18, 0, Math.PI * 2);
    bctx.fill();

    bctx.beginPath();
    bctx.ellipse(bx, by - 24, 22, 56, 0, 0, Math.PI * 2);
    bctx.fill();

    bctx.beginPath();
    bctx.moveTo(bx - 16, by + 18);
    bctx.bezierCurveTo(bx - 19, by + 95, bx - 10, by + 170, bx, by + 202);
    bctx.bezierCurveTo(bx + 10, by + 170, bx + 19, by + 95, bx + 16, by + 18);
    bctx.closePath();
    bctx.fill();

    bctx.shadowBlur = 0;
    bctx.strokeStyle = 'rgba(255, 244, 200, 0.5)';
    bctx.lineWidth = 2;
    for (let y = by + 48; y <= by + 168; y += 24) {
      const wSeg = lerp(15, 5, (y - (by + 48)) / 120);
      bctx.beginPath();
      bctx.moveTo(bx - wSeg, y);
      bctx.lineTo(bx + wSeg, y);
      bctx.stroke();
    }
    bctx.restore();
  }

  function buildInnerAssets(frameType, frameGeom, rand) {
    const atlasCanvas = App.atlas.canvas;
    const getWordGlyph = App.atlas.getWordGlyph;
    const wordAspect = App.atlas.getWordAspect();

    const stars = [];
    for (let i = 0; i < 110; i++) {
      stars.push({
        x: rand() * W,
        y: rand() * H,
        r: 1.0 + rand() * 2.4,
        phase: rand() * Math.PI * 2,
        speed: 1.1 + rand() * 2.2,
        spriteIdx: rand() < 0.75 ? 0 : 1
      });
    }

    const innerRoses = [];
    const framePoints = frameGeom.framePoints;
    framePoints.forEach((pt, idx) => {
      const petals = [];
      const count = 42;
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1);
        const ang = i * GOLDEN_ANGLE;
        const r = 6.2 * Math.sqrt(i);
        const colIdx = clamp(Math.floor((1 - f) * (ROSE_COLORS.length - 0.01)), 0, ROSE_COLORS.length - 1);
        petals.push({
          x: r * Math.cos(ang),
          y: r * Math.sin(ang),
          rot: ang + Math.PI * 0.5,
          size: 13 + f * 13,
          glyph: getWordGlyph(ROSE_COLORS[colIdx])
        });
      }

      const leafAngle = Math.atan2(pt.y - H / 2, pt.x - W / 2) + (idx % 2 === 0 ? 0.55 : -0.55);
      const leaves = [];
      for (let s = -1; s <= 1; s += 2) {
        const la = leafAngle + s * 0.65;
        for (let k = 0; k < 3; k++) {
          const dist = 38 + k * 15;
          leaves.push({
            x: Math.cos(la) * dist,
            y: Math.sin(la) * dist,
            rot: la,
            size: 15 + (k === 1 ? 4 : 0),
            glyph: getWordGlyph(GREEN_COLORS[k % 3])
          });
        }
      }

      const sprite = document.createElement('canvas');
      sprite.width = 240;
      sprite.height = 240;
      const rctx = sprite.getContext('2d');
      for (let j = 0; j < leaves.length; j++) {
        const lf = leaves[j];
        if (!lf.glyph) continue;
        const g = lf.glyph;
        const h = lf.size;
        const w = h * wordAspect;
        rctx.save();
        rctx.translate(120 + lf.x, 120 + lf.y);
        rctx.rotate(lf.rot);
        rctx.drawImage(atlasCanvas, g.sx, g.sy, g.sw, g.sh, -w * 0.5, -h * 0.5, w, h);
        rctx.restore();
      }
      for (let j = 0; j < petals.length; j++) {
        const pl = petals[j];
        if (!pl.glyph) continue;
        const g = pl.glyph;
        const h = pl.size;
        const w = h * wordAspect;
        rctx.save();
        rctx.translate(120 + pl.x, 120 + pl.y);
        rctx.rotate(pl.rot);
        rctx.drawImage(atlasCanvas, g.sx, g.sy, g.sw, g.sh, -w * 0.5, -h * 0.5, w, h);
        rctx.restore();
      }

      innerRoses.push({
        x: pt.x,
        y: pt.y,
        popStart: 10.6 + (idx / framePoints.length) * 1.45,
        rotSpeed: (idx % 2 === 0 ? 1 : -1) * (0.22 + (idx % 3) * 0.06),
        rotOffset: idx * 0.45,
        bfSide: 1,
        bfX: 0,
        bfY: 0,
        bfScale: 0.78,
        sprite
      });
    });

    const bfTrailSeeds = [];
    if (frameType === 'butterfly') {
      const rightWingTargets = [
        { x:  42, y:  -52, s: 0.62 },
        { x:  92, y: -148, s: 0.70 },
        { x: 175, y: -232, s: 0.78 },
        { x: 278, y: -272, s: 0.84 },
        { x: 372, y: -242, s: 0.86 },
        { x: 412, y: -152, s: 0.84 },
        { x: 382, y:  -56, s: 0.80 },
        { x: 306, y:   12, s: 0.74 },
        { x: 205, y:   28, s: 0.68 },
        { x: 108, y:   18, s: 0.62 },
        { x: 256, y:   82, s: 0.76 },
        { x: 302, y:  162, s: 0.80 },
        { x: 256, y:  246, s: 0.78 },
        { x: 164, y:  276, s: 0.76 },
        { x:  82, y:  224, s: 0.70 },
        { x:  46, y:  124, s: 0.62 }
      ];

      const rightIndices = [];
      const leftIndices = [];
      for (let i = 0; i < innerRoses.length; i++) {
        if (innerRoses[i].x > W * 0.5 + 1 || (Math.abs(innerRoses[i].x - W * 0.5) <= 1 && innerRoses[i].y < H * 0.5)) {
          rightIndices.push(i);
        } else {
          leftIndices.push(i);
        }
      }
      while (rightIndices.length > 16) leftIndices.push(rightIndices.pop());
      while (leftIndices.length > 16) rightIndices.push(leftIndices.pop());

      rightIndices.sort((a, b) => innerRoses[a].y - innerRoses[b].y);
      leftIndices.sort((a, b) => innerRoses[a].y - innerRoses[b].y);
      const sortedTargets = [...rightWingTargets].sort((a, b) => a.y - b.y);

      for (let k = 0; k < rightIndices.length; k++) {
        const ir = innerRoses[rightIndices[k]];
        const tg = sortedTargets[k % sortedTargets.length];
        ir.bfSide = 1;
        ir.bfX = tg.x;
        ir.bfY = tg.y;
        ir.bfScale = tg.s;
      }
      for (let k = 0; k < leftIndices.length; k++) {
        const ir = innerRoses[leftIndices[k]];
        const tg = sortedTargets[k % sortedTargets.length];
        ir.bfSide = -1;
        ir.bfX = -tg.x;
        ir.bfY = tg.y;
        ir.bfScale = tg.s;
      }

      buildWingCanvas(bfRightWingCanvas, 1);
      buildWingCanvas(bfLeftWingCanvas, -1);
      buildBodyCanvas();

      for (let i = 0; i < 64; i++) {
        bfTrailSeeds.push({
          age: 0.04 + (i / 64) * 2.15,
          offX: (rand() - 0.5) * 145,
          offY: (rand() - 0.5) * 95,
          driftX: (rand() - 0.5) * 55,
          driftY: 28 + rand() * 68,
          size: 10 + rand() * 18,
          isWord: i % 4 === 0,
          rot: (rand() - 0.5) * 0.8,
          phase: rand() * Math.PI * 2,
          glyph: getWordGlyph(i % 2 === 0 ? GOLD_COLORS[0] : ROSE_COLORS[0])
        });
      }
    }

    const floatingPetals = [];
    for (let i = 0; i < 36; i++) {
      floatingPetals.push({
        x: rand() * W,
        y0: rand() * (H + 220),
        speed: 48 + rand() * 88,
        swayAmp: 18 + rand() * 42,
        swayFreq: 0.7 + rand() * 1.1,
        phase: rand() * Math.PI * 2,
        size: 16 + rand() * 18,
        rot: (rand() - 0.5) * 0.6,
        rotSpeed: (rand() - 0.5) * 0.7,
        alpha: 0.24 + rand() * 0.40,
        glyph: getWordGlyph(ROSE_COLORS[Math.floor(rand() * 3)])
      });
    }

    const sparkles = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      sparkles.push({
        ang: a,
        dist: 170 + rand() * 190,
        r: 3.5 + rand() * 4.5,
        yScale: 0.52 + rand() * 0.22
      });
    }

    return { stars, innerRoses, floatingPetals, sparkles, bfTrailSeeds };
  }

  App.frames2d = {
    bfLeftWingCanvas,
    bfRightWingCanvas,
    bfBodyCanvas,
    buildInnerFrameGeometry,
    buildInnerAssets
  };
})();
