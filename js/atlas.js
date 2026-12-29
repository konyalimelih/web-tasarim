(() => {
  'use strict';

  const App = (window.SudeApp = window.SudeApp || {});
  const { W, H, ALL_COLORS, GLYPH_H, ATLAS_GUTTER } = App.CFG;
  const { nextPow2 } = App.util;

  const atlasCanvas = document.createElement('canvas');
  const atlasCtx = atlasCanvas.getContext('2d');
  let wordGlyphs = new Map();
  let wordAspect = 2.08;

  const bouquetGlowCanvas = document.createElement('canvas');
  const transitionRedCanvas = document.createElement('canvas');
  const innerBgCanvas = document.createElement('canvas');
  const sparkleSprite = document.createElement('canvas');
  const starSprites = [];

  const msg1Sprite = { canvas: document.createElement('canvas'), w: 0, h: 0, blockH: 0 };
  const msg2Sprite = { canvas: document.createElement('canvas'), w: 0, h: 0, blockH: 0 };
  const nameSprite = { canvas: document.createElement('canvas'), w: 0, h: 0 };

  function buildWordAtlas(name) {
    const map = new Map();
    const maxTextW = 204;
    let fontSize = 64;
    atlasCtx.font = `bold ${fontSize}px Georgia, "Times New Roman", serif`;
    let measuredW = atlasCtx.measureText(name).width;
    while (measuredW > maxTextW && fontSize > 26) {
      fontSize -= 2;
      atlasCtx.font = `bold ${fontSize}px Georgia, "Times New Roman", serif`;
      measuredW = atlasCtx.measureText(name).width;
    }

    const atlasCellH = GLYPH_H;
    const atlasCellW = Math.min(244, Math.max(114, Math.ceil(measuredW + 40)));
    wordAspect = atlasCellW / atlasCellH;

    const cols = 2;
    const rows = Math.ceil(ALL_COLORS.length / cols);
    const strideX = atlasCellW + ATLAS_GUTTER;
    const strideY = atlasCellH + ATLAS_GUTTER;
    const atlasW = nextPow2(cols * strideX);
    const atlasH = nextPow2(rows * strideY);

    atlasCanvas.width = atlasW;
    atlasCanvas.height = atlasH;
    atlasCtx.clearRect(0, 0, atlasW, atlasH);

    for (let i = 0; i < ALL_COLORS.length; i++) {
      const color = ALL_COLORS[i];
      const col = i % cols;
      const row = (i / cols) | 0;
      const sx = col * strideX;
      const sy = row * strideY;

      atlasCtx.save();
      atlasCtx.beginPath();
      atlasCtx.rect(sx, sy, atlasCellW, atlasCellH);
      atlasCtx.clip();
      atlasCtx.font = `bold ${fontSize}px Georgia, "Times New Roman", serif`;
      atlasCtx.textAlign = 'center';
      atlasCtx.textBaseline = 'middle';
      atlasCtx.shadowColor = color;
      atlasCtx.shadowBlur = 9;
      atlasCtx.fillStyle = color;
      atlasCtx.fillText(name, sx + atlasCellW * 0.5, sy + atlasCellH * 0.5 + 2);
      atlasCtx.shadowBlur = 0;
      atlasCtx.fillText(name, sx + atlasCellW * 0.5, sy + atlasCellH * 0.5 + 2);
      atlasCtx.restore();

      map.set(color, {
        sx,
        sy,
        sw: atlasCellW,
        sh: atlasCellH,
        u0: (sx + 0.5) / atlasW,
        v0: (sy + 0.5) / atlasH,
        u1: (sx + atlasCellW - 0.5) / atlasW,
        v1: (sy + atlasCellH - 0.5) / atlasH
      });
    }
    wordGlyphs = map;
  }

  function getWordGlyph(color) {
    return wordGlyphs.get(color);
  }

  function getWordAspect() {
    return wordAspect;
  }

  function initStaticCaches() {
    bouquetGlowCanvas.width = 1520;
    bouquetGlowCanvas.height = 1520;
    {
      const gctx = bouquetGlowCanvas.getContext('2d');
      const g = gctx.createRadialGradient(760, 760, 40, 760, 760, 760);
      g.addColorStop(0, 'rgba(140, 10, 38, 0.34)');
      g.addColorStop(0.55, 'rgba(60, 4, 16, 0.14)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      gctx.fillStyle = g;
      gctx.fillRect(0, 0, 1520, 1520);
    }

    transitionRedCanvas.width = W;
    transitionRedCanvas.height = H;
    {
      const rctx = transitionRedCanvas.getContext('2d');
      const g = rctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, Math.max(W, H) * 0.72);
      g.addColorStop(0, 'rgba(210, 12, 48, 1)');
      g.addColorStop(0.48, 'rgba(120, 0, 26, 1)');
      g.addColorStop(1, 'rgba(42, 0, 10, 1)');
      rctx.fillStyle = g;
      rctx.fillRect(0, 0, W, H);
    }

    innerBgCanvas.width = W;
    innerBgCanvas.height = H;
    {
      const bctx = innerBgCanvas.getContext('2d');
      const bg = bctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 920);
      bg.addColorStop(0, 'rgba(68, 4, 18, 0.58)');
      bg.addColorStop(0.55, 'rgba(26, 2, 8, 0.42)');
      bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      bctx.fillStyle = bg;
      bctx.fillRect(0, 0, W, H);
    }

    sparkleSprite.width = 64;
    sparkleSprite.height = 64;
    {
      const sctx = sparkleSprite.getContext('2d');
      const g = sctx.createRadialGradient(32, 32, 1, 32, 32, 30);
      g.addColorStop(0, 'rgba(255, 248, 214, 1)');
      g.addColorStop(0.32, 'rgba(255, 209, 102, 0.85)');
      g.addColorStop(1, 'rgba(255, 209, 102, 0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 64, 64);
    }

    starSprites.length = 0;
    const starHues = ['255,215,225', '255,140,165'];
    for (let i = 0; i < starHues.length; i++) {
      const sc = document.createElement('canvas');
      sc.width = 16;
      sc.height = 16;
      const sctx = sc.getContext('2d');
      const g = sctx.createRadialGradient(8, 8, 0.5, 8, 8, 7.5);
      g.addColorStop(0, `rgba(${starHues[i]}, 1)`);
      g.addColorStop(0.45, `rgba(${starHues[i]}, 0.72)`);
      g.addColorStop(1, `rgba(${starHues[i]}, 0)`);
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 16, 16);
      starSprites.push(sc);
    }
  }

  function wrapText(measureCtx, text, maxW, startFont, minFont, maxLines) {
    const words = text.split(/\s+/).filter(Boolean);
    let fontSize = startFont;
    let lines = [];

    while (fontSize >= minFont) {
      measureCtx.font = `italic bold ${fontSize}px Georgia, "Times New Roman", serif`;
      lines = [];
      let cur = '';
      let tooWide = false;

      for (const word of words) {
        if (measureCtx.measureText(word).width > maxW) {
          tooWide = true;
          break;
        }
        const test = cur ? cur + ' ' + word : word;
        if (measureCtx.measureText(test).width <= maxW) {
          cur = test;
        } else {
          if (cur) lines.push(cur);
          cur = word;
        }
      }
      if (cur) lines.push(cur);

      const lineHeight = fontSize * 1.16;
      if (!tooWide && lines.length <= maxLines) {
        return { lines, fontSize, lineHeight };
      }
      fontSize -= 4;
    }

    measureCtx.font = `italic bold ${minFont}px Georgia, "Times New Roman", serif`;
    lines = [];
    let cur = '';
    for (const word of words) {
      const test = cur ? cur + ' ' + word : word;
      if (!cur || measureCtx.measureText(test).width <= maxW) {
        cur = test;
      } else {
        lines.push(cur);
        cur = word;
      }
    }
    if (cur) lines.push(cur);
    return { lines: lines.length ? lines : [text], fontSize: minFont, lineHeight: minFont * 1.16 };
  }

  function renderTextSprite(target, lines, font, lineHeight, colorStops, shadow1Color, shadow1Blur, shadow2Color, shadow2Blur) {
    const pad = 80;
    const measureCtx = target.canvas.getContext('2d');
    measureCtx.font = font;
    let maxLineW = 10;
    for (let i = 0; i < lines.length; i++) {
      const mw = measureCtx.measureText(lines[i]).width;
      if (mw > maxLineW) maxLineW = mw;
    }
    const blockH = lines.length * lineHeight;
    const cw = Math.ceil(maxLineW + pad * 2);
    const ch = Math.ceil(blockH + pad * 2);
    target.canvas.width = cw;
    target.canvas.height = ch;
    target.w = cw;
    target.h = ch;
    target.blockH = blockH;

    const tctx = target.canvas.getContext('2d');
    tctx.clearRect(0, 0, cw, ch);
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';
    tctx.font = font;

    let fill = colorStops[0][1];
    if (colorStops.length > 1) {
      const grad = tctx.createLinearGradient(cw / 2 - 220, pad, cw / 2 + 220, pad + blockH);
      for (let i = 0; i < colorStops.length; i++) {
        grad.addColorStop(colorStops[i][0], colorStops[i][1]);
      }
      fill = grad;
    }

    tctx.fillStyle = fill;
    tctx.shadowColor = shadow1Color;
    tctx.shadowBlur = shadow1Blur;
    for (let i = 0; i < lines.length; i++) {
      tctx.fillText(lines[i], cw / 2, pad + (i + 0.5) * lineHeight);
    }

    if (shadow2Blur > 0) {
      tctx.shadowColor = shadow2Color;
      tctx.shadowBlur = shadow2Blur;
      for (let i = 0; i < lines.length; i++) {
        tctx.fillText(lines[i], cw / 2, pad + (i + 0.5) * lineHeight);
      }
    }
  }

  function buildTextSprites(measureCtx, name, msg, msg2, maxTextW, maxStackH) {
    const msg1Layout = wrapText(measureCtx, msg, maxTextW, 140, 42, 4);
    const msg2Layout = wrapText(measureCtx, msg2, maxTextW, 112, 38, 2);

    const gap1 = 36;
    const gap2 = 54;
    const nameH = 74;
    const textH = msg1Layout.lines.length * msg1Layout.lineHeight + msg2Layout.lines.length * msg2Layout.lineHeight;
    const maxTextH = maxStackH - gap1 - gap2 - nameH;
    if (textH > maxTextH && textH > 0) {
      const scale = maxTextH / textH;
      msg1Layout.fontSize = Math.max(32, Math.floor(msg1Layout.fontSize * scale));
      msg1Layout.lineHeight = msg1Layout.fontSize * 1.16;
      msg2Layout.fontSize = Math.max(28, Math.floor(msg2Layout.fontSize * scale));
      msg2Layout.lineHeight = msg2Layout.fontSize * 1.16;
    }

    renderTextSprite(
      msg1Sprite,
      msg1Layout.lines,
      `italic bold ${msg1Layout.fontSize}px Georgia, "Times New Roman", serif`,
      msg1Layout.lineHeight,
      [[0, '#ff85a2'], [0.5, '#ffd166'], [1, '#fff1c1']],
      'rgba(255, 77, 109, 0.85)', 32,
      'rgba(255, 209, 102, 0.55)', 10
    );
    renderTextSprite(
      msg2Sprite,
      msg2Layout.lines,
      `italic bold ${msg2Layout.fontSize}px Georgia, "Times New Roman", serif`,
      msg2Layout.lineHeight,
      [[0, '#ffd166'], [1, '#fff1c1']],
      'rgba(255, 195, 75, 0.85)', 30,
      'rgba(255, 241, 193, 0.65)', 10
    );
    renderTextSprite(
      nameSprite,
      [`— ${name} —`],
      'italic 58px Georgia, "Times New Roman", serif',
      74,
      [[0, '#ffd6e0']],
      'rgba(255, 77, 109, 0.72)', 18,
      'rgba(0,0,0,0)', 0
    );
  }

  App.atlas = {
    canvas: atlasCanvas,
    bouquetGlowCanvas,
    transitionRedCanvas,
    innerBgCanvas,
    sparkleSprite,
    starSprites,
    msg1Sprite,
    msg2Sprite,
    nameSprite,
    buildWordAtlas,
    getWordGlyph,
    getWordAspect,
    initStaticCaches,
    buildTextSprites
  };
})();
