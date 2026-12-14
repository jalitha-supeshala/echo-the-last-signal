window.ECHO = window.ECHO || {};

(function (ECHO) {
  function makeGlowStamp(r, g, b, innerAlpha) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const gctx = c.getContext('2d');
    const grad = gctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${innerAlpha})`);
    grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${innerAlpha * 0.35})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 64, 64);
    return c;
  }

  function boxesOverlap(a, b) {
    if (!a || !b) return false;
    const aw = a.w !== undefined ? a.w : a.width;
    const ah = a.h !== undefined ? a.h : a.height;
    const bw = b.w !== undefined ? b.w : b.width;
    const bh = b.h !== undefined ? b.h : b.height;
    return a.x < b.x + bw && a.x + aw > b.x && a.y < b.y + bh && a.y + ah > b.y;
  }

  const STAMP_GOLD = makeGlowStamp(250, 204, 21, 0.92);
  const STAMP_ORANGE = makeGlowStamp(251, 146, 60, 0.92);
  const STAMP_CYAN = makeGlowStamp(56, 189, 248, 0.92);
  const STAMP_ICE = makeGlowStamp(186, 230, 253, 0.88);
  const STAMP_HEAL = makeGlowStamp(74, 222, 128, 0.92);

  class WorldObjects {
    constructor(assets) {
      this.assets = assets;
      this.coins = 0;
      this.memoryFragments = 0;
      this._chainStripCache = null;
      this._chainStripSrc = null;
      this._renderDpr = 1;
      this._propScale = 1.0;
      this._propCache = {};
      this.resetFromLevel(null, true);
    }

    setRenderDpr(dpr, propScale = 1.0) {
      const next = (dpr || 1) * (propScale || 1.0);
      if (Math.abs(next - this._renderDpr) > 0.04 || Math.abs((propScale || 1.0) - this._propScale) > 0.04) {
        this._renderDpr = next;
        this._propScale = propScale || 1.0;
        for (const k in this._propCache) {
          const e = this._propCache[k];
          if (e && e.canvas) { e.canvas.width = 0; e.canvas.height = 0; }
          delete this._propCache[k];
        }
      }
    }

    _getDprProp(cacheKey, img, drawW, drawH) {
      if (!img) return null;
      const tw = Math.max(1, Math.min(img.width, Math.ceil(drawW * this._renderDpr)));
      const th = Math.max(1, Math.min(img.height, Math.ceil(drawH * this._renderDpr)));
      if (tw >= img.width * 0.90 && th >= img.height * 0.90) return img;
      const entry = this._propCache[cacheKey];
      if (entry && entry.src === img && entry.w === tw && entry.h === th) return entry.canvas;
      const c = document.createElement('canvas');
      c.width = tw;
      c.height = th;
      const pctx = c.getContext('2d');
      pctx.imageSmoothingEnabled = true;
      pctx.imageSmoothingQuality = this._propScale < 0.9 ? 'medium' : 'high';
      pctx.drawImage(img, 0, 0, tw, th);
      this._propCache[cacheKey] = { src: img, w: tw, h: th, canvas: c };
      return c;
    }

    _getChainStrip() {
      const hanging = this.assets.get('hanging_chain');
      if (!hanging) return null;
      if (this._chainStripSrc === hanging && this._chainStripCache) return this._chainStripCache;

      const cropH = Math.max(16, Math.floor(hanging.height * 0.46));
      const cropW = Math.max(16, Math.floor(hanging.width * 0.42));
      const startX = Math.floor((hanging.width - cropW) * 0.5);
      const c = document.createElement('canvas');
      c.width = cropW;
      c.height = cropH;
      const cctx = c.getContext('2d');
      cctx.drawImage(hanging, startX, 0, cropW, cropH, 0, 0, cropW, cropH);

      this._chainStripSrc = hanging;
      this._chainStripCache = c;
      return c;
    }

    _drawRealChain(ctx, x1, y1, x2, y2, chainWidth = 14, clipTopY = -9999) {
      let sx = x1;
      let sy = y1;
      // Clip off-screen upper sky chain links cleanly (saves ~25 draw calls per spike wheel!)
      if (sy < clipTopY && y2 > clipTopY) {
        const t = (clipTopY - sy) / Math.max(1, y2 - sy);
        sx = x1 + (x2 - x1) * t;
        sy = clipTopY;
      }
      const dx = x2 - sx;
      const dy = y2 - sy;
      const len = Math.hypot(dx, dy);
      if (len < 2) return;

      const strip = this._getChainStrip();
      const angle = Math.atan2(dy, dx) - Math.PI * 0.5;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(angle);

      if (strip) {
        const segH = Math.max(18, chainWidth * (strip.height / Math.max(1, strip.width)));
        for (let y = 0; y < len; y += segH - 2) {
          const rem = Math.min(segH, len - y);
          const frac = Math.max(0.08, rem / segH);
          ctx.drawImage(
            strip,
            0, 0, strip.width, strip.height * frac,
            -chainWidth * 0.5, y, chainWidth, rem
          );
        }
      } else {
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2.4;
        for (let y = 0; y < len; y += 10) {
          ctx.strokeRect(-3, y, 6, 8);
        }
      }
      ctx.restore();
    }

    // Fast zero-allocation tiled gothic stone support column (no per-frame gradient allocation!)
    _drawSeamlessStoneColumn(ctx, img, x, topY, bottomY, width) {
      const totalH = bottomY - topY;
      if (totalH <= 4) return;

      const srcY = Math.floor(img.height * 0.24);
      const srcH = Math.max(16, Math.floor(img.height * 0.60));
      const drawW = width + 14;
      const drawX = x - 7;
      const segH = Math.max(40, drawW * (srcH / img.width));

      for (let cy = topY; cy < bottomY; cy += segH - 3) {
        const rem = Math.min(segH, bottomY - cy);
        const frac = Math.max(0.08, rem / segH);
        ctx.drawImage(
          img,
          0, srcY, img.width, srcH * frac,
          drawX, cy, drawW, rem
        );
      }

      // Fast two-band underside architectural shadow
      ctx.fillStyle = 'rgba(3, 6, 16, 0.62)';
      ctx.fillRect(x - 2, topY + 10, width + 4, 10);
      ctx.fillStyle = 'rgba(3, 6, 16, 0.28)';
      ctx.fillRect(x - 2, topY + 20, width + 4, 12);

      // V14: the V13 rim/wash/right-edge is REVERTED — on the phone
      // it read as two small lines on both sides of every old pillar.
      // The columns are plain tiled stone_pillar again; the one black
      // bar that mattered (the V10 willow pillar) is dressed with
      // moss + vines in ParallaxRenderer instead.
    }

    // Ground-aligned walkable landing pillar (shifted up -14px so Nero's boots rest firmly on stone!)
    _drawWalkablePillar(ctx, img, sp) {
      const drawW = sp.w + 18;
      const drawX = sp.x - 9;
      const visualTop = sp.y - 14;

      const capSrcH = Math.floor(img.height * 0.30);
      const capDrawH = Math.max(38, drawW * (capSrcH / img.width));
      ctx.drawImage(
        img,
        0, 0, img.width, capSrcH,
        drawX, visualTop, drawW, capDrawH
      );

      const shaftTop = visualTop + capDrawH - 4;
      const shaftBottom = sp.y + sp.h + 44;
      if (shaftBottom > shaftTop) {
        const srcY = Math.floor(img.height * 0.28);
        const srcH = Math.max(16, Math.floor(img.height * 0.56));
        const segH = Math.max(40, drawW * (srcH / img.width));
        for (let cy = shaftTop; cy < shaftBottom; cy += segH - 3) {
          const rem = Math.min(segH, shaftBottom - cy);
          const frac = Math.max(0.08, rem / segH);
          ctx.drawImage(
            img,
            0, srcY, img.width, srcH * frac,
            drawX, cy, drawW, rem
          );
        }
        // V14: V13 rim/wash/right-edge REVERTED here too (see above).
      }
    }

    // Forged-iron Gothic Lamp Post grounding every freestanding Orange Lantern to the stone floor!
    _drawGothicLampPost(ctx, postX, topY, baseY) {
      const postH = baseY - topY;
      if (postH < 8) return;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(2, 6, 16, 0.55)';
      ctx.beginPath();
      ctx.ellipse(postX, baseY + 2, 11, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main forged dark-iron vertical shaft
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(postX - 2.4, topY, 4.8, postH);
      // Moonlight metallic edge rim
      ctx.fillStyle = 'rgba(148, 185, 225, 0.35)';
      ctx.fillRect(postX - 2.4, topY, 1.3, postH);

      // Decorative collar rings
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(postX - 4.2, topY + 14, 8.4, 3);
      ctx.fillRect(postX - 4.2, baseY - 18, 8.4, 3);

      // Bolted gothic iron pedestal base firmly seated into stone
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(postX - 6.5, baseY - 9, 13, 9);
      ctx.fillRect(postX - 9, baseY - 4, 18, 5);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.25)';
      ctx.fillRect(postX - 6.5, baseY - 9, 13, 1.2);

      // Pointed gothic spire finial on top of post
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(postX - 3.5, topY + 2);
      ctx.lineTo(postX, topY - 9);
      ctx.lineTo(postX + 3.5, topY + 2);
      ctx.closePath();
      ctx.fill();
    }

    resetFromLevel(level, resetTotals = false) {
      if (resetTotals) {
        this.coins = 0;
        this.memoryFragments = 0;
      }
      this.activeColliders = [];
      this.lootDrops = [];
      this.debrisShards = [];
      this.nearInteractable = false;

      this.crumblingPlatforms = (level && level.crumblingPlatforms ? level.crumblingPlatforms : []).map((cp) => ({
        ...cp,
        originY: cp.y,
        state: 'idle',
        timer: 0,
        shakeX: 0,
        fallVy: 0,
        alpha: 1
      }));

      this.stonePillars = (level && level.stonePillars ? level.stonePillars : []).map((sp) => ({ ...sp }));

      this.gearPuzzles = (level && level.gearPuzzles ? level.gearPuzzles : []).map((gp) => ({
        ...gp,
        activated: false,
        progress: 0,
        gearAngle: 0
      }));

      this.spikeWheels = (level && level.spikeWheels ? level.spikeWheels : []).map((sw) => ({
        ...sw,
        angle: 0,
        spin: 0,
        bobX: sw.x,
        bobY: sw.y + sw.chainLen
      }));

      // V40 (Jalitha): crumbling platforms that sit directly under a
      // swinging spiked wheel are SILENT — their crack/crumble sound
      // (ui_floor) was the "wheel creak" she kept hearing near W2
      // (x2755, under wheel x2810) and W6 (x8645, under wheel
      // x8695). Computed from the wheel swing span (anchor x +/-
      // chainLen * sin(swingAmp)), so it stays right if the level
      // data ever moves a wheel. The shake, shards, camera shake
      // and the fall itself are untouched; only the sound is gone.
      // Platforms with no wheel overhead (x3785 control, x8295)
      // still sound, so the crumble cue still exists in the game.
      for (const cp of this.crumblingPlatforms) {
        cp.quiet = (level && level.spikeWheels ? level.spikeWheels : []).some((sw) => {
          const swing = (sw.chainLen || 0) * Math.sin(sw.swingAmp || 0.12);
          return cp.x < sw.x + swing && cp.x + cp.w > sw.x - swing;
        });
      }

      this.spikeHazards = (level && level.spikeHazards ? level.spikeHazards : []).map((sh) => ({ ...sh }));

      this.crates = (level && level.crates ? level.crates : []).map((c) => ({
        ...c,
        size: c.size || 38,
        broken: false
      }));

      this.fragments = (level && level.memoryFragments ? level.memoryFragments : []).map((mf) => ({
        ...mf,
        collected: false
      }));

      this.runeGates = (level && level.runeGates ? level.runeGates : []).map((rg) => ({
        ...rg,
        activatedCount: 0,
        unlocked: false,
        shatterTimer: 0
      }));

      this.crystalSwitches = (level && level.crystalSwitches ? level.crystalSwitches : []).map((cs) => ({
        ...cs,
        activated: false,
        cooldown: 0,
        hitFlash: 0,
        lastHitAttackId: -1
      }));

      this.barricades = (level && level.barricades ? level.barricades : []).map((b) => ({
        ...b,
        hp: b.hp || 2,
        maxHp: b.hp || 2,
        broken: false,
        hitFlash: 0,
        lastHitAttackId: -1
      }));

      this.beamPulses = [];
      this.saveStatues = (level && level.saveStatues ? level.saveStatues : []).map((st) => ({
        ...st,
        lit: false,
        litGlow: 0,
        near: false
      }));
      this.startArchway = (level && level.startArchway) ? level.startArchway : null;
      // V46: Section 2 entry decor props (decor only, no collision).
      this.entryProps = (level && level.entryProps) ? level.entryProps : null;

      this.grassClusters = [];
      if (level && level.grassZones) {
        for (const z of level.grassZones) {
          const inset = 30;
          const startX = z.x + inset;
          const endX = z.x + z.w - inset;
          if (endX <= startX) continue;
          const step = z.step || 54;
          for (let gx = startX; gx <= endX; gx += step) {
            const seed = (gx * 37) % 100;
            this.grassClusters.push({
              x: gx,
              y: z.y,
              scale: (z.scale || 0.85) * (0.86 + (seed % 20) * 0.01),
              flip: seed % 2 === 0,
              phase: seed * 0.14,
              bend: 0,
              bendVel: 0
            });
          }
        }
      }
    }

    resetHazardsOnRespawn() {
      for (const cp of this.crumblingPlatforms) {
        cp.y = cp.originY;
        cp.state = 'idle';
        cp.timer = 0;
        cp.shakeX = 0;
        cp.fallVy = 0;
        cp.alpha = 1;
      }
      for (let i = 0; i < this.crystalSwitches.length; i++) {
        const cs = this.crystalSwitches[i];
        if (cs.bossStun) {
          cs.activated = false;
          cs.cooldown = 0;
          cs.hitFlash = 0;
        }
      }
    }

    // V30: world SFX — plays a loaded file via AudioManager, falls back
    // to a synth cue for a few sounds, stays silent (never crashes) when
    // no audio manager is attached (audio is set by main.js).
    _sfx(key, rate = 1, volScale = 1) {
      if (this.audio) this.audio.playGameSfx(key, rate, volScale);
    }

    _breakCrate(c, player, particles, camera) {
      c.broken = true;
      this._sfx('ui_crate'); // V30: wooden crate splinters + debris
      if (camera) camera.shake(3.4, 0.12);
      this._spawnShards(c.x, c.y - c.size * 0.5, '#92400e', 12);
      if (particles) {
        particles.emit(c.x, c.y - c.size * 0.5, 14, {
          type: 'spark', color: '#fde047', minSpeed: 50, maxSpeed: 175, minSize: 1.5, maxSize: 2.6, life: 0.40, gravity: 115
        });
      }
      const needHeal = player.health < 90 && (c.dropHealth || Math.random() < 0.45);
      this.spawnLoot(c.x, c.y - 14, c.coins || 3, needHeal ? 1 : 0);
    }

    // Bulletproof Crate Smash Detection (Works on Slash, Golden Dash, OR Slide — 100% reliable!)
    _checkCrateSmash(player, input, particles, camera) {
      if (!player || player.isDead || player.isRespawning) return;

      const atk = typeof player.getAttackHitbox === 'function' ? player.getAttackHitbox() : null;
      const isSlashing = Boolean(atk)
        || Boolean(player.isAttacking)
        || (player.attackTimer > 0)
        || (player.slashTimer > 0)
        || player.state === 'attack'
        || player.state === 'slash'
        || player.state === 'skill'
        || Boolean(input && (input.attackPressed || input.slashPressed || input.attack || input.slash));

      const isRushing = (player.dashTimer > 0)
        || Boolean(player.isDashing)
        || player.state === 'dash'
        || (player.slideTimer > 0)
        || Boolean(player.isSliding)
        || player.state === 'slide'
        || Boolean(input && (input.dashPressed || input.slidePressed));

      if (!isSlashing && !isRushing) return;

      const pw = player.width || 28;
      const ph = player.height || 48;
      const dir = player.facing || 1;

      const slashReachBox = isSlashing
        ? {
            x: dir > 0 ? player.x - 18 : player.x - 62,
            y: player.y - 14,
            w: pw + 80,
            h: ph + 24
          }
        : null;

      const rushBox = isRushing
        ? {
            x: player.x - 24,
            y: player.y - 10,
            w: pw + 48,
            h: ph + 16
          }
        : null;

      for (let i = 0; i < this.crates.length; i++) {
        const c = this.crates[i];
        if (c.broken) continue;
        const crateBox = {
          x: c.x - c.size * 0.5 - 12,
          y: c.y - c.size - 10,
          w: c.size + 24,
          h: c.size + 16
        };
        if (
          (atk && boxesOverlap(atk, crateBox)) ||
          (slashReachBox && boxesOverlap(slashReachBox, crateBox)) ||
          (rushBox && boxesOverlap(rushBox, crateBox))
        ) {
          this._breakCrate(c, player, particles, camera);
        }
      }
    }

    updatePrePlayer(player, input, particles, camera) {
      // Safe fallback if invoked with legacy 3-arg signature
      if (input && typeof input.emit === 'function') {
        camera = particles;
        particles = input;
        input = null;
      }
      this._checkCrateSmash(player, input, particles, camera);
    }

    getColliders(basePlatforms, extraColliders) {
      this.activeColliders.length = 0;
      for (let i = 0; i < basePlatforms.length; i++) {
        this.activeColliders.push(basePlatforms[i]);
      }
      for (let i = 0; i < this.stonePillars.length; i++) {
        this.activeColliders.push(this.stonePillars[i]);
      }
      for (let i = 0; i < this.crumblingPlatforms.length; i++) {
        const cp = this.crumblingPlatforms[i];
        if (cp.state === 'idle' || cp.state === 'shaking') {
          this.activeColliders.push(cp);
        }
      }
      // Zero-GC reusable collider boxes (eliminates ~20 per-frame heap allocations!)
      for (let i = 0; i < this.crates.length; i++) {
        const c = this.crates[i];
        if (!c.broken) {
          if (!c._col) {
            c._col = { x: c.x - c.size * 0.5 + 4, y: c.y - c.size + 4, w: c.size - 8, h: c.size - 4, isCrate: true };
          }
          this.activeColliders.push(c._col);
        }
      }
      for (let i = 0; i < this.gearPuzzles.length; i++) {
        const gp = this.gearPuzzles[i];
        if (!gp.noBridge && gp.bridgeW > 0 && gp.progress > 0.72) {
          const curY = gp.bridgeY + (1 - gp.progress) * gp.startOffsetY;
          if (!gp._bridgeCol) {
            gp._bridgeCol = { x: gp.bridgeX, y: curY, w: gp.bridgeW, h: gp.bridgeH, style: 'bridge', isGearBridge: true };
          } else {
            gp._bridgeCol.y = curY;
          }
          this.activeColliders.push(gp._bridgeCol);
        }
        if (gp.gate) {
          const g = gp.gate;
          if (!gp._wallCol) {
            gp._wallCol = { x: g.x - 10, y: g.wallTopY, w: g.w + 20, h: g.y - g.wallTopY, isGateWall: true };
          }
          this.activeColliders.push(gp._wallCol);

          const curGateY = g.y - gp.progress * (g.liftHeight || 122);
          if (!gp._gateCol) {
            gp._gateCol = { x: g.x, y: curGateY, w: g.w, h: g.h, isIronGate: true };
          } else {
            gp._gateCol.y = curGateY;
          }
          this.activeColliders.push(gp._gateCol);
        }
      }
      for (let i = 0; i < this.runeGates.length; i++) {
        const rg = this.runeGates[i];
        if (!rg.unlocked) {
          if (!rg._col) {
            rg._col = { x: rg.x, y: rg.y, w: rg.w, h: rg.h, isRuneGate: true };
          }
          this.activeColliders.push(rg._col);
        }
      }
      for (let i = 0; i < this.barricades.length; i++) {
        const b = this.barricades[i];
        if (!b.broken) {
          if (!b._col) {
            b._col = { x: b.x - b.w * 0.5 + 4, y: b.y - b.h + 4, w: b.w - 8, h: b.h - 4, isBarricade: true };
          }
          this.activeColliders.push(b._col);
        }
      }
      if (extraColliders && extraColliders.length > 0) {
        for (let i = 0; i < extraColliders.length; i++) {
          this.activeColliders.push(extraColliders[i]);
        }
      }
      return this.activeColliders;
    }

    spawnLoot(x, y, coinCount, healCount) {
      for (let i = 0; i < coinCount; i++) {
        const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.3;
        const speed = 110 + Math.random() * 145;
        this.lootDrops.push({
          type: 'coin',
          x: x + (Math.random() - 0.5) * 10,
          y: y - 4,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          value: 1,
          age: 0,
          collected: false
        });
      }
      for (let i = 0; i < healCount; i++) {
        this.lootDrops.push({
          type: 'health',
          x,
          y: y - 6,
          vx: (Math.random() - 0.5) * 85,
          vy: -220 - Math.random() * 55,
          value: 18,
          age: 0,
          collected: false
        });
      }
    }

    _spawnShards(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        this.debrisShards.push({
          x: x + (Math.random() - 0.5) * 20,
          y: y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 240,
          vy: -115 - Math.random() * 185,
          size: 3.5 + Math.random() * 4.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 14,
          color,
          life: 0.65 + Math.random() * 0.4
        });
      }
    }

    updatePostPlayer(dt, time, player, input, colliders, particles, camera, callbacks, effects, golemBoss, enemies) {
      // Check crate smash again AFTER player.update so newly-triggered slashes break instantly!
      this._checkCrateSmash(player, input, particles, camera);

      const atk = typeof player.getAttackHitbox === 'function' ? player.getAttackHitbox() : null;
      const px = player.x + player.width * 0.5;
      const py = player.y + player.height;
      this.nearInteractable = false;

      for (let i = 0; i < this.grassClusters.length; i++) {
        const g = this.grassClusters[i];
        if (Math.abs(g.x - px) < 34 && Math.abs(g.y - py) < 26 && Math.abs(player.vx) > 25) {
          const push = Math.sign(player.vx || player.facing) * Math.min(1, Math.abs(player.vx) / 230) * 0.24;
          g.bendVel += (push - g.bend) * 18 * dt;
        }
        const acc = -30 * g.bend - 6.2 * g.bendVel;
        g.bendVel += acc * dt;
        g.bend += g.bendVel * dt;
      }

      for (let i = 0; i < this.crumblingPlatforms.length; i++) {
        const cp = this.crumblingPlatforms[i];
        if (cp.state === 'idle') {
          if (!player.isDead && player.onGround) {
            const feetOnTop = Math.abs(py - cp.y) <= 5;
            const horizOverlap = player.x + player.width > cp.x + 4 && player.x < cp.x + cp.w - 4;
            if (feetOnTop && horizOverlap) {
              cp.state = 'shaking';
              cp.timer = cp.crumbleTime || 0.72;
              if (!cp.quiet) this._sfx('ui_floor', 1, 0.7); // V30: floor cracks as Nero steps on it (V40: silent under wheels)
              if (camera) camera.shake(1.8, 0.12);
              this._spawnShards(cp.x + cp.w * 0.5, cp.y + cp.h, '#475569', 5);
            }
          }
        } else if (cp.state === 'shaking') {
          cp.timer -= dt;
          cp.shakeX = Math.sin(time * 68) * 3.4;
          if (Math.random() < 0.42 && particles) {
            particles.emit(cp.x + Math.random() * cp.w, cp.y + cp.h, 1, {
              type: 'smoke', color: 'rgba(148, 163, 184, 0.5)', minSpeed: 10, maxSpeed: 34, minSize: 3, maxSize: 6, life: 0.4, gravity: 180, growRate: 6, alpha: 0.5
            });
          }
          if (cp.timer <= 0) {
            cp.state = 'fallen';
            cp.timer = cp.respawnTime || 3.0;
            cp.shakeX = 0;
            cp.fallVy = 45;
            if (!cp.quiet) this._sfx('ui_floor', 0.85, 1.0); // V30: floor crumbles and falls away (V40: silent under wheels)
            this._spawnShards(cp.x + cp.w * 0.5, cp.y + 12, '#334155', 10);
            if (camera) camera.shake(3.0, 0.14);
          }
        } else if (cp.state === 'fallen') {
          cp.fallVy += 1150 * dt;
          cp.y += cp.fallVy * dt;
          cp.alpha = Math.max(0, cp.alpha - dt * 2.2);
          cp.timer -= dt;
          if (cp.timer <= 0) {
            cp.y = cp.originY;
            cp.fallVy = 0;
            cp.state = 'respawning';
            cp.alpha = 0;
          }
        } else if (cp.state === 'respawning') {
          cp.alpha = Math.min(1, cp.alpha + dt * 2.5);
          if (cp.alpha >= 1) {
            cp.alpha = 1;
            cp.state = 'idle';
          }
        }
      }

      for (let i = 0; i < this.gearPuzzles.length; i++) {
        const gp = this.gearPuzzles[i];
        if (!gp.activated) {
          const dist = Math.hypot(px - gp.leverX, (py - 20) - (gp.leverY - 16));
          gp.near = !player.isDead && dist < 175;
          const leverBox = { x: gp.leverX - 36, y: gp.leverY - 52, w: 72, h: 56 };
          const pulledBySlash = (atk && boxesOverlap(atk, leverBox))
            || (!player.isDead && dist < 74 && input && (input.slashPressed || input.attackPressed));
          const pulledByWave = Boolean(player.echoWaves && player.echoWaves.some((w) => boxesOverlap({ x: w.x - 18, y: w.y - 20, w: 36, h: 40 }, leverBox)));

          // Check if lever is locked by required courtyard enemies (supports single ID or full garrison array!)
          let remainingGuards = 0;
          if (enemies && enemies.length > 0) {
            if (Array.isArray(gp.requiredEnemyIds) && gp.requiredEnemyIds.length > 0) {
              for (let ei = 0; ei < enemies.length; ei++) {
                const en = enemies[ei];
                if (en && !en.dead && !en.removed && gp.requiredEnemyIds.indexOf(en.id) !== -1) {
                  remainingGuards++;
                }
              }
            } else if (gp.requiredEnemyId) {
              for (let ei = 0; ei < enemies.length; ei++) {
                const en = enemies[ei];
                if (en && en.id === gp.requiredEnemyId && !en.dead && !en.removed) {
                  remainingGuards = 1;
                  break;
                }
              }
            }
          }
          const lockedByGuard = remainingGuards > 0;
          gp.lockedByGuard = lockedByGuard;
          gp.remainingGuards = remainingGuards;
          if (gp.lockedToastCooldown > 0) gp.lockedToastCooldown = Math.max(0, gp.lockedToastCooldown - dt);

          if (pulledBySlash || pulledByWave) {
            if (lockedByGuard) {
              if (camera) camera.shake(2.4, 0.12);
              if (particles) {
                particles.emit(gp.leverX, gp.leverY - 22, 8, {
                  type: 'spark', color: '#f87171', minSpeed: 40, maxSpeed: 135, minSize: 1.4, maxSize: 2.3, life: 0.34, gravity: 90
                });
              }
              if (gp.lockedToastCooldown <= 0 && callbacks && callbacks.onToast) {
                gp.lockedToastCooldown = 1.6;
                const isSi = ECHO.getSubtitleLang ? (ECHO.getSubtitleLang() === 'si') : false;
                const baseMsg = isSi && gp.lockedToastSi ? gp.lockedToastSi : (gp.lockedToast || 'DEFEAT ALL GUARDS FIRST');
                const suffix = isSi ? ` (${remainingGuards} ඉතිරියි)` : ` (${remainingGuards} LEFT)`;
                callbacks.onToast(baseMsg + suffix);
              }
              continue;
            }
            gp.activated = true;
            this._sfx('ui_lever'); // V30: mechanical lever clunk + metal scrape
            if (effects) {
              effects.spawn('hit_spark', gp.leverX, gp.leverY - 24, { scale: 1.0 });
            }
            if (camera) {
              camera.shake(4.5, 0.35);
              if (camera.pulseZoom) camera.pulseZoom(0.05, 0.45);
            }
            if (particles) {
              particles.emit(gp.gearX, gp.gearY, 20, {
                type: 'spark', color: '#7dd3fc', minSpeed: 40, maxSpeed: 185, minSize: 1.5, maxSize: 2.7, life: 0.65, gravity: 60
              });
            }
            if (callbacks && callbacks.onToast) {
              callbacks.onToast(gp.toast || 'MECHANISM ACTIVATED');
            }
          }
        } else {
          gp.near = false;
          if (gp.progress < 1) {
            const wasProgress = gp.progress;
            gp.progress = Math.min(1, gp.progress + dt * 0.60);
            // V30: the small iron gate starts lifting — one metal grind as it moves.
            if (wasProgress <= 0.02 && gp.progress > 0.02 && !gp._gateSoundPlayed) {
              gp._gateSoundPlayed = true;
              this._sfx('ui_gate_small');
            }
            gp.gearAngle += dt * 3.6;
            if (gp.progress === 1 && camera) camera.shake(4.4, 0.20);
          } else {
            gp.gearAngle += dt * 0.25;
          }
        }

        // Lethal spikes along the underside of the lifted iron portcullis gate
        if (gp.gate && gp.progress > 0.15 && !player.isDead && !player.isRespawning) {
          const g = gp.gate;
          const curGateY = g.y - gp.progress * (g.liftHeight || 122);
          const gateBottomY = curGateY + g.h;
          const isLow = player.dashTimer > 0 && player.height <= (player.slideHeight || 28);
          const playerHeadBox = {
            x: player.x + 2,
            y: isLow ? player.y : (player.y - 16),
            w: player.width - 4,
            h: isLow ? player.height : (player.height + 16)
          };
          const gateSpikeBox = {
            x: g.x - 4,
            y: gateBottomY - 10,
            w: g.w + 8,
            h: 18
          };
          if (boxesOverlap(playerHeadBox, gateSpikeBox)) {
            player.isInvisible = false;
            player.die(particles, camera, 'hazard');
          }
        }
      }

      const playerAtkBox = player.getAttackHitbox();
      const playerDashBox = player.dashTimer > 0
        ? { x: player.x - 16, y: player.y - 6, w: player.width + 32, h: player.height + 10 }
        : null;

      for (let i = 0; i < this.crystalSwitches.length; i++) {
        const cs = this.crystalSwitches[i];
        if (cs.hitFlash > 0) cs.hitFlash = Math.max(0, cs.hitFlash - dt);
        if (cs.cooldown > 0) {
          cs.cooldown = Math.max(0, cs.cooldown - dt);
          if (cs.cooldown === 0 && cs.bossStun) cs.activated = false;
        }
        cs.near = false;
        if (cs.activated) continue;
        if (cs.bossStun && (!golemBoss || !golemBoss.engaged || golemBoss.dead)) continue;

        const cBox = { x: cs.x - 32, y: cs.y - cs.size - 8, w: 64, h: cs.size + 14 };
        const distC = Math.hypot(px - cs.x, py - (cs.y - cs.size * 0.5));
        cs.near = !player.isDead && distC < 195;
        const hitBySword = (playerAtkBox && playerAtkBox.attackId !== cs.lastHitAttackId && boxesOverlap(playerAtkBox, cBox))
          || (!player.isDead && distC < 74 && input && (input.slashPressed || input.attackPressed));
        const hitByDash = playerDashBox && boxesOverlap(playerDashBox, cBox);
        const hitByWave = Boolean(player.echoWaves && player.echoWaves.some((w) => boxesOverlap({ x: w.x - 18, y: w.y - 20, w: 36, h: 40 }, cBox)));

        if (hitBySword || hitByDash || hitByWave) {
          if (hitBySword && playerAtkBox) cs.lastHitAttackId = playerAtkBox.attackId;
          cs.activated = true;
          cs.hitFlash = 0.45;
          this._sfx('ui_crystal'); // V30: resonant crystal ring when Nero strikes the crystal
          if (cs.bossStun) cs.cooldown = cs.rechargeTime || 11.0;

          if (camera) camera.shake(4.2, 0.16);
          if (effects) effects.spawn('ice_burst', cs.x, cs.y - cs.size * 0.5, { scale: 1.1 });
          if (particles) {
            particles.emit(cs.x, cs.y - cs.size * 0.5, 18, {
              type: 'spark', color: '#7dd3fc', minSpeed: 50, maxSpeed: 195, minSize: 1.5, maxSize: 2.7, life: 0.55, gravity: 40
            });
          }

          if (cs.bossStun && golemBoss && golemBoss.engaged && !golemBoss.dead) {
            this.beamPulses.push({
              x1: cs.x, y1: cs.y - cs.size * 0.5,
              x2: golemBoss.getCenterX(), y2: golemBoss.y + 48,
              life: 0.48, maxLife: 0.48
            });
            golemBoss.stunByCrystal(particles, camera, effects);
            if (callbacks && callbacks.onToast) callbacks.onToast(cs.toast || 'BOSS STUNNED!');
          } else if (cs.targetGateId) {
            const gate = this.runeGates.find((g) => g.id === cs.targetGateId);
            if (gate && !gate.unlocked) {
              gate.activatedCount++;
              this.beamPulses.push({
                x1: cs.x, y1: cs.y - cs.size * 0.5,
                x2: gate.x + gate.w * 0.5, y2: gate.y + gate.h * 0.5,
                life: 0.65, maxLife: 0.65
              });
              if (gate.activatedCount >= (gate.requiredSwitches || 2)) {
                gate.unlocked = true;
                gate.shatterTimer = 0.55;
                this._sfx('ui_gate_first'); // V30: first (seal) gate shatters open — heavy stone/metal grind + rumble
                if (camera) {
                  camera.shake(7.2, 0.30);
                  if (camera.pulseZoom) camera.pulseZoom(0.05, 0.42);
                }
                if (effects) {
                  effects.spawn('ice_burst', gate.x + gate.w * 0.5, gate.y + gate.h * 0.5, { scale: 1.5 });
                  effects.spawn('lightning', gate.x + gate.w * 0.5, gate.y + gate.h * 0.5, { scale: 1.1 });
                }
                if (particles) {
                  particles.emit(gate.x + gate.w * 0.5, gate.y + gate.h * 0.5, 26, {
                    type: 'spark', color: '#bae6fd', minSpeed: 75, maxSpeed: 245, minSize: 1.6, maxSize: 3.0, life: 0.65, gravity: 75
                  });
                }
                if (callbacks && callbacks.onToast) callbacks.onToast(gate.toast || 'ECHO SEAL SHATTERED!');
              } else if (callbacks && callbacks.onToast) {
                callbacks.onToast(cs.toast || `ECHO CRYSTAL ACTIVATED (${gate.activatedCount}/${gate.requiredSwitches})`);
              }
            }
          }
        }
      }

      for (let i = 0; i < this.barricades.length; i++) {
        const b = this.barricades[i];
        b.near = false;
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
        if (b.broken) continue;
        b.near = !player.isDead && Math.hypot(px - b.x, (py - 20) - (b.y - b.h * 0.5)) < 150;

        const bBox = { x: b.x - b.w * 0.5 - 6, y: b.y - b.h - 4, w: b.w + 12, h: b.h + 8 };
        const hitBySword = playerAtkBox && playerAtkBox.attackId !== b.lastHitAttackId && boxesOverlap(playerAtkBox, bBox);
        const hitByDash = playerDashBox && boxesOverlap(playerDashBox, bBox);

        if (hitBySword || hitByDash) {
          if (hitBySword) b.lastHitAttackId = playerAtkBox.attackId;
          const dmg = hitByDash || (playerAtkBox && playerAtkBox.isHeavy) ? 2 : 1;
          b.hp -= dmg;
          b.hitFlash = 0.16;

          if (b.hp <= 0) {
            b.broken = true;
            this._sfx('ui_wood_gate'); // V42: was ui_crate — v40+v41 cut that file to RMS -30.8 dBFS, so the gate break was inaudible on her phone; the barricade now has its own audible wood sound
            if (camera) camera.shake(5.0, 0.18);
            if (effects) effects.spawn('explosion', b.x, b.y - b.h * 0.5, { scale: 1.05 });
            for (let k = 0; k < 12; k++) {
              this.debrisShards.push({
                x: b.x + (Math.random() - 0.5) * 28,
                y: b.y - b.h * 0.5 + (Math.random() - 0.5) * 24,
                vx: (Math.random() - 0.5) * 260,
                vy: -120 - Math.random() * 190,
                size: 5 + Math.random() * 5,
                rot: Math.random() * Math.PI,
                vrot: (Math.random() - 0.5) * 14,
                life: 0.72,
                color: k % 2 === 0 ? '#78350f' : '#92400e'
              });
            }
            this.spawnLoot(b.x, b.y - b.h * 0.4, b.coins || 5, 0);
            if (callbacks && callbacks.onToast && b.toast) callbacks.onToast(b.toast);
          } else {
            this._sfx('ui_wood_gate', 1.0, 0.85); // V42: was ui_crate at rate 0.75 / vol 0.5 — half volume on a -30.8 dBFS file, inaudible; now a real knock at normal pitch, slightly reduced volume
            if (camera) camera.shake(2.6, 0.10);
            if (effects) effects.spawn('hit_spark', b.x, b.y - b.h * 0.5, { scale: 0.85 });
          }
        }
      }

      for (let i = this.runeGates.length - 1; i >= 0; i--) {
        if (this.runeGates[i].shatterTimer > 0) {
          this.runeGates[i].shatterTimer = Math.max(0, this.runeGates[i].shatterTimer - dt);
        }
      }
      for (let i = this.beamPulses.length - 1; i >= 0; i--) {
        this.beamPulses[i].life -= dt;
        if (this.beamPulses[i].life <= 0) this.beamPulses.splice(i, 1);
      }

      // === AUTO-PRAY GOTHIC SAVE STATUES (Blocked during nearby combat so Nero NEVER kneels mid-fight!) ===
      for (let i = 0; i < this.saveStatues.length; i++) {
        const st = this.saveStatues[i];
        if (st.lit && st.litGlow < 1) {
          st.litGlow = Math.min(1, st.litGlow + dt * 1.4);
        }

        // Check if ANY living enemy is near this Save Statue (must defeat nearby enemy before saving/praying!)
        let enemyBlocking = false;
        if (enemies && enemies.length > 0) {
          for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
            const en = enemies[eIdx];
            if (!en || en.dead || en.removed) continue;
            const ex = typeof en.getCenterX === 'function' ? en.getCenterX() : (en.x + en.width * 0.5);
            const ey = en.y + en.height;
            if (Math.abs(ex - st.x) < 340 && Math.abs(ey - st.y) < 130) {
              enemyBlocking = true;
              break;
            }
          }
        }
        st.blockedByEnemy = enemyBlocking;

        const distXSt = Math.abs(px - st.x);
        const distYSt = Math.abs(py - st.y);
        const isInCombatAction = (player.attackTimer > 0) || (player.hurtTimer > 0) || (player.dashTimer > 0);
        const canPrayNow = !enemyBlocking && !isInCombatAction && !player.isDead && !player.isRespawning && !player.isPraying && player.onGround;

        // Auto-Kneel & Save ONLY when area is completely clear of nearby enemies!
        const autoTrigger = !st.lit && canPrayNow && distXSt < 54 && distYSt < 44;

        // If already lit, area is clear, and Nero is damaged, slash near the statue to restore 100% HP
        const canHealHere = !enemyBlocking && st.lit && !player.isDead && !player.isRespawning && !player.isPraying && player.dashTimer <= 0 && player.onGround && player.health < player.maxHealth && distXSt < 72 && distYSt < 54;
        const swordHealTrigger = canHealHere && input && (input.attackPressed || input.slashPressed);

        // Show prompt when standing close (either clear heal prompt OR blocked-by-enemy warning!)
        st.near = (!player.isDead && distXSt < 82 && distYSt < 58) && (canHealHere || (enemyBlocking && !st.lit));

        if (autoTrigger || swordHealTrigger) {
          st.lit = true;
          if (typeof player.startSaveRitual === 'function') {
            player.startSaveRitual(st.x, particles, camera);
          }
          if (effects) {
            effects.spawn('ice_burst', st.x, st.y - (st.height || 136) * 0.45, { scale: 1.25 });
          }
          if (callbacks && callbacks.onStatueSave) {
            callbacks.onStatueSave(st);
          }
        }
      }



      for (let i = 0; i < this.spikeWheels.length; i++) {
        const sw = this.spikeWheels[i];
        sw.angle = Math.sin(time * (sw.swingSpeed || 1.5) + (sw.phase || 0)) * (sw.swingAmp || 0.38);
        sw.spin += (sw.spinSpeed || 2.2) * dt;
        sw.bobX = sw.x + Math.sin(sw.angle) * sw.chainLen;
        sw.bobY = sw.y + Math.cos(sw.angle) * sw.chainLen;

        // V41: the spiked wheel creak is RESTORED — the wheel was
        // innocent. The "creak" Jalitha kept hearing was ui_floor on
        // crumbling platforms under W2/W6 (silenced in v40) plus
        // unattenuated enemy steps (fixed in SilentGuard.js). This is
        // the v33 sign-change creak, restored faithfully: metallic
        // chain creak at each swing extreme, only when Nero is near
        // (volume falls with distance). V41: range 250 -> 300, def
        // vol 0.10 -> 0.30 (AudioManager), floor 0.15 kept.
        const wheelDist = Math.hypot(px - sw.bobX, py - sw.bobY);
        if (wheelDist < 300) {
          const sgn = Math.sign(sw.angle) || 1;
          if (sw._prevAngleSign && sgn !== sw._prevAngleSign && (sw._creakT || 0) <= 0) {
            this._sfx('ui_wheel', 0.92 + Math.random() * 0.16, Math.max(0.15, 1 - wheelDist / 300));
            sw._creakT = 1.4;
          }
          sw._prevAngleSign = sgn;
        }
        if (sw._creakT > 0) sw._creakT -= dt;

        // Lethal 1-shot hazard even while Nero is Invisible! (Only active Lightning Dash zip passes under low gaps)
        if (!player.isDead && !player.isRespawning) {
          const isLow = player.dashTimer > 0 && player.height <= (player.slideHeight || 28);
          const headTopY = isLow ? player.y : (player.y - 18);
          const footY = player.y + player.height - 2;
          const closestY = Math.max(headTopY, Math.min(sw.bobY, footY));
          const closestX = Math.max(player.x + 2, Math.min(sw.bobX, player.x + player.width - 2));
          const hitR = sw.size * 0.44;
          const dist = Math.hypot(closestX - sw.bobX, closestY - sw.bobY);
          if (dist < hitR) {
            player.isInvisible = false;
            player.die(particles, camera, 'hazard');
          }
        }
      }

      for (let i = 0; i < this.spikeHazards.length; i++) {
        const sh = this.spikeHazards[i];
        // Lethal 1-shot ground spikes even while Nero is Invisible!
        if (!player.isDead && !player.isRespawning) {
          const lethalBox = { x: sh.x + 4, y: sh.y + 4, w: sh.w - 8, h: sh.h - 2 };
          if (boxesOverlap(player, lethalBox)) {
            player.isInvisible = false;
            player.die(particles, camera, 'hazard');
          }
        }
      }

      for (let i = 0; i < this.fragments.length; i++) {
        const mf = this.fragments[i];
        if (mf.collected || player.isDead) continue;
        const box = { x: mf.x - 24, y: mf.y - 28, w: 48, h: 52 };
        if (boxesOverlap(player, box)) {
          mf.collected = true;
          this.memoryFragments++;
          this._sfx('ui_fragment'); // V30: softer echo chime — memory fragment recovered (different from the coin sound)
          this.coins += mf.bonusCoins || 15;
          player.health = Math.min(player.maxHealth, player.health + 25);
          player.signalBoost = 1.25;
          if (camera) {
            camera.shake(4.5, 0.20);
            if (camera.pulseZoom) camera.pulseZoom(0.055, 0.40);
          }
          player.echoRings.push({ x: mf.x, y: mf.y + 10, r: 12, alpha: 1.0, rgb: '56, 189, 248' });
          if (particles) {
            particles.emit(mf.x, mf.y, 26, {
              type: 'spark', color: '#bae6fd', minSpeed: 45, maxSpeed: 195, minSize: 1.5, maxSize: 2.8, life: 0.72, gravity: -35
            });
          }
          if (callbacks && callbacks.onCoinCollect) callbacks.onCoinCollect(this.coins);
          if (callbacks && callbacks.onToast) {
            callbacks.onToast(mf.toast || 'MEMORY FRAGMENT RECOVERED');
          }
        }
      }

      for (let i = this.lootDrops.length - 1; i >= 0; i--) {
        const d = this.lootDrops[i];
        d.age += dt;
        d.vy += 980 * dt;
        if (d.vy > 480) d.vy = 480;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        for (let j = 0; j < colliders.length; j++) {
          const p = colliders[j];
          if (p.hidden || p.isCrate) continue;
          if (d.x > p.x && d.x < p.x + p.w && d.y >= p.y - 6 && d.y <= p.y + 14 && d.vy > 0) {
            d.y = p.y - 6;
            d.vy = -d.vy * 0.42;
            d.vx *= 0.72;
            if (Math.abs(d.vy) < 40) d.vy = 0;
          }
        }

        if (!player.isDead && d.age > 0.20) {
          const mdx = px - d.x;
          const mdy = (player.y + player.height * 0.5) - d.y;
          const dist = Math.hypot(mdx, mdy);
          if (dist < 84) {
            const pull = (1 - dist / 84) * 580;
            d.vx += (mdx / Math.max(1, dist)) * pull * dt * 8;
            d.vy += (mdy / Math.max(1, dist)) * pull * dt * 8;
          }
          if (dist < 22) {
            d.collected = true;
            if (d.type === 'coin') {
              this.coins += d.value;
              this._sfx('ui_coin', 0.98 + Math.random() * 0.06); // V30: bright modern coin pickup (slight pitch variation so chains never sound identical)
              if (callbacks && callbacks.onCoinCollect) callbacks.onCoinCollect(this.coins);
              if (particles) {
                particles.emit(d.x, d.y, 5, {
                  type: 'spark', color: '#fde047', minSpeed: 30, maxSpeed: 95, minSize: 1.2, maxSize: 2.0, life: 0.26, gravity: -30
                });
              }
            } else if (d.type === 'health') {
              player.health = Math.min(player.maxHealth, player.health + d.value);
              if (particles) {
                particles.emit(px, player.y + 24, 10, {
                  type: 'spark', color: '#4ade80', minSpeed: 30, maxSpeed: 110, minSize: 1.4, maxSize: 2.4, life: 0.45, gravity: -55
                });
              }
            }
          }
        }

        if (d.collected || d.age > 24) this.lootDrops.splice(i, 1);
      }

      for (let i = this.debrisShards.length - 1; i >= 0; i--) {
        const sh = this.debrisShards[i];
        sh.life -= dt;
        sh.vy += 760 * dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.rot += sh.vrot * dt;
        if (sh.life <= 0) this.debrisShards.splice(i, 1);
      }
    }

    // === OPTIMIZED RENDERERS (Single-Pass Batched Glows for Maximum FPS!) ===

    // BEAUTY (B-lite): light pools ~+18% radius / +0.05 intensity.
    // Same light count, all view-culled, so the cost is a few more
    // lightmap pixels per pool — no new lights, no bloom needed.
    registerLights(lighting, level, time, viewLeft, viewRight) {
      if (!lighting) return;
      if (level && level.bossArchGlow) {
        const ba = level.bossArchGlow;
        if (ba.x >= viewLeft - 140 && ba.x <= viewRight + 140) {
          const pulse = 0.78 + Math.sin(time * 2.6) * 0.22;
          lighting.addLight(ba.x, ba.y, (ba.r || 95) * pulse, 'red', 0.50 * pulse);
        }
      }
      if (level && level.orangeLanterns) {
        for (let i = 0; i < level.orangeLanterns.length; i++) {
          const ol = level.orangeLanterns[i];
          if (ol.x < viewLeft - 140 || ol.x > viewRight + 140) continue;
          const flick = 0.86 + Math.sin(time * 5.4 + ol.x) * 0.10;
          lighting.addLight(ol.x, ol.y + (ol.h || 52) * 0.58, 150 * flick, 'orange', 0.50 * flick);
        }
      }
      if (level && level.blueCrystals) {
        for (let i = 0; i < level.blueCrystals.length; i++) {
          const bc = level.blueCrystals[i];
          if (bc.x < viewLeft - 140 || bc.x > viewRight + 140) continue;
          const pulse = 0.85 + Math.sin(time * 3.0 + bc.x) * 0.15;
          lighting.addLight(bc.x, bc.y - (bc.size || 50) * 0.45, 140 * pulse, 'cyan', 0.48 * pulse);
        }
      }
      for (let i = 0; i < this.fragments.length; i++) {
        const mf = this.fragments[i];
        if (mf.collected || mf.x < viewLeft - 140 || mf.x > viewRight + 140) continue;
        const pulse = 0.84 + Math.sin(time * 3.6 + mf.x) * 0.16;
        lighting.addLight(mf.x, mf.y, 155 * pulse, 'ice', 0.52 * pulse);
      }
      for (let i = 0; i < this.gearPuzzles.length; i++) {
        const gp = this.gearPuzzles[i];
        if (gp.leverX >= viewLeft - 120 && gp.leverX <= viewRight + 120) {
          lighting.addLight(gp.leverX, gp.leverY - 22, 95, gp.activated ? 'cyan' : 'gold', gp.activated ? 0.38 : 0.48);
        }
        if (gp.gate && gp.gate.x >= viewLeft - 120 && gp.gate.x <= viewRight + 120) {
          const g = gp.gate;
          const curGateY = g.y - gp.progress * (g.liftHeight || 122);
          lighting.addLight(g.x + g.w * 0.5, curGateY + g.h * 0.5, 105, gp.activated ? 'ice' : 'cyan', gp.activated ? 0.52 : 0.36);
        }
      }
      for (let i = 0; i < this.runeGates.length; i++) {
        const rg = this.runeGates[i];
        if (!rg.unlocked && rg.x >= viewLeft - 120 && rg.x <= viewRight + 120) {
          lighting.addLight(rg.x + rg.w * 0.5, rg.y + rg.h * 0.5, 150, 'cyan', 0.56);
        }
      }
      for (let i = 0; i < this.crystalSwitches.length; i++) {
        const cs = this.crystalSwitches[i];
        if (cs.x >= viewLeft - 120 && cs.x <= viewRight + 120) {
          lighting.addLight(cs.x, cs.y - cs.size * 0.5, cs.activated ? 140 : 112, cs.activated ? 'ice' : 'cyan', cs.activated ? 0.58 : 0.48);
        }
      }
      for (let i = 0; i < this.saveStatues.length; i++) {
        const st = this.saveStatues[i];
        if (st.x >= viewLeft - 140 && st.x <= viewRight + 140) {
          const sh = st.height || 136;
          if (st.lit) {
            lighting.addLight(st.x, st.y - sh * 0.48, 160, 'gold', 0.40);
            lighting.addLight(st.x, st.y - sh * 0.32, 118, 'cyan', 0.30);
          } else {
            lighting.addLight(st.x, st.y - sh * 0.45, 100, 'ice', 0.24);
          }
        }
      }
    }

    renderAtmosphericPropsBehind(ctx, level, time, viewLeft, viewRight, bloom, gfxCfg) {
      // 1. 1:1 DPR Pre-Baked Gothic Stone Bridge Arches
      const archImg = this.assets.get('s2_stone_arch');
      if (archImg && level.stoneArches) {
        for (let i = 0; i < level.stoneArches.length; i++) {
          const a = level.stoneArches[i];
          if (a.x + a.w < viewLeft - 50 || a.x > viewRight + 50) continue;
          const fastArch = this._getDprProp(`arch_${Math.round(a.w)}_${Math.round(a.h + 16)}`, archImg, a.w, a.h + 16);
          ctx.drawImage(fastArch, a.x, a.y - 14, a.w, a.h + 16);
        }
      }

      // 2. Seamless Tiled Carved Stone Columns
      const colImg = this.assets.get('stone_pillar');
      if (colImg && level.stoneColumns) {
        for (let i = 0; i < level.stoneColumns.length; i++) {
          const col = level.stoneColumns[i];
          if (col.x + col.w < viewLeft - 40 || col.x > viewRight + 40) continue;
          const bottomY = col.bottomY || (col.y + col.h);
          this._drawSeamlessStoneColumn(ctx, colImg, col.x, col.y - 14, bottomY, col.w);
        }
      }

      const doPropSway = !gfxCfg || gfxCfg.swayProps !== false;
      // V18: gust envelope — two slow sines, so the wind breathes irregularly
      // instead of one perfect sine. Shared by chains, cages, banners and
      // lanterns below (and the purple trees). Range ~0.56-1.0, never 0, so
      // the props never freeze mid-swing.
      const propGust = 0.78 + Math.sin(time * 0.55) * 0.16 + Math.sin(time * 0.23 + 1.7) * 0.06;

      // 3. Purple Gothic Trees (Smooth natural breeze sway on ALL settings — LOW to EXTREMELY ULTRA!)
      const pTreeImg = this.assets.get('purple_tree');
      if (pTreeImg && level.purpleTrees) {
        const aspect = pTreeImg.width / pTreeImg.height;
        const fastPTree = this._getDprProp('s2_ptree', pTreeImg, 220 * aspect, 220);
        const treeGust = 0.78 + Math.sin(time * 0.58) * 0.16 + Math.sin(time * 0.23 + 1.7) * 0.06;
        for (let i = 0; i < level.purpleTrees.length; i++) {
          const t = level.purpleTrees[i];
          if (t.x < viewLeft - 210 || t.x > viewRight + 210) continue;
          const th = 205 * (t.scale || 1);
          const tw = th * aspect;
          const sway = (Math.sin(time * 1.48 + t.x * 0.015) * 0.040 + Math.sin(time * 3.1 + t.x * 0.03) * 0.012) * treeGust;
          ctx.save();
          ctx.translate(t.x, t.y + 16 * (t.scale || 1));
          ctx.transform(1, 0, sway, 1, 0, 0);
          if (t.flip) ctx.scale(-1, 1);
          ctx.drawImage(fastPTree, -tw * 0.5, -th, tw, th);
          ctx.restore();
        }
      }

      // 4. Hanging Iron Chains
      const chainImg = this.assets.get('hanging_chain');
      if (chainImg && level.hangingChains) {
        const aspect = chainImg.width / chainImg.height;
        const fastChain = this._getDprProp('s2_chain', chainImg, 120 * aspect, 120);
        for (let i = 0; i < level.hangingChains.length; i++) {
          const ch = level.hangingChains[i];
          if (ch.x < viewLeft - 70 || ch.x > viewRight + 70) continue;
          const h = ch.h || 110;
          const w = h * aspect;
          if (!doPropSway) {
            ctx.drawImage(fastChain, ch.x - w * 0.5, ch.y - 4, w, h);
          } else {
            const swing = Math.sin(time * 1.4 + ch.x * 0.02) * 0.05 * propGust; // V18: gust
            ctx.save();
            ctx.translate(ch.x, ch.y);
            ctx.rotate(swing);
            ctx.drawImage(fastChain, -w * 0.5, -4, w, h);
            ctx.restore();
          }
        }
      }

      // V49: long anchored chains — iron_chain tiled vertically from an
      // anchor above (a platform underside) to the floor below. Anchored
      // top AND bottom, never floating. Decoration only, not climbable.
      if (level.anchorChains) {
        for (let i = 0; i < level.anchorChains.length; i++) {
          const ac = level.anchorChains[i];
          if (ac.x < viewLeft - 70 || ac.x > viewRight + 70) continue;
          this._drawRealChain(ctx, ac.x, ac.yTop, ac.x, ac.yBottom, 14);
        }
      }

      // 5. Hanging Iron Cages on Real Iron Chains
      const cageImg = this.assets.get('s2_hanging_cage');
      if (cageImg && level.hangingCages) {
        const aspect = cageImg.width / cageImg.height;
        const fastCage = this._getDprProp('s2_cage', cageImg, 64 * aspect, 64);
        for (let i = 0; i < level.hangingCages.length; i++) {
          const cg = level.hangingCages[i];
          if (cg.x < viewLeft - 80 || cg.x > viewRight + 80) continue;
          const swing = doPropSway ? Math.sin(time * 1.25 + cg.x * 0.02) * 0.08 * propGust : 0; // V18: gust
          const clen = cg.chainLen || 54;
          const endX = cg.x + Math.sin(swing) * clen;
          const endY = cg.y + Math.cos(swing) * clen;
          this._drawRealChain(ctx, cg.x, cg.y, endX, endY, 12);

          const ch = cg.size || 58;
          const cw = ch * aspect;
          if (!doPropSway) {
            ctx.drawImage(fastCage, endX - cw * 0.5, endY - 6, cw, ch);
          } else {
            ctx.save();
            ctx.translate(endX, endY);
            ctx.rotate(swing);
            ctx.drawImage(fastCage, -cw * 0.5, -6, cw, ch);
            ctx.restore();
          }
        }
      }

      // 6. Tattered Crimson Banners
      const bannerImg = this.assets.get('hanging_banner');
      if (bannerImg && level.banners) {
        const aspect = bannerImg.width / bannerImg.height;
        const fastBanner = this._getDprProp('s2_banner', bannerImg, 90 * aspect, 90);
        for (let i = 0; i < level.banners.length; i++) {
          const bn = level.banners[i];
          if (bn.x < viewLeft - 70 || bn.x > viewRight + 70) continue;
          const h = bn.h || 84;
          const w = h * aspect;
          if (!doPropSway) {
            ctx.drawImage(fastBanner, bn.x - w * 0.5, bn.y, w, h);
          } else {
            const flutter = Math.sin(time * 2.2 + bn.x * 0.03) * 0.05 * propGust; // V18: gust
            ctx.save();
            ctx.translate(bn.x, bn.y);
            ctx.transform(1, 0, flutter, 1, 0, 0);
            ctx.drawImage(fastBanner, -w * 0.5, 0, w, h);
            ctx.restore();
          }
        }
      }

      // 7. Grounded Orange Lanterns (Mounted on Gothic Iron Lamp Posts OR Ceiling Chains — ZERO floating!)
      const oLanternImg = this.assets.get('orange_lantern');
      if (level.orangeLanterns) {
        const lAspect = oLanternImg ? oLanternImg.width / oLanternImg.height : 0.72;
        const fastOLant = oLanternImg ? this._getDprProp('s2_olant', oLanternImg, 58 * lAspect, 58) : null;
        for (let i = 0; i < level.orangeLanterns.length; i++) {
          const ol = level.orangeLanterns[i];
          if (ol.x < viewLeft - 80 || ol.x > viewRight + 80) continue;
          const h = ol.h || 52;
          const w = h * lAspect;

          if (ol.ceilingY !== undefined) {
            this._drawRealChain(ctx, ol.x, ol.ceilingY, ol.x, ol.y + 8, 10);
          } else {
            const postBaseY = ol.groundY !== undefined ? ol.groundY : (ol.y + 94);
            const postX = ol.x - w * 0.36;
            this._drawGothicLampPost(ctx, postX, ol.y + 2, postBaseY);
          }

          if (fastOLant) {
            if (!doPropSway) {
              ctx.drawImage(fastOLant, ol.x - w * 0.5, ol.y, w, h);
            } else {
              const swing = Math.sin(time * 1.6 + ol.x * 0.03) * 0.025 * propGust; // V18: gust
              ctx.save();
              ctx.translate(ol.x, ol.y);
              ctx.rotate(swing);
              ctx.drawImage(fastOLant, -w * 0.5, 0, w, h);
              ctx.restore();
            }
          }
        }
      }

      // 8. Grounded Blue Echo Crystal Clusters (Tier-scaled DPR cache!)
      const crystalImg = this.assets.get('s2_blue_crystal');
      if (crystalImg && level.blueCrystals) {
        const cAspect = crystalImg.width / crystalImg.height;
        const fastCry = this._getDprProp('s2_bcry', crystalImg, 58 * cAspect, 58);
        for (let i = 0; i < level.blueCrystals.length; i++) {
          const bc = level.blueCrystals[i];
          if (bc.x < viewLeft - 70 || bc.x > viewRight + 70) continue;
          const ch = bc.size || 50;
          const cw = ch * cAspect;
          ctx.drawImage(fastCry, bc.x - cw * 0.5, bc.y - ch + 9, cw, ch);
        }
      }

      // 9. SINGLE-PASS BATCHED ADDITIVE GLOWS (Skipped on 2GB RAM LOW for 30+ FPS; Full on MEDIUM/HIGH/ULTRA/EXTREME!)
      if (gfxCfg && gfxCfg.lowRam) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (level.orangeLanterns) {
        for (let i = 0; i < level.orangeLanterns.length; i++) {
          const ol = level.orangeLanterns[i];
          if (ol.x < viewLeft - 90 || ol.x > viewRight + 90) continue;
          const flicker = 0.80 + Math.sin(time * 5.4 + ol.x) * 0.12 + Math.sin(time * 11.2 + ol.x) * 0.08;
          const h = ol.h || 52;
          const r = (bloom ? 74 : 58) * flicker;
          ctx.globalAlpha = (bloom ? 0.65 : 0.52) * flicker;
          ctx.drawImage(STAMP_ORANGE, ol.x - r, ol.y + h * 0.58 - r, r * 2, r * 2);
        }
      }

      if (level.blueCrystals) {
        for (let i = 0; i < level.blueCrystals.length; i++) {
          const bc = level.blueCrystals[i];
          if (bc.x < viewLeft - 80 || bc.x > viewRight + 80) continue;
          const pulse = 0.78 + Math.sin(time * 3.0 + bc.x) * 0.22;
          const ch = bc.size || 50;
          const r = (bloom ? 68 : 54) * (ch / 50) * pulse;
          ctx.globalAlpha = (bloom ? 0.66 : 0.52) * pulse;
          ctx.drawImage(STAMP_CYAN, bc.x - r, bc.y - ch * 0.42 - r, r * 2, r * 2);
          // Crisp wet-stone horizontal cyan bounce reflection on the dark stone deck beneath each crystal!
          const rw = (bloom ? 94 : 78) * (ch / 50) * pulse;
          ctx.globalAlpha = (bloom ? 0.52 : 0.40) * pulse;
          ctx.drawImage(STAMP_ICE, bc.x - rw * 0.5, bc.y - 6, rw, 16);
        }
      }

      ctx.restore();
    }

    // Clean diegetic Sword-Slash Prompt Badge so players instantly know to hit Crystals, Levers & Barricades with Nero's Sword!
    _drawSwordStrikePrompt(ctx, x, y, label, time, accent = '#7dd3fc') {
      const bob = Math.sin(time * 4.2 + x * 0.02) * 3.2;
      const py = y + bob;
      const pulse = 0.78 + Math.sin(time * 5.0) * 0.22;

      ctx.save();
      ctx.font = '700 8.5px sans-serif';
      const textW = ctx.measureText(label).width;
      const pillW = textW + 28;
      const pillH = 19;
      const px0 = x - pillW * 0.5;
      const py0 = py - pillH * 0.5;

      // Dark glassmorphic gothic pill backdrop
      ctx.fillStyle = 'rgba(4, 10, 24, 0.84)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      const r = 9.5;
      ctx.moveTo(px0 + r, py0);
      ctx.lineTo(px0 + pillW - r, py0);
      ctx.quadraticCurveTo(px0 + pillW, py0, px0 + pillW, py0 + r);
      ctx.lineTo(px0 + pillW, py0 + pillH - r);
      ctx.quadraticCurveTo(px0 + pillW, py0 + pillH, px0 + pillW - r, py0 + pillH);
      ctx.lineTo(px0 + r, py0 + pillH);
      ctx.quadraticCurveTo(px0, py0 + pillH, px0, py0 + pillH - r);
      ctx.lineTo(px0, py0 + r);
      ctx.quadraticCurveTo(px0, py0, px0 + r, py0);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.55 + pulse * 0.35;
      ctx.stroke();

      // Tiny downward pointer caret toward the target object
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(x - 3.5, py0 + pillH + 1);
      ctx.lineTo(x + 3.5, py0 + pillH + 1);
      ctx.lineTo(x, py0 + pillH + 5);
      ctx.closePath();
      ctx.fill();

      // Crisp Mini Vector Sword + Slash Arc Icon on left inside the badge
      const ix = px0 + 11.5;
      const iy = py;
      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(-0.68 + Math.sin(time * 5.2) * 0.14);
      ctx.strokeStyle = '#f0f9ff';
      ctx.lineWidth = 1.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4.5, 4.5);
      ctx.lineTo(5.0, -5.0);
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-3.6, 0.8);
      ctx.lineTo(-0.4, 4.0);
      ctx.stroke();
      ctx.restore();

      // Subtle curved slash glint beside mini sword
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.0;
      ctx.globalAlpha = 0.65 * pulse;
      ctx.beginPath();
      ctx.arc(ix + 1, iy, 6.2, -1.2, 0.45);
      ctx.stroke();

      // Label text
      ctx.globalAlpha = 0.96;
      ctx.fillStyle = '#f0f9ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px0 + 21, py + 0.5);
      ctx.restore();
    }

    renderObjectsBehindPlayer(ctx, time, viewLeft, viewRight, bloom, viewTop = -9999) {
      const wheelImg = this.assets.get('s2_spike_wheel');
      const mechGearImg = this.assets.get('s2_mech_gear') || wheelImg;
      const gateImg = this.assets.get('s2_iron_gate');
      const stoneBodyImg = this.assets.get('s2_stone_body') || this.assets.get('ground_body');
      const topTile = this.assets.get('s2_stone_top') || this.assets.get('ground_tile');

      // 1. Grounded Mechanical Clockwork Winch + Rising Bridge + Sealed Iron Portcullis Gate
      for (let i = 0; i < this.gearPuzzles.length; i++) {
        const gp = this.gearPuzzles[i];

        if (gp.gearX >= viewLeft - 110 && gp.gearX <= viewRight + 110) {
          const baseY = gp.leverY;
          // Drive chain going down into the stone floor from the winch axle
          this._drawRealChain(ctx, gp.gearX, gp.gearY + 12, gp.gearX, baseY + 18, 11);

          // Grounded dark forged-iron A-frame winch pedestal seated firmly on stone!
          ctx.fillStyle = 'rgba(2, 6, 16, 0.60)';
          ctx.beginPath();
          ctx.ellipse(gp.gearX, baseY + 3, 28, 5, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.moveTo(gp.gearX - 24, baseY + 2);
          ctx.lineTo(gp.gearX - 9, gp.gearY - 4);
          ctx.lineTo(gp.gearX + 9, gp.gearY - 4);
          ctx.lineTo(gp.gearX + 24, baseY + 2);
          ctx.closePath();
          ctx.fill();

          // Moonlight rim highlights on winch frame
          ctx.strokeStyle = 'rgba(148, 185, 225, 0.32)';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.fillStyle = '#1e293b';
          ctx.fillRect(gp.gearX - 28, baseY - 5, 56, 8);

          // Rotating Mechanical Clockwork Gear (s2_mech_gear.png — NOT the spiked trap wheel!)
          if (mechGearImg) {
            ctx.save();
            ctx.translate(gp.gearX, gp.gearY);
            ctx.rotate(gp.gearAngle);
            ctx.drawImage(mechGearImg, -gp.gearSize * 0.5, -gp.gearSize * 0.5, gp.gearSize, gp.gearSize);
            ctx.restore();
          }

          // Central forged-iron axle bolt
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.arc(gp.gearX, gp.gearY, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = gp.activated ? '#7dd3fc' : '#fde047';
          ctx.beginPath();
          ctx.arc(gp.gearX, gp.gearY, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (gp.leverX >= viewLeft - 80 && gp.leverX <= viewRight + 80) {
          const leverImg = this.assets.get('s2_winch_lever');
          ctx.fillStyle = 'rgba(2, 6, 16, 0.58)';
          ctx.beginPath();
          ctx.ellipse(gp.leverX, gp.leverY + 3, 20, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();

          if (leverImg) {
            const lh = 52;
            const lw = lh * (leverImg.width / Math.max(1, leverImg.height));
            ctx.save();
            ctx.translate(gp.leverX, gp.leverY + 5);
            // Flip cleanly horizontally when pulled so lever switches left -> right!
            if (gp.activated) ctx.scale(-1, 1);
            ctx.drawImage(leverImg, -lw * 0.5, -lh, lw, lh);
            ctx.restore();
          } else {
            // Subtle dark forged-iron Gothic handle fallback until s2_winch_lever.png is placed in assets/props/
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(gp.leverX - 14, gp.leverY - 7, 28, 9);
            ctx.strokeStyle = 'rgba(148, 185, 225, 0.35)';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(gp.leverX - 14, gp.leverY - 7, 28, 9);
            ctx.save();
            ctx.translate(gp.leverX, gp.leverY - 6);
            ctx.rotate(gp.activated ? 0.56 : -0.52);
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 4.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -30);
            ctx.stroke();
            ctx.fillStyle = gp.activated ? '#38bdf8' : '#94a3b8';
            ctx.beginPath();
            ctx.moveTo(0, -37);
            ctx.lineTo(5, -30);
            ctx.lineTo(0, -24);
            ctx.lineTo(-5, -30);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }

        // Rising Sunken Aqueduct Bridge (skipped cleanly for gate-only winches!)
        if (!gp.noBridge && gp.bridgeW > 0 && gp.progress > 0.01 && gp.bridgeX + gp.bridgeW >= viewLeft - 60 && gp.bridgeX <= viewRight + 60) {
          const curY = gp.bridgeY + (1 - gp.progress) * gp.startOffsetY;
          this._drawRealChain(ctx, gp.bridgeX + 26, curY + gp.bridgeH, gp.bridgeX + 26, curY + 260, 14);
          this._drawRealChain(ctx, gp.bridgeX + gp.bridgeW - 26, curY + gp.bridgeH, gp.bridgeX + gp.bridgeW - 26, curY + 260, 14);

          ctx.fillStyle = '#0f1c34';
          ctx.fillRect(gp.bridgeX, curY, gp.bridgeW, gp.bridgeH);
          if (topTile) {
            const tileH = 36;
            const tileW = tileH * (topTile.width / topTile.height);
            for (let tx = gp.bridgeX; tx < gp.bridgeX + gp.bridgeW; tx += tileW - 2) {
              const remW = Math.min(tileW, gp.bridgeX + gp.bridgeW - tx);
              const frac = Math.max(0.05, remW / tileW);
              ctx.drawImage(topTile, 0, 0, topTile.width * frac, topTile.height, tx, curY - 10, remW, tileH);
            }
          }
        }

        // Sealed Iron Portcullis Gate (s2_iron_gate.png) + Upper Gothic Stone Gatehouse Wall!
        if (gp.gate) {
          const g = gp.gate;
          if (g.x + g.w >= viewLeft - 90 && g.x <= viewRight + 90) {
            const curGateY = g.y - gp.progress * (g.liftHeight || 122);

            // 1. Iron Gate clipped cleanly so it retracts UP inside the stone gatehouse archway
            ctx.save();
            ctx.beginPath();
            ctx.rect(g.x - 18, g.y - 8, g.w + 36, g.h + 16);
            ctx.clip();

            this._drawRealChain(ctx, g.x + g.w * 0.5, g.y - 30, g.x + g.w * 0.5, curGateY + 12, 12);

            if (gateImg) {
              const drawW = Math.max(g.w + 18, g.h * (gateImg.width / Math.max(1, gateImg.height)));
              ctx.drawImage(gateImg, g.x + g.w * 0.5 - drawW * 0.5, curGateY - 4, drawW, g.h + 8);
            } else {
              // Clean fallback iron portcullis bars if PNG is missing
              ctx.fillStyle = '#0f172a';
              ctx.fillRect(g.x, curGateY, g.w, g.h);
              ctx.strokeStyle = '#475569';
              ctx.lineWidth = 3;
              for (let bx = g.x + 5; bx < g.x + g.w; bx += 9) {
                ctx.beginPath();
                ctx.moveTo(bx, curGateY);
                ctx.lineTo(bx, curGateY + g.h);
                ctx.stroke();
              }
            }
            ctx.restore();

            // 2. Solid Upper Gothic Stone Gatehouse Column (blocks jumping over the gate!)
            const wallX = g.x - 10;
            const wallW = g.w + 20;
            const wallH = g.y - g.wallTopY;

            if (stoneBodyImg) {
              const tileSz = wallW;
              for (let wy = g.wallTopY; wy < g.y; wy += tileSz) {
                const remH = Math.min(tileSz, g.y - wy);
                const frac = Math.max(0.05, remH / tileSz);
                ctx.drawImage(
                  stoneBodyImg,
                  0, 0, stoneBodyImg.width, stoneBodyImg.height * frac,
                  wallX, wy, wallW, remH
                );
              }
            } else {
              ctx.fillStyle = '#0f1c34';
              ctx.fillRect(wallX, g.wallTopY, wallW, wallH);
            }

            // Carved stone arch lintel & moonlight edge rim on Gatehouse Wall
            ctx.fillStyle = 'rgba(125, 211, 252, 0.24)';
            ctx.fillRect(wallX, g.wallTopY, 2.5, wallH);
            ctx.fillStyle = 'rgba(2, 5, 14, 0.72)';
            ctx.fillRect(wallX + wallW - 5, g.wallTopY, 5, wallH);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(wallX - 6, g.y - 12, wallW + 12, 13);
            ctx.fillStyle = 'rgba(186, 230, 253, 0.34)';
            ctx.fillRect(wallX - 6, g.y - 12, wallW + 12, 2);

            // Glowing Cyan Echo Seal Rune on the gatehouse lintel
            ctx.fillStyle = gp.activated ? '#bae6fd' : '#38bdf8';
            ctx.beginPath();
            ctx.arc(g.x + g.w * 0.5, g.y - 5, 3.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 2. Swinging & Spinning Spiked Iron Wheels
      for (let i = 0; i < this.spikeWheels.length; i++) {
        const sw = this.spikeWheels[i];
        if (sw.bobX < viewLeft - 120 || sw.bobX > viewRight + 120) continue;
        this._drawRealChain(ctx, sw.x, sw.y, sw.bobX, sw.bobY, 15, viewTop);

        if (wheelImg) {
          ctx.save();
          ctx.translate(sw.bobX, sw.bobY);
          ctx.rotate(sw.spin);
          ctx.drawImage(wheelImg, -sw.size * 0.5, -sw.size * 0.5, sw.size, sw.size);
          ctx.restore();
        }
      }

      // 3. One-Shot Iron Spike Traps
      const spikeImg = this.assets.get('popup_spikes');
      if (spikeImg) {
        const aspect = spikeImg.width / spikeImg.height;
        for (let i = 0; i < this.spikeHazards.length; i++) {
          const sh = this.spikeHazards[i];
          if (sh.x + sh.w < viewLeft - 40 || sh.x > viewRight + 40) continue;
          const tileW = Math.max(36, sh.h * aspect);
          for (let sx = sh.x; sx < sh.x + sh.w; sx += tileW - 2) {
            const remW = Math.min(tileW, sh.x + sh.w - sx);
            const frac = Math.max(0.1, remW / tileW);
            ctx.drawImage(spikeImg, 0, 0, spikeImg.width * frac, spikeImg.height, sx, sh.y + 3, remW, sh.h + 2);
          }
        }
      }

      // 4. Ground-Aligned Walkable Landing Stone Pillars
      const pillarImg = this.assets.get('stone_pillar');
      if (pillarImg) {
        for (let i = 0; i < this.stonePillars.length; i++) {
          const sp = this.stonePillars[i];
          if (sp.x + sp.w < viewLeft - 40 || sp.x > viewRight + 40) continue;
          this._drawWalkablePillar(ctx, pillarImg, sp);
        }
      }

      // 5. Ground-Aligned Crumbling Stone Platforms (shifted up -11px so boots & crystals sit flush!)
      const crumbleImg = this.assets.get('crumbling_platform');
      if (crumbleImg) {
        for (let i = 0; i < this.crumblingPlatforms.length; i++) {
          const cp = this.crumblingPlatforms[i];
          if (cp.alpha <= 0.02 || cp.x + cp.w < viewLeft - 40 || cp.x > viewRight + 40) continue;
          if (cp.alpha < 0.99) {
            ctx.save();
            ctx.globalAlpha = cp.alpha;
            ctx.drawImage(crumbleImg, cp.x + cp.shakeX - 6, cp.y - 11, cp.w + 12, cp.h + 19);
            ctx.restore();
          } else {
            ctx.drawImage(crumbleImg, cp.x + cp.shakeX - 6, cp.y - 11, cp.w + 12, cp.h + 19);
          }
        }
      }

      // 6. Floating Memory Fragments
      const fragImg = this.assets.get('memory_fragment');
      if (fragImg) {
        const fAspect = fragImg.width / fragImg.height;
        for (let i = 0; i < this.fragments.length; i++) {
          const mf = this.fragments[i];
          if (mf.collected || mf.x < viewLeft - 80 || mf.x > viewRight + 80) continue;
          const bob = Math.sin(time * 2.8 + mf.x) * 6;
          const fh = 50;
          const fw = fh * fAspect;
          ctx.drawImage(fragImg, mf.x - fw * 0.5, mf.y + bob - fh * 0.5, fw, fh);
        }
      }

      // 7. Single-Pass Batched Glows for Levers, Shaking Platforms & Memory Fragments
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < this.gearPuzzles.length; i++) {
        const gp = this.gearPuzzles[i];
        if (gp.leverX < viewLeft - 80 || gp.leverX > viewRight + 80) continue;
        const glowPulse = 0.72 + Math.sin(time * 4.0) * 0.28;
        ctx.globalAlpha = (gp.activated ? 0.35 : 0.72) * glowPulse;
        ctx.drawImage(gp.activated ? STAMP_CYAN : STAMP_GOLD, gp.leverX - 28, gp.leverY - 26 - 28, 56, 56);
      }

      for (let i = 0; i < this.crumblingPlatforms.length; i++) {
        const cp = this.crumblingPlatforms[i];
        if (cp.state !== 'shaking' || cp.x + cp.w < viewLeft - 40 || cp.x > viewRight + 40) continue;
        ctx.globalAlpha = 0.45 * cp.alpha;
        ctx.drawImage(STAMP_CYAN, cp.x + cp.w * 0.5 - 52, cp.y + cp.h * 0.5 - 24, 104, 48);
      }

      for (let i = 0; i < this.fragments.length; i++) {
        const mf = this.fragments[i];
        if (mf.collected || mf.x < viewLeft - 80 || mf.x > viewRight + 80) continue;
        const bob = Math.sin(time * 2.8 + mf.x) * 6;
        const pulse = 0.78 + Math.sin(time * 3.8) * 0.22;
        const r = (bloom ? 68 : 54) * pulse;
        ctx.globalAlpha = 0.65 * pulse;
        ctx.drawImage(STAMP_CYAN, mf.x - r, mf.y + bob - r, r * 2, r * 2);
        ctx.globalAlpha = 0.45 * pulse;
        ctx.drawImage(STAMP_ICE, mf.x - 28, mf.y + bob - 28, 56, 56);
      }

      for (let i = 0; i < this.beamPulses.length; i++) {
        const bp = this.beamPulses[i];
        const t = Math.max(0, bp.life / bp.maxLife);
        ctx.strokeStyle = `rgba(56, 189, 248, ${t * 0.85})`;
        ctx.lineWidth = 10 * t;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bp.x1, bp.y1);
        ctx.lineTo(bp.x2, bp.y2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(240, 249, 255, ${t})`;
        ctx.lineWidth = 3 * t;
        ctx.beginPath();
        ctx.moveTo(bp.x1, bp.y1);
        ctx.lineTo(bp.x2, bp.y2);
        ctx.stroke();
      }

      ctx.restore();

      // Clear Sword-Strike Prompt above unactivated Gear Levers when Nero approaches
      for (let i = 0; i < this.gearPuzzles.length; i++) {
        const gp = this.gearPuzzles[i];
        if (gp.activated || !gp.near) continue;
        if (gp.leverX < viewLeft - 80 || gp.leverX > viewRight + 80) continue;
        if (gp.lockedByGuard) {
          const cntLabel = gp.remainingGuards > 1 ? `DEFEAT ALL (${gp.remainingGuards} LEFT)` : 'DEFEAT LAST GUARD';
          this._drawSwordStrikePrompt(ctx, gp.leverX, gp.leverY - 62, cntLabel, time, '#fb7185');
        } else {
          this._drawSwordStrikePrompt(ctx, gp.leverX, gp.leverY - 62, 'SLASH LEVER', time, '#fde047');
        }
      }

      if (this.startArchway && this.startArchway.x >= viewLeft - 180 && this.startArchway.x <= viewRight + 180) {
        const sa = this.startArchway;
        const archImg = this.assets.get('ruined_archway');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const p = 0.78 + Math.sin(time * 2.4) * 0.18;
        ctx.globalAlpha = 0.48 * p;
        ctx.drawImage(STAMP_CYAN, sa.x - 86, sa.y - 76 - 86, 172, 172);
        ctx.restore();
        if (archImg) {
          const ah = sa.h;
          const aw = ah * (archImg.width / Math.max(1, archImg.height));
          ctx.drawImage(archImg, sa.x - aw * 0.5, sa.y - ah + 10, aw, ah);
        }
      }

      // === V46: SECTION 2 ENTRY PROPS (ChatGPT assets + recolours + orphans) ===
      // Decor only — no collision. x,y = TOP-LEFT of the drawn image.
      // Drawn BEFORE the statues/crystals below, so gameplay objects
      // always draw over the dressing.
      if (this.entryProps) {
        for (let i = 0; i < this.entryProps.length; i++) {
          const ep = this.entryProps[i];
          if (ep.x + ep.w < viewLeft - 60 || ep.x > viewRight + 60) continue;
          const epImg = this.assets.get(ep.img);
          if (!epImg) continue;
          if (ep.sway) {
            // Hanging props flutter gently from their top edge (banner/chain).
            const fl = Math.sin(time * 2.2 + ep.x * 0.03) * 0.05;
            ctx.save();
            ctx.translate(ep.x + ep.w * 0.5, ep.y);
            ctx.transform(1, 0, fl, 1, 0, 0);
            if (ep.flip) ctx.scale(-1, 1);
            ctx.drawImage(epImg, -ep.w * 0.5, 0, ep.w, ep.h);
            ctx.restore();
          } else if (ep.flip) {
            ctx.save();
            ctx.translate(ep.x + ep.w * 0.5, ep.y + ep.h * 0.5);
            ctx.scale(-1, 1);
            ctx.drawImage(epImg, -ep.w * 0.5, -ep.h * 0.5, ep.w, ep.h);
            ctx.restore();
          } else {
            ctx.drawImage(epImg, ep.x, ep.y, ep.w, ep.h);
          }
        }
      }

      // === INTERACTIVE GOTHIC SAVE STATUES (Save_statue.png — Taller than Nero! Lights up when prayed!) ===
      const rawStatueImg = this.assets.get('save_statue');
      const statueImg = rawStatueImg ? this._getDprProp('s2_save_statue', rawStatueImg, 144 * (rawStatueImg.width / Math.max(1, rawStatueImg.height)), 144) : null;
      for (let i = 0; i < this.saveStatues.length; i++) {
        const st = this.saveStatues[i];
        if (st.x < viewLeft - 140 || st.x > viewRight + 140) continue;
        const sh = st.height || 136;
        const pulse = 0.84 + Math.sin(time * 3.2 + st.x * 0.01) * 0.16;

        // Ground contact shadow
        ctx.fillStyle = 'rgba(2, 6, 16, 0.62)';
        ctx.beginPath();
        ctx.ellipse(st.x, st.y + 4, 38, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Mystical back aura (dim moonlight when unlit; radiant golden-cyan blessing when lit!)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (st.lit) {
          const g = 0.35 + st.litGlow * 0.65;
          const r1 = 84 * pulse;
          ctx.globalAlpha = 0.28 * g * pulse;
          ctx.drawImage(STAMP_CYAN, st.x - r1, st.y - sh * 0.52 - r1, r1 * 2, r1 * 2);
          const r2 = 58 * pulse;
          ctx.globalAlpha = 0.34 * g * pulse;
          ctx.drawImage(STAMP_GOLD, st.x - r2, st.y - sh * 0.28 - r2, r2 * 2, r2 * 2);
        } else {
          ctx.globalAlpha = 0.16 * pulse;
          ctx.drawImage(STAMP_ICE, st.x - 50, st.y - sh * 0.50 - 50, 100, 100);
        }
        ctx.restore();

        if (statueImg) {
          const sw = sh * (statueImg.width / Math.max(1, statueImg.height));
          ctx.drawImage(statueImg, st.x - sw * 0.5, st.y - sh + 7, sw, sh);
          // Balanced golden-cyan blessing across statue wings & pedestal (keeps angel sculpture & Nero crisp!)
          if (st.lit) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = (0.11 + Math.sin(time * 4.2) * 0.03) * Math.max(0.4, st.litGlow);
            ctx.drawImage(statueImg, st.x - sw * 0.5, st.y - sh + 7, sw, sh);
            // Pedestal sigil warm golden flame core
            ctx.globalAlpha = 0.38 * pulse * Math.max(0.4, st.litGlow);
            ctx.drawImage(STAMP_GOLD, st.x - 24, st.y - 24 - 24, 48, 48);
            ctx.restore();
          }
        }

        // Clean minimalist prompt above statue only when Nero stands right next to it
        if (st.near) {
          ctx.save();
          ctx.font = '700 9.5px Georgia, serif';
          ctx.textAlign = 'center';
          if (st.blockedByEnemy) {
            ctx.fillStyle = '#fca5a5';
            ctx.fillText('◆ DEFEAT ENEMY TO SAVE ◆', st.x, st.y - sh - 6);
          } else {
            ctx.fillStyle = st.lit ? '#fde047' : '#bae6fd';
            ctx.fillText(st.lit ? '◆ SLASH TO RESTORE ◆' : '◆ PRAY TO SAVE ◆', st.x, st.y - sh - 6);
          }
          ctx.restore();
        }
      }

      const swImg = this.assets.get('s2_echo_crystal_switch') || this.assets.get('s2_blue_crystal');
      for (let i = 0; i < this.crystalSwitches.length; i++) {
        const cs = this.crystalSwitches[i];
        if (cs.x < viewLeft - 90 || cs.x > viewRight + 90) continue;
        const pulse = 0.80 + Math.sin(time * 4.0 + cs.x) * 0.20;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const gr = (cs.activated ? 66 : 48) * pulse;
        ctx.globalAlpha = (cs.activated ? 0.72 : 0.42) * pulse;
        ctx.drawImage(cs.activated ? STAMP_ICE : STAMP_CYAN, cs.x - gr, cs.y - cs.size * 0.55 - gr, gr * 2, gr * 2);
        ctx.restore();

        if (swImg) {
          const ch = cs.size;
          const cw = ch * (swImg.width / Math.max(1, swImg.height));
          ctx.save();
          if (cs.activated && cs.bossStun) ctx.globalAlpha = 0.45;
          ctx.drawImage(swImg, cs.x - cw * 0.5, cs.y - ch + 5, cw, ch);
          if (cs.hitFlash > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.75;
            ctx.drawImage(swImg, cs.x - cw * 0.5, cs.y - ch + 5, cw, ch);
          }
          ctx.restore();
        }

        // Clear Diegetic Sword-Strike Indicator & Gate Connection Hint on unactivated Crystal Switches!
        if (!cs.activated && cs.near) {
          const ringP = (time * 1.15) % 1;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = cs.bossStun ? `rgba(253, 224, 71, ${(1 - ringP) * 0.65})` : `rgba(125, 211, 252, ${(1 - ringP) * 0.65})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cs.x, cs.y - cs.size * 0.52, 16 + ringP * 22, 0, Math.PI * 2);
          ctx.stroke();

          // Faint guiding light thread pointing toward the sealed Rune Gate so player sees what the crystal unlocks!
          if (!cs.bossStun && cs.targetGateId) {
            for (let g = 0; g < this.runeGates.length; g++) {
              const rg = this.runeGates[g];
              if (rg.id === cs.targetGateId && !rg.unlocked) {
                const gx = rg.x + rg.w * 0.5;
                const gy = rg.y + rg.h * 0.5;
                const dx = gx - cs.x;
                const dy = gy - (cs.y - cs.size * 0.5);
                const dLen = Math.max(1, Math.hypot(dx, dy));
                const hintLen = Math.min(dLen, 130);
                const hx = cs.x + (dx / dLen) * hintLen;
                const hy = (cs.y - cs.size * 0.5) + (dy / dLen) * hintLen;
                ctx.setLineDash([5, 6]);
                ctx.lineDashOffset = -time * 28;
                ctx.strokeStyle = 'rgba(125, 211, 252, 0.36)';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(cs.x, cs.y - cs.size * 0.5);
                ctx.lineTo(hx, hy);
                ctx.stroke();
                ctx.setLineDash([]);
                break;
              }
            }
          }
          ctx.restore();

          this._drawSwordStrikePrompt(
            ctx,
            cs.x,
            cs.y - cs.size - 16,
            // V46: the entry crystal has no gate id, so it is a teaching
            // crystal, not a seal — label it honestly.
            cs.bossStun ? 'SLASH TO STUN' : (cs.targetGateId ? 'SLASH SEAL' : 'SLASH CRYSTAL'),
            time,
            cs.bossStun ? '#fde047' : '#7dd3fc'
          );
        }
      }

      const runeGateImg = this.assets.get('s2_rune_seal_gate') || this.assets.get('s2_iron_gate');
      for (let i = 0; i < this.runeGates.length; i++) {
        const rg = this.runeGates[i];
        if (rg.x < viewLeft - 140 || rg.x > viewRight + 140) continue;
        if (rg.unlocked && rg.shatterTimer <= 0) continue;

        const alpha = rg.unlocked ? Math.max(0, rg.shatterTimer / 0.55) : 1;
        const pulse = 0.82 + Math.sin(time * 3.8) * 0.18;
        ctx.save();
        ctx.globalAlpha = alpha;
        if (runeGateImg) {
          const gh = rg.h + 12;
          const gw = Math.max(rg.w + 36, gh * (runeGateImg.width / Math.max(1, runeGateImg.height)));
          ctx.drawImage(runeGateImg, rg.x + rg.w * 0.5 - gw * 0.5, rg.y - 6, gw, gh);
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.55 * pulse;
        ctx.drawImage(STAMP_CYAN, rg.x + rg.w * 0.5 - 78, rg.y + rg.h * 0.5 - 78, 156, 156);
        ctx.restore();

        if (!rg.unlocked) {
          ctx.save();
          ctx.fillStyle = '#bae6fd';
          ctx.font = '700 9.5px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText(`SEAL ${rg.activatedCount}/${rg.requiredSwitches || 2}`, rg.x + rg.w * 0.5, rg.y - 8);
          ctx.restore();
        }
      }

      const barImg = this.assets.get('s2_wooden_barricade') || this.assets.get('wooden_crate');
      for (let i = 0; i < this.barricades.length; i++) {
        const b = this.barricades[i];
        if (b.broken || b.x < viewLeft - 90 || b.x > viewRight + 90) continue;
        ctx.fillStyle = 'rgba(2, 6, 16, 0.55)';
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 3, b.w * 0.52, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        if (barImg) {
          ctx.save();
          const bh = b.h + 6;
          const bw = Math.max(b.w, bh * (barImg.width / Math.max(1, barImg.height)));
          ctx.drawImage(barImg, b.x - bw * 0.5, b.y - bh + 6, bw, bh);
          if (b.hitFlash > 0) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.72;
            ctx.drawImage(barImg, b.x - bw * 0.5, b.y - bh + 6, bw, bh);
          }
          ctx.restore();
        }
        if (b.near) {
          this._drawSwordStrikePrompt(ctx, b.x, b.y - b.h - 14, 'SLASH', time, '#fbbf24');
        }
      }
    }

    renderObjectsInFrontOfPlayer(ctx, time, viewLeft, viewRight, gfxCfg) {
      // 1. Ground-Seated Solid Smashable Wooden Crates (Tier-scaled DPR cache!)
      const crateImg = this.assets.get('wooden_crate');
      const fastCrate = crateImg ? this._getDprProp('s2_crate', crateImg, 44, 44) : null;
      for (let i = 0; i < this.crates.length; i++) {
        const c = this.crates[i];
        if (c.broken || c.x < viewLeft - 50 || c.x > viewRight + 50) continue;

        ctx.fillStyle = 'rgba(2, 6, 16, 0.55)';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 4, c.size * 0.48, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        if (fastCrate) {
          ctx.drawImage(fastCrate, c.x - c.size * 0.5, c.y - c.size + 5, c.size, c.size);
        }
      }

      // 2. Tier-Scaled Cached Grass (Static on LOW/MEDIUM, full interactive wind+foot sway on HIGH+)
      const grassImg = this.assets.get('grass_tuft');
      if (grassImg) {
        const aspect = grassImg.width / grassImg.height;
        const fastGrassImg = this._getDprProp('grass_1to1', grassImg, 24 * aspect, 24);
        const gStride = (gfxCfg && gfxCfg.grassStride) ? gfxCfg.grassStride : 1;
        const fastGrass = !!(gfxCfg && (gfxCfg.lowRam || gfxCfg.swayProps === false));
        for (let i = 0; i < this.grassClusters.length; i += gStride) {
          const g = this.grassClusters[i];
          if (g.x < viewLeft - 40 || g.x > viewRight + 40) continue;
          const gh = 20 * g.scale;
          const gw = gh * aspect;
          if (fastGrass) {
            ctx.drawImage(fastGrassImg, g.x - gw * 0.5, g.y + 6 - gh, gw, gh);
          } else {
            const windSkew = Math.sin(time * 2.2 + g.phase + g.x * 0.014) * 0.10 + g.bend;
            ctx.save();
            ctx.translate(g.x, g.y + 6);
            ctx.transform(1, 0, windSkew, 1, 0, 0);
            if (g.flip) ctx.scale(-1, 1);
            ctx.drawImage(fastGrassImg, -gw * 0.5, -gh, gw, gh);
            ctx.restore();
          }
        }
      }

      // 3. Flying Debris Shards
      for (let i = 0; i < this.debrisShards.length; i++) {
        const sh = this.debrisShards[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, sh.life * 2));
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = sh.color;
        ctx.fillRect(-sh.size * 0.5, -sh.size * 0.5, sh.size, sh.size * 0.7);
        ctx.restore();
      }

      // 4. Single-Pass Batched Additive Glows for Crate Glint + Coins + Health Orbs
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (!(gfxCfg && (gfxCfg.lowRam || gfxCfg.fastDecor))) {
        for (let i = 0; i < this.crates.length; i++) {
          const c = this.crates[i];
          if (c.broken || c.x < viewLeft - 50 || c.x > viewRight + 50) continue;
          ctx.globalAlpha = 0.20 + Math.sin(time * 3.4 + c.x) * 0.10;
          ctx.drawImage(STAMP_GOLD, c.x - c.size * 0.75, c.y - c.size * 0.45 - c.size * 0.75, c.size * 1.5, c.size * 1.5);
        }
      }

      for (let i = 0; i < this.lootDrops.length; i++) {
        const d = this.lootDrops[i];
        if (d.x < viewLeft - 30 || d.x > viewRight + 30) continue;
        const bob = Math.sin(time * 7 + d.x) * 2;
        if (d.type === 'coin') {
          ctx.globalAlpha = 0.80;
          ctx.drawImage(STAMP_GOLD, d.x - 16, d.y + bob - 16, 32, 32);
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(d.x, d.y + bob, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(d.x, d.y + bob, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = 0.88;
          ctx.drawImage(STAMP_HEAL, d.x - 20, d.y + bob - 20, 40, 40);
          ctx.fillStyle = '#bbf7d0';
          ctx.beginPath();
          ctx.arc(d.x, d.y + bob, 5.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  ECHO.WorldObjects = WorldObjects;
})(window.ECHO);