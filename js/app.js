(() => {
  'use strict';

  const App = (window.SudeApp = window.SudeApp || {});
  const { W, H, DEFAULT_NAME, DEFAULT_MSG, DEFAULT_MSG2, VALID_SHAPES, VALID_FRAMES } = App.CFG;
  const { clamp, lerp, easeInOutCubic, mulberry32 } = App.util;

  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d', { alpha: false });
  const nameInput = document.getElementById('name');
  const msgInput = document.getElementById('msg');
  const msg2Input = document.getElementById('msg2');
  const shapeSelect = document.getElementById('shape');
  const frameSelect = document.getElementById('frame');
  const modeSelect = document.getElementById('mode');
  const replayBtn = document.getElementById('replay');
  const recBtn = document.getElementById('rec');
  const statusEl = document.getElementById('status');

  const params = new URLSearchParams(window.location.search);
  const frozenTimeParam = params.has('t') ? parseFloat(params.get('t')) : NaN;
  const isFrozen = Number.isFinite(frozenTimeParam);
  const showFps = params.has('fps');
  const modeParam = (params.get('mode') || '').toLowerCase();
  let renderMode = modeParam === '2d' ? '2d' : 'webgl';
  modeSelect.value = renderMode;

  const shapeParam = (params.get('shape') || '').toLowerCase();
  const frameParam = (params.get('frame') || '').toLowerCase();
  if (VALID_SHAPES.includes(shapeParam)) shapeSelect.value = shapeParam;
  if (VALID_FRAMES.includes(frameParam)) frameSelect.value = frameParam;

  const bloomUniformArr = new Float32Array(16);

  let scene = {
    roses: [],
    particles: [],
    centerRosePos: { x: 0, y: 1.15, z: 0.70 },
    baseScreenCy: 700,
    baseLookY: -0.2,
    stars: [],
    innerRoses: [],
    innerOutlinePoints: [],
    innerTextOffsetY: 0,
    floatingPetals: [],
    sparkles: [],
    bfTrailSeeds: []
  };

  let startTime = performance.now();
  let fpsValue = 0;
  let fpsFrameCount = 0;
  let fpsLastCheck = performance.now();

  function getDuration() {
    return frameSelect.value === 'butterfly' ? 20.0 : 15.0;
  }

  function updateRecButtonLabel() {
    recBtn.textContent = `Videoyu İndir (${Math.round(getDuration())} sn)`;
  }

  function getActiveName() {
    const v = nameInput.value.trim();
    return v.length > 0 ? v : DEFAULT_NAME;
  }

  function getActiveMsg() {
    const v = msgInput.value.trim();
    return v.length > 0 ? v : DEFAULT_MSG;
  }

  function getActiveMsg2() {
    const v = msg2Input.value.trim();
    return v.length > 0 ? v : DEFAULT_MSG2;
  }

  function setControlsDisabled(disabled) {
    nameInput.disabled = disabled;
    msgInput.disabled = disabled;
    msg2Input.disabled = disabled;
    shapeSelect.disabled = disabled;
    frameSelect.disabled = disabled;
    modeSelect.disabled = disabled;
    replayBtn.disabled = disabled;
    recBtn.disabled = disabled;
  }

  function forceFallbackTo2D(showMsg) {
    renderMode = '2d';
    modeSelect.value = '2d';
    const opt = modeSelect.querySelector('option[value="webgl"]');
    if (opt) opt.disabled = true;
    if (showMsg) {
      statusEl.textContent = 'WebGL desteklenmiyor, Canvas 2D kullanılıyor';
    }
  }

  function buildScene(name, msg, msg2) {
    const rand = mulberry32(20261229);
    const shapeType = shapeSelect.value || 'bouquet';
    const frameType = frameSelect.value || 'rect';

    App.atlas.buildWordAtlas(name);

    const frameGeom = App.frames2d.buildInnerFrameGeometry(frameType);
    App.atlas.buildTextSprites(ctx, name, msg, msg2, frameGeom.maxTextW, frameGeom.maxStackH);

    const outer = App.shapes3d.buildOuterShape(shapeType, rand);
    const inner = App.frames2d.buildInnerAssets(frameType, frameGeom, rand);

    scene = {
      roses: outer.roses,
      particles: outer.particles,
      centerRosePos: outer.centerRosePos,
      baseScreenCy: outer.baseScreenCy,
      baseLookY: outer.baseLookY,
      stars: inner.stars,
      innerRoses: inner.innerRoses,
      innerOutlinePoints: frameGeom.outlinePoints,
      innerTextOffsetY: frameGeom.textOffsetY,
      floatingPetals: inner.floatingPetals,
      sparkles: inner.sparkles,
      bfTrailSeeds: inner.bfTrailSeeds
    };

    console.info(`Shape=${shapeType}, Frame=${frameType}, Particles=${scene.particles.length}`);

    App.renderer2d.ensureBuffers(scene.particles.length);
    if (App.webgl.isAvailable()) {
      App.webgl.uploadScene(scene.particles);
    }
  }

  function computeCamera(t) {
    const { roses, centerRosePos, baseScreenCy, baseLookY } = scene;
    for (let i = 0; i < roses.length; i++) {
      const r = roses[i];
      const bt = (t - r.bloomStart) / Math.max(0.01, r.bloomEnd - r.bloomStart);
      r.bloom = easeInOutCubic(bt);
      if (i < 16) bloomUniformArr[i] = r.bloom;
    }

    const idleYaw = 0.34 * Math.sin(t * 0.6);
    const idlePitch = 0.05 * Math.sin(t * 0.45 + 0.4);
    const zoomYawFactor = 1 - easeInOutCubic((t - 6.0) / 3.2);
    const yaw = idleYaw * zoomYawFactor;
    const pitch = idlePitch * zoomYawFactor;
    const bob = Math.sin(t * 0.8) * 0.09 * zoomYawFactor;

    const cyaw = Math.cos(yaw);
    const syaw = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);

    let camZ = 15.0;
    let lookBlend = 0;
    let screenCy = baseScreenCy;
    const focal = 1650;

    if (t >= 6.0 && t < 9.6) {
      const k = easeInOutCubic((t - 6.0) / 3.6);
      camZ = lerp(15.0, 2.55, k);
      lookBlend = k;
      screenCy = lerp(baseScreenCy, 960, k);
    } else if (t >= 9.6) {
      const k = easeInOutCubic((t - 9.6) / 1.0);
      camZ = lerp(2.55, -0.45, k);
      lookBlend = 1.0;
      screenCy = 960;
    }

    const crx = centerRosePos.x * cyaw + centerRosePos.z * syaw;
    const crz0 = -centerRosePos.x * syaw + centerRosePos.z * cyaw;
    const cry = centerRosePos.y * cp - crz0 * sp + bob;
    const crz = centerRosePos.y * sp + crz0 * cp;

    const lookX = lerp(0, crx, lookBlend);
    const lookY = lerp(baseLookY, cry, lookBlend);
    const lookZ = lerp(0, crz, lookBlend);

    return { cyaw, syaw, cp, sp, bob, camZ, lookBlend, screenCy, focal, lookX, lookY, lookZ };
  }

  function renderFrame(t) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    if (t < 10.15) {
      App.renderer2d.renderStars(ctx, scene.stars, t, 1.0);
      const cam = computeCamera(t);
      App.renderer2d.renderBouquetGlow(ctx, t, cam.lookBlend);
      if (renderMode === 'webgl' && App.webgl.isAvailable()) {
        App.webgl.render(ctx, t, cam, scene.particles, bloomUniformArr);
      } else {
        App.renderer2d.renderBouquet2D(ctx, t, cam, scene);
      }
    } else if (t >= 10.6) {
      App.renderer2d.renderInnerScene(ctx, t, scene, frameSelect.value || 'rect');
    }

    if (t >= 9.5 && t <= 10.62) {
      App.renderer2d.renderTransitionOverlay(ctx, t);
    }

    if (showFps) {
      const label = renderMode === 'webgl' && App.webgl.isAvailable() ? App.webgl.getModeLabel() : '2D';
      ctx.fillStyle = 'rgba(0,0,0,0.68)';
      ctx.fillRect(18, 18, 300, 54);
      ctx.font = 'bold 26px monospace';
      ctx.fillStyle = '#7cff8f';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${label} | FPS: ${fpsValue.toFixed(0)}`, 32, 45);
    }
  }

  const videoRecorder = App.recorder.createRecorder({
    canvas,
    getActiveName,
    getDuration,
    setStatus: (text) => { statusEl.textContent = text; },
    setControlsDisabled,
    onPrepareScene: () => buildScene(getActiveName(), getActiveMsg(), getActiveMsg2()),
    onResetClock: () => { startTime = performance.now(); },
    renderFrame
  });

  function restart() {
    if (videoRecorder.isRecording()) return;
    startTime = performance.now();
    if (isFrozen) {
      renderFrame(clamp(frozenTimeParam, 0, getDuration()));
    }
  }

  let debounceTimer = null;
  function handleInputChange() {
    if (videoRecorder.isRecording()) return;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      buildScene(getActiveName(), getActiveMsg(), getActiveMsg2());
      restart();
    }, 400);
  }

  nameInput.addEventListener('input', handleInputChange);
  msgInput.addEventListener('input', handleInputChange);
  msg2Input.addEventListener('input', handleInputChange);

  shapeSelect.addEventListener('change', () => {
    if (videoRecorder.isRecording()) return;
    buildScene(getActiveName(), getActiveMsg(), getActiveMsg2());
    restart();
  });

  frameSelect.addEventListener('change', () => {
    if (videoRecorder.isRecording()) return;
    updateRecButtonLabel();
    buildScene(getActiveName(), getActiveMsg(), getActiveMsg2());
    if (isFrozen) {
      if (!showFps) renderFrame(clamp(frozenTimeParam, 0, getDuration()));
    } else {
      startTime = performance.now() - 10.65 * 1000;
    }
  });

  modeSelect.addEventListener('change', () => {
    if (videoRecorder.isRecording()) return;
    if (modeSelect.value === 'webgl' && !App.webgl.isAvailable()) {
      modeSelect.value = '2d';
      renderMode = '2d';
      return;
    }
    renderMode = modeSelect.value;
    if (renderMode === 'webgl' && !App.webgl.isBuffersReady()) {
      App.webgl.uploadScene(scene.particles);
    }
    if (isFrozen && !showFps) {
      renderFrame(clamp(frozenTimeParam, 0, getDuration()));
    }
  });

  replayBtn.addEventListener('click', () => {
    statusEl.textContent = '';
    restart();
  });

  recBtn.addEventListener('click', () => videoRecorder.start());

  function loop(now) {
    fpsFrameCount++;
    const fpsDelta = now - fpsLastCheck;
    if (fpsDelta >= 500) {
      fpsValue = (fpsFrameCount * 1000) / fpsDelta;
      fpsFrameCount = 0;
      fpsLastCheck = now;
    }

    const dur = getDuration();
    if (isFrozen) {
      renderFrame(clamp(frozenTimeParam, 0, dur));
      if (showFps) requestAnimationFrame(loop);
      return;
    }

    const elapsed = (now - startTime) / 1000;
    if (videoRecorder.isRecording()) {
      videoRecorder.tick(elapsed, dur);
    } else {
      renderFrame(elapsed % dur);
    }

    requestAnimationFrame(loop);
  }

  // Bootstrap
  App.atlas.initStaticCaches();
  App.webgl.init(forceFallbackTo2D);
  updateRecButtonLabel();
  buildScene(getActiveName(), getActiveMsg(), getActiveMsg2());
  if (isFrozen && !showFps) {
    renderFrame(clamp(frozenTimeParam, 0, getDuration()));
  } else {
    requestAnimationFrame(loop);
  }
})();
