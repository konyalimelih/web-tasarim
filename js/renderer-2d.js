(() => {
  'use strict';

  const App = (window.SudeApp = window.SudeApp || {});
  const { W, H } = App.CFG;
  const {
    clamp,
    lerp,
    smoothstep,
    easeInOutCubic,
    easeOutCubic,
    easeOutBack,
    bucketSortFarToNear
  } = App.util;

  let d2DepthArr = new Float32Array(0);
  let d2OrderArr = new Uint32Array(0);
  let d2SxArr = new Float32Array(0);
  let d2SyArr = new Float32Array(0);
  let d2SzArr = new Float32Array(0);
  let d2AlArr = new Float32Array(0);
  let d2IdxArr = new Uint32Array(0);

  function ensureBuffers(count) {
    if (d2DepthArr.length !== count) {
      d2DepthArr = new Float32Array(count);
      d2OrderArr = new Uint32Array(count);
      d2SxArr = new Float32Array(count);
      d2SyArr = new Float32Array(count);
      d2SzArr = new Float32Array(count);
      d2AlArr = new Float32Array(count);
      d2IdxArr = new Uint32Array(count);
    }
  }

  function renderStars(ctx, stars, t, alphaMult) {
    if (alphaMult <= 0.01) return;
    const starSprites = App.atlas.starSprites;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
      ctx.globalAlpha = twinkle * 0.65 * alphaMult;
      const d = s.r * 3.8;
      ctx.drawImage(starSprites[s.spriteIdx], s.x - d * 0.5, s.y - d * 0.5, d, d);
    }
    ctx.globalAlpha = 1;
  }

  function renderBouquetGlow(ctx, t, lookBlend) {
    const glowAlpha = clamp(easeOutCubic(t / 1.4), 0, 1) * (1 - clamp((t - 9.8) / 0.6, 0, 1));
    if (glowAlpha > 0.01) {
      ctx.globalAlpha = glowAlpha;
      const cy = lerp(610, 960, lookBlend);
      ctx.drawImage(App.atlas.bouquetGlowCanvas, W / 2 - 760, cy - 760, 1520, 1520);
      ctx.globalAlpha = 1;
    }
  }

  function renderBouquet2D(ctx, t, cam, scene) {
    const { particles, roses } = scene;
    const { cyaw, syaw, cp, sp, bob, camZ, screenCy, focal, lookX, lookY, lookZ } = cam;
    const atlasCanvas = App.atlas.canvas;
    const wordAspect = App.atlas.getWordAspect();
    const worldGlyphH = 0.098;
    let count = 0;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.glyph) continue;

      let tx, ty, tz;
      if (p.roseIdx >= 0) {
        const b = roses[p.roseIdx].bloom;
        tx = p.cx + (p.ox - p.cx) * b;
        ty = p.cy + (p.oy - p.cy) * b;
        tz = p.cz + (p.oz - p.cz) * b;
      } else {
        tx = p.tx;
        ty = p.ty;
        tz = p.tz;
      }

      const ft = t - p.delay;
      if (ft <= 0) continue;

      let wx, wy, wz, introAlpha;
      if (ft < 1.0) {
        const e = easeInOutCubic(ft);
        wx = p.sx + (tx - p.sx) * e;
        wy = p.sy + (ty - p.sy) * e;
        wz = p.sz + (tz - p.sz) * e;
        introAlpha = clamp(ft * 2.2, 0, 1);
      } else {
        wx = tx;
        wy = ty;
        wz = tz;
        introAlpha = 1;
      }

      const x1 = wx * cyaw + wz * syaw;
      const z1 = -wx * syaw + wz * cyaw;
      const y2 = wy * cp - z1 * sp + bob;
      const z2 = wy * sp + z1 * cp;

      const rx = x1 - lookX;
      const ry = y2 - lookY;
      const rz = z2 - lookZ;

      const depth = camZ - rz;
      if (depth < 0.15) continue;

      const invD = focal / depth;
      const sizeH = worldGlyphH * p.scale * invD;
      if (sizeH < 1.0 || sizeH > 360) continue;

      const sizeW = sizeH * wordAspect;
      const sx = W * 0.5 + rx * invD;
      const sy = screenCy - ry * invD;
      if (sx + sizeW * 0.5 < 0 || sx - sizeW * 0.5 > W || sy + sizeH * 0.5 < 0 || sy - sizeH * 0.5 > H) continue;

      const fog = clamp(1.22 - depth / 30, 0.25, 1);
      const nearFade = 1 - smoothstep(210, 360, sizeH);
      if (nearFade < 0.01) continue;
      const alpha = introAlpha * fog * nearFade;
      if (alpha < 0.02) continue;

      d2DepthArr[count] = depth;
      d2SxArr[count] = sx;
      d2SyArr[count] = sy;
      d2SzArr[count] = sizeH;
      d2AlArr[count] = alpha;
      d2IdxArr[count] = i;
      count++;
    }

    bucketSortFarToNear(count, d2DepthArr, d2OrderArr);

    let lastAlpha = -1;
    for (let k = 0; k < count; k++) {
      const i = d2OrderArr[k];
      const q = Math.round(d2AlArr[i] * 50) / 50;
      if (q !== lastAlpha) {
        ctx.globalAlpha = q;
        lastAlpha = q;
      }
      const g = particles[d2IdxArr[i]].glyph;
      const sh = d2SzArr[i];
      const sw = sh * wordAspect;
      ctx.drawImage(atlasCanvas, g.sx, g.sy, g.sw, g.sh, d2SxArr[i] - sw * 0.5, d2SyArr[i] - sh * 0.5, sw, sh);
    }
    ctx.globalAlpha = 1;
  }

  function renderTransitionOverlay(ctx, t) {
    if (t < 9.5 || t > 10.62) return;
    const redCanvas = App.atlas.transitionRedCanvas;
    if (t <= 10.3) {
      const k = easeInOutCubic((t - 9.55) / 0.75);
      ctx.globalAlpha = clamp(k * 1.1, 0, 1);
      ctx.drawImage(redCanvas, 0, 0);
      ctx.globalAlpha = 1;
    } else {
      const k = easeInOutCubic((t - 10.3) / 0.3);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = clamp(1 - k, 0, 1);
      ctx.drawImage(redCanvas, 0, 0);
      ctx.globalAlpha = 1;
    }
  }

  function computeButterflyFlight(t) {
    const flyU = Math.pow(clamp((t - 17.15) / 2.75, 0, 1), 1.42);
    const x = W * 0.5 + Math.sin(flyU * Math.PI * 1.35) * 235 + flyU * flyU * 430;
    const y = H * 0.5 - flyU * 1380;
    const scale = lerp(1.0, 0.20, flyU);
    const rot = (Math.cos(flyU * Math.PI * 1.35) * 0.20 + flyU * 0.34) * smoothstep(0.0, 0.14, flyU);
    return { x, y, scale, rot, flyU };
  }

  function renderInnerScene(ctx, t, scene, frameType) {
    const {
      stars,
      innerRoses,
      innerOutlinePoints,
      innerTextOffsetY,
      floatingPetals,
      sparkles,
      bfTrailSeeds
    } = scene;
    const {
      canvas: atlasCanvas,
      innerBgCanvas,
      sparkleSprite,
      msg1Sprite,
      msg2Sprite,
      nameSprite
    } = App.atlas;
    const { bfLeftWingCanvas, bfRightWingCanvas, bfBodyCanvas } = App.frames2d;
    const wordAspect = App.atlas.getWordAspect();

    const enterFade = easeOutCubic((t - 10.55) / 0.35);
    const isButterflyFinale = frameType === 'butterfly' && t > 15.0;

    if (enterFade > 0.01) {
      ctx.globalAlpha = enterFade;
      ctx.drawImage(innerBgCanvas, 0, 0);
      ctx.globalAlpha = 1;
    }

    renderStars(ctx, stars, t, 0.75 * enterFade);

    const localT = Math.max(0, t - 10.6);
    for (let i = 0; i < floatingPetals.length; i++) {
      const fp = floatingPetals[i];
      const g = fp.glyph;
      if (!g) continue;
      const py = ((fp.y0 - localT * fp.speed) % (H + 220) + (H + 220)) % (H + 220) - 110;
      const px = fp.x + Math.sin(t * fp.swayFreq + fp.phase) * fp.swayAmp;
      const ang = fp.rot + localT * fp.rotSpeed;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      ctx.globalAlpha = fp.alpha * enterFade;
      ctx.setTransform(c, s, -s, c, px, py);
      const fh = fp.size;
      const fw = fh * wordAspect;
      ctx.drawImage(atlasCanvas, g.sx, g.sy, g.sw, g.sh, -fw * 0.5, -fh * 0.5, fw, fh);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;

    const zK = easeInOutCubic((t - 10.6) / 1.4);
    const sceneScale = lerp(1.25, 1.0, zK);

    const textFadeOut = isButterflyFinale ? (1 - easeInOutCubic((t - 15.0) / 0.85)) : 1.0;
    const morphK = isButterflyFinale ? easeInOutCubic((t - 15.0) / 2.0) : 0.0;
    const wingMembraneAlpha = isButterflyFinale ? easeInOutCubic((t - 15.45) / 1.45) : 0.0;
    const bodyAlpha = isButterflyFinale ? easeInOutCubic((t - 15.35) / 1.25) : 0.0;
    const flapAmp = isButterflyFinale ? smoothstep(16.65, 17.25, t) : 0.0;
    const flapPhase = isButterflyFinale ? Math.max(0, t - 16.65) * 10.8 : 0.0;
    const wingScaleX = lerp(1.0, 0.24 + 0.76 * (0.5 + 0.5 * Math.cos(flapPhase)), flapAmp);
    const wingLiftY = -Math.sin(flapPhase) * 18 * flapAmp;
    const bfExitAlpha = isButterflyFinale ? (1 - smoothstep(19.6, 20.0, t)) : 1.0;
    const bfFlight = isButterflyFinale ? computeButterflyFlight(t) : { x: W * 0.5, y: H * 0.5, scale: 1, rot: 0, flyU: 0 };

    if (isButterflyFinale && t > 17.12) {
      for (let i = 0; i < bfTrailSeeds.length; i++) {
        const ts = bfTrailSeeds[i];
        const tEmit = t - ts.age;
        if (tEmit <= 17.12 || tEmit > 19.75) continue;
        const life = clamp(ts.age / 2.15, 0, 1);
        const alpha = (1 - life) * (1 - life) * (0.55 + 0.45 * Math.sin(t * 7 + ts.phase));
        if (alpha < 0.02) continue;

        const emitPos = computeButterflyFlight(tEmit);
        const px = emitPos.x + ts.offX * emitPos.scale + ts.driftX * life;
        const py = emitPos.y + ts.offY * emitPos.scale + ts.driftY * life;

        if (ts.isWord && ts.glyph) {
          const g = ts.glyph;
          const fh = ts.size * lerp(1.0, 0.55, life) * lerp(0.85, 0.45, emitPos.flyU);
          const fw = fh * wordAspect;
          ctx.save();
          ctx.globalAlpha = alpha * 0.85;
          ctx.translate(px, py);
          ctx.rotate(ts.rot + life * 0.6);
          ctx.drawImage(atlasCanvas, g.sx, g.sy, g.sw, g.sh, -fw * 0.5, -fh * 0.5, fw, fh);
          ctx.restore();
        } else {
          const d = ts.size * 2.2 * (1 - life * 0.5) * lerp(1.0, 0.55, emitPos.flyU);
          ctx.globalAlpha = alpha;
          ctx.drawImage(sparkleSprite, px - d * 0.5, py - d * 0.5, d, d);
        }
      }
      ctx.globalAlpha = 1;
    }

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(sceneScale, sceneScale);
    ctx.translate(-W / 2, -H / 2);

    const borderFade = easeOutCubic((t - 11.4) / 0.9) * textFadeOut;
    if (borderFade > 0.01 && innerOutlinePoints.length > 2) {
      ctx.strokeStyle = `rgba(255, 209, 102, ${(0.26 * borderFade).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(innerOutlinePoints[0].x, innerOutlinePoints[0].y);
      for (let i = 1; i < innerOutlinePoints.length; i++) {
        ctx.lineTo(innerOutlinePoints[i].x, innerOutlinePoints[i].y);
      }
      ctx.closePath();
      ctx.stroke();
    }

    if (bfExitAlpha > 0.01) {
      ctx.save();
      ctx.translate(bfFlight.x, bfFlight.y + wingLiftY);
      ctx.rotate(bfFlight.rot);
      ctx.scale(bfFlight.scale, bfFlight.scale);

      if (wingMembraneAlpha > 0.01) {
        const wa = wingMembraneAlpha * bfExitAlpha;
        ctx.save();
        ctx.globalAlpha = wa;
        ctx.scale(wingScaleX, 1);
        ctx.drawImage(bfLeftWingCanvas, -500, -350);
        ctx.drawImage(bfRightWingCanvas, -20, -350);
        ctx.restore();
      }

      ctx.globalAlpha = bfExitAlpha;
      for (let i = 0; i < innerRoses.length; i++) {
        const ir = innerRoses[i];
        const pt = (t - ir.popStart) / 0.45;
        if (pt <= 0) continue;
        const popSc = easeOutBack(clamp(pt, 0, 1));
        const rot = ir.rotOffset + (t - 10.6) * ir.rotSpeed * (1 - morphK * 0.55);

        const lxBase = lerp(ir.x - W * 0.5, ir.bfX, morphK);
        const lyBase = lerp(ir.y - H * 0.5, ir.bfY, morphK);
        const lx = lxBase * wingScaleX;
        const roseSc = popSc * lerp(1.0, ir.bfScale, morphK);

        ctx.save();
        ctx.translate(lx, lyBase);
        ctx.scale(lerp(1.0, Math.max(0.35, wingScaleX), morphK), 1.0);
        ctx.rotate(rot);
        ctx.scale(roseSc, roseSc);
        ctx.drawImage(ir.sprite, -120, -120);
        ctx.restore();
      }

      if (bodyAlpha > 0.01) {
        ctx.globalAlpha = bodyAlpha * bfExitAlpha;
        ctx.drawImage(bfBodyCanvas, -130, -350);
      }

      ctx.globalAlpha = 1;
      ctx.restore();
    }

    if (textFadeOut > 0.01) {
      const fadeDriftY = -28 * (1 - textFadeOut);
      const gap1 = 36;
      const gap2 = 54;
      const nameH = 74;
      const h1 = msg1Sprite.blockH;
      const h2 = msg2Sprite.blockH;
      const totalStackH = h1 + gap1 + h2 + gap2 + nameH;
      const stackTop = H / 2 + innerTextOffsetY - totalStackH / 2 + fadeDriftY;

      const msg1CenterY = stackTop + h1 / 2;
      const msg2CenterY = stackTop + h1 + gap1 + h2 / 2;
      const nameCenterY = stackTop + h1 + gap1 + h2 + gap2 + nameH / 2;

      const msg1K = easeOutCubic((t - 11.6) / 1.0) * textFadeOut;
      if (msg1K > 0.01) {
        const slideY = (1 - easeOutCubic((t - 11.6) / 1.0)) * 40;
        ctx.globalAlpha = msg1K;
        ctx.drawImage(msg1Sprite.canvas, W / 2 - msg1Sprite.w / 2, msg1CenterY + slideY - msg1Sprite.h / 2);
      }

      if (t >= 12.6 && t <= 13.6) {
        const spK = clamp((t - 12.6) / 1.0, 0, 1);
        const spDist = easeOutCubic(spK);
        const spAlpha = spK < 0.25 ? spK / 0.25 : 1 - (spK - 0.25) / 0.75;
        ctx.globalAlpha = clamp(spAlpha * 0.9, 0, 1);
        for (let i = 0; i < sparkles.length; i++) {
          const sp = sparkles[i];
          const px = W / 2 + Math.cos(sp.ang) * sp.dist * spDist;
          const py = msg2CenterY + Math.sin(sp.ang) * sp.dist * sp.yScale * spDist;
          const d = sp.r * 5.2 * (1 - spK * 0.45);
          ctx.drawImage(sparkleSprite, px - d * 0.5, py - d * 0.5, d, d);
        }
      }

      const msg2K = easeOutCubic((t - 12.6) / 0.9) * textFadeOut;
      if (msg2K > 0.01) {
        const slideY = (1 - easeOutCubic((t - 12.6) / 0.9)) * 34;
        ctx.globalAlpha = msg2K;
        ctx.drawImage(msg2Sprite.canvas, W / 2 - msg2Sprite.w / 2, msg2CenterY + slideY - msg2Sprite.h / 2);
      }

      const nameK = easeOutCubic((t - 13.4) / 0.8) * textFadeOut;
      if (nameK > 0.01) {
        const slideY = (1 - easeOutCubic((t - 13.4) / 0.8)) * 20;
        ctx.globalAlpha = nameK;
        ctx.drawImage(nameSprite.canvas, W / 2 - nameSprite.w / 2, nameCenterY + slideY - nameSprite.h / 2);
      }
    }

    ctx.globalAlpha = 1;
    ctx.restore();
  }

  App.renderer2d = {
    ensureBuffers,
    renderStars,
    renderBouquetGlow,
    renderBouquet2D,
    renderTransitionOverlay,
    renderInnerScene
  };
})();
