(() => {
  'use strict';

  const App = (window.SudeApp = window.SudeApp || {});
  const {
    ROSE_COLORS,
    GREEN_COLORS,
    RIBBON_COLORS,
    WRAP_COLORS,
    WHITE_COLORS,
    GOLD_COLORS,
    GOLDEN_ANGLE
  } = App.CFG;
  const { clamp, lerp, makeBasis } = App.util;

  function buildOuterShape(shapeType, rand) {
    const getWordGlyph = App.atlas.getWordGlyph;
    const roses = [];
    const particles = [];
    let centerRosePos = { x: 0, y: 1.15, z: 0.70 };
    let baseScreenCy = 960;
    let baseLookY = 0.2;

    function randomStart() {
      const theta = rand() * Math.PI * 2;
      const cosPhi = rand() * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const r = 9.5 + rand() * 4.5;
      return {
        sx: r * sinPhi * Math.cos(theta),
        sy: r * cosPhi - 0.5,
        sz: r * sinPhi * Math.sin(theta)
      };
    }

    function addMorphParticle(roseIdx, cx0, cy0, cz0, ox1, oy1, oz1, color, delay, scaleMult, group) {
      const s = randomStart();
      particles.push({
        tx: ox1, ty: oy1, tz: oz1,
        cx: cx0, cy: cy0, cz: cz0,
        ox: ox1, oy: oy1, oz: oz1,
        sx: s.sx, sy: s.sy, sz: s.sz,
        glyph: getWordGlyph(color),
        delay,
        group: group || 1,
        roseIdx,
        scale: scaleMult
      });
    }

    function addRoseParticle(roseIdx, basis, origin, lx0, ly0, lz0, lx1, ly1, lz1, color, delay, scaleMult) {
      const ox0 = origin.x + basis.right[0] * lx0 + basis.up[0] * ly0 + basis.fwd[0] * lz0;
      const oy0 = origin.y + basis.right[1] * lx0 + basis.up[1] * ly0 + basis.fwd[1] * lz0;
      const oz0 = origin.z + basis.right[2] * lx0 + basis.up[2] * ly0 + basis.fwd[2] * lz0;
      const ox1 = origin.x + basis.right[0] * lx1 + basis.up[0] * ly1 + basis.fwd[0] * lz1;
      const oy1 = origin.y + basis.right[1] * lx1 + basis.up[1] * ly1 + basis.fwd[1] * lz1;
      const oz1 = origin.z + basis.right[2] * lx1 + basis.up[2] * ly1 + basis.fwd[2] * lz1;
      addMorphParticle(roseIdx, ox0, oy0, oz0, ox1, oy1, oz1, color, delay, scaleMult, 1);
    }

    function addStaticParticle(tx, ty, tz, color, delay, scaleMult, group) {
      addMorphParticle(-1, tx, ty, tz, tx, ty, tz, color, delay, scaleMult, group);
    }

    function buildRoseFromDef(def, rIdx, baseDelay) {
      const basis = makeBasis(def.nx, def.ny, def.nz);
      const origin = { x: def.x, y: def.y, z: def.z };
      roses.push({
        x: def.x, y: def.y, z: def.z,
        basis,
        bloomStart: def.bloomStart,
        bloomEnd: def.bloomEnd,
        isCenter: !!def.isCenter,
        bloom: 0
      });

      const L = def.layers;
      for (let i = 0; i < def.coreCount; i++) {
        const f = i / Math.max(1, def.coreCount - 1);
        const phi = i * GOLDEN_ANGLE;
        const rMax = def.rad * 0.21;
        const rClosed = rMax * Math.sqrt(f) * 0.55;
        const rOpen = rMax * Math.sqrt(f) * 1.10;
        const yClosed = def.rad * (0.04 + (1 - f) * 0.18);
        const yOpen = def.rad * (0.03 + (1 - f) * 0.13);
        const colIdx = f < 0.55 ? 4 : 3;
        addRoseParticle(
          rIdx, basis, origin,
          rClosed * Math.cos(phi), yClosed, rClosed * Math.sin(phi),
          rOpen * Math.cos(phi), yOpen, rOpen * Math.sin(phi),
          ROSE_COLORS[colIdx],
          baseDelay + f * 0.08,
          (def.isCenter ? 0.50 : 0.46) + f * 0.18
        );
      }

      for (let k = 0; k < L; k++) {
        const m = def.petals[k];
        const layerFrac = (k + 1) / L;
        const R = def.rad * (0.28 + 0.72 * layerFrac);
        const azOffset = k * 0.7;
        const uSteps = def.uSteps;
        const vSteps = def.vSteps[k];
        const baseColorIdx = Math.round((1 - (k / Math.max(1, L - 1))) * (ROSE_COLORS.length - 1));

        for (let p = 0; p < m; p++) {
          const phi0 = azOffset + (p / m) * Math.PI * 2;
          const petalR = R * (0.94 + 0.10 * ((p + k) % 2));

          for (let ui = 0; ui < uSteps; ui++) {
            const u = (ui + 0.55) / (uSteps + 0.05);
            const widthFactor = Math.sqrt(Math.sin(Math.PI * (0.15 + 0.85 * u)));
            let colIdx = baseColorIdx;
            if (u > 0.76 && colIdx > 0) colIdx -= 1;
            else if (u < 0.25 && colIdx < ROSE_COLORS.length - 1) colIdx += 1;
            const color = ROSE_COLORS[colIdx];

            const alpha0 = 0.14 + 0.06 * layerFrac;
            const alpha1 = 0.25 + 1.08 * layerFrac;

            for (let vi = 0; vi < vSteps; vi++) {
              const v = vSteps === 1 ? 0 : (vi / (vSteps - 1)) * 2 - 1;
              const phi = phi0 + v * (Math.PI / m) * 1.15 * widthFactor;

              const cup = (1 - v * v) * 0.07 * petalR * u;
              const u3 = u * u * u;
              const rho0 = petalR * u * Math.sin(alpha0) + cup * 0.35;
              const y0 = petalR * u * Math.cos(alpha0) * 0.9;
              const rho1 = petalR * u * Math.sin(alpha1) + 0.26 * petalR * u3 + cup;
              const y1 = petalR * u * Math.cos(alpha1) * 0.9 - 0.06 * petalR * u3;

              const d = baseDelay + 0.05 + layerFrac * 0.18 + u * 0.06 + (rand() - 0.5) * 0.04;
              const sc = def.scaleHint * (0.64 + 0.42 * layerFrac) * (0.82 + 0.22 * u);
              addRoseParticle(
                rIdx, basis, origin,
                rho0 * Math.cos(phi), y0, rho0 * Math.sin(phi),
                rho1 * Math.cos(phi), y1, rho1 * Math.sin(phi),
                color, clamp(d, 0.2, 0.92), sc
              );
            }
          }
        }
      }
      return basis;
    }

    if (shapeType === 'bouquet') {
      baseScreenCy = 700;
      baseLookY = -0.2;

      const roseDefs = [
        {
          x: 0.0, y: 1.15, z: 0.70,
          nx: 0.0, ny: 0.14, nz: 1.0,
          rad: 1.32, layers: 5, petals: [4, 5, 6, 7, 8],
          uSteps: 7, vSteps: [3, 3, 4, 4, 5],
          coreCount: 28,
          bloomStart: 1.75, bloomEnd: 5.5,
          isCenter: true, scaleHint: 0.98
        }
      ];
      centerRosePos = { x: roseDefs[0].x, y: roseDefs[0].y, z: roseDefs[0].z };

      const ringCount = 6;
      const ringRadius = 2.02;
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2 + 0.18;
        const rx = Math.cos(a) * ringRadius;
        const ry = 1.15 + Math.sin(a) * ringRadius * 0.92;
        const rz = -0.18 - Math.sin(a) * 0.12;
        const tilt = 0.56;
        roseDefs.push({
          x: rx, y: ry, z: rz,
          nx: Math.cos(a) * Math.sin(tilt),
          ny: Math.sin(a) * Math.sin(tilt) + 0.16,
          nz: Math.cos(tilt),
          rad: 1.02, layers: 4, petals: [4, 5, 6, 6],
          uSteps: 4, vSteps: [2, 2, 3, 3],
          coreCount: 16,
          bloomStart: 1.15 + (i % 3) * 0.18,
          bloomEnd: 4.5 + (i % 3) * 0.28,
          isCenter: false, scaleHint: 0.88
        });
      }

      const backOffsets = [
        { x: -1.48, y: 3.18, z: -0.95, nx: -0.45, ny: 0.45, nz: 0.78 },
        { x:  1.48, y: 3.18, z: -0.95, nx:  0.45, ny: 0.45, nz: 0.78 },
        { x: -0.54, y: 3.58, z: -1.08, nx: -0.18, ny: 0.55, nz: 0.82 },
        { x:  0.54, y: 3.58, z: -1.08, nx:  0.18, ny: 0.55, nz: 0.82 }
      ];
      for (let i = 0; i < backOffsets.length; i++) {
        const b = backOffsets[i];
        roseDefs.push({
          x: b.x, y: b.y, z: b.z,
          nx: b.nx, ny: b.ny, nz: b.nz,
          rad: 0.88, layers: 4, petals: [3, 4, 5, 5],
          uSteps: 4, vSteps: [2, 2, 2, 3],
          coreCount: 12,
          bloomStart: 0.8 + i * 0.12,
          bloomEnd: 4.0 + i * 0.2,
          isCenter: false, scaleHint: 0.82
        });
      }

      roseDefs.forEach((def, rIdx) => {
        const baseDelay = def.isCenter ? 0.52 : (rIdx <= 6 ? 0.36 + (rIdx - 1) * 0.04 : 0.28 + (rIdx - 7) * 0.03);
        buildRoseFromDef(def, rIdx, baseDelay);
      });

      const tie = { x: 0, y: -5.1, z: -0.15 };
      roseDefs.forEach((def, rIdx) => {
        const basis = roses[rIdx].basis;
        const sx = def.x - basis.up[0] * (def.rad * 0.24);
        const sy = def.y - basis.up[1] * (def.rad * 0.24);
        const sz = def.z - basis.up[2] * (def.rad * 0.24);
        const endSpreadX = rIdx === 0 ? 0 : (def.x / 2.2) * 0.52;
        const endSpreadZ = rIdx === 0 ? -0.15 : (def.z - tie.z) * 0.35 - 0.15;
        const ex = clamp(endSpreadX, -0.75, 0.75);
        const ey = -7.8 + (rand() - 0.5) * 0.25;
        const ez = endSpreadZ;
        const cx1 = sx * 0.65;
        const cy1 = lerp(sy, tie.y, 0.45);
        const cz1 = sz * 0.55 - 0.2;

        const stepsUpper = 18;
        for (let i = 0; i <= stepsUpper; i++) {
          const u = i / stepsUpper;
          const iu = 1 - u;
          const px = iu * iu * sx + 2 * iu * u * cx1 + u * u * tie.x;
          const py = iu * iu * sy + 2 * iu * u * cy1 + u * u * tie.y;
          const pz = iu * iu * sz + 2 * iu * u * cz1 + u * u * tie.z;
          const colIdx = Math.min(3, (i + rIdx) % 3 + (u > 0.6 ? 1 : 0));
          const heightNorm = clamp((py + 8) / 12, 0, 1);
          addStaticParticle(px, py, pz, GREEN_COLORS[colIdx], heightNorm * 0.32, 0.78, 0);
        }
        const stepsLower = 9;
        for (let i = 1; i <= stepsLower; i++) {
          const u = i / stepsLower;
          const px = lerp(tie.x, ex, u) + (i % 2 === 0 ? 0.015 : -0.015);
          const py = lerp(tie.y, ey, u);
          const pz = lerp(tie.z, ez, u);
          const col = GREEN_COLORS[i % 2 === 0 ? 2 : 3];
          const heightNorm = clamp((py + 8) / 12, 0, 1);
          addStaticParticle(px, py, pz, col, heightNorm * 0.28, 0.78, 0);
        }
      });

      const leafDefs = [
        { x: -1.88, y: -0.22, z:  0.62, nx: -0.28, ny: 0.35, nz: 0.89, len: 1.75, wid: 0.66, yaw: -1.05 },
        { x:  1.88, y: -0.22, z:  0.62, nx:  0.28, ny: 0.35, nz: 0.89, len: 1.75, wid: 0.66, yaw:  1.05 },
        { x: -2.52, y:  0.58, z: -0.22, nx: -0.45, ny: 0.25, nz: 0.86, len: 1.72, wid: 0.62, yaw: -1.32 },
        { x:  2.52, y:  0.58, z: -0.22, nx:  0.45, ny: 0.25, nz: 0.86, len: 1.72, wid: 0.62, yaw:  1.32 },
        { x: -0.96, y: -0.42, z:  1.08, nx: -0.15, ny: 0.42, nz: 0.90, len: 1.48, wid: 0.54, yaw: -0.78 },
        { x:  0.96, y: -0.42, z:  1.08, nx:  0.15, ny: 0.42, nz: 0.90, len: 1.48, wid: 0.54, yaw:  0.78 },
        { x: -1.25, y:  3.08, z: -0.98, nx: -0.30, ny: 0.50, nz: 0.80, len: 1.45, wid: 0.54, yaw: -2.10 },
        { x:  1.25, y:  3.08, z: -0.98, nx:  0.30, ny: 0.50, nz: 0.80, len: 1.45, wid: 0.54, yaw:  2.10 }
      ];
      leafDefs.forEach((lf, lIdx) => {
        const basis = makeBasis(lf.nx, lf.ny, lf.nz);
        const cy = Math.cos(lf.yaw);
        const sy = Math.sin(lf.yaw);
        const dirX = [
          basis.right[0] * cy + basis.fwd[0] * sy,
          basis.right[1] * cy + basis.fwd[1] * sy,
          basis.right[2] * cy + basis.fwd[2] * sy
        ];
        const dirY = [
          -basis.right[0] * sy + basis.fwd[0] * cy,
          -basis.right[1] * sy + basis.fwd[1] * cy,
          -basis.right[2] * sy + basis.fwd[2] * cy
        ];
        const rows = 6;
        for (let i = 0; i < rows; i++) {
          const u = (i + 0.5) / rows;
          const halfW = Math.sin(Math.PI * u) * lf.wid;
          const cols = Math.max(1, Math.round(halfW * 4.5));
          for (let j = 0; j < cols; j++) {
            const v = cols === 1 ? 0 : (j / (cols - 1)) * 2 - 1;
            const along = (u - 0.15) * lf.len;
            const across = v * halfW;
            const arch = Math.sin(u * Math.PI) * 0.22 - Math.abs(v) * 0.08;
            const px = lf.x + dirX[0] * across + dirY[0] * along + basis.up[0] * arch;
            const py = lf.y + dirX[1] * across + dirY[1] * along + basis.up[1] * arch;
            const pz = lf.z + dirX[2] * across + dirY[2] * along + basis.up[2] * arch;
            const colIdx = Math.abs(v) < 0.28 ? 0 : (u > 0.65 ? 1 : (u < 0.3 ? 3 : 2));
            addStaticParticle(px, py, pz, GREEN_COLORS[colIdx], 0.16 + lIdx * 0.015 + u * 0.08, 0.80, 0);
          }
        }
      });

      // Pleated cream/kraft wrapping cone
      {
        const coneCx = 0.0;
        const coneCz = -0.25;
        const rows = 24;
        for (let row = 0; row < rows; row++) {
          const h = row / (rows - 1);
          const yBase = lerp(-5.0, -0.15, h);
          const rBase = lerp(0.5, 3.15, Math.pow(h, 1.15));
          const isRim = row >= rows - 2;
          const arcSpacing = 0.29;
          const thetaSteps = Math.max(9, Math.round((2 * Math.PI * rBase) / arcSpacing));
          const delay = 0.05 + h * 0.35;

          for (let ti = 0; ti < thetaSteps; ti++) {
            const theta = (ti / thetaSteps) * Math.PI * 2;
            if (h >= 0.75 && Math.sin(theta) < -0.55) continue;
            const pleat = 1 + 0.07 * Math.sin(theta * 9 + h * 2);
            const r = rBase * pleat;
            const px = coneCx + r * Math.cos(theta);
            const pz = coneCz + r * Math.sin(theta);
            const py = isRim ? yBase + 0.12 * Math.sin(theta * 14) : yBase;
            const color = isRim
              ? WRAP_COLORS[0]
              : WRAP_COLORS[(Math.floor((theta * 9) / (Math.PI * 2)) + row) % 4];
            addStaticParticle(px, py, pz, color, delay, 0.84, 3);
          }
        }
      }

      // Baby's breath filler
      {
        let placed = 0;
        let attempts = 0;
        while (placed < 36 && attempts < 1200) {
          attempts++;
          const a = rand() * Math.PI * 2;
          const rr = Math.sqrt(rand());
          const fx = rr * 2.9 * Math.cos(a);
          const fy = 1.4 + rr * 2.6 * Math.sin(a);
          const fz = lerp(-0.6, 0.3, rand());

          let tooClose = false;
          for (let i = 0; i < roseDefs.length; i++) {
            const dDef = roseDefs[i];
            if (Math.hypot(fx - dDef.x, fy - dDef.y, fz - dDef.z) < 0.75 * dDef.rad) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) continue;
          const baseDelay = 0.42 + rand() * 0.32;
          for (let c = 0; c < 3; c++) {
            const ca = (c / 3) * Math.PI * 2 + rand() * 0.5;
            const cr = c === 0 ? 0 : 0.11 + rand() * 0.08;
            addStaticParticle(
              fx + Math.cos(ca) * cr,
              fy + Math.sin(ca) * cr,
              fz + (rand() - 0.5) * 0.08,
              WHITE_COLORS[c % 2 === 0 ? 0 : 1],
              baseDelay + c * 0.015,
              0.56,
              4
            );
          }
          placed++;
        }
      }

      // Ribbon bow in front of cone
      {
        const coneCz = -0.25;
        for (let row = -1; row <= 1; row++) {
          const y = tie.y + row * 0.17;
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2;
            addStaticParticle(tie.x + Math.cos(a) * 0.60, y, coneCz + Math.sin(a) * 0.60, RIBBON_COLORS[Math.abs(row) % 2], 0.12, 0.80, 2);
          }
        }
        for (const side of [-1, 1]) {
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2;
            const rx = side * (0.52 + Math.cos(a) * 0.42);
            const ry = tie.y + 0.06 + Math.sin(a) * 0.28 * (0.65 + 0.35 * Math.cos(a));
            const rz = tie.z + 0.75 + Math.sin(a) * 0.08;
            addStaticParticle(rx, ry, rz, RIBBON_COLORS[i % 2], 0.16, 0.82, 2);
          }
          for (let i = 0; i < 11; i++) {
            const u = i / 10;
            const px = side * (0.18 + u * 0.72 + Math.sin(u * Math.PI * 1.4) * 0.12);
            const py = tie.y - 0.15 - u * 1.55;
            const pz = tie.z + 0.75 + Math.sin(u * Math.PI) * 0.14;
            addStaticParticle(px, py, pz, RIBBON_COLORS[i % 2], 0.10, 0.82, 2);
          }
        }
      }
    } else if (shapeType === 'heart') {
      centerRosePos = { x: 0, y: 0.2, z: 0.85 };
      roses.push({ bloomStart: 1.0, bloomEnd: 5.2, bloom: 0 });
      roses.push({ bloomStart: 1.5, bloomEnd: 5.5, bloom: 0 });

      const rings = 14;
      for (let r = 0; r < rings; r++) {
        const s = (r + 0.5) / rings;
        const steps = Math.max(10, Math.round(14 + s * 66));
        const zDepth = 1.45 * Math.pow(Math.max(0, 1 - s * s), 0.62);
        const sides = zDepth > 0.18 ? [-1, 1] : [0];
        for (const side of sides) {
          for (let i = 0; i < steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            const hx = 16 * Math.pow(Math.sin(a), 3) * 0.215 * s;
            const hy = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.225 * s + 0.45;
            const hz = side * zDepth;

            const isRim = s > 0.90;
            const col = isRim
              ? (i % 3 === 0 ? GOLD_COLORS[0] : ROSE_COLORS[0])
              : ROSE_COLORS[clamp(Math.floor((1 - s) * 4.5), 0, 4)];
            const sc = 0.68 + s * 0.34;
            const d = 0.12 + s * 0.55 + (rand() - 0.5) * 0.06;
            addMorphParticle(0, hx * 0.32, hy * 0.32 + 0.2, hz * 0.32, hx, hy, hz, col, clamp(d, 0.05, 0.85), sc, 1);
          }
        }
      }
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(a), 3) * 0.25;
        const hy = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.26 + 0.45;
        const hz = Math.sin(a * 3) * 0.45;
        const col = i % 2 === 0 ? GOLD_COLORS[2] : WHITE_COLORS[1];
        addMorphParticle(1, hx * 0.6, hy * 0.6, hz, hx, hy, hz, col, 0.5 + (i / 64) * 0.3, 0.62, 4);
      }
    } else if (shapeType === 'butterfly') {
      centerRosePos = { x: 0, y: 0.25, z: 0.55 };
      roses.push({ bloomStart: 0.9, bloomEnd: 5.4, bloom: 0 });
      roses.push({ bloomStart: 1.4, bloomEnd: 5.5, bloom: 0 });

      for (let i = 0; i < 24; i++) {
        const u = i / 23;
        const py = lerp(-2.1, 2.2, u);
        const pz = 0.22 + Math.sin(u * Math.PI) * 0.22;
        addStaticParticle(0, py, pz, GOLD_COLORS[i % 2], 0.1 + u * 0.25, 0.78 + Math.sin(u * Math.PI) * 0.15, 2);
      }
      for (const side of [-1, 1]) {
        for (let i = 0; i < 12; i++) {
          const u = i / 11;
          const px = side * (0.12 + u * 0.95);
          const py = 2.2 + u * 1.45 - u * u * 0.25;
          const pz = 0.25 + u * 0.45;
          addStaticParticle(px, py, pz, GOLD_COLORS[2], 0.35 + u * 0.2, 0.58, 2);
        }
      }

      const wingSamples = 95;
      const radialLayers = 9;
      for (const side of [-1, 1]) {
        for (let rl = 1; rl <= radialLayers; rl++) {
          const rf = rl / radialLayers;
          const nAng = Math.round(20 + rf * wingSamples);
          for (let i = 0; i < nAng; i++) {
            const t = (i / nAng) * Math.PI;
            const sinT = Math.sin(t);
            const rRaw = Math.exp(Math.cos(t)) - 2 * Math.cos(4 * t) - Math.pow(Math.sin(t / 12), 5);
            if (rRaw < 0.14) continue;
            const r = rRaw * 0.92 * rf;
            const flatX = Math.abs(r * sinT) + 0.18;
            const flatY = r * Math.cos(t) * 1.08 + 0.15;

            const ang0 = 1.18;
            const ang1 = 0.28 + Math.sin(rf * Math.PI) * 0.10;
            const cx0 = side * flatX * Math.cos(ang0);
            const cz0 = -flatX * Math.sin(ang0) + 0.2;
            const ox1 = side * flatX * Math.cos(ang1);
            const oz1 = -flatX * Math.sin(ang1) + 0.2 + Math.sin(flatY * 0.7) * 0.15;

            let col;
            if (rf > 0.90) col = i % 2 === 0 ? GOLD_COLORS[0] : ROSE_COLORS[0];
            else if (rf > 0.62) col = ROSE_COLORS[Math.min(2, Math.floor((1 - rf) * 6))];
            else col = ROSE_COLORS[Math.min(4, 2 + Math.floor((1 - rf) * 3))];

            const sc = 0.64 + rf * 0.34;
            const d = 0.15 + rf * 0.55;
            addMorphParticle(0, cx0, flatY, cz0, ox1, flatY, oz1, col, d, sc, 1);
          }
        }
      }
    } else if (shapeType === 'star') {
      centerRosePos = { x: 0, y: 0.3, z: 0.7 };
      roses.push({ bloomStart: 0.9, bloomEnd: 5.2, bloom: 0 });
      roses.push({ bloomStart: 1.4, bloomEnd: 5.5, bloom: 0 });

      const verts = [];
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * 0.5 + (i / 10) * Math.PI * 2;
        const rad = i % 2 === 0 ? 3.55 : 1.55;
        verts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad + 0.3, z: 0 });
      }

      for (const side of [-1, 1]) {
        const apex = { x: 0, y: 0.3, z: side * 1.35 };
        for (let f = 0; f < 10; f++) {
          const v1 = verts[f];
          const v2 = verts[(f + 1) % 10];
          const rows = 9;
          for (let ri = 1; ri <= rows; ri++) {
            const u = ri / rows;
            const cols = Math.max(2, Math.round(u * 7));
            for (let ci = 0; ci < cols; ci++) {
              const v = cols === 1 ? 0.5 : ci / (cols - 1);
              const ex = lerp(v1.x, v2.x, v);
              const ey = lerp(v1.y, v2.y, v);
              const px = lerp(apex.x, ex, u);
              const py = lerp(apex.y, ey, u);
              const pz = lerp(apex.z, 0, u);

              const isEdge = u > 0.88 || ci === 0 || ci === cols - 1;
              const col = isEdge
                ? GOLD_COLORS[u > 0.88 ? 2 : 0]
                : (u < 0.35 ? GOLD_COLORS[1] : ROSE_COLORS[clamp(Math.floor(u * 3.5), 0, 3)]);
              const sc = 0.65 + u * 0.35;
              const d = 0.10 + u * 0.55;
              addMorphParticle(0, px * 0.28, (py - 0.3) * 0.28 + 0.3, pz * 0.28, px, py, pz, col, d, sc, 1);
            }
          }
        }
      }

      for (let i = 0; i < 84; i++) {
        const a = (i / 84) * Math.PI * 2;
        const rx = Math.cos(a) * 3.75;
        const ry = Math.sin(a) * 1.45 + 0.3;
        const rz = Math.sin(a) * 2.1;
        const col = i % 3 === 0 ? WHITE_COLORS[0] : (i % 3 === 1 ? GOLD_COLORS[0] : RIBBON_COLORS[0]);
        addMorphParticle(1, rx * 0.5, ry, rz * 0.5, rx, ry, rz, col, 0.45 + (i / 84) * 0.35, 0.68, 4);
      }
    } else if (shapeType === 'infinity') {
      centerRosePos = { x: 0, y: 0.25, z: 0.5 };
      roses.push({ bloomStart: 0.9, bloomEnd: 5.3, bloom: 0 });
      roses.push({ bloomStart: 1.4, bloomEnd: 5.5, bloom: 0 });

      const loopSteps = 130;
      const tubeStrands = 12;
      for (let i = 0; i < loopSteps; i++) {
        const t = (i / loopSteps) * Math.PI * 2;
        const denom = 1 + Math.sin(t) * Math.sin(t);
        const cx = (3.45 * Math.cos(t)) / denom;
        const cy = (3.45 * Math.sin(t) * Math.cos(t) * 1.55) / denom + 0.25;
        const cz = 0.82 * Math.sin(t);

        const t2 = t + 0.02;
        const d2 = 1 + Math.sin(t2) * Math.sin(t2);
        const tx = (3.45 * Math.cos(t2)) / d2 - cx;
        const ty = (3.45 * Math.sin(t2) * Math.cos(t2) * 1.55) / d2 + 0.25 - cy;
        const tz = 0.82 * Math.sin(t2) - cz;
        const basis = makeBasis(tx, ty, tz);

        const tubeR = 0.58 + 0.14 * Math.cos(t * 2);
        for (let s = 0; s < tubeStrands; s++) {
          const sa = (s / tubeStrands) * Math.PI * 2 + t * 2;
          const lx = Math.cos(sa) * tubeR;
          const lz = Math.sin(sa) * tubeR;
          const px = cx + basis.right[0] * lx + basis.fwd[0] * lz;
          const py = cy + basis.right[1] * lx + basis.fwd[1] * lz;
          const pz = cz + basis.right[2] * lx + basis.fwd[2] * lz;

          const col = s % 4 === 0
            ? GOLD_COLORS[0]
            : ROSE_COLORS[Math.abs(Math.floor(Math.sin(t + s * 0.5) * 2.4 + 2)) % 5];
          const delay = 0.10 + (i / loopSteps) * 0.55;
          addMorphParticle(0, px * 0.25, (py - 0.25) * 0.25 + 0.25, pz * 0.25, px, py, pz, col, delay, 0.78, 1);
        }
      }
      for (let i = 0; i < 90; i++) {
        const a = rand() * Math.PI * 2;
        const rad = 2.0 + rand() * 2.2;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad * 0.75 + 0.25;
        const pz = (rand() - 0.5) * 2.4;
        addMorphParticle(1, 0, 0.25, 0, px, py, pz, i % 2 === 0 ? WHITE_COLORS[1] : GOLD_COLORS[2], 0.4 + rand() * 0.4, 0.56, 4);
      }
    } else if (shapeType === 'crown') {
      centerRosePos = { x: 0, y: 0.3, z: 1.0 };
      roses.push({ bloomStart: 0.9, bloomEnd: 5.2, bloom: 0 });
      roses.push({ bloomStart: 1.5, bloomEnd: 5.5, bloom: 0 });

      const rows = 20;
      for (let r = 0; r < rows; r++) {
        const h = r / (rows - 1);
        const rad = lerp(2.35, 3.05, Math.pow(h, 1.1));
        const steps = Math.round(36 + h * 40);
        for (let i = 0; i < steps; i++) {
          const theta = (i / steps) * Math.PI * 2;
          const peakWave = 0.5 + 0.5 * Math.cos(5 * (theta - Math.PI * 0.5));
          const frontBoost = 0.5 + 0.5 * Math.sin(theta);
          const maxH = 0.45 + Math.pow(peakWave, 1.65) * (1.85 + frontBoost * 0.75);
          if (h > maxH / 3.05) continue;

          const py = lerp(-1.55, 2.35, h);
          const px = Math.cos(theta) * rad;
          const pz = Math.sin(theta) * rad;

          const isBand = r <= 4;
          const isRim = h > maxH / 3.05 - 0.08;
          let col;
          if (isRim) col = GOLD_COLORS[2];
          else if (isBand && i % 4 === 0) col = ROSE_COLORS[1];
          else col = GOLD_COLORS[r % 2 === 0 ? 0 : 1];

          const d = 0.08 + h * 0.52;
          addMorphParticle(0, px * 0.85, -1.55, pz * 0.85, px, py, pz, col, d, isBand ? 0.82 : 0.78, 1);
        }
      }

      for (let p = 0; p < 5; p++) {
        const theta = Math.PI * 0.5 + (p / 5) * Math.PI * 2;
        const frontBoost = 0.5 + 0.5 * Math.sin(theta);
        const peakY = -1.55 + ((0.45 + 1.85 + frontBoost * 0.75) / 3.05) * 3.9 + 0.25;
        const rad = 3.05;
        const jx = Math.cos(theta) * rad;
        const jz = Math.sin(theta) * rad;
        for (let k = 0; k < 22; k++) {
          const a = k * GOLDEN_ANGLE;
          const f = Math.sqrt(k / 22);
          const rr = 0.34 * f;
          const ox = jx + Math.cos(a) * rr;
          const oy = peakY + Math.sin(a) * rr;
          const oz = jz + (1 - f) * 0.22;
          const col = k < 7 ? WHITE_COLORS[0] : ROSE_COLORS[k % 3];
          addMorphParticle(1, jx * 0.8, -1.2, jz * 0.8, ox, oy, oz, col, 0.55 + f * 0.2, 0.66, 2);
        }
      }

      for (let r = 0; r < 8; r++) {
        const u = (r + 0.5) / 8;
        const rad = Math.sin(u * Math.PI * 0.5) * 2.15;
        const py = -0.7 + Math.cos(u * Math.PI * 0.5) * 1.95;
        const steps = Math.max(8, Math.round(rad * 14));
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          const px = Math.cos(a) * rad;
          const pz = Math.sin(a) * rad;
          addMorphParticle(0, px * 0.5, -1.2, pz * 0.5, px, py, pz, ROSE_COLORS[2 + (r % 3)], 0.25 + u * 0.3, 0.74, 3);
        }
      }
    } else if (shapeType === 'dome') {
      const sphereR = 2.15;
      const domeDefs = [
        {
          x: 0, y: 0.25, z: sphereR,
          nx: 0, ny: 0.05, nz: 1.0,
          rad: 1.28, layers: 5, petals: [4, 5, 6, 7, 8],
          uSteps: 7, vSteps: [3, 3, 4, 4, 5],
          coreCount: 26,
          bloomStart: 1.7, bloomEnd: 5.5,
          isCenter: true, scaleHint: 0.96
        }
      ];
      centerRosePos = { x: 0, y: 0.25, z: sphereR };

      const totalOthers = 12;
      for (let i = 0; i < totalOthers; i++) {
        const yNorm = 1 - ((i + 0.5) / totalOthers) * 2;
        const ringR = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
        const theta = i * GOLDEN_ANGLE + 1.1;
        let nx = Math.cos(theta) * ringR;
        let ny = yNorm;
        let nz = Math.sin(theta) * ringR;
        if (nz > 0.85 && Math.abs(nx) < 0.4 && Math.abs(ny) < 0.4) {
          nz = -nz;
        }
        domeDefs.push({
          x: nx * sphereR,
          y: 0.25 + ny * sphereR,
          z: nz * sphereR,
          nx, ny, nz,
          rad: 0.98, layers: 4, petals: [3, 4, 5, 6],
          uSteps: 4, vSteps: [2, 2, 3, 3],
          coreCount: 14,
          bloomStart: 0.85 + (i % 4) * 0.2,
          bloomEnd: 4.2 + (i % 4) * 0.3,
          isCenter: false, scaleHint: 0.86
        });
      }

      domeDefs.forEach((def, rIdx) => {
        buildRoseFromDef(def, rIdx, def.isCenter ? 0.52 : 0.22 + rIdx * 0.025);
      });

      for (let i = 0; i < 160; i++) {
        const yNorm = 1 - ((i + 0.5) / 160) * 2;
        const rr = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
        const th = i * GOLDEN_ANGLE * 2.1;
        const rad = sphereR * (i % 3 === 0 ? 1.08 : 0.92);
        const px = Math.cos(th) * rr * rad;
        const py = 0.25 + yNorm * rad;
        const pz = Math.sin(th) * rr * rad;
        const col = i % 3 === 0 ? WHITE_COLORS[i % 2] : GREEN_COLORS[i % 4];
        addStaticParticle(px, py, pz, col, 0.2 + (i / 160) * 0.35, i % 3 === 0 ? 0.56 : 0.72, 4);
      }
    }

    return { roses, particles, centerRosePos, baseScreenCy, baseLookY };
  }

  App.shapes3d = { buildOuterShape };
})();
