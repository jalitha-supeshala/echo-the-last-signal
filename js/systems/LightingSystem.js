window.ECHO = window.ECHO || {};

(function (ECHO) {
  function makeLightStamp(r, g, b, coreAlpha, midAlpha, size = 128) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const lctx = c.getContext('2d');
    const h = size * 0.5;
    const grad = lctx.createRadialGradient(h, h, size * 0.02, h, h, h);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${coreAlpha})`);
    grad.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, ${midAlpha})`);
    grad.addColorStop(0.64, `rgba(${r}, ${g}, ${b}, ${midAlpha * 0.24})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    lctx.fillStyle = grad;
    lctx.fillRect(0, 0, size, size);
    return c;
  }

  function makeCoreHotspot(r, g, b, size = 64) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const lctx = c.getContext('2d');
    const h = size * 0.5;
    const grad = lctx.createRadialGradient(h, h, 1, h, h, h);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
    grad.addColorStop(0.38, `rgba(${r}, ${g}, ${b}, 0.28)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    lctx.fillStyle = grad;
    lctx.fillRect(0, 0, size, size);
    return c;
  }

  function makeCutoutStamp(size = 128) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const lctx = c.getContext('2d');
    const h = size * 0.5;
    const grad = lctx.createRadialGradient(h, h, size * 0.05, h, h, h);
    grad.addColorStop(0.00, 'rgba(0, 0, 0, 1.00)');
    grad.addColorStop(0.38, 'rgba(0, 0, 0, 0.82)');
    grad.addColorStop(0.72, 'rgba(0, 0, 0, 0.28)');
    grad.addColorStop(1.00, 'rgba(0, 0, 0, 0.00)');
    lctx.fillStyle = grad;
    lctx.fillRect(0, 0, size, size);
    return c;
  }

  function makeDarkTendrilStamp(w = 180, h = 72) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const gctx = c.getContext('2d');
    const lobes = [
      { x: w * 0.50, y: h * 0.78, r: 58, a: 0.38 },
      { x: w * 0.28, y: h * 0.84, r: 44, a: 0.28 },
      { x: w * 0.74, y: h * 0.82, r: 46, a: 0.30 }
    ];
    for (let i = 0; i < lobes.length; i++) {
      const lb = lobes[i];
      const grad = gctx.createRadialGradient(lb.x, lb.y, 4, lb.x, lb.y, lb.r);
      grad.addColorStop(0, `rgba(1, 3, 10, ${lb.a})`);
      grad.addColorStop(0.55, `rgba(3, 6, 18, ${lb.a * 0.45})`);
      grad.addColorStop(1, 'rgba(3, 6, 18, 0)');
      gctx.fillStyle = grad;
      gctx.beginPath();
      gctx.arc(lb.x, lb.y, lb.r, 0, Math.PI * 2);
      gctx.fill();
    }
    return c;
  }

  function makeHorrorGrainTile(size = 128) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const img = gctx.createImageData(size, size);
    const d = img.data;
    let seed = 1337;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const v = (seed & 255);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = Math.min(255, v + 14);
      d[i + 3] = 255;
    }
    gctx.putImageData(img, 0, 0);
    return c;
  }

  // V18: view-sized film-grain noise canvas (seeded random grey, slight blue
  // lift — same recipe as makeHorrorGrainTile, but full-frame so ONE
  // drawImage covers the screen). Built once per resize, never per frame.
  function makeNoiseCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    const gctx = c.getContext('2d');
    const img = gctx.createImageData(c.width, c.height);
    const d = img.data;
    let seed = 2026;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const v = (seed & 255);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = Math.min(255, v + 14);
      d[i + 3] = 255;
    }
    gctx.putImageData(img, 0, 0);
    return c;
  }

  const LIGHT_STAMPS = {
    cyan:   makeLightStamp(56, 189, 248, 0.82, 0.40, 128),
    ice:    makeLightStamp(224, 242, 254, 0.72, 0.32, 128),
    orange: makeLightStamp(251, 146, 60, 0.88, 0.46, 128),
    gold:   makeLightStamp(253, 224, 71, 0.82, 0.42, 128),
    violet: makeLightStamp(168, 85, 247, 0.66, 0.30, 128),
    red:    makeLightStamp(239, 68, 68, 0.80, 0.38, 128)
  };

  const CORE_STAMPS = {
    cyan:   makeCoreHotspot(125, 211, 252, 64),
    ice:    makeCoreHotspot(240, 249, 255, 64),
    orange: makeCoreHotspot(253, 186, 116, 64),
    gold:   makeCoreHotspot(254, 240, 138, 64),
    violet: makeCoreHotspot(216, 180, 254, 64),
    red:    makeCoreHotspot(252, 165, 165, 64)
  };

  const STAMP_CUTOUT = makeCutoutStamp(128);
  const STAMP_DARK_TENDRIL = makeDarkTendrilStamp(180, 72);
  const GRAIN_TILE = makeHorrorGrainTile(128);

  class LightingSystem {
    constructor() {
      this.viewWidth = 800;
      this.viewHeight = 450;
      this.activeSection = 1;
      this.lights = [];
      this.lightCount = 0;
      this.transitionFlash = 0;
      this.skyFlashAlpha = 0;
      this.skyFlashRgb = '186, 230, 253';

      // Crisp Dark Gothic Atmosphere State (never muddy!)
      this.darknessLevel = 0.28;
      this.threatLevel = 0;
      this.targetThreatLevel = 0;

      // Fast 1/4-res selective atmospheric shadow map
      this.shadowScale = 0.25;
      this.shadowCanvas = document.createElement('canvas');
      this.shadowCanvas.width = 200;
      this.shadowCanvas.height = 113;
      this.shadowCtx = this.shadowCanvas.getContext('2d');

      this.vignetteCanvas = null;
      this.moonWashCanvas = null;
      this.twilightGradeCanvas = null;
      this.frameOverlayBase = null;
      this.frameOverlayRich = null;
      this.horrorVignetteCanvas = null;
      this.dangerCrimsonCanvas = null;
      this.valleyMistCanvas = null;
      this.grainNoiseCanvas = null; // V18: full-frame grain (built in _rebuildCachedOverlays)
      this.v18GradeCanvas = null; // V18: cool/warm grade tint (built in _rebuildCachedOverlays)

      // 100% CORS-Proof GPU Offscreen Post-Process Buffers (Filmic Overlay S-Curve + 1/4-Res Highlight Bloom!)
      this.postCanvas = document.createElement('canvas');
      this.postCanvas.width = 400;
      this.postCanvas.height = 225;
      this.postCtx = this.postCanvas.getContext('2d', { alpha: false });

      this.bloomCanvas = document.createElement('canvas');
      this.bloomCanvas.width = 200;
      this.bloomCanvas.height = 113;
      this.bloomCtx = this.bloomCanvas.getContext('2d', { alpha: false });
    }

    setSection(num) {
      if (this.activeSection !== num) {
        this.activeSection = num;
        this.transitionFlash = 0.55;
        this._rebuildCachedOverlays();
      }
    }

    setThreatLevel(val) {
      this.targetThreatLevel = Math.max(0, Math.min(1, val || 0));
    }

    triggerSkyFlash(intensity = 0.28, rgb = '186, 230, 253') {
      this.skyFlashAlpha = Math.max(this.skyFlashAlpha, Math.min(0.45, intensity));
      this.skyFlashRgb = rgb;
    }

    resize(viewWidth, viewHeight) {
      this.viewWidth = Math.max(1, Math.round(viewWidth));
      this.viewHeight = Math.max(1, Math.round(viewHeight));
      this.shadowCanvas.width = Math.max(96, Math.round(this.viewWidth * this.shadowScale));
      this.shadowCanvas.height = Math.max(56, Math.round(this.viewHeight * this.shadowScale));
      this.postCanvas.width = Math.max(240, Math.round(this.viewWidth * 0.72));
      this.postCanvas.height = Math.max(135, Math.round(this.viewHeight * 0.72));
      this.bloomCanvas.width = Math.max(120, Math.round(this.viewWidth * 0.25));
      this.bloomCanvas.height = Math.max(68, Math.round(this.viewHeight * 0.25));
      this._rebuildCachedOverlays();
    }

    _rebuildCachedOverlays() {
      const w = this.viewWidth;
      const h = this.viewHeight;
      const cx = w * 0.5;
      const cy = h * 0.46;
      const outerR = Math.hypot(w * 0.56, h * 0.64);

      // 1. Standard cinema vignette (when Dark Shader is OFF)
      const vc = document.createElement('canvas');
      vc.width = w;
      vc.height = h;
      const vctx = vc.getContext('2d');
      const vig = vctx.createRadialGradient(cx, cy, outerR * 0.44, cx, cy, outerR);
      vig.addColorStop(0, 'rgba(3, 7, 18, 0)');
      vig.addColorStop(0.68, 'rgba(4, 10, 24, 0.14)');
      vig.addColorStop(1, 'rgba(2, 5, 16, 0.52)');
      vctx.fillStyle = vig;
      vctx.fillRect(0, 0, w, h);
      this.vignetteCanvas = vc;

      // 2. Crisp Gothic Realism Vignette (deep obsidian corners + clear electric center — matches target reference!)
      const hc = document.createElement('canvas');
      hc.width = w;
      hc.height = h;
      const hctx = hc.getContext('2d');

      // Subtle dark cathedral sky edge at very top (46px)
      const hTop = hctx.createLinearGradient(0, 0, 0, 46);
      hTop.addColorStop(0, 'rgba(1, 3, 10, 0.48)');
      hTop.addColorStop(1, 'rgba(1, 3, 10, 0)');
      hctx.fillStyle = hTop;
      hctx.fillRect(0, 0, w, 46);

      // Grounded bottom chasm obsidian fade (86px — frames foreground foliage crisply!)
      const hBot = hctx.createLinearGradient(0, h - 86, 0, h);
      hBot.addColorStop(0, 'rgba(1, 3, 10, 0)');
      hBot.addColorStop(0.58, 'rgba(2, 4, 14, 0.24)');
      hBot.addColorStop(1, 'rgba(1, 2, 8, 0.64)');
      hctx.fillStyle = hBot;
      hctx.fillRect(0, h - 86, w, 86);

      // Wide crystal-clear center + rich obsidian gothic outer corners
      const hVig = hctx.createRadialGradient(cx, cy, outerR * 0.48, cx, cy, outerR);
      hVig.addColorStop(0.00, 'rgba(2, 4, 12, 0)');
      hVig.addColorStop(0.62, 'rgba(3, 5, 16, 0.12)');
      hVig.addColorStop(0.84, 'rgba(2, 4, 14, 0.40)');
      hVig.addColorStop(1.00, 'rgba(1, 2, 8, 0.72)');
      hctx.fillStyle = hVig;
      hctx.fillRect(0, 0, w, h);
      this.horrorVignetteCanvas = hc;

      // 3. Blood-Crimson & Obsidian Danger / Threat Pulse Overlay
      const dc = document.createElement('canvas');
      dc.width = w;
      dc.height = h;
      const dctx = dc.getContext('2d');
      const dGrad = dctx.createRadialGradient(cx, cy, outerR * 0.48, cx, cy, outerR);
      dGrad.addColorStop(0.00, 'rgba(120, 8, 24, 0)');
      dGrad.addColorStop(0.66, 'rgba(95, 6, 22, 0.12)');
      dGrad.addColorStop(0.88, 'rgba(135, 10, 28, 0.36)');
      dGrad.addColorStop(1.00, 'rgba(165, 12, 30, 0.60)');
      dctx.fillStyle = dGrad;
      dctx.fillRect(0, 0, w, h);
      this.dangerCrimsonCanvas = dc;

      // 4. Silver-blue upper moonlight atmospheric canopy wash
      const mc = document.createElement('canvas');
      mc.width = 8;
      mc.height = h;
      const mctx = mc.getContext('2d');
      const wash = mctx.createLinearGradient(0, 0, 0, h);
      if (this.activeSection === 2) {
        wash.addColorStop(0, 'rgba(125, 211, 252, 0.085)');
        wash.addColorStop(0.36, 'rgba(129, 140, 248, 0.030)');
        wash.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        wash.addColorStop(0, 'rgba(186, 230, 253, 0.075)');
        wash.addColorStop(0.38, 'rgba(56, 189, 248, 0.024)');
        wash.addColorStop(1, 'rgba(14, 116, 144, 0)');
      }
      mctx.fillStyle = wash;
      mctx.fillRect(0, 0, 8, h);
      this.moonWashCanvas = mc;

      // 5. Cool Twilight Film Grading
      const gc = document.createElement('canvas');
      gc.width = 8;
      gc.height = h;
      const gctx = gc.getContext('2d');
      const g = gctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(10, 14, 34, 0.08)');
      g.addColorStop(0.45, 'rgba(56, 189, 248, 0.012)');
      g.addColorStop(0.82, 'rgba(88, 28, 135, 0.06)');
      g.addColorStop(1, 'rgba(2, 6, 23, 0.24)');
      gctx.fillStyle = g;
      gctx.fillRect(0, 0, 8, h);
      this.twilightGradeCanvas = gc;

      const buildMergedFrame = (includeTwilight) => {
        const fc = document.createElement('canvas');
        fc.width = w;
        fc.height = h;
        const fctx = fc.getContext('2d');
        const topG = fctx.createLinearGradient(0, 0, 0, 44);
        topG.addColorStop(0, 'rgba(3, 6, 15, 0.34)');
        topG.addColorStop(1, 'rgba(3, 6, 15, 0)');
        fctx.fillStyle = topG;
        fctx.fillRect(0, 0, w, 44);
        const botH = 96;
        const botG = fctx.createLinearGradient(0, h - botH, 0, h);
        botG.addColorStop(0, 'rgba(4, 8, 20, 0)');
        botG.addColorStop(1, 'rgba(4, 8, 20, 0.42)');
        fctx.fillStyle = botG;
        fctx.fillRect(0, h - botH, w, botH);
        if (includeTwilight && this.twilightGradeCanvas) fctx.drawImage(this.twilightGradeCanvas, 0, 0, w, h);
        if (this.vignetteCanvas) fctx.drawImage(this.vignetteCanvas, 0, 0, w, h);
        return fc;
      };

      this.frameOverlayBase = buildMergedFrame(false);
      this.frameOverlayRich = buildMergedFrame(true);

      // 6. Luminous Pale-Blue Backlit Valley Mist Band (sits BEHIND foreground stone bridges & Nero for instant 3D depth!)
      const vm = document.createElement('canvas');
      vm.width = 8;
      vm.height = h;
      const vmCtx = vm.getContext('2d');
      const vmg = vmCtx.createLinearGradient(0, h * 0.34, 0, h);
      if (this.activeSection === 2) {
        vmg.addColorStop(0.00, 'rgba(56, 189, 248, 0)');
        vmg.addColorStop(0.42, 'rgba(125, 211, 252, 0.14)');
        vmg.addColorStop(0.68, 'rgba(186, 230, 253, 0.22)');
        vmg.addColorStop(0.88, 'rgba(56, 189, 248, 0.12)');
        vmg.addColorStop(1.00, 'rgba(2, 6, 20, 0)');
      } else {
        vmg.addColorStop(0.00, 'rgba(56, 189, 248, 0)');
        vmg.addColorStop(0.45, 'rgba(125, 211, 252, 0.11)');
        vmg.addColorStop(0.72, 'rgba(186, 230, 253, 0.17)');
        vmg.addColorStop(1.00, 'rgba(2, 6, 20, 0)');
      }
      vmCtx.fillStyle = vmg;
      vmCtx.fillRect(0, 0, 8, h);
      this.valleyMistCanvas = vm;

      // V18: film grain canvas — view-sized +16px margin so a few-px
      // per-frame offset never exposes an edge. Rebuilt only on resize.
      this.grainNoiseCanvas = makeNoiseCanvas(w + 16, h + 16);

      // V18: colour-grade tint — diagonal cool moonlight (top-left) to faint
      // warm ember (bottom-right) plus a mild radial corner darkening. One
      // cached canvas, drawn once per frame. This is what breaks the single
      // uniform clean blue that reads as "AI plastic".
      const gc18 = document.createElement('canvas');
      gc18.width = w;
      gc18.height = h;
      const g18 = gc18.getContext('2d');
      const diag = g18.createLinearGradient(0, 0, w, h);
      diag.addColorStop(0, 'rgba(140, 180, 255, 0.05)');
      diag.addColorStop(0.55, 'rgba(140, 180, 255, 0.015)');
      diag.addColorStop(1, 'rgba(255, 190, 130, 0.04)');
      g18.fillStyle = diag;
      g18.fillRect(0, 0, w, h);
      const gRad = g18.createRadialGradient(cx, cy, outerR * 0.5, cx, cy, outerR);
      gRad.addColorStop(0, 'rgba(2, 4, 12, 0)');
      gRad.addColorStop(0.75, 'rgba(2, 4, 12, 0.03)');
      gRad.addColorStop(1, 'rgba(2, 4, 12, 0.10)');
      g18.fillStyle = gRad;
      g18.fillRect(0, 0, w, h);
      this.v18GradeCanvas = gc18;
    }

    beginFrame(dt) {
      this.lightCount = 0;
      if (this.transitionFlash > 0) {
        this.transitionFlash = Math.max(0, this.transitionFlash - dt * 0.75);
      }
      if (this.skyFlashAlpha > 0) {
        this.skyFlashAlpha = Math.max(0, this.skyFlashAlpha - dt * 1.45);
      }
      this.threatLevel += (this.targetThreatLevel - this.threatLevel) * Math.min(1, dt * 3.5);
    }

    addLight(worldX, worldY, radius, colorKey = 'cyan', intensity = 0.55) {
      const idx = this.lightCount++;
      let slot = this.lights[idx];
      if (!slot) {
        slot = { x: worldX, y: worldY, r: radius, colorKey, intensity };
        this.lights[idx] = slot;
      } else {
        slot.x = worldX;
        slot.y = worldY;
        slot.r = radius;
        slot.colorKey = colorKey;
        slot.intensity = intensity;
      }
    }

    _findFloorBelow(cx, footY, platforms) {
      let bestY = null;
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        if (p.hidden) continue;
        if (cx >= p.x - 8 && cx <= p.x + p.w + 8 && p.y >= footY - 8 && p.y <= footY + 195) {
          if (bestY === null || p.y < bestY) bestY = p.y;
        }
      }
      return bestY;
    }

    // === REALISTIC GROUNDED CHARACTER & BOSS CAST SHADOWS (ZERO SQUARE BOXES UNDER BRIDGES!) ===
    renderWorldShadows(ctx, level, player, enemies, golemBoss, camX, viewLeft, viewRight, graphicsConfig) {
      if (graphicsConfig && graphicsConfig.darkShader === false) return;
      if (!level || !level.platforms) return;

      const platforms = level.platforms;
      const shadowDir = this.activeSection === 1 ? -1 : 1;

      ctx.save();

      // 1. Realistic Directional Moonlit Ground Shadows for Nero (softens organically when jumping!)
      if (player && !player.isDead && !player.isRespawning && player.dashTimer <= 0) {
        const px = player.x + player.width * 0.5;
        const pFootY = player.y + player.height;
        const floorY = player.onGround ? pFootY : this._findFloorBelow(px, pFootY, platforms);
        if (floorY !== null) {
          const dist = Math.max(0, floorY - pFootY);
          const heightFade = Math.max(0.16, 1 - dist / 180);
          const castShift = shadowDir * (11 + dist * 0.13);
          const castRx = 25 + dist * 0.12;
          const castRy = 5.8 + dist * 0.024;

          ctx.fillStyle = `rgba(1, 3, 10, ${(0.52 * heightFade).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(px + castShift, floorY + 2.5, castRx, castRy, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(0, 1, 6, ${(0.78 * heightFade).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(px, floorY + 2, 16 * (0.85 + 0.15 * heightFade), 3.4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Directional Cast Shadows for Silent Guards & Elite Shadow Captain
      if (enemies && enemies.length > 0) {
        for (let i = 0; i < enemies.length; i++) {
          const en = enemies[i];
          if (!en || en.removed) continue;
          const ex = en.x + en.width * 0.5;
          if (ex < viewLeft - 90 || ex > viewRight + 90) continue;
          const eFootY = en.y + en.height;
          const alpha = (en.deathAlpha !== undefined ? en.deathAlpha : 1) * 0.64;
          const rx = en.isCaptain ? 40 : 32;
          ctx.fillStyle = `rgba(1, 3, 10, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(ex + shadowDir * 14, eFootY + 2.5, rx, 6.8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Massive Colossal Cast Shadow under The Abyssal Stone Warden Boss!
      if (golemBoss && !golemBoss.removed && golemBoss.deathAlpha > 0.05) {
        const gx = golemBoss.x + golemBoss.width * 0.5;
        if (gx >= viewLeft - 180 && gx <= viewRight + 180) {
          const gFootY = golemBoss.arenaFloorY || (golemBoss.y + golemBoss.height);
          const dist = Math.max(0, gFootY - (golemBoss.y + golemBoss.height));
          const fade = Math.max(0.24, 1 - dist / 220) * golemBoss.deathAlpha;
          ctx.fillStyle = `rgba(1, 2, 9, ${(0.70 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(gx + shadowDir * 24, gFootY + 4, 82 + dist * 0.15, 13.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    // === SELECTIVE GOTHIC DARKNESS MASK (CRISP & VIBRANT — NEVER MUDDY, NO FAKE FLASHLIGHT CIRCLE!) ===
    renderDarknessMask(ctx, camX, camY, player, level, currentSection, story, golemBoss, time, graphicsConfig) {
      if (graphicsConfig && graphicsConfig.darkShader === false) return;

      const sctx = this.shadowCtx;
      const sw = this.shadowCanvas.width;
      const sh = this.shadowCanvas.height;
      const sc = this.shadowScale;

      // Calibrated atmospheric darkness: keeps moonlit sky, rose window & misty valley razor-bright while deepening caves & boss arenas!
      let targetDark = currentSection === 2 ? 0.25 : 0.20;
      if (player) {
        const px = player.x + player.width * 0.5;
        const py = player.y + player.height;
        // Underground caves & secret tunnels get genuinely deep, moody darkness!
        if (currentSection === 2 && py > 565) {
          targetDark += 0.22;
        }
        // Zone 5: The Cursed Courtyard feels extra ominous
        if (currentSection === 2 && px >= 7760 && px <= 9420) {
          targetDark += 0.12;
        }
      }
      if (golemBoss && golemBoss.engaged && !golemBoss.defeated) {
        targetDark += 0.14 + (golemBoss.phase >= 3 ? 0.06 : 0);
      }
      if (story && story.isActive && story.isActive()) {
        targetDark -= 0.10;
      }
      if (this.skyFlashAlpha > 0.02) {
        targetDark -= this.skyFlashAlpha * 0.50;
      }
      targetDark = Math.max(0.10, Math.min(0.56, targetDark));
      this.darknessLevel += (targetDark - this.darknessLevel) * 0.08;

      sctx.globalCompositeOperation = 'source-over';
      sctx.globalAlpha = 1;
      sctx.clearRect(0, 0, sw, sh);
      sctx.fillStyle = `rgba(2, 5, 16, ${this.darknessLevel.toFixed(3)})`;
      sctx.fillRect(0, 0, sw, sh);

      // Carve organic light pools cleanly for moon, rose window, lanterns, crystals & subtle Nero silhouette
      sctx.globalCompositeOperation = 'destination-out';

      // Full Moon & backlit mist stays luminous & crystal clear
      const moonU = currentSection === 1 ? 0.65 : 0.35;
      const moonV = currentSection === 1 ? 0.21 : 0.17;
      const moonCx = sw * moonU;
      const moonCy = sh * moonV;
      const moonRad = sh * 0.50;
      sctx.globalAlpha = 0.92;
      sctx.drawImage(STAMP_CUTOUT, moonCx - moonRad * 1.2, moonCy - moonRad, moonRad * 2.4, moonRad * 2.0);

      if (currentSection === 2) {
        // Cathedral glowing cyan rose window stays razor-bright!
        const cathCx = sw * 0.80;
        const cathCy = sh * 0.38;
        const cathRad = sh * 0.34;
        sctx.globalAlpha = 0.82;
        sctx.drawImage(STAMP_CUTOUT, cathCx - cathRad, cathCy - cathRad, cathRad * 2, cathRad * 2);
      }

      // Subtle, natural Nero visibility cutout (NO giant glowing spotlight!)
      if (player && !player.isDead) {
        const nsx = ((player.x + player.width * 0.5) - camX) * sc;
        const nsy = ((player.y + player.height * 0.44) - camY) * sc;
        const activeCombat = (player.dashTimer > 0 || player.attackTimer > 0);
        const nr = (activeCombat ? 148 : 114) * sc;
        sctx.globalAlpha = activeCombat ? 0.85 : 0.58;
        sctx.drawImage(STAMP_CUTOUT, nsx - nr, nsy - nr, nr * 2, nr * 2);
      }

      // Dynamic world lights (lanterns, blue crystals, Save Statues, Nyra, enemy glows)
      const count = this.lightCount;
      for (let i = 0; i < count; i++) {
        const l = this.lights[i];
        const lx = (l.x - camX) * sc;
        const ly = (l.y - camY) * sc;
        const lr = l.r * sc * 1.25;
        if (lx + lr < -10 || lx - lr > sw + 10 || ly + lr < -10 || ly - lr > sh + 10) continue;
        sctx.globalAlpha = Math.min(0.95, 0.38 + l.intensity * 0.95);
        sctx.drawImage(STAMP_CUTOUT, lx - lr, ly - lr, lr * 2, lr * 2);
      }

      sctx.globalCompositeOperation = 'source-over';
      sctx.globalAlpha = 1;

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(this.shadowCanvas, 0, 0, this.viewWidth, this.viewHeight);
      ctx.restore();
    }

    renderWorldLights(ctx, camX, camY, graphicsConfig) {
      const count = this.lightCount;
      if (count === 0) return;

      const isLow = graphicsConfig && graphicsConfig.label === 'LOW';
      const useBloom = !!(graphicsConfig && graphicsConfig.bloom);
      const isDarkOn = !(graphicsConfig && graphicsConfig.darkShader === false);
      const detailTier = (graphicsConfig && graphicsConfig.detailLevel) ? graphicsConfig.detailLevel : 0;
      const darkPop = isDarkOn ? 1.10 : 1.0;
      const bloomBoost = (useBloom ? (detailTier >= 3 ? 1.02 : 0.98) : 0.90) * darkPop;
      const vW = this.viewWidth;
      const vH = this.viewHeight;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < count; i++) {
        const l = this.lights[i];
        const sx = l.x - camX;
        const sy = l.y - camY;
        const r = l.r * (isLow ? 0.86 : (useBloom ? 1.06 : 1.0));
        if (sx + r < -28 || sx - r > vW + 28 || sy + r < -28 || sy - r > vH + 28) continue;

        const stamp = LIGHT_STAMPS[l.colorKey] || LIGHT_STAMPS.cyan;
        ctx.globalAlpha = Math.min(0.64, l.intensity * bloomBoost);
        ctx.drawImage(stamp, sx - r, sy - r, r * 2, r * 2);

        if ((useBloom || isDarkOn) && l.intensity >= 0.34) {
          const core = CORE_STAMPS[l.colorKey] || CORE_STAMPS.cyan;
          const cr = r * 0.30;
          ctx.globalAlpha = Math.min(0.36, l.intensity * (detailTier >= 3 ? 0.36 : 0.28));
          ctx.drawImage(core, sx - cr, sy - cr, cr * 2, cr * 2);
        }
      }

      ctx.restore();
    }

    // === BACKLIT MOONLIT CHASM MIST (Drawn AFTER sky/cathedral BG and BEFORE foreground bridges & Nero!) ===
    renderBacklitValleyMist(ctx, time, graphicsConfig) {
      if (graphicsConfig && (graphicsConfig.darkShader === false || graphicsConfig.lowRam)) return;
      if (!this.valleyMistCanvas) return;
      const pulse = 0.88 + Math.sin(time * 0.75) * 0.12;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.85 * pulse;
      ctx.drawImage(this.valleyMistCanvas, 0, 0, this.viewWidth, this.viewHeight);
      ctx.restore();
    }

    // === 100% CORS-PROOF GPU GOTHIC REALISM POST-PROCESSOR ===
    // Filmic S-Curve Contrast (`overlay`), Obsidian Shadow Crush (`multiply`), & Selective Highlight Bloom!
    renderGothicRealismPass(ctx, sourceCanvas, graphicsConfig) {
      if (!sourceCanvas || (graphicsConfig && graphicsConfig.darkShader === false)) return;
      const isLow = graphicsConfig && (graphicsConfig.lowRam || graphicsConfig.label === 'LOW');
      const pw = this.postCanvas.width;
      const ph = this.postCanvas.height;
      const bw = this.bloomCanvas.width;
      const bh = this.bloomCanvas.height;
      const vW = this.viewWidth;
      const vH = this.viewHeight;

      // 1. Snapshot the rendered world frame to offscreen GPU surface (100% CORS-safe — never calls getImageData!)
      this.postCtx.globalCompositeOperation = 'source-over';
      this.postCtx.globalAlpha = 1;
      this.postCtx.imageSmoothingEnabled = true;
      this.postCtx.imageSmoothingQuality = 'medium';
      this.postCtx.drawImage(sourceCanvas, 0, 0, sourceCanvas.width, sourceCanvas.height, 0, 0, pw, ph);

      // 2. Filmic Gothic S-Curve Pass (`overlay` self-blend: crushes milky greys into deep ink-black obsidian
      //    while boosting bright moon, blue rose window, crystals, white hair & red cape highlights!)
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = isLow ? 0.26 : 0.42;
      ctx.drawImage(this.postCanvas, 0, 0, pw, ph, 0, 0, vW, vH);

      // 3. Obsidian Shadow Depth Pass (`multiply` at subtle alpha: pushes dark stone & arches to true gothic black!)
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = isLow ? 0.11 : 0.18;
      ctx.drawImage(this.postCanvas, 0, 0, pw, ph, 0, 0, vW, vH);

      // 4. Soft Selective Highlight Bloom (1/4-res double-squashed highlight extraction -> electric moon/crystal halation!)
      // Respect the active preset: when bloom is OFF, skip the extra downsample/composite passes.
      // This avoids doing three full-screen draws on MEDIUM/HIGH presets that explicitly disable bloom.
      if (!isLow && graphicsConfig && graphicsConfig.bloom === true) {
        const bctx = this.bloomCtx;
        bctx.globalCompositeOperation = 'source-over';
        bctx.globalAlpha = 1;
        bctx.drawImage(this.postCanvas, 0, 0, pw, ph, 0, 0, bw, bh);
        bctx.globalCompositeOperation = 'multiply';
        bctx.drawImage(this.bloomCanvas, 0, 0, bw, bh);
        bctx.drawImage(this.bloomCanvas, 0, 0, bw, bh);
        bctx.globalCompositeOperation = 'source-over';

        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (graphicsConfig && graphicsConfig.bloom) ? 0.34 : 0.24;
        ctx.drawImage(this.bloomCanvas, 0, 0, bw, bh, 0, 0, vW, vH);
      }

      ctx.restore();
    }

    renderScreenGrading(ctx, graphicsConfig, time = 0) {
      const isDarkOn = !(graphicsConfig && graphicsConfig.darkShader === false);
      const gradeMode = graphicsConfig ? graphicsConfig.screenGrading : 'full';
      const isLow = !gradeMode || (graphicsConfig && graphicsConfig.label === 'LOW');
      const isLight = gradeMode === 'light';
      const detailTier = (graphicsConfig && graphicsConfig.detailLevel) ? graphicsConfig.detailLevel : 0;
      const vW = this.viewWidth;
      const vH = this.viewHeight;

      if (!isLow && !isLight && this.moonWashCanvas) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (detailTier >= 2 ? 0.62 : 0.76) * (isDarkOn ? 0.72 : 1.0);
        ctx.drawImage(this.moonWashCanvas, 0, 0, vW, vH);
        ctx.restore();
      }

      if (isDarkOn) {
        // Subtle creeping dark chasm mist along the very bottom abyss edge
        if (!isLow) {
          ctx.save();
          ctx.globalAlpha = 0.42 + this.threatLevel * 0.22;
          const span = vW + 240;
          for (let i = 0; i < 4; i++) {
            const tx = ((i * 250 - time * (11 + i * 3)) % span + span) % span - 160;
            const ty = vH - 52 + Math.sin(time * 0.9 + i * 1.7) * 4;
            ctx.drawImage(STAMP_DARK_TENDRIL, tx, ty, 220, 72);
          }
          ctx.restore();
        }

        // Crisp Obsidian Gothic Vignette (crystal clear center, dramatic dark corners!)
        if (this.horrorVignetteCanvas) {
          ctx.drawImage(this.horrorVignetteCanvas, 0, 0, vW, vH);
        }

        // Dynamic Horror Heartbeat Crimson Danger Aura (only when enemies attack, Boss fights, or Low HP!)
        if (this.threatLevel > 0.04 && this.dangerCrimsonCanvas) {
          const cyc = (time * (1.05 + this.threatLevel * 0.45)) % 1.0;
          const beat1 = Math.exp(-Math.pow((cyc - 0.14) * 14, 2));
          const beat2 = Math.exp(-Math.pow((cyc - 0.34) * 16, 2)) * 0.72;
          const pulse = 0.42 + (beat1 + beat2) * 0.58;
          ctx.save();
          ctx.globalAlpha = Math.min(0.82, this.threatLevel * pulse * 0.80);
          ctx.drawImage(this.dangerCrimsonCanvas, 0, 0, vW, vH);
          ctx.restore();
        }

        // V18: the old HIGH-only tiled grain (~45 draws) is gone — the
        // 1-draw full-frame grain at the end of this function replaces it
        // on EVERY preset at full strength (see below).
      } else {
        const mergedFrame = (!isLight && detailTier >= 1) ? this.frameOverlayRich : this.frameOverlayBase;
        if (mergedFrame) {
          ctx.drawImage(mergedFrame, 0, 0, vW, vH);
        } else if (this.vignetteCanvas) {
          ctx.drawImage(this.vignetteCanvas, 0, 0, vW, vH);
        }
      }

      if (this.skyFlashAlpha > 0.008) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(${this.skyFlashRgb}, ${this.skyFlashAlpha})`;
        ctx.fillRect(0, 0, vW, vH);
        ctx.restore();
      }

      if (this.transitionFlash > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(125, 211, 252, ${this.transitionFlash * 0.24})`;
        ctx.fillRect(0, 0, vW, vH);
        ctx.restore();
      }

      // V18: film grain + colour grade — cheap effects, ON for EVERY preset
      // (Low, Medium, High) at full strength, NO menu toggle by design.
      // Grain: ONE full-screen draw of the view-sized noise canvas,
      // source-over at 0.06, offset a few px per frame so it shimmers.
      // Grade: ONE draw of the cached tint canvas, alpha breathing slowly.
      // Together +2 draws/frame on every preset (LOW included).
      if (this.grainNoiseCanvas) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.06;
        const gox = -((Math.floor(time * 24) * 37) % 16);
        const goy = -((Math.floor(time * 24) * 53) % 16);
        ctx.drawImage(this.grainNoiseCanvas, gox, goy);
        ctx.restore();
      }
      if (this.v18GradeCanvas) {
        ctx.save();
        ctx.globalAlpha = 0.85 + Math.sin(time * 0.11) * 0.15;
        ctx.drawImage(this.v18GradeCanvas, 0, 0, vW, vH);
        ctx.restore();
      }
    }
  }

  ECHO.LightingSystem = LightingSystem;
})(window.ECHO);
