(() => {
  'use strict';

  const App = (window.SudeApp = window.SudeApp || {});
  const { W, H, INST_FLOATS } = App.CFG;
  const { bucketSortFarToNear } = App.util;

  const glCanvas = document.createElement('canvas');
  glCanvas.width = W;
  glCanvas.height = H;

  let gl = null;
  let glVersion = 0;
  let glInstExt = null;
  let glProgram = null;
  let glQuadBuf = null;
  let glInstBuf = null;
  let glTex = null;
  let glUniforms = {};
  let glAvailable = false;
  let glBuffersReady = false;
  let glModeLabel = '2D';
  let glInstanceSrc = new Float32Array(0);
  let glInstanceSorted = new Float32Array(0);
  let glDepthArr = new Float32Array(0);
  let glOrderArr = new Uint32Array(0);
  let onContextLostCb = null;

  function compileShader(context, type, source) {
    const sh = context.createShader(type);
    context.shaderSource(sh, source);
    context.compileShader(sh);
    if (!context.getShaderParameter(sh, context.COMPILE_STATUS)) {
      console.error('Shader compile error:', context.getShaderInfoLog(sh));
      context.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function init(onFallback) {
    onContextLostCb = onFallback;
    const attrs = { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false };
    let context = null;
    let ver = 0;
    let instExt = null;

    try {
      context = glCanvas.getContext('webgl2', attrs);
      if (context) {
        ver = 2;
      } else {
        context = glCanvas.getContext('webgl', attrs) || glCanvas.getContext('experimental-webgl', attrs);
        if (context) {
          instExt = context.getExtension('ANGLE_instanced_arrays');
          if (instExt) ver = 1;
        }
      }
    } catch (e) {
      context = null;
      ver = 0;
    }

    if (!context || !ver) {
      console.info('Renderer: 2d (WebGL unavailable)');
      glAvailable = false;
      glModeLabel = '2D';
      if (onFallback) onFallback(true);
      return false;
    }

    const vs2 = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 aStart;
layout(location = 2) in vec3 aClosed;
layout(location = 3) in vec3 aOpen;
layout(location = 4) in float aRose;
layout(location = 5) in float aDelay;
layout(location = 6) in float aScale;
layout(location = 7) in vec4 aUV;

uniform float uT;
uniform float uCy;
uniform float uSy;
uniform float uCp;
uniform float uSp;
uniform float uBob;
uniform float uCamZ;
uniform float uFocal;
uniform float uScreenCy;
uniform vec3 uLook;
uniform float uBloom[16];
uniform vec2 uRes;
uniform float uAspect;

out vec2 vUV;
out float vA;

float easeInOutCubic(float t) {
  t = clamp(t, 0.0, 1.0);
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5;
}

void main() {
  float ft = uT - aDelay;
  if (ft <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vA = 0.0;
    vUV = vec2(0.0);
    return;
  }

  float b = 1.0;
  if (aRose >= 0.0) {
    int ri = int(aRose + 0.5);
    b = uBloom[ri];
  }
  vec3 tgt = mix(aClosed, aOpen, b);
  vec3 w = ft < 1.0 ? mix(aStart, tgt, easeInOutCubic(ft)) : tgt;
  float intro = clamp(ft * 2.2, 0.0, 1.0);

  float x1 = w.x * uCy + w.z * uSy;
  float z1 = -w.x * uSy + w.z * uCy;
  float y2 = w.y * uCp - z1 * uSp + uBob;
  float z2 = w.y * uSp + z1 * uCp;

  vec3 r = vec3(x1, y2, z2) - uLook;
  float depth = uCamZ - r.z;
  if (depth < 0.15) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vA = 0.0;
    vUV = vec2(0.0);
    return;
  }

  float invD = uFocal / depth;
  float sizeH = 0.098 * aScale * invD;
  if (sizeH < 1.0 || sizeH > 360.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vA = 0.0;
    vUV = vec2(0.0);
    return;
  }

  float fog = clamp(1.22 - depth / 30.0, 0.25, 1.0);
  float nearFade = 1.0 - smoothstep(210.0, 360.0, sizeH);
  float alpha = intro * fog * nearFade;
  if (alpha < 0.02) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vA = 0.0;
    vUV = vec2(0.0);
    return;
  }

  vec2 center = vec2(uRes.x * 0.5 + r.x * invD, uScreenCy - r.y * invD);
  vec2 px = center + vec2(aCorner.x * sizeH * uAspect, aCorner.y * sizeH);
  vec2 clip = vec2(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  vUV = mix(aUV.xy, aUV.zw, aCorner + 0.5);
  vA = alpha;
}`;

    const fs2 = `#version 300 es
precision mediump float;
uniform sampler2D uTex;
in vec2 vUV;
in float vA;
out vec4 outColor;
void main() {
  outColor = texture(uTex, vUV) * vA;
}`;

    const vs1 = `
precision highp float;
attribute vec2 aCorner;
attribute vec3 aStart;
attribute vec3 aClosed;
attribute vec3 aOpen;
attribute float aRose;
attribute float aDelay;
attribute float aScale;
attribute vec4 aUV;

uniform float uT;
uniform float uCy;
uniform float uSy;
uniform float uCp;
uniform float uSp;
uniform float uBob;
uniform float uCamZ;
uniform float uFocal;
uniform float uScreenCy;
uniform vec3 uLook;
uniform float uBloom[16];
uniform vec2 uRes;
uniform float uAspect;

varying vec2 vUV;
varying float vA;

float easeInOutCubic(float t) {
  t = clamp(t, 0.0, 1.0);
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5;
}

float pickBloom(float rIdx) {
  if (rIdx < 0.0) return 1.0;
  int ri = int(rIdx + 0.5);
  for (int i = 0; i < 16; i++) {
    if (i == ri) return uBloom[i];
  }
  return 1.0;
}

void main() {
  float ft = uT - aDelay;
  if (ft <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vA = 0.0;
    vUV = vec2(0.0);
    return;
  }

  float b = pickBloom(aRose);
  vec3 tgt = mix(aClosed, aOpen, b);
  vec3 w = ft < 1.0 ? mix(aStart, tgt, easeInOutCubic(ft)) : tgt;
  float intro = clamp(ft * 2.2, 0.0, 1.0);

  float x1 = w.x * uCy + w.z * uSy;
  float z1 = -w.x * uSy + w.z * uCy;
  float y2 = w.y * uCp - z1 * uSp + uBob;
  float z2 = w.y * uSp + z1 * uCp;

  vec3 r = vec3(x1, y2, z2) - uLook;
  float depth = uCamZ - r.z;
  if (depth < 0.15) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vA = 0.0;
    vUV = vec2(0.0);
    return;
  }

  float invD = uFocal / depth;
  float sizeH = 0.098 * aScale * invD;
  if (sizeH < 1.0 || sizeH > 360.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vA = 0.0;
    vUV = vec2(0.0);
    return;
  }

  float fog = clamp(1.22 - depth / 30.0, 0.25, 1.0);
  float nearFade = 1.0 - smoothstep(210.0, 360.0, sizeH);
  float alpha = intro * fog * nearFade;
  if (alpha < 0.02) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vA = 0.0;
    vUV = vec2(0.0);
    return;
  }

  vec2 center = vec2(uRes.x * 0.5 + r.x * invD, uScreenCy - r.y * invD);
  vec2 px = center + vec2(aCorner.x * sizeH * uAspect, aCorner.y * sizeH);
  vec2 clip = vec2(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  vUV = mix(aUV.xy, aUV.zw, aCorner + 0.5);
  vA = alpha;
}`;

    const fs1 = `
precision mediump float;
uniform sampler2D uTex;
varying vec2 vUV;
varying float vA;
void main() {
  gl_FragColor = texture2D(uTex, vUV) * vA;
}`;

    const vs = compileShader(context, context.VERTEX_SHADER, ver === 2 ? vs2 : vs1);
    const fs = compileShader(context, context.FRAGMENT_SHADER, ver === 2 ? fs2 : fs1);
    if (!vs || !fs) {
      if (onFallback) onFallback(true);
      return false;
    }

    const prog = context.createProgram();
    context.attachShader(prog, vs);
    context.attachShader(prog, fs);
    if (ver === 1) {
      context.bindAttribLocation(prog, 0, 'aCorner');
      context.bindAttribLocation(prog, 1, 'aStart');
      context.bindAttribLocation(prog, 2, 'aClosed');
      context.bindAttribLocation(prog, 3, 'aOpen');
      context.bindAttribLocation(prog, 4, 'aRose');
      context.bindAttribLocation(prog, 5, 'aDelay');
      context.bindAttribLocation(prog, 6, 'aScale');
      context.bindAttribLocation(prog, 7, 'aUV');
    }
    context.linkProgram(prog);
    if (!context.getProgramParameter(prog, context.LINK_STATUS)) {
      console.error('Program link error:', context.getProgramInfoLog(prog));
      context.deleteProgram(prog);
      if (onFallback) onFallback(true);
      return false;
    }

    gl = context;
    glVersion = ver;
    glInstExt = instExt;
    glProgram = prog;
    glAvailable = true;
    glModeLabel = ver === 2 ? 'WEBGL2' : 'WEBGL1';

    glQuadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, glQuadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);

    glInstBuf = gl.createBuffer();
    glTex = gl.createTexture();

    gl.useProgram(glProgram);
    glUniforms = {
      uT: gl.getUniformLocation(glProgram, 'uT'),
      uCy: gl.getUniformLocation(glProgram, 'uCy'),
      uSy: gl.getUniformLocation(glProgram, 'uSy'),
      uCp: gl.getUniformLocation(glProgram, 'uCp'),
      uSp: gl.getUniformLocation(glProgram, 'uSp'),
      uBob: gl.getUniformLocation(glProgram, 'uBob'),
      uCamZ: gl.getUniformLocation(glProgram, 'uCamZ'),
      uFocal: gl.getUniformLocation(glProgram, 'uFocal'),
      uScreenCy: gl.getUniformLocation(glProgram, 'uScreenCy'),
      uLook: gl.getUniformLocation(glProgram, 'uLook'),
      uBloom: gl.getUniformLocation(glProgram, 'uBloom'),
      uRes: gl.getUniformLocation(glProgram, 'uRes'),
      uAspect: gl.getUniformLocation(glProgram, 'uAspect'),
      uTex: gl.getUniformLocation(glProgram, 'uTex')
    };

    gl.uniform1i(glUniforms.uTex, 0);
    gl.uniform2f(glUniforms.uRes, W, H);

    gl.bindBuffer(gl.ARRAY_BUFFER, glQuadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, glInstBuf);
    const strideBytes = INST_FLOATS * 4;
    const setDiv = (loc, div) => {
      if (glVersion === 2) gl.vertexAttribDivisor(loc, div);
      else glInstExt.vertexAttribDivisorANGLE(loc, div);
    };

    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, strideBytes, 0);
    setDiv(1, 1);

    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, strideBytes, 12);
    setDiv(2, 1);

    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 3, gl.FLOAT, false, strideBytes, 24);
    setDiv(3, 1);

    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, strideBytes, 36);
    setDiv(4, 1);

    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 1, gl.FLOAT, false, strideBytes, 40);
    setDiv(5, 1);

    gl.enableVertexAttribArray(6);
    gl.vertexAttribPointer(6, 1, gl.FLOAT, false, strideBytes, 44);
    setDiv(6, 1);

    gl.enableVertexAttribArray(7);
    gl.vertexAttribPointer(7, 4, gl.FLOAT, false, strideBytes, 48);
    setDiv(7, 1);

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);

    glCanvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      console.warn('WebGL context lost, falling back to Canvas 2D');
      glAvailable = false;
      glBuffersReady = false;
      glModeLabel = '2D';
      if (onContextLostCb) onContextLostCb(true);
    });

    console.info('Renderer:', glVersion === 2 ? 'webgl2' : 'webgl1');
    return true;
  }

  function uploadScene(particles) {
    if (!glAvailable || !gl) return;
    const n = particles.length;
    if (glInstanceSrc.length !== n * INST_FLOATS) {
      glInstanceSrc = new Float32Array(n * INST_FLOATS);
      glInstanceSorted = new Float32Array(n * INST_FLOATS);
      glDepthArr = new Float32Array(n);
      glOrderArr = new Uint32Array(n);
    }

    for (let i = 0; i < n; i++) {
      const p = particles[i];
      const g = p.glyph;
      const o = i * INST_FLOATS;
      glInstanceSrc[o] = p.sx;
      glInstanceSrc[o + 1] = p.sy;
      glInstanceSrc[o + 2] = p.sz;
      glInstanceSrc[o + 3] = p.cx;
      glInstanceSrc[o + 4] = p.cy;
      glInstanceSrc[o + 5] = p.cz;
      glInstanceSrc[o + 6] = p.ox;
      glInstanceSrc[o + 7] = p.oy;
      glInstanceSrc[o + 8] = p.oz;
      glInstanceSrc[o + 9] = p.roseIdx;
      glInstanceSrc[o + 10] = p.delay;
      glInstanceSrc[o + 11] = p.scale;
      if (g) {
        glInstanceSrc[o + 12] = g.u0;
        glInstanceSrc[o + 13] = g.v0;
        glInstanceSrc[o + 14] = g.u1;
        glInstanceSrc[o + 15] = g.v1;
      } else {
        glInstanceSrc[o + 12] = 0;
        glInstanceSrc[o + 13] = 0;
        glInstanceSrc[o + 14] = 0;
        glInstanceSrc[o + 15] = 0;
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, glInstBuf);
    gl.bufferData(gl.ARRAY_BUFFER, glInstanceSorted.byteLength, gl.DYNAMIC_DRAW);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, glTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, App.atlas.canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1f(glUniforms.uAspect, App.atlas.getWordAspect());

    glBuffersReady = true;
  }

  function render(ctx, t, cam, particles, bloomArr) {
    if (!glAvailable || !gl) return;
    if (!glBuffersReady) uploadScene(particles);

    const n = particles.length;
    const { cyaw, syaw, cp, sp, bob, camZ, screenCy, focal, lookX, lookY, lookZ } = cam;

    for (let i = 0; i < n; i++) {
      const p = particles[i];
      let wx, wy, wz;
      if (p.roseIdx >= 0) {
        const b = bloomArr[p.roseIdx];
        wx = p.cx + (p.ox - p.cx) * b;
        wy = p.cy + (p.oy - p.cy) * b;
        wz = p.cz + (p.oz - p.cz) * b;
      } else {
        wx = p.tx;
        wy = p.ty;
        wz = p.tz;
      }
      const z1 = -wx * syaw + wz * cyaw;
      const z2 = wy * sp + z1 * cp;
      glDepthArr[i] = camZ - (z2 - lookZ);
    }

    bucketSortFarToNear(n, glDepthArr, glOrderArr);

    for (let i = 0; i < n; i++) {
      const srcOff = glOrderArr[i] * INST_FLOATS;
      const dstOff = i * INST_FLOATS;
      for (let k = 0; k < INST_FLOATS; k++) {
        glInstanceSorted[dstOff + k] = glInstanceSrc[srcOff + k];
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, glInstBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, glInstanceSorted);

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(glUniforms.uT, t);
    gl.uniform1f(glUniforms.uCy, cyaw);
    gl.uniform1f(glUniforms.uSy, syaw);
    gl.uniform1f(glUniforms.uCp, cp);
    gl.uniform1f(glUniforms.uSp, sp);
    gl.uniform1f(glUniforms.uBob, bob);
    gl.uniform1f(glUniforms.uCamZ, camZ);
    gl.uniform1f(glUniforms.uFocal, focal);
    gl.uniform1f(glUniforms.uScreenCy, screenCy);
    gl.uniform3f(glUniforms.uLook, lookX, lookY, lookZ);
    gl.uniform1fv(glUniforms.uBloom, bloomArr);
    gl.uniform1f(glUniforms.uAspect, App.atlas.getWordAspect());

    if (glVersion === 2) {
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    } else {
      glInstExt.drawArraysInstancedANGLE(gl.TRIANGLE_STRIP, 0, 4, n);
    }

    ctx.drawImage(glCanvas, 0, 0);
  }

  App.webgl = {
    init,
    uploadScene,
    render,
    isAvailable: () => glAvailable,
    isBuffersReady: () => glBuffersReady,
    getModeLabel: () => glModeLabel
  };
})();
