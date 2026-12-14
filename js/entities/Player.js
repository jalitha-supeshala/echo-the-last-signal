window.ECHO = window.ECHO || {};

(function (ECHO) {
  const CELL_W = 384;
  const CELL_H = 256;
  const COLS = 8;
  const PIVOT_X = 168;
  const PIVOT_Y = 236;

  const PRAY_SEQ = [24, 23, 22, 21, 20, 18, 16, 15, 14, 14, 15, 16, 17, 19, 21, 22, 23, 24];
  const INTERACT_SEQ = [0, 1, 2, 2, 1, 0];
  // Calibrated 18-frame Run, duplicate-free Attack/Skill/Death, and uniform-velocity Idle tables!
  const RUN_FRAMES = 18;
  const IDLE_SEQ = [0, 2, 3, 4, 5, 6, 7, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 20, 21, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 33, 34];
  const AERIAL_ATK_SEQ = [2, 3, 4, 5, 6, 7, 8, 9, 10];
  const COMBO1_SEQ = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const COMBO2_SEQ = [15, 17, 19, 21, 22, 23, 25, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37];
  const COMBO3_SEQ = [3, 5, 7, 8, 9, 10, 11, 13, 18, 19, 20, 21, 22, 23, 24];
  const DEATH_COLLAPSE_SEQ = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];

  function makeGlowStamp(r, g, b, innerAlpha) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const gctx = c.getContext('2d');
    const grad = gctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${innerAlpha})`);
    grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${innerAlpha * 0.42})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 64, 64);
    return c;
  }

  const GLOW_ICE = makeGlowStamp(186, 230, 253, 0.90);
  const GLOW_ELEC_CYAN = makeGlowStamp(56, 189, 248, 0.96);
  const GLOW_ELEC_VIOLET = makeGlowStamp(139, 92, 246, 0.86);
  const GLOW_ELEC_WHITE = makeGlowStamp(240, 249, 255, 0.98);
  const GLOW_RED = makeGlowStamp(239, 68, 68, 0.85);

  class Player {
    constructor(x, y, assets) {
      this.assets = assets;
      this.audio = null; // V28: set by main.js (player.audio = audio) — Nero SFX
      this.width = 26;
      this.normalHeight = 50;
      this.slideHeight = 26;
      this.height = this.normalHeight;

      this.maxSpeed = 300;
      this.walkThreshold = 135;
      // Shadow Veil (Invisibility) Ability (~3.6s active duration, ~8s full recharge)
      this.invisDrainRate = 28;
      this.invisRegenRate = 12.5;
      this.invisMinActivate = 35;
      this.invisCooldownDuration = 0.45;
      this.recordEchoHistory = false;

      // Industry-Standard 2D Action Platformer Physics (Hollow Knight / Celeste / Dead Cells feel!)
      this.groundAccel = 2800;
      this.groundDecel = 3200;
      this.groundTurnAccel = 4800;
      this.airAccel = 2100;
      this.airDecel = 1400;

      // Crisp Asymmetric Jump Gravity: snappy lift -> tight apex -> heavier grounded fall (ZERO moon-floating!)
      this.gravity = 1600;
      this.apexGravityMult = 0.85;
      this.fallGravityMult = 1.24;
      this.maxFallSpeed = 700;
      this.wallSlideSpeed = 118;
      this.jumpForce = -685;
      this.doubleJumpForce = -595;
      this.wallJumpX = 340;
      this.wallJumpY = -605;

      this.coyoteDuration = 0.13;
      this.jumpBufferDuration = 0.14;

      // Full-Stamina Echo Lightning Dash (Longer reach ~305px, quick body-wrap ignition & clean finish!)
      this.dashSpeed = 975;
      this.dashChargeDuration = 0.055;
      this.dashDuration = 0.355;
      this.dashEmergeDuration = 0.30;
      this.dashCooldownDuration = 0.34;
      this.staminaRegenRate = 18;

      this.reset(x, y);
    }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.height = this.normalHeight;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      this.turnSettleX = 1;
      this.scaleX = 1;
      this.scaleY = 1;
      this.runLean = 0;
      this.runBob = 0;
      this.onGround = false;
      this.onWallLeft = false;
      this.onWallRight = false;
      this.wasOnGround = false;

      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.wallJumpLockTimer = 0;
      this.wallCoyoteTimer = 0;
      this.lastWallDir = 0;
      this.ledgeVaultCooldown = 0;
      this.jumpsRemaining = 1;

      this.isSliding = false;
      this.slideTimer = 0;
      this.isInvisible = false;
      this.invisEnergy = 100;
      this.invisCooldown = 0;
      this.ambushCritActive = false;

      // Cinematic Slow-Mo Death & Slow Lightning Respawn
      this.isDead = false;
      this.deathTimer = 0;
      this.deathDuration = 2.55;
      this.deathCause = 'hazard';
      this.deathLanded = false;
      this.deathGroundTime = 0;
      this.deathTumbleRot = 0;
      this.readyToRespawn = false;

      this.isRespawning = false;
      this.respawnTimer = 0;
      this.respawnDuration = 1.85;
      this.respawnRingEmitted = false;
      this.respawnStrikeEmitted = false;
      this.respawnTetherBolt = null;
      this.respawnBoltRefresh = 0;

      this.isPraying = false;
      this.prayTimer = 0;
      this.prayDuration = 1.45;
      this.prayWaveEmitted = false;
      this.prayStatueX = x;

      this.interactTimer = 0;
      this.interactDuration = 0.36;
      this.interactType = 'inspect';

      this.hurtTimer = 0;
      this.invulnTimer = 0;

      this.dashTimer = 0;
      this.dashEmergeTimer = 0;
      this.dashCooldown = 0;
      this.dashDir = 1;
      this.dashStartX = x;
      this.dashStartY = y + 24;
      this.dashBoltRefresh = 0;
      this.activeDashBolt = null;
      this.dashWrapArcs = [];
      this.dashRetract = null;
      this.lightningTrails = [];
      this.bodyAlpha = 1;

      this.flipTimer = 0;
      this.flipTween = 0; // V35: quick turn-flip squash timer (see _turnTo / render)
      this.flipDuration = 0.30;
      this.flipDir = 1;
      this.afterimageTick = 0;
      this.afterimages = [];

      this.attackTimer = 0;
      this.attackBufferTimer = 0; // V35: attack input buffer — a press mid-swing queues the next combo hit instead of being dropped
      this.attackDuration = 0.40;
      this.comboStep = 0;
      this.comboResetTimer = 0;
      this.isAerialAttack = false;
      this.attackId = 0;
      this.slamImpacted = false;
      this.slashArcs = [];
      this.groundShockwaves = [];
      this.echoWaves = [];
      this.echoWaveCooldown = 0;
      this.echoWaveCooldownDuration = 1.5;
      this.bindCooldown = 0;
      this.bindCooldownDuration = 6.0;
      this.bindBolts = [];
      this.bindCastFlash = 0;
      this._pendingEchoWave = false;
      this.bladeChargeTime = 0;
      this.bladeChargeThreshold = 0.36;
      this.bladeChargeAutoFire = 0.46;
      this.bladeChargeReady = false;
      this._chargeConsumed = false;

      this.state = 'idle';
      this.animTimer = 0;
      this.idleFrame = 0;
      this.idleStillTime = 0;
      this.lookAroundTimer = 0;
      this.lookFacingOffset = 1;
      this.runFrame = 0;
      this.airFrame = 5.0;
      this.lastRunStepIdx = -1;
      this.landingTimer = 0;
      this.landingDuration = 0.22;
      this.skidTimer = 0;
      this.stopDustCooldown = 0;

      this.signalBoost = 0;
      this.cinematicMode = false;
      this.cinematicInput = null;
      this.historyBuffer = [];

      this.echoRings = [];
      this.echoEnergy = 100;
      this.health = 100;
      this.maxHealth = 100;
      this.cinematicPose = null;
      if (!this.skillsUnlocked) {
        this.skillsUnlocked = { dash: true, bind: true, invis: false };
      }
    }

    setUnlockedSkills(map) {
      this.skillsUnlocked = {
        dash: !(map && map.dash === false),
        bind: !(map && map.bind === false),
        invis: !!(map && map.invis === true)
      };
      if (!this.skillsUnlocked.invis) this.isInvisible = false;
    }

    isDashReady() {
      if (this.skillsUnlocked && !this.skillsUnlocked.dash) return false;
      return this.echoEnergy >= 100 && this.dashCooldown <= 0 && this.dashTimer <= 0;
    }

    isInvisReady() {
      if (!this.skillsUnlocked || !this.skillsUnlocked.invis) return false;
      return !this.isInvisible && this.invisEnergy >= this.invisMinActivate && this.invisCooldown <= 0;
    }

    isBindReady() {
      if (this.skillsUnlocked && !this.skillsUnlocked.bind) return false;
      return !this.isDead && !this.isRespawning && !this.isPraying && !this.cinematicMode && this.bindCooldown <= 0;
    }

    // === ECHO THUNDER-BIND SKILL (2-Second Lightning Freeze / Petrify on Normal Enemies — Boss Immune!) ===
    triggerThunderBind(enemies, particles, camera, effects) {
      if (!this.isBindReady()) return false;

      if (this.isInvisible) this._breakInvisibility(particles);

      const handX = this.x + this.width * 0.5 + this.facing * 18;
      const handY = this.y + 20;

      this.interactType = 'inspect';
      this.interactDuration = 0.24;
      this.interactTimer = 0.24;
      this.attackTimer = 0;
      this.signalBoost = 1.25;
      this.bindCastFlash = 0.36;

      // V35: Resonance Bind echo ripples — BIGGER sound-wave rings
      // expanding from Nero (grow/fade per ring; the old rings only
      // reached ~65px and were easy to miss).
      this.echoRings.push({ x: this.x + this.width * 0.5, y: this.y + this.height * 0.5, r: 10, alpha: 1.0, rgb: '56, 189, 248', grow: 320, fade: 1.6 });
      this.echoRings.push({ x: this.x + this.width * 0.5, y: this.y + this.height, r: 8, alpha: 0.90, rgb: '192, 132, 252', grow: 260, fade: 1.8 });
      this.echoRings.push({ x: this.x + this.width * 0.5, y: this.y + this.height * 0.5, r: 5, alpha: 0.95, rgb: '240, 249, 255', grow: 380, fade: 1.5 });

      // Find all living normal enemies (SilentGuard — NEVER Boss!) within generous screen-wide range
      const targets = [];
      if (enemies && enemies.length > 0) {
        for (let i = 0; i < enemies.length; i++) {
          const en = enemies[i];
          if (!en || en.dead || en.removed || typeof en.petrify !== 'function') continue;
          const ex = en.getCenterX();
          const ey = en.y + en.height * 0.45;
          if (Math.abs(ex - handX) <= 520 && Math.abs(ey - handY) <= 270) {
            targets.push(en);
          }
        }
      }

      if (targets.length > 0) {
        let closest = targets[0];
        let minD = Math.abs(closest.getCenterX() - handX);
        for (let i = 1; i < targets.length; i++) {
          const d = Math.abs(targets[i].getCenterX() - handX);
          if (d < minD) { minD = d; closest = targets[i]; }
        }
        this.facing = closest.getCenterX() >= (this.x + this.width * 0.5) ? 1 : -1;
        const castX = this.x + this.width * 0.5 + this.facing * 18;

        this.bindCooldown = this.bindCooldownDuration;

        for (let i = 0; i < targets.length; i++) {
          const en = targets[i];
          const ex = en.getCenterX();
          const ey = en.y + en.height * 0.45;

          // 1) Chain Lightning Bolt surging directly from Nero's outstretched hand into the enemy!
          const span1 = Math.hypot(ex - castX, ey - handY);
          const segs1 = Math.max(6, Math.min(14, Math.round(span1 / 26)));
          this.bindBolts.push({
            x1: castX, y1: handY, x2: ex, y2: ey,
            segs: segs1, amp: 14, branches: 3, thickness: 0.92,
            life: 0.44, maxLife: 0.44, refresh: 0,
            bolt: this._buildLightningBolt(castX, handY, ex, ey, segs1, 14, 3)
          });

          // 2) Sky Thunderbolt crashing straight down onto the enemy!
          const skyY = ey - 235;
          this.bindBolts.push({
            x1: ex + (Math.random() - 0.5) * 32, y1: skyY, x2: ex, y2: ey + 18,
            segs: 9, amp: 16, branches: 4, thickness: 1.05,
            life: 0.40, maxLife: 0.40, refresh: 0,
            bolt: this._buildLightningBolt(ex, skyY, ex, ey + 18, 9, 16, 4)
          });

          // Freeze enemy solid for 2.0 full seconds!
          en.petrify(2.0, particles, camera, effects);
          this.echoRings.push({ x: ex, y: ey, r: 8, alpha: 0.95, rgb: '125, 211, 252', grow: 280, fade: 1.7 }); // V35: echo ripple rings out from every bound enemy too
        }

        if (camera) {
          camera.shake(6.2, 0.22);
          if (camera.pulseZoom) camera.pulseZoom(0.04, 0.28);
        }
        if (particles) {
          particles.emit(castX, handY, 14, {
            type: 'spark', color: '#7dd3fc', minSpeed: 55, maxSpeed: 185, minSize: 1.4, maxSize: 2.5, life: 0.34, gravity: 15
          });
        }
      } else {
        // No normal enemy in range -> Dramatic forward lightning arc & short 1.8s refund cooldown!
        this.bindCooldown = 1.8;
        const endX = handX + this.facing * 235;
        const endY = handY - 12;
        this.bindBolts.push({
          x1: handX, y1: handY, x2: endX, y2: endY,
          segs: 9, amp: 14, branches: 4, thickness: 0.85,
          life: 0.34, maxLife: 0.34, refresh: 0,
          bolt: this._buildLightningBolt(handX, handY, endX, endY, 9, 14, 4)
        });
        if (effects) effects.spawn('lightning', endX, endY, { scale: 0.82 });
        if (camera) camera.shake(3.4, 0.14);
        if (particles) {
          particles.emit(handX, handY, 10, {
            type: 'spark', color: '#bae6fd', minSpeed: 50, maxSpeed: 165, minSize: 1.3, maxSize: 2.3, life: 0.30, gravity: 20
          });
        }
      }
      return true;
    }

    _breakInvisibility(particles) {
      if (!this.isInvisible) return;
      this.isInvisible = false;
      this.invisCooldown = this.invisCooldownDuration;
      if (particles) {
        particles.emit(this.x + this.width * 0.5, this.y + this.height * 0.5, 10, {
          type: 'spark', color: '#c084fc', minSpeed: 40, maxSpeed: 135, minSize: 1.3, maxSize: 2.3, life: 0.34, gravity: -20
        });
      }
    }

    setCinematicMode(enabled, overrides = null) {
      this.cinematicMode = !!enabled;
      this.cinematicInput = overrides;
      if (!enabled) {
        this.signalBoost = 0;
        this.cinematicPose = null;
      } else if (overrides && overrides.pose) {
        this.cinematicPose = overrides.pose;
      } else {
        this.cinematicPose = null;
      }
    }

    getHistoryPose(delaySeconds = 0.35) {
      if (this.historyBuffer.length === 0) return null;
      const targetTime = this.animTimer - delaySeconds;
      for (let i = this.historyBuffer.length - 1; i >= 0; i--) {
        if (this.historyBuffer[i].time <= targetTime) return this.historyBuffer[i];
      }
      return this.historyBuffer[0];
    }

    getAttackHitbox() {
      if (this.isDead || this.isRespawning) return null;
      if (this.dashTimer > 0) {
        const elapsed = this.dashDuration - Math.max(0, this.dashTimer);
        if (elapsed >= this.dashChargeDuration * 0.5) {
          return {
            x: this.x - 14,
            y: this.y - 10,
            w: this.width + 28,
            h: this.height + 14,
            damage: 32,
            knockback: this.dashDir * 240,
            isHeavy: true,
            isDash: true,
            attackId: this.attackId
          };
        }
      }
      if (this.attackTimer <= 0) return null;
      const p = 1 - this.attackTimer / Math.max(0.01, this.attackDuration);
      const cx = this.x + this.width / 2;
      const bottomY = this.y + this.height;

      const critMult = this.ambushCritActive ? 1.45 : 1.0;
      const critHeavy = this.ambushCritActive;
      if (this.isAerialAttack) {
        if (p < 0.20 || p > 0.72) return null;
        return { x: this.facing > 0 ? cx - 6 : cx - 64, y: bottomY - 58, w: 70, h: 56, damage: Math.round(28 * critMult), knockback: this.facing * 180, isHeavy: critHeavy, attackId: this.attackId };
      }
      if (this.comboStep === 1) {
        if (p < 0.25 || p > 0.68) return null;
        return { x: this.facing > 0 ? cx - 4 : cx - 62, y: bottomY - 48, w: 66, h: 44, damage: Math.round(28 * critMult), knockback: this.facing * 165, isHeavy: critHeavy, attackId: this.attackId };
      }
      if (this.comboStep === 2) {
        if (p < 0.32 || p > 0.72) return null;
        return { x: this.facing > 0 ? cx - 6 : cx - 70, y: bottomY - 64, w: 76, h: 64, damage: Math.round(36 * critMult), knockback: this.facing * 230, isHeavy: true, attackId: this.attackId };
      }
      if (this.comboStep === 3) {
        if (p < 0.38 || p > 0.62) return null;
        const slamX = cx + this.facing * 20;
        return { x: slamX - 66, y: bottomY - 52, w: 132, h: 56, damage: Math.round(58 * critMult), knockback: this.facing * 290, isHeavy: true, attackId: this.attackId };
      }
      return null;
    }

    // V28: game SFX — plays a loaded file via AudioManager, falls back
    // to a synth cue for a few sounds, stays silent (never crashes) when
    // no audio manager is attached (audio is set by main.js).
    _sfx(key, rate = 1, volScale = 1) {
      if (this.audio) this.audio.playGameSfx(key, rate, volScale);
    }

    takeDamage(amount, knockbackDir, particles, camera) {
      if (this.isDead || this.isRespawning || this.isPraying || this.cinematicMode || this.invulnTimer > 0) return false;
      if (this.dashTimer > 0 && this.bodyAlpha < 0.25) return false;

      this.isInvisible = false;
      this.health = Math.max(0, this.health - amount);
      this.attackTimer = 0;
      this.dashTimer = 0;
      this.dashEmergeTimer = 0;
      this.interactTimer = 0;

      if (this.health <= 0) {
        this.die(particles, camera, 'hazard');
        return true;
      }

      this.hurtTimer = 0.38;
      this.invulnTimer = 1.05;
      this.vx = (knockbackDir || -this.facing) * 190;
      this.vy = -175;
      this._sfx('nero_hurt'); // V28: Nero hurt grunt (lethal hits play nero_death via die() instead)

      if (camera) camera.shake(5.5, 0.18);
      if (particles) {
        particles.emit(this.x + this.width / 2, this.y + this.height * 0.5, 10, {
          type: 'spark', color: '#f87171', minSpeed: 70, maxSpeed: 190, minSize: 1.5, maxSize: 2.6, life: 0.35, gravity: 160
        });
      }
      return true;
    }

    startInteract(targetX, type = 'inspect', particles, camera) {
      if (this.isDead || this.isRespawning || this.isPraying) return;
      if (type === 'checkpoint') {
        this.startSaveRitual(targetX, particles, camera);
        return;
      }
      this.interactType = type;
      this.interactDuration = type === 'collect' ? 0.45 : 0.34;
      this.interactTimer = this.interactDuration;
      this.attackTimer = 0;
      this.dashTimer = 0;
      this.signalBoost = 1.0;

      if (typeof targetX === 'number') this.facing = targetX >= this.x + this.width / 2 ? 1 : -1;
      if (particles) {
        particles.emit(this.x + this.width / 2 + this.facing * 10, this.y + this.height - 44, type === 'collect' ? 14 : 7, {
          type: 'spark', color: '#7dd3fc', minSpeed: 30, maxSpeed: 110, minSize: 1.3, maxSize: 2.4, life: 0.45, gravity: -40
        });
      }
      if (camera && (type === 'lever' || type === 'door')) camera.shake(2.0, 0.1);
    }

    startSaveRitual(statueX, particles, camera) {
      if (this.isDead || this.isRespawning || this.isPraying) return;
      this._forceStandSafe();
      this.isPraying = true;
      this.prayTimer = this.prayDuration;
      this.prayWaveEmitted = false;
      this.prayStatueX = statueX;
      this.signalBoost = 1.0;

      this.dashTimer = 0;
      this.dashEmergeTimer = 0;
      this.attackTimer = 0;
      this.flipTimer = 0;
      this.interactTimer = 0;
      this.bodyAlpha = 1;
      this.facing = statueX >= this.x + this.width / 2 ? 1 : -1;

      this.isInvisible = false;
      this.health = this.maxHealth;
      this.echoEnergy = 100;
      this.invisEnergy = 100;
      this.bindCooldown = 0;

      if (camera) camera.shake(2.5, 0.14);
      if (particles) {
        particles.emit(statueX, this.y + this.height - 28, 14, {
          type: 'spark', color: '#fef08a', minSpeed: 30, maxSpeed: 120, minSize: 1.5, maxSize: 2.5, life: 0.60, gravity: -55
        });
      }
    }

    _hasCeilingClearance(platforms) {
      if (!platforms || platforms.length === 0) return true;
      const dh = this.normalHeight - this.slideHeight;
      const standBox = { x: this.x + 2, y: this.y - dh, width: this.width - 4, height: dh };
      for (let i = 0; i < platforms.length; i++) {
        if (ECHO.Physics.aabb(standBox, platforms[i])) return false;
      }
      return true;
    }

    _startSlide(particles) {
      if (this.isSliding || !this.onGround) return;
      this.y += (this.normalHeight - this.slideHeight);
      this.height = this.slideHeight;
      this.isSliding = true;
      this.slideTimer = this.slideDuration;
      this.slideCooldown = this.slideCooldownDuration;
      this.attackTimer = 0;
      this.vx = this.facing * Math.max(this.slideSpeed, Math.abs(this.vx) * 1.15);

      if (particles) {
        particles.emit(this.x + this.width / 2 - this.facing * 6, this.y + this.height, 5, {
          type: 'smoke', color: 'rgba(148, 163, 184, 0.50)', minSpeed: 18, maxSpeed: 65, minSize: 4, maxSize: 8, life: 0.28, gravity: -12, growRate: 10, alpha: 0.5
        });
      }
    }

    _tryEndSlide(platforms) {
      if (!this.isSliding) return true;
      if (!this._hasCeilingClearance(platforms)) return false;
      this._forceStandSafe();
      return true;
    }

    _forceStandSafe() {
      if (this.height !== this.normalHeight) {
        this.y -= (this.normalHeight - this.height);
        this.height = this.normalHeight;
      }
      this.isSliding = false;
      this.slideTimer = 0;
    }

    _turnTo(newDir, particles) {
      if (newDir === this.facing) return;
      this.facing = newDir;
      this.flipTween = 0.10; // V35: quick flip squash — the turn reads smooth instead of snapping
      this.turnSettleX = 1;
      this.lookAroundTimer = 0;
      this.idleStillTime = 0;

      if (this.onGround && particles) {
        particles.emit(this.x + this.width / 2 - newDir * 5, this.y + this.height, 2, {
          type: 'smoke', color: 'rgba(148, 163, 184, 0.34)', minSpeed: 10, maxSpeed: 34, minSize: 3.5, maxSize: 6, life: 0.22, gravity: -10, growRate: 8, alpha: 0.38
        });
      }
    }

    die(particles, camera, cause = 'hazard') {
      if (this.isDead || this.isRespawning) return;

      this._forceStandSafe();
      this.isDead = true;
      this.isPraying = false;
      this.interactTimer = 0;
      this.deathCause = cause;
      this.deathLanded = this.onGround;
      this.deathGroundTime = 0;
      this.deathTumbleRot = 0;
      this.deathDuration = cause === 'pit' ? 1.70 : 2.35;
      this.deathTimer = this.deathDuration;
      this.readyToRespawn = false;
      // V31 DEATH RULE (Jalitha, corrected 2026-12-07): the two death
      // sounds NEVER play together. Falling straight down off a ledge
      // or pit ('pit') -> the death SCREAM only. Any other cause
      // (enemy / spikes / boss — the body drops where he stands) ->
      // the body-FALL sound only. death_music plays in both cases.
      if (cause === 'pit') {
        this._sfx('nero_voice_death'); // scream — fell straight down
      } else {
        this._sfx('nero_death'); // body fall thud + groan — dies up high / where he stands
      }
      this._sfx('death_music'); // V30: short dark eerie music sting as Nero dies

      this.health = 0;
      this.isInvisible = false;
      this.ambushCritActive = false;
      this.dashTimer = 0;
      this.dashEmergeTimer = 0;
      this.activeDashBolt = null;
      this.dashRetract = null;
      this.flipTimer = 0;
      this.attackTimer = 0;
      this.bodyAlpha = 1;

      if (cause === 'hazard') {
        this.vx = -this.facing * 140;
        this.vy = this.onGround ? -155 : -105;
        if (camera) camera.shake(7.5, 0.26);
        if (particles) {
          const cx = this.x + this.width / 2;
          const cy = this.y + 24;
          particles.emit(cx, cy, 14, { type: 'spark', color: '#f87171', minSpeed: 75, maxSpeed: 210, minSize: 1.6, maxSize: 2.8, life: 0.55, gravity: 210 });
          particles.emit(cx, cy, 8, { type: 'spark', color: '#7dd3fc', minSpeed: 35, maxSpeed: 120, minSize: 1.2, maxSize: 2.2, life: 0.65, gravity: -35 });
          particles.emit(cx, cy, 1, { type: 'ring', color: '#f87171', minSpeed: 0, maxSpeed: 0, minSize: 8, maxSize: 10, life: 0.28, gravity: 0, growRate: 150, alpha: 0.72 });
        }
      } else {
        if (camera) camera.shake(5.0, 0.22);
        if (particles) {
          particles.emit(this.x + this.width / 2, this.y, 10, {
            type: 'spark', color: '#7dd3fc', minSpeed: 25, maxSpeed: 95, minSize: 1.3, maxSize: 2.3, life: 0.65, gravity: -45
          });
        }
      }
    }

    startRespawn(x, y, particles, camera) {
      this.reset(x, y);
      this.isRespawning = true;
      this.respawnDuration = 1.85;
      this.respawnTimer = this.respawnDuration;
      this.respawnRingEmitted = false;
      this.respawnStrikeEmitted = false;
      this.respawnTetherBolt = null;
      this.respawnBoltRefresh = 0;
      this.bodyAlpha = 0;
      this.isInvisible = false;
      this.health = this.maxHealth;
      this.echoEnergy = 100;
      this.invisEnergy = 100;
      this.bindCooldown = 0;
      this.signalBoost = 1.15;

      const cx = x + this.width / 2;
      const bottomY = y + this.height;

      // Subtle gathering electric wisps on the stone before the respawn lightning strikes!
      if (particles) {
        particles.emit(cx, bottomY - 6, 10, {
          type: 'spark', color: '#38bdf8', minSpeed: 18, maxSpeed: 65, minSize: 1.2, maxSize: 2.0, life: 0.55, gravity: -50, angle: -Math.PI / 2, spread: 1.4
        });
      }
    }

    _buildLightningBolt(x1, y1, x2, y2, segments, jitterAmp, branchCount = 3) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;

      const main = [{ x: x1, y: y1 }];
      for (let i = 1; i < segments; i++) {
        const t = i / segments;
        const envelope = Math.sin(t * Math.PI);
        const offset = (Math.random() * 2 - 1) * jitterAmp * (0.45 + envelope * 0.75);
        main.push({
          x: x1 + dx * t + nx * offset,
          y: y1 + dy * t + ny * offset
        });
      }
      main.push({ x: x2, y: y2 });

      // Secondary high-voltage tendril weaving around the main bolt
      const arc = [{ x: x1, y: y1 }];
      const arcSegs = Math.max(4, Math.floor(segments * 0.75));
      for (let i = 1; i < arcSegs; i++) {
        const t = i / arcSegs;
        const offset = (Math.random() * 2 - 1) * jitterAmp * 1.45;
        arc.push({
          x: x1 + dx * t + nx * offset,
          y: y1 + dy * t + ny * offset
        });
      }
      arc.push({ x: x2, y: y2 });

      // Jagged diagonal fork branches shooting off the main thunderbolt
      const branches = [];
      for (let b = 0; b < branchCount; b++) {
        const idx = Math.max(1, Math.min(main.length - 2, Math.floor((0.18 + Math.random() * 0.68) * (main.length - 1))));
        const origin = main[idx];
        const side = Math.random() < 0.5 ? 1 : -1;
        const bLen = Math.min(68, Math.max(22, dist * (0.18 + Math.random() * 0.16)));
        const baseAngle = Math.atan2(dy, dx) + side * (0.45 + Math.random() * 0.55);
        const pts = [{ x: origin.x, y: origin.y }];
        let px = origin.x;
        let py = origin.y;
        const steps = 3;
        for (let s = 1; s <= steps; s++) {
          const stepLen = bLen / steps;
          const a = baseAngle + (Math.random() - 0.5) * 0.55;
          px += Math.cos(a) * stepLen;
          py += Math.sin(a) * stepLen;
          pts.push({ x: px, y: py });
        }
        branches.push(pts);
      }

      return { main, arc, branches, x1, y1, x2, y2 };
    }

    _spawnLightningStrike(x1, y1, x2, y2, life = 0.28, amp = 18, thickness = 1.0, branches = 4) {
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const segs = Math.max(6, Math.min(16, Math.round(dist / 22)));
      const bolt = this._buildLightningBolt(x1, y1, x2, y2, segs, amp, branches);
      this.lightningTrails.push({
        bolt,
        life,
        maxLife: life,
        thickness
      });
    }

    _emitLightningDashBurst(particles, x, y, count, speedMult = 1) {
      if (!particles) return;
      particles.emit(x, y, Math.ceil(count * 0.65), {
        type: 'spark', color: '#f0f9ff', minSpeed: 105 * speedMult, maxSpeed: 265 * speedMult, minSize: 1.6, maxSize: 2.8, life: 0.28, gravity: 20
      });
      particles.emit(x, y, Math.ceil(count * 0.55), {
        type: 'spark', color: '#38bdf8', minSpeed: 85 * speedMult, maxSpeed: 225 * speedMult, minSize: 1.5, maxSize: 2.5, life: 0.34, gravity: 15
      });
      particles.emit(x, y, Math.ceil(count * 0.35), {
        type: 'spark', color: '#c084fc', minSpeed: 65 * speedMult, maxSpeed: 175 * speedMult, minSize: 1.3, maxSize: 2.2, life: 0.30, gravity: -15
      });
      particles.emit(x, y, 2, {
        type: 'ring', color: '#7dd3fc', minSpeed: 0, maxSpeed: 0, minSize: 10, maxSize: 14, life: 0.24, gravity: 0, growRate: 185, alpha: 0.85
      });
    }

    _getFlipAngle() {
      if (this.flipTimer <= 0) return 0;
      const p = 1 - this.flipTimer / this.flipDuration;
      return this.flipDir * (1 - Math.pow(1 - p, 2.2)) * Math.PI * 2;
    }

    _recordHistory() {
      if (!this.recordEchoHistory) return;
      const anim = this._selectAnimFrame();
      this.historyBuffer.push({
        time: this.animTimer,
        x: this.x + this.width / 2,
        y: this.y + this.height,
        facing: this.facing,
        sheetKey: anim.sheetKey,
        frameIdx: anim.frameIdx
      });
      const cutoff = this.animTimer - 0.85;
      while (this.historyBuffer.length > 2 && this.historyBuffer[0].time < cutoff) {
        this.historyBuffer.shift();
      }
    }

    _updateEffectsOnly(dt) {

      for (let i = this.lightningTrails.length - 1; i >= 0; i--) {
        this.lightningTrails[i].life -= dt;
        if (this.lightningTrails[i].life <= 0) this.lightningTrails.splice(i, 1);
      }
      if (this.bindCastFlash > 0) this.bindCastFlash = Math.max(0, this.bindCastFlash - dt);
      for (let i = this.bindBolts.length - 1; i >= 0; i--) {
        const bb = this.bindBolts[i];
        bb.life -= dt;
        bb.refresh -= dt;
        if (bb.refresh <= 0 && bb.life > 0) {
          bb.refresh = 0.032;
          const fadeAmp = bb.amp * (0.45 + 0.55 * (bb.life / Math.max(0.01, bb.maxLife)));
          bb.bolt = this._buildLightningBolt(bb.x1, bb.y1, bb.x2, bb.y2, bb.segs, fadeAmp, bb.branches);
        }
        if (bb.life <= 0) this.bindBolts.splice(i, 1);
      }
      if (this.dashRetract) {
        this.dashRetract.life -= dt;
        // Smoothly pull the tail forward toward Nero's body so the bolt finishes cleanly!
        const curHeadX = this.x + this.width * 0.5;
        const curHeadY = this.y + 24;
        const t = 1 - Math.max(0, this.dashRetract.life) / Math.max(0.01, this.dashRetract.maxLife);
        const zip = t * t;
        this.dashRetract.headX += (curHeadX - this.dashRetract.headX) * Math.min(1, dt * 18);
        this.dashRetract.headY += (curHeadY - this.dashRetract.headY) * Math.min(1, dt * 18);
        const curTailX = this.dashRetract.startTailX + (this.dashRetract.headX - this.dashRetract.startTailX) * zip;
        const curTailY = this.dashRetract.startTailY + (this.dashRetract.headY - this.dashRetract.startTailY) * zip;
        this.dashRetract.refresh -= dt;
        if (this.dashRetract.refresh <= 0 || !this.dashRetract.bolt) {
          this.dashRetract.refresh = 0.030;
          const span = Math.hypot(this.dashRetract.headX - curTailX, this.dashRetract.headY - curTailY);
          const segs = Math.max(4, Math.min(9, Math.round(span / 24)));
          this.dashRetract.bolt = this._buildLightningBolt(curTailX, curTailY, this.dashRetract.headX, this.dashRetract.headY, segs, 7 * (1 - t * 0.6), 2);
        }
        if (this.dashRetract.life <= 0) this.dashRetract = null;
      }
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].alpha -= 4.0 * dt;
        if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
      }
      for (let i = this.echoRings.length - 1; i >= 0; i--) {
        const r = this.echoRings[i];
        r.r += (r.grow || 145) * dt; // V35: bind rings grow faster/farther (per-ring grow/fade)
        r.alpha -= (r.fade || 2.2) * dt;
        if (r.alpha <= 0) this.echoRings.splice(i, 1);
      }
      for (let i = this.slashArcs.length - 1; i >= 0; i--) {
        this.slashArcs[i].life -= dt;
        if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
      }
      for (let i = this.groundShockwaves.length - 1; i >= 0; i--) {
        const sw = this.groundShockwaves[i];
        sw.life -= dt;
        sw.r += 260 * dt;
        if (sw.life <= 0) this.groundShockwaves.splice(i, 1);
      }
    }

    update(dt, rawInput, platforms, particles, camera, realDt, effects) { // V35: effects param threaded through (main.js) so Nero's attacks can spawn the sword-slash FX
      const rdt = realDt || dt;
      this.wasOnGround = this.onGround;
      this.animTimer += dt;

      if (!this.cinematicMode && !this.isPraying && !this.isRespawning) {
        this.signalBoost = Math.max(0, this.signalBoost - dt * 1.4);
      }
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - rdt);
      if (this.stopDustCooldown > 0) this.stopDustCooldown = Math.max(0, this.stopDustCooldown - dt);

      // === 1. REALISTIC DEATH PHYSICS (Airborne Fall vs Grounded Collapse) ===
      if (this.isDead) {
        this.deathTimer -= rdt;
        const progress = 1 - Math.max(0, this.deathTimer) / Math.max(0.01, this.deathDuration);

        if (this.deathCause === 'hazard') {
          // Use responsive gravity while airborne so Nero falls naturally instead of freezing/lying in mid-air!
          const physDt = this.onGround ? dt : Math.min(0.032, rdt * 0.74);
          this.vx *= Math.pow(this.onGround ? 0.80 : 0.96, physDt * 60);
          this.vy += this.gravity * (this.onGround ? 0.9 : 1.05) * physDt;
          if (this.vy > 620) this.vy = 620;
          ECHO.Physics.moveAndCollide(this, physDt, platforms);

          if (this.onGround) {
            if (!this.deathLanded) {
              this.deathLanded = true;
              this.deathTumbleRot = 0;
              if (particles) {
                particles.emit(this.x + this.width / 2, this.y + this.height, 6, {
                  type: 'smoke', color: 'rgba(148, 163, 184, 0.45)', minSpeed: 18, maxSpeed: 68, minSize: 4, maxSize: 8, life: 0.35, gravity: -10, growRate: 10, alpha: 0.45
                });
              }
            }
            this.deathGroundTime += rdt;
            this.deathTumbleRot *= Math.exp(-16 * rdt);
          } else {
            // Subtle backward airborne knockback tilt while falling down
            this.deathTumbleRot += (-0.42 - this.deathTumbleRot) * Math.min(1, rdt * 5.0);
          }

          // Gentle cyan Echo wisps rising cleanly
          if (progress > 0.25 && progress < 0.85 && Math.random() < 0.34 && particles) {
            particles.emit(this.x + this.width / 2 + (Math.random() - 0.5) * 26, this.y + this.height - 12, 1, {
              type: 'spark', color: '#7dd3fc', minSpeed: 14, maxSpeed: 42, minSize: 1.2, maxSize: 2.1, life: 0.65, gravity: -42, angle: -Math.PI / 2, spread: 0.9
            });
          }

          // If still falling into open abyss, fade smoothly into Echo light instead of lying on thin air!
          if (!this.deathLanded) {
            this.bodyAlpha = progress > 0.42 ? Math.max(0, 1 - (progress - 0.42) / 0.42) : 1;
          } else {
            this.bodyAlpha = progress > 0.72 ? Math.max(0, 1 - (progress - 0.72) / 0.28) : 1;
          }
        } else {
          // Pit fall: smooth downward descent into the misty chasm
          this.vy += this.gravity * 0.68 * rdt;
          if (this.vy > 420) this.vy = 420;
          this.y += this.vy * rdt;
          this.deathTumbleRot += (-0.38 - this.deathTumbleRot) * Math.min(1, rdt * 4.5);
          this.bodyAlpha = Math.max(0, 1 - progress * 1.9);
        }

        this._updateEffectsOnly(rdt * 0.75);
        if (this.deathTimer <= 0) this.readyToRespawn = true;
        return;
      }

      // === 2. SLOW CINEMATIC ECHO LIGHTNING RESPAWN (1.85s — Zero Flat Beam!) ===
      if (this.isRespawning) {
        this.respawnTimer -= rdt;
        const progress = 1 - Math.max(0, this.respawnTimer) / Math.max(0.01, this.respawnDuration);

        this.vx = 0;
        this.vy += this.gravity * dt;
        if (this.vy > this.maxFallSpeed) this.vy = this.maxFallSpeed;
        ECHO.Physics.moveAndCollide(this, dt, platforms);

        const cx = this.x + this.width / 2;
        const bottomY = this.y + this.height;

        // 0.00 -> 0.22: Gathering static rune on stone; 0.22: Forged Sky Lightning Strike; 0.24 -> 1.0: Slow heroic rise!
        if (progress < 0.22) {
          this.bodyAlpha = 0;
          if (Math.random() < 0.45 && particles) {
            const ang = Math.random() * Math.PI * 2;
            const dist = 26 + Math.random() * 24;
            particles.emit(cx + Math.cos(ang) * dist, bottomY - 4 - Math.random() * 16, 1, {
              type: 'spark', color: Math.random() < 0.65 ? '#38bdf8' : '#c084fc', minSpeed: 15, maxSpeed: 48, minSize: 1.1, maxSize: 1.9, life: 0.35, gravity: -38, angle: -Math.PI / 2, spread: 0.7
            });
          }
        } else {
          if (!this.respawnStrikeEmitted) {
            this.respawnStrikeEmitted = true;
            this.respawnRingEmitted = true;
            // Crisp sky-to-stone Echo Lightning Strike!
            this._spawnLightningStrike(cx + (Math.random() - 0.5) * 34, bottomY - 360, cx, bottomY - 4, 0.48, 15, 0.88, 5);
            this._spawnLightningStrike(cx + (Math.random() - 0.5) * 56, bottomY - 290, cx, bottomY - 6, 0.36, 12, 0.58, 3);
            this.echoRings.push({ x: cx, y: bottomY, r: 8, alpha: 0.98, rgb: '56, 189, 248' });
            this.echoRings.push({ x: cx, y: bottomY, r: 4, alpha: 0.92, rgb: '240, 249, 255' });
            this.groundShockwaves.push({ x: cx, y: bottomY, r: 8, life: 0.40, maxLife: 0.40 });
            if (camera) {
              camera.shake(3.4, 0.16);
              if (camera.pulseZoom) camera.pulseZoom(0.036, 0.34);
            }
            if (particles) {
              particles.emit(cx, bottomY - 12, 16, {
                type: 'spark', color: '#f0f9ff', minSpeed: 45, maxSpeed: 155, minSize: 1.3, maxSize: 2.4, life: 0.65, gravity: -45, angle: -Math.PI / 2, spread: 1.8
              });
              particles.emit(cx, bottomY - 10, 12, {
                type: 'spark', color: '#38bdf8', minSpeed: 30, maxSpeed: 120, minSize: 1.2, maxSize: 2.2, life: 0.75, gravity: -55, angle: -Math.PI / 2, spread: 1.6
              });
            }
          }

          // Smooth eased materialization right out of the lightning flash
          const fadeP = Math.min(1, (progress - 0.22) / 0.36);
          this.bodyAlpha = fadeP * fadeP * (3 - 2 * fadeP);

          // Delicate crackling static tether lingering around Nero as he slowly rises
          if (progress < 0.78) {
            this.respawnBoltRefresh -= rdt;
            if (this.respawnBoltRefresh <= 0 || !this.respawnTetherBolt) {
              this.respawnBoltRefresh = 0.055;
              const arcH = 54 * (1 - (progress - 0.22) / 0.65);
              this.respawnTetherBolt = this._buildLightningBolt(
                cx + (Math.random() - 0.5) * 20,
                bottomY - 10 - Math.max(18, arcH),
                cx + (Math.random() - 0.5) * 18,
                bottomY - 4,
                5,
                8,
                1
              );
            }
            if (Math.random() < 0.36 && particles) {
              particles.emit(cx + (Math.random() - 0.5) * 32, bottomY - Math.random() * 34, 1, {
                type: 'spark', color: Math.random() < 0.65 ? '#7dd3fc' : '#c084fc', minSpeed: 18, maxSpeed: 64, minSize: 1.1, maxSize: 1.9, life: 0.55, gravity: -58, angle: -Math.PI / 2, spread: 0.65
              });
            }
          } else {
            this.respawnTetherBolt = null;
          }
        }

        this.signalBoost = Math.sin(progress * Math.PI) * 1.10;
        this._updateEffectsOnly(rdt);

        if (this.respawnTimer <= 0) {
          this.isRespawning = false;
          this.respawnTetherBolt = null;
          this.bodyAlpha = 1;
          this.signalBoost = 0;
        }
        return;
      }

      if (this.isPraying) {
        this.prayTimer -= dt;
        const p = 1 - Math.max(0, this.prayTimer) / Math.max(0.01, this.prayDuration);

        this.vx *= Math.exp(-14 * dt);
        if (Math.abs(this.vx) < 2) this.vx = 0;
        this.vy += this.gravity * dt;
        if (this.vy > this.maxFallSpeed) this.vy = this.maxFallSpeed;
        ECHO.Physics.moveAndCollide(this, dt, platforms);

        this.runLean *= Math.exp(-14 * dt);
        this.runBob *= Math.exp(-14 * dt);

        if (p >= 0.40 && !this.prayWaveEmitted) {
          this.prayWaveEmitted = true;
          const cx = this.x + this.width / 2;
          const bottomY = this.y + this.height;
          this.echoRings.push({ x: cx, y: bottomY, r: 10, alpha: 0.98, rgb: '56, 189, 248' });
          this.echoRings.push({ x: this.prayStatueX, y: bottomY, r: 14, alpha: 1.0, rgb: '254, 240, 138' });

          if (particles) {
            particles.emit(this.prayStatueX, bottomY - 38, 18, {
              type: 'spark', color: '#fef08a', minSpeed: 45, maxSpeed: 160, minSize: 1.5, maxSize: 2.6, life: 0.68, gravity: -55
            });
            particles.emit(cx, bottomY - 18, 10, {
              type: 'spark', color: '#7dd3fc', minSpeed: 25, maxSpeed: 90, minSize: 1.3, maxSize: 2.2, life: 0.62, gravity: -70, angle: -Math.PI / 2, spread: 1.4
            });
          }
          if (camera) camera.shake(3.2, 0.16);
        }

        this._updateEffectsOnly(dt);
        if (this.prayTimer <= 0) this.isPraying = false;
        return;
      }

      const input = this.cinematicMode
        ? { moveX: (this.cinematicInput && this.cinematicInput.moveX) || 0, moveY: 0, jumpPressed: false, jumpReleased: false, attackPressed: false, attackHeld: false, dashPressed: false, invisPressed: false }
        : rawInput;

      if (this.cinematicMode && this.cinematicInput) {
        if (this.cinematicInput.facing) this.facing = this.cinematicInput.facing;
        if (typeof this.cinematicInput.signalBoost === 'number') this.signalBoost = this.cinematicInput.signalBoost;
        this.cinematicPose = this.cinematicInput.pose || null;
      }

      const smooth22 = 1 - Math.exp(-22 * dt);
      this.turnSettleX = 1;
      this.scaleX += (1 - this.scaleX) * smooth22;
      this.scaleY += (1 - this.scaleY) * smooth22;

      if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      if (this.dashEmergeTimer > 0) this.dashEmergeTimer = Math.max(0, this.dashEmergeTimer - dt);
      if (this.invisCooldown > 0) this.invisCooldown = Math.max(0, this.invisCooldown - dt);
      if (this.echoWaveCooldown > 0) this.echoWaveCooldown = Math.max(0, this.echoWaveCooldown - dt);
      if (this.bindCooldown > 0) this.bindCooldown = Math.max(0, this.bindCooldown - dt);
      if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
      if (this.interactTimer > 0) this.interactTimer = Math.max(0, this.interactTimer - dt);
      if (this.landingTimer > 0) this.landingTimer = Math.max(0, this.landingTimer - dt);
      if (this.skidTimer > 0) this.skidTimer = Math.max(0, this.skidTimer - dt);

      // Slow tactical Stamina recharge (~5.5s for full Dash)
      if (this.dashTimer <= 0 && this.echoEnergy < 100) {
        this.echoEnergy = Math.min(100, this.echoEnergy + this.staminaRegenRate * dt);
      }

      if (this.flipTimer > 0) {
        this.flipTimer = Math.max(0, this.flipTimer - dt);
        this.afterimageTick -= dt;
        if (this.afterimageTick <= 0 && !this.onGround) {
          this.afterimageTick = 0.042;
          this.afterimages.push({
            x: this.x + this.width / 2,
            y: this.y + this.height,
            facing: this.facing,
            rot: this._getFlipAngle(),
            sheetKey: 'sm_jump',
            frameIdx: 10,
            alpha: 0.34
          });
        }
        if (Math.random() < 0.45 && particles) {
          particles.emit(this.x + this.width / 2, this.y + this.height - 28, 1, {
            type: 'spark', color: '#fde047', minSpeed: 18, maxSpeed: 65, minSize: 1.4, maxSize: 2.3, life: 0.24, gravity: -15
          });
        }
      }

      if (this.ledgeVaultCooldown > 0) this.ledgeVaultCooldown = Math.max(0, this.ledgeVaultCooldown - dt);

      if (this.onGround) {
        this.coyoteTimer = this.coyoteDuration;
        this.wallCoyoteTimer = 0;
        this.lastWallDir = 0;
        this.jumpsRemaining = 1;
        this.flipTimer = 0;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
        if (this.onWallLeft) {
          this.wallCoyoteTimer = 0.13;
          this.lastWallDir = -1;
        } else if (this.onWallRight) {
          this.wallCoyoteTimer = 0.13;
          this.lastWallDir = 1;
        } else if (this.wallCoyoteTimer > 0) {
          this.wallCoyoteTimer = Math.max(0, this.wallCoyoteTimer - dt);
        }
      }

      if (input.jumpPressed) this.jumpBufferTimer = this.jumpBufferDuration;
      else this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

      if (this.wallJumpLockTimer > 0) this.wallJumpLockTimer -= dt;

      if (this.flipTween > 0) this.flipTween = Math.max(0, this.flipTween - dt); // V35: turn-flip squash decay

      if (this.attackTimer > 0) {
        this.attackTimer = Math.max(0, this.attackTimer - dt);

        if (!this.isAerialAttack && this.comboStep === 3 && !this.slamImpacted) {
          const prog = 1 - this.attackTimer / Math.max(0.01, this.attackDuration);
          if (prog >= 0.42) {
            this.slamImpacted = true;
            if (camera) {
              camera.shake(7.0, 0.22);
              if (camera.pulseZoom) camera.pulseZoom(0.045, 0.28);
            }
            const sx = this.x + this.width / 2 + this.facing * 20;
            const sy = this.y + this.height;
            this.groundShockwaves.push({ x: sx, y: sy, r: 10, life: 0.34, maxLife: 0.34 });
            if (particles) {
              particles.emit(sx, sy - 4, 16, {
                type: 'spark', color: '#7dd3fc', minSpeed: 80, maxSpeed: 250, minSize: 1.6, maxSize: 2.8, life: 0.40, gravity: 220, angle: -Math.PI / 2, spread: 2.4
              });
            }
          }
        }
      }

      if (this.comboResetTimer > 0) {
        this.comboResetTimer -= dt;
        if (this.comboResetTimer <= 0) this.comboStep = 0;
      }

      // === SHADOW VEIL (INVISIBILITY) ABILITY — Replaces Slide Completely! ===
      if (input.invisPressed && this.skillsUnlocked && this.skillsUnlocked.invis && this.hurtTimer <= 0 && this.interactTimer <= 0 && this.dashTimer <= 0) {
        if (this.isInvisible) {
          this._breakInvisibility(particles);
        } else if (this.isInvisReady()) {
          this.isInvisible = true;
          this.signalBoost = Math.max(this.signalBoost, 0.85);
          const icx = this.x + this.width * 0.5;
          const icy = this.y + this.height * 0.5;
          this.echoRings.push({ x: icx, y: this.y + this.height, r: 9, alpha: 0.92, rgb: '168, 85, 247' });
          if (particles) {
            particles.emit(icx, icy, 14, {
              type: 'spark', color: '#c084fc', minSpeed: 45, maxSpeed: 155, minSize: 1.4, maxSize: 2.4, life: 0.42, gravity: -28
            });
          }
        }
      }

      if (this.isInvisible) {
        this.invisEnergy = Math.max(0, this.invisEnergy - this.invisDrainRate * dt);
        if (particles && Math.random() < 0.34) {
          particles.emit(this.x + this.width * 0.5 + (Math.random() - 0.5) * 18, this.y + 12 + Math.random() * 32, 1, {
            type: 'spark', color: Math.random() < 0.6 ? '#c084fc' : '#7dd3fc', minSpeed: 12, maxSpeed: 42, minSize: 1.1, maxSize: 1.9, life: 0.38, gravity: -32
          });
        }
        if (this.invisEnergy <= 0) {
          this._breakInvisibility(particles);
        }
      } else if (this.invisEnergy < 100) {
        this.invisEnergy = Math.min(100, this.invisEnergy + this.invisRegenRate * dt);
      }

      // === HOLD-ATTACK BLADE CHARGE -> MOONLIGHT ECHO WAVE ===
      const canChargeBlade =
        !this.cinematicMode && this.dashTimer <= 0 && this.hurtTimer <= 0 &&
        this.interactTimer <= 0 && !this.isSliding;

      if (input.attackHeld && canChargeBlade) {
        if (!this._chargeConsumed && this.echoWaveCooldown <= 0) {
          this.bladeChargeTime += dt;
          if (this.bladeChargeTime >= 0.14 && particles && Math.random() < 0.42) {
            const bx = this.x + this.width * 0.5 + this.facing * 14;
            const by = this.y + 24;
            particles.emit(bx + (Math.random() - 0.5) * 18, by + (Math.random() - 0.5) * 18, 1, {
              type: 'spark', color: '#7dd3fc', minSpeed: 18, maxSpeed: 64, minSize: 1.2, maxSize: 2.1, life: 0.24, gravity: -15
            });
          }
          if (!this.bladeChargeReady && this.bladeChargeTime >= this.bladeChargeThreshold) {
            this.bladeChargeReady = true;
            this.signalBoost = Math.max(this.signalBoost, 0.95);
            this.echoRings.push({ x: this.x + this.width * 0.5 + this.facing * 10, y: this.y + 26, r: 7, alpha: 0.95, rgb: '125, 211, 252' });
          }
          // Fires automatically while holding firmly at 0.46s (smooth mobile UX!)
          if (this.bladeChargeTime >= this.bladeChargeAutoFire) {
            this._fireChargedWave(particles, camera);
          }
        }
      } else {
        // If player released right after reaching chargeReady (0.36s..0.46s), fire immediately!
        if (this.bladeChargeReady && !this._chargeConsumed && canChargeBlade && this.echoWaveCooldown <= 0) {
          this._fireChargedWave(particles, camera);
        }
        this.bladeChargeTime = 0;
        this.bladeChargeReady = false;
        this._chargeConsumed = false;
      }

      // Combat (Quick Tap = instant crisp 3-hit sword combo; Shadow Veil adds +45% Ambush Crit!)
      // V35: attack INPUT BUFFER (0.22s) — a press landing mid-swing
      // used to be DROPPED (attackTimer > 0.09), so mashing the combo
      // felt unresponsive; now it queues and fires the moment the
      // current swing ends, so the 3-hit combo flows like AAA games.
      if (this.attackBufferTimer > 0 && this.attackTimer <= 0.09) this.attackBufferTimer = Math.max(0, this.attackBufferTimer - dt); // V35: HOLD the buffered press while a swing is still running — a 0.22s buffer that decayed during a 0.38–0.76s swing expired before the swing ended, so early-swing presses were still lost (proven headless: 2 presses 300ms apart gave 0 swings). It now only decays once the swing can end, i.e. while the trigger is blocked by dash/hurt/etc.
      if (input.attackPressed && this.attackTimer > 0.09 && this.dashTimer <= 0 && this.hurtTimer <= 0 && this.interactTimer <= 0 && !this.isSliding) {
        this.attackBufferTimer = 0.22;
      }
      const attackQueued = input.attackPressed || this.attackBufferTimer > 0;
      if (attackQueued && this.dashTimer <= 0 && this.hurtTimer <= 0 && this.interactTimer <= 0 && !this.isSliding && this.attackTimer <= 0.09) {
        this.attackBufferTimer = 0;
        this.ambushCritActive = this.isInvisible;
        if (this.isInvisible) this._breakInvisibility(particles);
        this.dashEmergeTimer = 0;
        this.flipTimer = 0;
        this.lookAroundTimer = 0;
        this.idleStillTime = 0;
        this.attackId++;
        this.signalBoost = Math.max(this.signalBoost, 0.55);

        if (!this.onGround) {
          this.isAerialAttack = true;
          this.attackDuration = 0.28;
          this.attackTimer = this.attackDuration;
          if (this.vy > 0) this.vy *= 0.30;
          this.vx = this.vx * 0.65 + this.facing * 65;

          this.slashArcs.push({ x: this.x + this.width / 2 + this.facing * 24, y: this.y + 18, facing: this.facing, step: 1, isAerial: true, life: 0.20, maxLife: 0.20 });
          if (effects) effects.spawn('sword_slash', this.x + this.width / 2 + this.facing * 30, this.y + 18, { facing: this.facing, scale: 0.85, alpha: 0.9 }); // V35: sword-trail FX on Nero's attacks
          if (particles) {
            particles.emit(this.x + this.width / 2 + this.facing * 32, this.y + 18, 7, {
              type: 'spark', color: '#7dd3fc', minSpeed: 80, maxSpeed: 185, minSize: 1.4, maxSize: 2.3, life: 0.24, gravity: 20, angle: this.facing > 0 ? -0.2 : Math.PI + 0.2, spread: 1.2
            });
          }
          if (camera) camera.shake(2.0, 0.07);
        } else {
          this.isAerialAttack = false;
          this.comboStep = (this.comboStep % 3) + 1;
          this.comboResetTimer = 0.95;
          this.slamImpacted = false;

          if (this.comboStep === 1) {
            this.attackDuration = 0.38;
            this.attackTimer = this.attackDuration;
            this.vx = this.vx * 0.35 + this.facing * 140;
            this.slashArcs.push({ x: this.x + this.width / 2 + this.facing * 26, y: this.y + 18, facing: this.facing, step: 1, life: 0.22, maxLife: 0.22 });
            if (effects) effects.spawn('sword_slash', this.x + this.width / 2 + this.facing * 32, this.y + 18, { facing: this.facing, scale: 0.9, alpha: 0.9 }); // V35: sword-trail FX on Nero's attacks
            if (particles) {
              particles.emit(this.x + this.width / 2 + this.facing * 36, this.y + 18, 7, {
                type: 'spark', color: '#7dd3fc', minSpeed: 85, maxSpeed: 190, minSize: 1.4, maxSize: 2.4, life: 0.26, gravity: 30, angle: this.facing > 0 ? 0 : Math.PI, spread: 1.2
              });
            }
            if (camera) camera.shake(2.2, 0.08);
          } else if (this.comboStep === 2) {
            this.attackDuration = 0.46;
            this.attackTimer = this.attackDuration;
            this.vx = this.facing * 180;
            this.slashArcs.push({ x: this.x + this.width / 2 + this.facing * 28, y: this.y + 16, facing: this.facing, step: 2, life: 0.26, maxLife: 0.26 });
            if (effects) effects.spawn('sword_slash', this.x + this.width / 2 + this.facing * 34, this.y + 16, { facing: this.facing, scale: 1.0, alpha: 0.9 }); // V35: sword-trail FX on Nero's attacks
            if (particles) {
              particles.emit(this.x + this.width / 2 + this.facing * 38, this.y + 18, 10, {
                type: 'spark', color: '#bae6fd', minSpeed: 95, maxSpeed: 230, minSize: 1.5, maxSize: 2.5, life: 0.28, gravity: 40, angle: this.facing > 0 ? 0.3 : Math.PI - 0.3, spread: 1.3
              });
            }
            if (camera) camera.shake(3.8, 0.12);
          } else {
            this.attackDuration = 0.76;
            this.attackTimer = this.attackDuration;
            this.vx = this.facing * 155;
            if (effects) effects.spawn('sword_slash', this.x + this.width / 2 + this.facing * 32, this.y + 16, { facing: this.facing, scale: 1.15, alpha: 0.95 }); // V35: heavy finisher sword-trail FX
          }
        }
        // V28: sword swing — one sound per attack; pitch varies by combo
        // step (aerial 1.02, combo 1 -> 0.95, 2 -> 1.0, 3 -> 1.08).
        this._sfx('nero_swing', this.isAerialAttack ? 1.02 : [1, 0.95, 1.0, 1.08][this.comboStep] || 1.0);
        // V31: NO attack shout — Jalitha does NOT want an attack shout
        // at all. Nero's attacks have only the sword swing sound.
      }

      // FULL-STAMINA ECHO LIGHTNING DASH (Works upright AND through low slide tunnels!)
      if (input.dashPressed && this.isDashReady() && this.hurtTimer <= 0 && this.interactTimer <= 0) {
        // Automatically tuck hitbox to low-profile slideHeight so Lightning Dash zips effortlessly through low tunnels!
        if (this.height === this.normalHeight) {
          this.y += (this.normalHeight - this.slideHeight);
          this.height = this.slideHeight;
        }
        this.isSliding = false;
        this.slideTimer = 0;
        this.attackId++;

        this.dashTimer = this.dashDuration;
        this.dashEmergeTimer = 0;
        this.dashRetract = null;
        this.flipTimer = 0;
        this.lookAroundTimer = 0;
        this.idleStillTime = 0;
        this.dashCooldown = this.dashCooldownDuration;
        this.dashDir = Math.abs(input.moveX) > 0.15 ? (input.moveX > 0 ? 1 : -1) : this.facing;
        this.facing = this.dashDir;
        this.turnSettleX = 1;
        this.echoEnergy = 0;
        this.attackTimer = 0;
        this.vx = this.dashDir * 140;
        this.vy = 0;
        this.signalBoost = 1.10;

        const startX = this.x + this.width * 0.5;
        const startY = this.y + this.height * 0.5;
        this.dashStartX = startX;
        this.dashStartY = startY;
        this.dashBoltRefresh = 0;
        this.activeDashBolt = null;
        this.dashWrapArcs = [];

        this.echoRings.push({ x: startX, y: this.y + this.height, r: 8, alpha: 0.96, rgb: '56, 189, 248' });
        if (camera) {
          camera.shake(3.4, 0.13);
          if (camera.pulseZoom) camera.pulseZoom(0.03, 0.18);
        }
        this._emitLightningDashBurst(particles, startX, startY, 10, 0.92);
        this._sfx('nero_dash'); // V28: Shadow Dash whoosh (V43: the dash VOICE is removed — only the whoosh stays)
      }

      // Movement Physics
      if (this.dashTimer > 0) {
        this.dashTimer -= dt;
        const elapsedDash = this.dashDuration - Math.max(0, this.dashTimer);
        // Ninja Arashi Dash-Cancel Acrobatic Backflip (Press Jump mid-dash to vault high or reverse!)
        if (elapsedDash > this.dashChargeDuration + 0.03 && this.jumpBufferTimer > 0 && this._hasCeilingClearance(platforms)) {
          this._forceStandSafe();
          const reverseHeld = Math.abs(input.moveX) > 0.15 && Math.sign(input.moveX) !== this.dashDir;
          const launchDir = reverseHeld ? -this.dashDir : this.dashDir;
          const cx0 = this.x + this.width * 0.5;
          const cy0 = this.y + this.height * 0.5;
          const by0 = this.y + this.height;

          const tailSpan0 = Math.min(200, Math.abs(cx0 - this.dashStartX));
          const tailX0 = cx0 - this.dashDir * Math.max(30, tailSpan0);
          this.dashRetract = {
            startTailX: tailX0,
            startTailY: this.dashStartY,
            headX: cx0,
            headY: cy0,
            life: 0.20,
            maxLife: 0.20,
            refresh: 0,
            bolt: null
          };
          this.activeDashBolt = null;
          this.dashWrapArcs = [];

          this.dashTimer = 0;
          this.dashEmergeTimer = 0;
          this.bodyAlpha = 1;
          this.facing = launchDir;
          this.vx = launchDir * (reverseHeld ? 295 : 335);
          this.vy = -610;
          this._sfx('nero_jump', 1.05); // V28: dash-cancel backflip vault
          this._sfx('nero_voice_jump', 1.05); // V28: Nero jump grunt (under the jump)
          this.jumpBufferTimer = 0;
          this.coyoteTimer = 0;
          this.flipDir = launchDir;
          this.flipTimer = this.flipDuration;
          this.afterimageTick = 0;
          this.echoRings.push({ x: cx0, y: by0, r: 11, alpha: 0.98, rgb: '56, 189, 248' });
          this.echoRings.push({ x: cx0, y: by0 - 6, r: 7, alpha: 0.90, rgb: '192, 132, 252' });
          this._emitLightningDashBurst(particles, cx0, by0 - 20, 10, 0.95);
          if (camera) camera.shake(2.8, 0.11);
        }
      }

      if (this.dashTimer > 0) {
        const elapsed = this.dashDuration - Math.max(0, this.dashTimer);
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height * 0.5;

        if (elapsed < this.dashChargeDuration) {
          // PHASE A: Rapid Body-Wrap Ignition (~55ms) — lightning wraps tightly around Nero before shooting forward!
          const cp = elapsed / Math.max(0.01, this.dashChargeDuration);
          this.vx = this.dashDir * (120 + cp * 240);
          this.vy = 0;
          this.bodyAlpha = Math.max(0.15, 1 - cp * 0.85);
          this.dashStartX = cx;
          this.dashStartY = cy;
          this.activeDashBolt = null;

          this.dashBoltRefresh -= dt;
          if (this.dashBoltRefresh <= 0 || this.dashWrapArcs.length === 0) {
            this.dashBoltRefresh = 0.022;
            this.dashWrapArcs = [
              this._buildLightningBolt(cx - 14, cy - 22, cx + 14, cy + 20, 5, 8, 1),
              this._buildLightningBolt(cx + 15, cy - 18, cx - 12, cy + 22, 5, 8, 1)
            ];
          }
        } else {
          // PHASE B: Sleek Razor Thunderbolt Dash (Longer reach ~305px, crisp refined width!)
          this.dashWrapArcs = [];
          const travelDur = Math.max(0.01, this.dashDuration - this.dashChargeDuration);
          const tp = Math.min(1, (elapsed - this.dashChargeDuration) / travelDur);
          const speedCurve = tp < 0.78 ? 1.0 : (1 - (tp - 0.78) / 0.22) * 0.55 + 0.45;
          this.vx = this.dashDir * this.dashSpeed * speedCurve;
          this.vy = 0;

          // Smooth fade-out at start and silky re-appearance at the very end of the bolt
          if (tp > 0.86) {
            this.bodyAlpha = (tp - 0.86) / 0.14 * 0.55;
          } else {
            this.bodyAlpha = 0;
          }

          this.dashBoltRefresh -= dt;
          if (this.dashBoltRefresh <= 0 || !this.activeDashBolt) {
            this.dashBoltRefresh = 0.026;
            const tailSpan = Math.min(240, Math.abs(cx - this.dashStartX));
            const tailX = cx - this.dashDir * Math.max(32, tailSpan);
            const segs = Math.max(6, Math.min(11, Math.round(Math.max(36, tailSpan) / 24)));
            this.activeDashBolt = this._buildLightningBolt(tailX, this.dashStartY, cx + this.dashDir * 12, cy, segs, 10, 3);
          }

          if (particles && Math.random() < 0.62) {
            const rCol = Math.random();
            const sparkCol = rCol < 0.48 ? '#f0f9ff' : (rCol < 0.84 ? '#38bdf8' : '#c084fc');
            particles.emit(cx - this.dashDir * 6, cy + (Math.random() - 0.5) * 16, 1, {
              type: 'spark', color: sparkCol, minSpeed: 55, maxSpeed: 175, minSize: 1.2, maxSize: 2.1, life: 0.22, gravity: 10, angle: this.dashDir > 0 ? Math.PI : 0, spread: 0.75
            });
          }
        }

        if (this.dashTimer <= 0) {
          // Restore upright posture if clear, or stay smoothly sliding if still inside a low ceiling tunnel!
          if (this._hasCeilingClearance(platforms)) {
            this._forceStandSafe();
          } else {
            this.isSliding = true;
            this.slideTimer = 0.20;
          }
          // PHASE C: Smooth Tapered Finish — tail smoothly zips forward into Nero as he cleanly emerges!
          this.dashEmergeTimer = this.dashEmergeDuration;
          this.bodyAlpha = 0.55;
          this.vx = this.dashDir * this.maxSpeed * 0.82;
          const tailSpan = Math.min(230, Math.abs(cx - this.dashStartX));
          const tailX = cx - this.dashDir * Math.max(40, tailSpan);
          this.dashRetract = {
            startTailX: tailX,
            startTailY: this.dashStartY,
            headX: cx + this.dashDir * 8,
            headY: cy,
            life: 0.22,
            maxLife: 0.22,
            refresh: 0,
            bolt: null
          };
          this.activeDashBolt = null;
          this.dashWrapArcs = [];
          this.echoRings.push({ x: cx, y: this.y + this.height, r: 9, alpha: 0.90, rgb: '56, 189, 248' });
          this._emitLightningDashBurst(particles, cx, cy, 8, 0.82);
        }
      } else if (this.isSliding) {
        this.bodyAlpha += (1 - this.bodyAlpha) * Math.min(1, dt * 15);
        this.slideTimer = Math.max(0, this.slideTimer - dt);

        if (this.slideTimer > 0) {
          this.vx *= Math.exp(-2.8 * dt);
        } else if (!this._tryEndSlide(platforms)) {
          const crawlSpeed = this.maxSpeed * 0.45;
          if (Math.abs(input.moveX) > 0.08) {
            this.facing = input.moveX > 0 ? 1 : -1;
            this.vx += (input.moveX * crawlSpeed - this.vx) * (1 - Math.exp(-12 * dt));
          } else {
            this.vx *= Math.exp(-14 * dt);
            if (Math.abs(this.vx) < 4) this.vx = 0;
          }
        }

        if (this.jumpBufferTimer > 0 && this._tryEndSlide(platforms)) {
          this.vy = this.jumpForce;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          this.scaleX = 0.94;
          this.scaleY = 1.07;
        }

        this.vy += this.gravity * dt;
        if (this.vy > this.maxFallSpeed) this.vy = this.maxFallSpeed;
      } else {
        this.bodyAlpha += (1 - this.bodyAlpha) * Math.min(1, dt * 15);
        const prevSpeedAbs = Math.abs(this.vx);

        if (this.wallJumpLockTimer <= 0 && this.hurtTimer <= 0.14 && this.interactTimer <= 0) {
          if (Math.abs(input.moveX) > 0.05 && this.attackTimer <= 0.08) {
            const desiredDir = input.moveX > 0 ? 1 : -1;
            const airMult = this.onGround ? 1.0 : 1.08;
            const targetVx = input.moveX * this.maxSpeed * airMult * (this.isInvisible ? 1.14 : 1.0);
            const reversing = this.onGround && Math.sign(this.vx) !== 0 && Math.sign(this.vx) !== desiredDir && Math.abs(this.vx) > 120;

            if (reversing && this.skidTimer <= 0 && particles) {
              this.skidTimer = 0.22;
              particles.emit(this.x + this.width / 2, this.y + this.height, 4, {
                type: 'smoke', color: 'rgba(148, 163, 184, 0.45)', minSpeed: 15, maxSpeed: 48, minSize: 4, maxSize: 7.5, life: 0.26, gravity: -15, growRate: 9, alpha: 0.48
              });
            }

            const accel = this.onGround
              ? (reversing ? this.groundTurnAccel : this.groundAccel)
              : this.airAccel;
            const maxStep = accel * dt;
            const diff = targetVx - this.vx;
            if (Math.abs(diff) <= maxStep) this.vx = targetVx;
            else this.vx += Math.sign(diff) * maxStep;
            this._turnTo(desiredDir, particles);
          } else {
            if (this.onGround && prevSpeedAbs > 165 && this.stopDustCooldown <= 0 && particles) {
              this.stopDustCooldown = 0.28;
              this.scaleX = 1.06; this.scaleY = 0.94; // V35: stop squash — the smooth22 lerp eases it back to 1, so halting reads soft instead of snapping
              particles.emit(this.x + this.width / 2 + this.facing * 6, this.y + this.height, 3, {
                type: 'smoke', color: 'rgba(148, 163, 184, 0.40)', minSpeed: 12, maxSpeed: 40, minSize: 3.5, maxSize: 6.5, life: 0.24, gravity: -12, growRate: 8, alpha: 0.44
              });
            }
            const decel = this.onGround ? this.groundDecel : this.airDecel;
            const stopStep = decel * dt;
            if (Math.abs(this.vx) <= stopStep) this.vx = 0;
            else this.vx -= Math.sign(this.vx) * stopStep;
          }
        } else if (this.interactTimer > 0) {
          this.vx *= Math.exp(-16 * dt);
          if (Math.abs(this.vx) < 3) this.vx = 0;
        }

        const touchingWall = !this.onGround && (this.onWallLeft || this.onWallRight);
        const pressingWall = (this.onWallLeft && input.moveX < -0.1) || (this.onWallRight && input.moveX > 0.1);
        const isWallSliding = touchingWall && pressingWall && this.vy > 0;

        if (this.jumpBufferTimer > 0 && this.hurtTimer <= 0 && this.interactTimer <= 0) {
          this.dashEmergeTimer = 0;
          this.attackTimer = 0;
          this.lookAroundTimer = 0;
          this.idleStillTime = 0;

          if (this.coyoteTimer > 0) {
            this.vy = this.jumpForce;
            this._sfx('nero_jump'); // V28: ground jump
            this._sfx('nero_voice_jump'); // V28: Nero jump grunt (under the jump)
            if (Math.abs(input.moveX) > 0.15) {
              const boostDir = input.moveX > 0 ? 1 : -1;
              const maxAirVx = this.maxSpeed * 1.12;
              this.vx = Math.max(-maxAirVx, Math.min(maxAirVx, this.vx + boostDir * 24));
            }
            this.coyoteTimer = 0;
            this.jumpBufferTimer = 0;
            this.scaleX = 0.90;
            this.scaleY = 1.11;
            if (particles) {
              particles.emit(this.x + this.width / 2, this.y + this.height, 5, {
                type: 'smoke', color: 'rgba(148, 163, 184, 0.45)', minSpeed: 15, maxSpeed: 65, minSize: 5, maxSize: 9, life: 0.30, gravity: -10, growRate: 11, alpha: 0.48
              });
            }
          } else if (touchingWall || this.wallCoyoteTimer > 0) {
            const wallSide = this.onWallLeft ? -1 : (this.onWallRight ? 1 : this.lastWallDir);
            const pushDir = wallSide < 0 ? 1 : -1;
            this.vx = pushDir * this.wallJumpX;
            this.vy = this.wallJumpY;
            this._sfx('nero_jump', 1.05); // V28: wall jump
            this._sfx('nero_voice_jump', 1.05); // V28: Nero jump grunt (under the jump)
            this.facing = pushDir;
            this.wallJumpLockTimer = 0.13;
            this.wallCoyoteTimer = 0;
            this.jumpBufferTimer = 0;
            this.jumpsRemaining = 1;
            this.flipDir = pushDir;
            this.flipTimer = this.flipDuration;
            this.afterimageTick = 0;
            this.scaleX = 0.91;
            this.scaleY = 1.10;
            if (particles) {
              particles.emit(wallSide < 0 ? this.x : this.x + this.width, this.y + 24, 9, {
                type: 'spark', color: '#7dd3fc', minSpeed: 45, maxSpeed: 135, life: 0.30
              });
            }
          } else if (this.jumpsRemaining > 0) {
            // Ninja Arashi Mid-Air Turnaround Backflip: reversing direction gives crisp backward-upward arc!
            const heldDir = Math.abs(input.moveX) > 0.12 ? (input.moveX > 0 ? 1 : -1) : 0;
            const isReversal = heldDir !== 0 && (heldDir !== this.facing || (Math.abs(this.vx) > 40 && heldDir !== Math.sign(this.vx)));

            if (isReversal) {
              this.facing = heldDir;
              this.vx = heldDir * 305;
              this.vy = -605;
              this.flipDir = heldDir;
            } else {
              this.vy = this.doubleJumpForce;
              if (heldDir !== 0) {
                const airTarget = this.maxSpeed * 1.06;
                this.vx = heldDir * Math.max(Math.abs(this.vx), airTarget * 0.94);
              }
              this.flipDir = this.facing;
            }

            this.jumpsRemaining--;
            this._sfx('nero_jump', 1.08); // V28: double jump
            this._sfx('nero_voice_jump', 1.08); // V28: Nero jump grunt (under the jump)
            this.jumpBufferTimer = 0;
            this.flipTimer = this.flipDuration;
            this.afterimageTick = 0;
            this.scaleX = 0.92;
            this.scaleY = 1.09;

            const footX = this.x + this.width / 2;
            const footY = this.y + this.height;
            this.echoRings.push({ x: footX, y: footY, r: 10, alpha: 0.95, rgb: '253, 224, 71' });
            if (isReversal) {
              this.echoRings.push({ x: footX, y: footY - 8, r: 7, alpha: 0.85, rgb: '56, 189, 248' });
            }

            if (particles) {
              particles.emit(footX, footY - 8, isReversal ? 12 : 9, {
                type: 'spark', color: isReversal ? '#bae6fd' : '#fde047', minSpeed: 60, maxSpeed: 165, minSize: 1.5, maxSize: 2.4, life: 0.34, gravity: 18
              });
            }
          }
        }

        if (input.jumpReleased && this.vy < -280) {
          this.vy *= 0.78;
        }

        // Crisp Asymmetric Platformer Jump Curve (Snappy rise -> subtle tight apex -> grounded fall!)
        let activeGravity = this.gravity;
        if (!this.onGround && !isWallSliding) {
          if (Math.abs(this.vy) <= 75) activeGravity *= this.apexGravityMult;
          else if (this.vy > 75) activeGravity *= this.fallGravityMult;
        }
        this.vy += activeGravity * dt;
        const maxFall = isWallSliding ? this.wallSlideSpeed : this.maxFallSpeed;
        if (this.vy > maxFall) this.vy = maxFall;
        // V30: climbing scrape while Nero clings/slides along a wall (the
        // game's climb mechanic — no ladder object exists). Throttled so it
        // never machine-guns.
        if (isWallSliding) {
          this._climbSfxT = (this._climbSfxT || 0) - dt;
          if (this._climbSfxT <= 0) {
            this._sfx('ui_climb', 0.95 + Math.random() * 0.1, 0.85);
            this._climbSfxT = 0.45;
          }
        }
      }

      const prevX = this.x;
      const preLandVy = this.vy;
      ECHO.Physics.moveAndCollide(this, dt, platforms);
      const movedX = Math.abs(this.x - prevX);

      // Smart Ledge Vault Assist: smoothly hops over bridge lips when Nero's upper chest grazes a ledge corner!
      if (!this.onGround && this.ledgeVaultCooldown <= 0 && this.vy > -120 && this.vy < 260 && (this.onWallLeft || this.onWallRight)) {
        const pushIntoLeft = this.onWallLeft && input.moveX < -0.2;
        const pushIntoRight = this.onWallRight && input.moveX > 0.2;
        if (pushIntoLeft || pushIntoRight) {
          const probeX = pushIntoRight ? this.x + this.width + 4 : this.x - 4;
          for (let i = 0; i < platforms.length; i++) {
            const pl = platforms[i];
            if (pl.hidden || pl.isGateWall || pl.isIronGate || pl.isCrate) continue;
            if (probeX >= pl.x && probeX <= pl.x + pl.w) {
              const lipDelta = (this.y + this.height) - pl.y;
              if (lipDelta > 4 && lipDelta <= 28) {
                // Ensure headroom above the ledge is clear
                const headClear = { x: pl.x + 2, y: pl.y - this.normalHeight, width: this.width, height: this.normalHeight - 4 };
                let blocked = false;
                for (let j = 0; j < platforms.length; j++) {
                  if (j !== i && !platforms[j].hidden && ECHO.Physics.aabb(headClear, platforms[j])) {
                    blocked = true;
                    break;
                  }
                }
                if (!blocked) {
                  this.vy = -360;
                  this.vx = (pushIntoRight ? 1 : -1) * 185;
                  this.ledgeVaultCooldown = 0.28;
                  this.scaleX = 0.92;
                  this.scaleY = 1.08;
                  break;
                }
              }
            }
          }
        }
      }

      if (!this.wasOnGround && this.onGround) {
        const impactRatio = Math.max(0.25, Math.min(1, preLandVy / Math.max(1, this.maxFallSpeed)));
        this.landingTimer = this.landingDuration * (0.65 + impactRatio * 0.35);
        this._sfx('nero_land', 1, 0.6 + impactRatio * 0.4); // V28: landing thud (louder on hard falls); V43: def vol 0.80 -> 0.55 (quieter) — only the landing VOICE below is removed
        // V43: nero_voice_land REMOVED (Jalitha) — the landing grunt goes; the landing thud stays (quieter).
        this.scaleX = 1.05 + impactRatio * 0.07;
        this.scaleY = 0.95 - impactRatio * 0.07;
        if (particles) {
          const dustCount = impactRatio > 0.65 ? 7 : 4;
          particles.emit(this.x + this.width / 2, this.y + this.height, dustCount, {
            type: 'smoke', color: 'rgba(100, 116, 139, 0.45)', minSpeed: 20, maxSpeed: 65 + impactRatio * 25, minSize: 4.5, maxSize: 8.5, life: 0.28, gravity: -12, growRate: 12, alpha: 0.5
          });
        }
      }

      const speedAbs = Math.abs(this.vx);
      const speedRatio = Math.min(1, speedAbs / this.maxSpeed);

      if (this.isSliding) {
        this.state = 'slide';
        this.idleStillTime = 0;
        this.lookAroundTimer = 0;
        this.lastRunStepIdx = -1;
      } else if (this.onGround && speedAbs > 10 && this.dashTimer <= 0) {
        this.idleStillTime = 0;
        this.lookAroundTimer = 0;

        this.state = 'run';
        // Distance-Locked 18-Frame Stride (1 full cycle per 215px travelled -> 2x smoother, boots 100% planted!)
        const frameDelta = movedX > 0.05 ? (movedX / 215) * RUN_FRAMES : (dt * 15.0 * speedRatio);
        this.runFrame = (this.runFrame + frameDelta) % RUN_FRAMES;
        const stepIdx = Math.floor(this.runFrame);

        if (stepIdx !== this.lastRunStepIdx) {
          this.lastRunStepIdx = stepIdx;
          if (speedRatio > 0.45 && (stepIdx === 4 || stepIdx === 12)) {
            // V28: footstep on each heel-plant (sound plays even when
            // particles are off — the dust below keeps its own guard).
            this._sfx('nero_step', 0.95 + Math.random() * 0.1);
            if (particles) {
              particles.emit(this.x + this.width / 2 - this.facing * 4, this.y + this.height, 2, {
                type: 'smoke', color: 'rgba(100, 116, 139, 0.38)', minSpeed: 10, maxSpeed: 32, minSize: 3.5, maxSize: 6, life: 0.25, gravity: -10, growRate: 8, alpha: 0.42
              });
            }
          }
        }
      } else if (!this.onGround) {
        const touchingWall = this.onWallLeft || this.onWallRight;
        if (touchingWall && this.vy > 0) this.state = 'wall_slide';
        else this.state = this.vy < 0 ? 'jump' : 'fall';
        this.lastRunStepIdx = -1;
        this.idleStillTime = 0;
        this.lookAroundTimer = 0;
        // Full takeoff-to-fall jump pose curve (includes F04 takeoff launch through F13 descent!)
        const vyNorm = Math.max(0, Math.min(1, (this.vy + 685) / 1280));
        const targetAir = 4.0 + vyNorm * 9.0;
        if (this.wasOnGround) this.airFrame = 4.0;
        else this.airFrame += (targetAir - this.airFrame) * (1 - Math.exp(-20 * dt));
      } else {
        this.state = 'idle';
        this.lastRunStepIdx = -1;
        // Uniform-velocity motion-calibrated idle breathing & cape rhythm
        this.idleFrame = (this.idleFrame + dt * 11.2) % IDLE_SEQ.length;

        if (!this.cinematicMode && this.attackTimer <= 0 && this.interactTimer <= 0) {
          this.idleStillTime += dt;
          if (this.idleStillTime > 4.6) {
            this.lookAroundTimer = 1.25;
            this.lookFacingOffset = -1;
            this.idleStillTime = -2.0;
          }
        }
        if (this.lookAroundTimer > 0) {
          this.lookAroundTimer = Math.max(0, this.lookAroundTimer - dt);
          if (this.lookAroundTimer <= 0) this.lookFacingOffset = 1;
        }
      }

      // Zero artificial bobbing/tilting fighting the sprite sheet's own hand-drawn animation!
      this.runLean = 0;
      this.runBob = 0;

      this._updateEffectsOnly(dt);
      this._recordHistory();
    }

    _selectAnimFrame() {
      if (this.isDead) {
        if (!this.deathLanded) {
          // Airborne knockback/fall pose — NEVER lie flat horizontally on invisible sky!
          const p = 1 - Math.max(0, this.deathTimer) / Math.max(0.01, this.deathDuration);
          return { sheetKey: 'sm_hurt', frameIdx: Math.min(12, 3 + Math.floor(p * 10)) };
        }
        // Grounded collapse animation plays smoothly once Nero touches solid stone (duplicate-free!)
        const gP = Math.min(1, this.deathGroundTime / 1.00);
        return { sheetKey: 'sm_death', frameIdx: DEATH_COLLAPSE_SEQ[Math.min(DEATH_COLLAPSE_SEQ.length - 1, Math.floor(gP * DEATH_COLLAPSE_SEQ.length))] };
      }
      if (this.isRespawning) {
        // Slow eased heroic rise from kneeling pose (frames 14 -> 24) out of the lightning strike!
        const p = 1 - Math.max(0, this.respawnTimer) / Math.max(0.01, this.respawnDuration);
        const raw = Math.max(0, Math.min(1, (p - 0.30) / 0.66));
        const eased = raw * raw * (3 - 2 * raw);
        return { sheetKey: 'sm_skill', frameIdx: 14 + Math.min(10, Math.floor(eased * 11)) };
      }
      if (this.isPraying) {
        const p = 1 - Math.max(0, this.prayTimer) / Math.max(0.01, this.prayDuration);
        return { sheetKey: 'sm_skill', frameIdx: PRAY_SEQ[Math.min(PRAY_SEQ.length - 1, Math.floor(p * PRAY_SEQ.length))] };
      }
      if (this.cinematicMode && this.cinematicPose) {
        return this.cinematicPose;
      }
      if (this.interactTimer > 0) {
        const p = 1 - Math.max(0, this.interactTimer) / Math.max(0.01, this.interactDuration);
        return { sheetKey: 'sm_skill', frameIdx: INTERACT_SEQ[Math.min(INTERACT_SEQ.length - 1, Math.floor(p * INTERACT_SEQ.length))] };
      }
      if (this.hurtTimer > 0) {
        return { sheetKey: 'sm_hurt', frameIdx: Math.min(15, Math.floor((1 - this.hurtTimer / 0.38) * 16)) };
      }
      if (this.isSliding) {
        return { sheetKey: 'sm_jump', frameIdx: this.slideTimer > this.slideDuration * 0.45 ? 15 : 16 };
      }
      if (this.dashEmergeTimer > 0) {
        const p = 1 - Math.max(0, this.dashEmergeTimer) / Math.max(0.01, this.dashEmergeDuration);
        return { sheetKey: 'sm_jump', frameIdx: 15 + Math.min(5, Math.floor(p * 6)) };
      }
      if (this.attackTimer > 0) {
        const p = Math.max(0, Math.min(0.999, 1 - Math.max(0, this.attackTimer) / Math.max(0.01, this.attackDuration)));
        if (this.isAerialAttack) {
          return { sheetKey: 'sm_attack', frameIdx: AERIAL_ATK_SEQ[Math.floor(p * AERIAL_ATK_SEQ.length)] };
        }
        if (this.comboStep === 1) {
          return { sheetKey: 'sm_attack', frameIdx: COMBO1_SEQ[Math.floor(p * COMBO1_SEQ.length)] };
        }
        if (this.comboStep === 2) {
          return { sheetKey: 'sm_attack', frameIdx: COMBO2_SEQ[Math.floor(p * COMBO2_SEQ.length)] };
        }
        return { sheetKey: 'sm_skill', frameIdx: COMBO3_SEQ[Math.floor(p * COMBO3_SEQ.length)] };
      }
      if (!this.onGround && this.flipTimer > 0) return { sheetKey: 'sm_jump', frameIdx: 10 };
      if (!this.onGround) {
        const fi = Math.max(4, Math.min(13, Math.round(this.airFrame || 4)));
        return { sheetKey: 'sm_jump', frameIdx: fi };
      }
      if (this.landingTimer > 0 && Math.abs(this.vx) < 48) {
        const p = Math.max(0, Math.min(1, 1 - this.landingTimer / Math.max(0.01, this.landingDuration)));
        return { sheetKey: 'sm_jump', frameIdx: 14 + Math.min(6, Math.floor(p * 7)) };
      }
      if (this.state === 'run') {
        return { sheetKey: 'sm_run', frameIdx: Math.floor(this.runFrame) % RUN_FRAMES };
      }
      return { sheetKey: 'sm_idle', frameIdx: IDLE_SEQ[Math.floor(this.idleFrame) % IDLE_SEQ.length] };
    }

    // V35: Nero's soft glow — a radial-gradient aura baked ONCE to a
    // small canvas, drawn additively under the sprite so Nero reads in
    // dark areas on every preset. One cheap drawImage per frame.
    _getGlowSprite() {
      if (this._glowSprite) return this._glowSprite;
      try {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(128, 128, 8, 128, 128, 128);
        grad.addColorStop(0, 'rgba(125, 211, 252, 0.30)');
        grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.16)');
        grad.addColorStop(0.7, 'rgba(59, 130, 246, 0.06)');
        grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 256, 256);
        this._glowSprite = c;
      } catch (_) { this._glowSprite = null; }
      return this._glowSprite;
    }

    _drawCell(ctx, sheet, frameIdx, scale) {
      const sx = (frameIdx % COLS) * CELL_W;
      const sy = Math.floor(frameIdx / COLS) * CELL_H;
      const drawW = CELL_W * scale;
      const drawH = CELL_H * scale;
      ctx.drawImage(sheet, sx, sy, CELL_W, CELL_H, -PIVOT_X * scale, -PIVOT_Y * scale + 3, drawW, drawH);
    }

    _drawFlipWindVortex(ctx, cx, cy) {
      const p = 1 - this.flipTimer / this.flipDuration;
      const intensity = Math.sin(p * Math.PI);
      const rot = this._getFlipAngle() * 1.55;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      ctx.strokeStyle = `rgba(251, 191, 36, ${intensity * 0.35})`;
      ctx.lineWidth = 13 * intensity;
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0.15, Math.PI * 1.25);
      ctx.stroke();

      ctx.strokeStyle = `rgba(253, 224, 71, ${intensity * 0.85})`;
      ctx.lineWidth = 5 * intensity;
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0.15, Math.PI * 1.25);
      ctx.stroke();

      ctx.strokeStyle = `rgba(254, 249, 195, ${intensity * 0.96})`;
      ctx.lineWidth = 2.4 * intensity;
      ctx.beginPath();
      ctx.arc(0, 0, 33, 0.35, Math.PI * 1.15);
      ctx.stroke();

      ctx.strokeStyle = `rgba(125, 211, 252, ${intensity * 0.7})`;
      ctx.lineWidth = 2.6 * intensity;
      ctx.beginPath();
      ctx.arc(0, 0, 25, Math.PI * 1.05, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
    }

    _drawTaperedSlash(ctx, arc) {
      const t = arc.life / arc.maxLife;
      const progress = 1 - t;

      ctx.save();
      ctx.translate(arc.x, arc.y);
      ctx.scale(arc.facing, 1);
      ctx.rotate((progress - 0.35) * (arc.isAerial ? -0.75 : 0.65));

      const outerR = arc.step === 2 ? 66 : 54;
      const innerR = outerR - (arc.step === 2 ? 19 : 14) * t;
      const startA = -1.25;
      const endA = 1.05;

      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(56, 189, 248, ${t * 0.32})`;
      ctx.beginPath();
      ctx.arc(0, 0, outerR + 7, startA, endA);
      ctx.arc(-8, 0, Math.max(4, innerR - 5), endA, startA, true);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = `rgba(56, 189, 248, ${t * 0.88})`;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, startA, endA);
      ctx.arc(-6, 0, Math.max(4, innerR), endA, startA, true);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = `rgba(224, 242, 254, ${t})`;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, startA + 0.1, endA - 0.05);
      ctx.arc(-3, 0, Math.max(4, outerR - 4.5 * t), endA - 0.05, startA + 0.1, true);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    _strokePolyline(ctx, pts) {
      if (!pts || pts.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
    }

    _drawLightningBolt(ctx, bolt, intensity, thickness = 1.0) {
      if (!bolt || intensity <= 0.02) return;
      const a = Math.min(1, intensity);

      // 1. Compact, Mobile-Fast Electric Violet & Cyan Plasma Glow Stamps (Sleek & Razor-Sharp!)
      const main = bolt.main;
      const step = Math.max(1, Math.floor(main.length / 3));
      for (let i = 0; i < main.length; i += step) {
        const pt = main[i];
        const vr = 29 * thickness;
        const cr = 18 * thickness;
        ctx.globalAlpha = a * 0.36;
        ctx.drawImage(GLOW_ELEC_VIOLET, pt.x - vr, pt.y - vr, vr * 2, vr * 2);
        ctx.globalAlpha = a * 0.58;
        ctx.drawImage(GLOW_ELEC_CYAN, pt.x - cr, pt.y - cr, cr * 2, cr * 2);
      }

      ctx.lineCap = 'round';
      ctx.lineJoin = 'miter';
      ctx.globalAlpha = 1;

      // 2. Sleek Mystic Violet-Blue Outer Electric Aura
      ctx.strokeStyle = `rgba(139, 92, 246, ${a * 0.40})`;
      ctx.lineWidth = 10.5 * thickness * (0.65 + a * 0.35);
      this._strokePolyline(ctx, main);

      // 3. Vibrant Electric Cyan Mid-Bolt + Delicate Weaving Tendril
      ctx.strokeStyle = `rgba(56, 189, 248, ${a * 0.90})`;
      ctx.lineWidth = 4.6 * thickness * (0.6 + a * 0.4);
      this._strokePolyline(ctx, main);

      ctx.strokeStyle = `rgba(125, 211, 252, ${a * 0.72})`;
      ctx.lineWidth = 1.7 * thickness;
      this._strokePolyline(ctx, bolt.arc);

      // 4. Crisp Forked Branches
      if (bolt.branches && bolt.branches.length > 0) {
        ctx.strokeStyle = `rgba(56, 189, 248, ${a * 0.74})`;
        ctx.lineWidth = 2.1 * thickness;
        for (let b = 0; b < bolt.branches.length; b++) {
          this._strokePolyline(ctx, bolt.branches[b]);
        }
        ctx.strokeStyle = `rgba(240, 249, 255, ${a * 0.92})`;
        ctx.lineWidth = 1.0 * thickness;
        for (let b = 0; b < bolt.branches.length; b++) {
          this._strokePolyline(ctx, bolt.branches[b]);
        }
      }

      // 5. Blinding Pure Ice-White Core
      ctx.strokeStyle = `rgba(248, 253, 255, ${a})`;
      ctx.lineWidth = 1.9 * thickness * (0.55 + a * 0.45);
      this._strokePolyline(ctx, main);
    }

    _fireChargedWave(particles, camera) {
      this._chargeConsumed = true;
      this.bladeChargeTime = 0;
      this.bladeChargeReady = false;
      this._pendingEchoWave = true;
      this._sfx('power_bind'); // V30: Resonance Bind / Moonlight Echo Wave cast — magic echo (distinct from the Thunder Bind zap)

      // Perform a crisp sword sweep animation as the Moonlight Echo Wave launches!
      if (this.isInvisible) {
        this.ambushCritActive = true;
        this._breakInvisibility(particles);
      }
      this.dashEmergeTimer = 0;
      this.flipTimer = 0;
      this.lookAroundTimer = 0;
      this.idleStillTime = 0;
      this.attackId++;
      this.signalBoost = 1.05;

      if (!this.onGround) {
        this.isAerialAttack = true;
        this.attackDuration = 0.28;
        this.attackTimer = this.attackDuration;
      } else {
        this.isAerialAttack = false;
        this.comboStep = 2;
        this.comboResetTimer = 0.75;
        this.attackDuration = 0.36;
        this.attackTimer = this.attackDuration;
        this.vx = this.vx * 0.35 + this.facing * 120;
      }

      this.slashArcs.push({
        x: this.x + this.width * 0.5 + this.facing * 26,
        y: this.y + 18,
        facing: this.facing,
        step: 2,
        life: 0.24,
        maxLife: 0.24
      });
      if (camera) camera.shake(3.0, 0.10);
      if (particles) {
        particles.emit(this.x + this.width * 0.5 + this.facing * 26, this.y + 22, 10, {
          type: 'spark', color: '#bae6fd', minSpeed: 75, maxSpeed: 210, minSize: 1.5, maxSize: 2.6, life: 0.28, gravity: 15, angle: this.facing > 0 ? 0 : Math.PI, spread: 1.1
        });
      }
    }

    updateEchoWaves(dt, enemies, golemBoss, colliders, particles, camera, worldObjects, effects) {
      // Spawn smart auto-angled Moonlight Echo Crescent Wave (hits high-ledge enemies cleanly!)
      if (this._pendingEchoWave) {
        this._pendingEchoWave = false;
        this.echoWaveCooldown = this.echoWaveCooldownDuration;

        const ox = this.x + this.width * 0.5 + this.facing * 20;
        const oy = this.y + 22;
        let angle = this.facing > 0 ? 0 : Math.PI;

        // Auto-aim gently toward the closest visible enemy in front (including higher ledges up to 175px above!)
        let bestDist = 310;
        let bestTarget = null;

        if (enemies) {
          for (let i = 0; i < enemies.length; i++) {
            const en = enemies[i];
            if (!en || en.dead || en.removed) continue;
            const ex = en.getCenterX();
            const ey = en.y + en.height * 0.45;
            const dx = ex - ox;
            const dy = ey - oy;
            if (Math.sign(dx) !== this.facing && Math.abs(dx) > 22) continue;
            if (dy < -185 || dy > 110) continue;
            const dist = Math.hypot(dx, dy);
            if (dist < bestDist) {
              bestDist = dist;
              bestTarget = { x: ex, y: ey };
            }
          }
        }
        if (golemBoss && golemBoss.engaged && !golemBoss.dead) {
          const gx = golemBoss.getCenterX();
          const gy = golemBoss.y + golemBoss.height * 0.45;
          const dx = gx - ox;
          const dy = gy - oy;
          const dist = Math.hypot(dx, dy);
          if ((Math.sign(dx) === this.facing || Math.abs(dx) <= 30) && dist < bestDist) {
            bestTarget = { x: gx, y: gy };
          }
        }

        if (bestTarget) {
          const rawAng = Math.atan2(bestTarget.y - oy, bestTarget.x - ox);
          const baseAng = this.facing > 0 ? 0 : Math.PI;
          let diff = rawAng - baseAng;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTilt = 0.88; // ~50 degrees upward/downward auto-arc
          angle = baseAng + Math.max(-maxTilt, Math.min(maxTilt, diff));
        }

        const speed = 485;
        this.echoWaves.push({
          x: ox,
          y: oy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          angle,
          life: 0.62,
          maxLife: 0.62,
          attackId: ++this.attackId,
          hitSet: {}
        });

        if (particles) {
          particles.emit(ox, oy, 6, {
            type: 'spark', color: '#7dd3fc', minSpeed: 40, maxSpeed: 130, minSize: 1.3, maxSize: 2.2, life: 0.25, gravity: 0
          });
        }
      }

      // Advance & collide active Echo Crescent Waves
      for (let i = this.echoWaves.length - 1; i >= 0; i--) {
        const w = this.echoWaves[i];
        w.life -= dt;
        w.x += w.vx * dt;
        w.y += w.vy * dt;

        if (particles && Math.random() < 0.45) {
          particles.emit(w.x, w.y, 1, {
            type: 'spark', color: '#bae6fd', minSpeed: 15, maxSpeed: 55, minSize: 1.1, maxSize: 1.9, life: 0.20, gravity: 0
          });
        }

        const wBox = { x: w.x - 16, y: w.y - 20, w: 32, h: 40 };
        let consumed = false;

        // Hit normal Lantern-Samurai enemies (deals 28 dmg + clean knockback stagger!)
        if (enemies) {
          for (let j = 0; j < enemies.length; j++) {
            const en = enemies[j];
            if (!en || en.dead || en.removed || w.hitSet[en.id || j]) continue;
            if (ECHO.Physics.aabb(wBox, en)) {
              w.hitSet[en.id || j] = true;
              en.takeHit({
                damage: 28,
                knockback: (w.vx >= 0 ? 1 : -1) * 195,
                isHeavy: true,
                isEchoWave: true,
                attackId: w.attackId
              }, this, particles, camera, worldObjects, effects);
              consumed = true;
              break;
            }
          }
        }

        // Hit Golem Boss
        if (!consumed && golemBoss && golemBoss.engaged && !golemBoss.dead && !w.hitSet.boss) {
          if (ECHO.Physics.aabb(wBox, golemBoss)) {
            w.hitSet.boss = true;
            const mult = golemBoss.state === 'stunned' ? 1.5 : 1.0;
            golemBoss.health = Math.max(0, golemBoss.health - Math.round(24 * mult));
            golemBoss.hitFlashTimer = 0.14;
            if (effects) effects.spawn('hit_spark', w.x, w.y, { scale: 1.0 });
            if (camera) camera.shake(2.6, 0.10);
            consumed = true;
          }
        }

        // Stop if hitting a thick vertical stone gate/wall (passes freely over low thin bridge lips so upward ledge shots work!)
        if (!consumed && colliders) {
          for (let k = 0; k < colliders.length; k++) {
            const c = colliders[k];
            if (c.hidden || c.h < 40) continue;
            if (ECHO.Physics.aabb(wBox, c)) {
              if (effects) effects.spawn('hit_spark', w.x, w.y, { scale: 0.72 });
              consumed = true;
              break;
            }
          }
        }

        if (consumed || w.life <= 0) {
          this.echoWaves.splice(i, 1);
        }
      }
    }

    _renderEchoWaves(ctx) {
      if (this.echoWaves.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.echoWaves.length; i++) {
        const w = this.echoWaves[i];
        const t = Math.max(0, w.life / w.maxLife);
        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.rotate(w.angle);
        ctx.globalAlpha = Math.min(1, t * 1.4);

        // Outer electric cyan glow stamp
        ctx.drawImage(GLOW_ELEC_CYAN, -26, -26, 52, 52);

        // Razor-sharp curved Moonlight Crescent Blade
        ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
        ctx.beginPath();
        ctx.arc(-4, 0, 22, -1.08, 1.08);
        ctx.arc(-11, 0, 19, 0.98, -0.98, true);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(240, 249, 255, 0.96)';
        ctx.beginPath();
        ctx.arc(-2, 0, 19, -0.92, 0.92);
        ctx.arc(-7, 0, 17, 0.84, -0.84, true);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }
      ctx.restore();
    }

    render(ctx) {
      const cx = this.x + this.width / 2;
      const bottomY = this.y + this.height;
      const scale = 0.44;
      const tuckCenterY = 34;

      const hasAdditive =
        this.isRespawning || this.isPraying ||
        this.echoRings.length > 0 || this.groundShockwaves.length > 0 ||
        this.afterimages.length > 0 || this.isInvisible || this.bladeChargeTime > 0.12 || this.bindBolts.length > 0 || this.bindCastFlash > 0 ||
        this.activeDashBolt !== null || this.lightningTrails.length > 0 ||
        this.dashWrapArcs.length > 0 || this.dashRetract !== null ||
        this.dashEmergeTimer > 0;

      if (hasAdditive) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Cinematic Soft Ground Rune & Electric Aura during Lightning Respawn / Pray (NO flat rectangle bar!)
        if (this.isRespawning) {
          const rp = 1 - Math.max(0, this.respawnTimer) / Math.max(0.01, this.respawnDuration);
          if (rp < 0.24) {
            // Gathering electric ring shrinking toward the strike point
            const gp = rp / 0.24;
            const ringR = 46 * (1 - gp * 0.72);
            ctx.strokeStyle = `rgba(56, 189, 248, ${0.35 + gp * 0.60})`;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(cx, bottomY, ringR, ringR * 0.28, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 0.25 + gp * 0.55;
            ctx.drawImage(GLOW_ELEC_CYAN, cx - 38, bottomY - 24, 76, 48);
          } else {
            // Soft electric ground mist & crackling static tether around rising Nero
            const fadeOut = Math.max(0, 1 - (rp - 0.24) / 0.76);
            ctx.globalAlpha = fadeOut * 0.60;
            ctx.drawImage(GLOW_ELEC_VIOLET, cx - 58, bottomY - 48, 116, 72);
            ctx.globalAlpha = fadeOut * 0.75;
            ctx.drawImage(GLOW_ELEC_CYAN, cx - 44, bottomY - 38, 88, 56);
            if (this.respawnTetherBolt) {
              this._drawLightningBolt(ctx, this.respawnTetherBolt, fadeOut * 0.85, 0.52);
            }
          }
        } else if (this.isPraying) {
          const pp = 1 - Math.max(0, this.prayTimer) / Math.max(0.01, this.prayDuration);
          const auraA = Math.sin(pp * Math.PI) * 0.65;
          ctx.globalAlpha = auraA;
          ctx.drawImage(GLOW_ELEC_CYAN, cx - 64, bottomY - 72, 128, 104);
          ctx.globalAlpha = auraA * 0.8;
          ctx.drawImage(GLOW_ICE, cx - 36, bottomY - 56, 72, 72);
        }

        for (const ring of this.echoRings) {
          const rgb = ring.rgb || '56, 189, 248';
          ctx.strokeStyle = `rgba(${rgb}, ${ring.alpha})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(ring.x, ring.y, ring.r, ring.r * 0.30, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        for (const sw of this.groundShockwaves) {
          const t = Math.max(0, sw.life / sw.maxLife);
          ctx.strokeStyle = `rgba(56, 189, 248, ${t * 0.45})`;
          ctx.lineWidth = 12 * t;
          ctx.beginPath();
          ctx.ellipse(sw.x, sw.y, sw.r, sw.r * 0.24, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(224, 242, 254, ${t * 0.95})`;
          ctx.lineWidth = 3 * t;
          ctx.beginPath();
          ctx.ellipse(sw.x, sw.y, sw.r * 0.85, sw.r * 0.20, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (this.afterimages.length > 0 && this.assets) {
          for (const g of this.afterimages) {
            const gSheet = this.assets.get(g.sheetKey);
            if (!gSheet) continue;
            ctx.save();
            ctx.globalAlpha = Math.max(0, g.alpha);
            ctx.translate(g.x, g.y - tuckCenterY);
            ctx.rotate(g.rot || 0);
            ctx.translate(0, tuckCenterY);
            ctx.scale(g.facing * 0.92, 0.92);
            this._drawCell(ctx, gSheet, g.frameIdx, scale);
            ctx.restore();
          }
        }

        // Lingering After-Flash Thunderbolts (Origin Sky-Strike + Completed Dash Bolts)
        if (this.lightningTrails.length > 0) {
          for (let i = 0; i < this.lightningTrails.length; i++) {
            const lt = this.lightningTrails[i];
            const t = Math.max(0, lt.life / lt.maxLife);
            const flicker = t > 0.75 ? 1.0 : (0.65 + Math.sin(this.animTimer * 95 + i * 7) * 0.35);
            this._drawLightningBolt(ctx, lt.bolt, Math.pow(t, 0.72) * flicker, lt.thickness);
          }
        }
        // Echo Thunder-Bind Cast Flash & Live Chain/Sky Lightning Bolts!
        if (this.bindCastFlash > 0) {
          const bf = this.bindCastFlash / 0.36;
          const hx = cx + this.facing * 18;
          const hy = bottomY - 30;
          const br = 44 + (1 - bf) * 32;
          ctx.globalAlpha = bf * 0.85;
          ctx.drawImage(GLOW_ELEC_CYAN, hx - br, hy - br, br * 2, br * 2);
          ctx.globalAlpha = bf * 0.92;
          ctx.drawImage(GLOW_ELEC_WHITE, hx - 22, hy - 22, 44, 44);
        }
        if (this.bindBolts.length > 0) {
          for (let i = 0; i < this.bindBolts.length; i++) {
            const bb = this.bindBolts[i];
            const bt = Math.max(0, bb.life / Math.max(0.01, bb.maxLife));
            const flicker = 0.78 + Math.sin(this.animTimer * 95 + i * 3.1) * 0.22;
            this._drawLightningBolt(ctx, bb.bolt, Math.pow(bt, 0.55) * flicker, bb.thickness);
            const impR = 34 * bt + 14;
            ctx.globalAlpha = bt * 0.78;
            ctx.drawImage(GLOW_ELEC_CYAN, bb.x2 - impR, bb.y2 - impR, impR * 2, impR * 2);
          }
        }

        // PHASE A: Rapid Body-Wrap Static Arcs coiling around Nero right before launch!
        if (this.dashTimer > 0 && this.dashWrapArcs.length > 0) {
          ctx.globalAlpha = 0.78;
          ctx.drawImage(GLOW_ELEC_CYAN, cx - 34, bottomY - 56, 68, 68);
          for (let i = 0; i < this.dashWrapArcs.length; i++) {
            this._drawLightningBolt(ctx, this.dashWrapArcs[i], 0.95, 0.56);
          }
        }

        // PHASE B: Sleek Razor Horizontal Echo Lightning Bolt while Nero dashes!
        if (this.dashTimer > 0 && this.activeDashBolt) {
          this._drawLightningBolt(ctx, this.activeDashBolt, 1.0, 0.78);

          // Tight Focused Electric Spearhead at the front tip
          const tipX = cx + this.dashDir * 12;
          const tipY = this.y + this.height * 0.5;
          ctx.globalAlpha = 0.55;
          ctx.drawImage(GLOW_ELEC_VIOLET, tipX - 36, tipY - 24, 72, 48);
          ctx.globalAlpha = 0.88;
          ctx.drawImage(GLOW_ELEC_CYAN, tipX - 28, tipY - 18, 56, 36);
          ctx.globalAlpha = 0.98;
          ctx.drawImage(GLOW_ELEC_WHITE, tipX - 16, tipY - 11, 32, 22);

          ctx.strokeStyle = 'rgba(240, 249, 255, 0.95)';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tipX + this.dashDir * 10, tipY);
          ctx.lineTo(tipX - this.dashDir * 28, tipY - 7);
          ctx.moveTo(tipX + this.dashDir * 10, tipY);
          ctx.lineTo(tipX - this.dashDir * 28, tipY + 7);
          ctx.stroke();
        }

        // PHASE C: Smooth Retracting Tail zipping cleanly into Nero's emerging body!
        if (this.dashRetract && this.dashRetract.bolt) {
          const rt = Math.max(0, this.dashRetract.life / this.dashRetract.maxLife);
          this._drawLightningBolt(ctx, this.dashRetract.bolt, rt * 0.95, 0.72 * (0.45 + rt * 0.55));
        }

        // Sword Charge Glow & Contracting Ring while holding Slash for Moonlight Echo Wave!
        if (this.bladeChargeTime > 0.12) {
          const cp = Math.min(1, (this.bladeChargeTime - 0.12) / Math.max(0.05, this.bladeChargeThreshold - 0.12));
          const bx = cx + this.facing * 14;
          const by = bottomY - 26;
          const gr = 20 + cp * 24;
          ctx.globalAlpha = 0.35 + cp * 0.60;
          ctx.drawImage(this.bladeChargeReady ? GLOW_ELEC_WHITE : GLOW_ELEC_CYAN, bx - gr, by - gr, gr * 2, gr * 2);

          const ringR = 26 * (1 - cp * 0.62);
          ctx.strokeStyle = this.bladeChargeReady ? 'rgba(240, 249, 255, 0.95)' : `rgba(125, 211, 252, ${0.45 + cp * 0.5})`;
          ctx.lineWidth = this.bladeChargeReady ? 2.4 : 1.6;
          ctx.beginPath();
          ctx.arc(bx, by, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Delicate fading static wisps around Nero as he completes his emergence
        if (this.dashEmergeTimer > 0) {
          const ep = this.dashEmergeTimer / Math.max(0.01, this.dashEmergeDuration);
          ctx.globalAlpha = ep * 0.48;
          ctx.drawImage(GLOW_ELEC_CYAN, cx - 32, bottomY - 56, 64, 64);
          ctx.strokeStyle = `rgba(186, 230, 253, ${ep * 0.82})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          const jitter = Math.sin(this.animTimer * 78) * 8;
          ctx.moveTo(cx - 11, bottomY - 46);
          ctx.lineTo(cx + jitter, bottomY - 30);
          ctx.lineTo(cx + 9, bottomY - 12);
          ctx.stroke();
        }

        ctx.restore();
      }

      if (this.bodyAlpha > 0.02) {
        const invulnBlink = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0;
        const stealthShimmer = this.isInvisible ? (0.24 + Math.sin(this.animTimer * 10) * 0.06) : 1.0;
        const finalAlpha = this.bodyAlpha * (invulnBlink ? 0.45 : 1) * stealthShimmer;

        // Crisp grounded realism: keep idle aura whisper-subtle; flare dramatically ONLY on Slash / Dash / Surge!
        const flareAmt = Math.max(this.signalBoost, this.attackTimer > 0 ? 0.65 : 0);
        if (this.isDead || this.isInvisible || flareAmt > 0.04) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const haloR = 30 + flareAmt * 32;
          const rimAlpha = this.isDead ? 0.24 : (this.isInvisible ? 0.36 : (0.04 + flareAmt * 0.28));
          ctx.globalAlpha = (this.isInvisible ? 0.40 : finalAlpha) * Math.min(0.52, rimAlpha);
          ctx.drawImage(this.isDead ? GLOW_RED : (this.isInvisible ? GLOW_ELEC_VIOLET : GLOW_ICE), cx - haloR, bottomY - 38 - haloR, haloR * 2, haloR * 2);
          ctx.restore();
        }

        if (this.onGround) {
          ctx.save();
          ctx.globalAlpha = finalAlpha;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
          ctx.beginPath();
          ctx.ellipse(cx, bottomY + 1, this.isSliding ? 26 : 22, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        const anim = this._selectAnimFrame();
        const sheet = this.assets && (this.assets.get(anim.sheetKey) || this.assets.get('sm_idle'));

        ctx.save();
        ctx.globalAlpha = finalAlpha;

        if (!this.onGround && this.flipTimer > 0) {
          ctx.translate(cx, bottomY - tuckCenterY);
          ctx.rotate(this._getFlipAngle());
          ctx.translate(0, tuckCenterY);
          ctx.scale(this.facing * 0.92, 0.92);
        } else {
          ctx.translate(cx, bottomY);
          const visualFacing = this.facing * (this.lookAroundTimer > 0 ? this.lookFacingOffset : 1);
          const flipSquash = this.flipTween > 0 ? 0.55 + 0.45 * (1 - this.flipTween / 0.10) : 1; // V35: turn-flip squash
          ctx.scale(visualFacing * this.scaleX * flipSquash, this.scaleY);

          if (this.isDead && !this.deathLanded && Math.abs(this.deathTumbleRot) > 0.005) {
            ctx.translate(0, -24);
            ctx.rotate(this.deathTumbleRot);
            ctx.translate(0, 24);
          } else if (this.isSliding) ctx.rotate(-0.14);
        }

        if (sheet) {
          this._drawCell(ctx, sheet, anim.frameIdx, scale);
        } else {
          ctx.fillStyle = '#0e1629';
          ctx.fillRect(-12, -52, 24, 52);
        }

        ctx.restore();

        // V35: soft Nero glow — the pre-baked radial aura, drawn
        // additively in world space so Nero reads in dark areas.
        if (!this.isDead && !this.isRespawning) {
          const glow = this._getGlowSprite();
          if (glow) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = this.dashTimer > 0 ? 0.85 : 0.55;
            ctx.drawImage(glow, cx - 115, bottomY - 150, 230, 230);
            ctx.restore();
          }
        }

        if (!this.onGround && this.flipTimer > 0) {
          this._drawFlipWindVortex(ctx, cx, bottomY - tuckCenterY);
        }
      }

      for (const arc of this.slashArcs) {
        this._drawTaperedSlash(ctx, arc);
      }
      this._renderEchoWaves(ctx);
    }
  }

  ECHO.Player = Player;
})(window.ECHO);