window.ECHO = window.ECHO || {};

(function (ECHO) {
  const CELL_W = 288;
  const CELL_H = 301;
  const COLS = 8;
  const PIVOT_X = 149;
  const PIVOT_Y = 279;

  function makeGlowStamp(r, g, b, innerAlpha) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const gctx = c.getContext('2d');
    const grad = gctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${innerAlpha})`);
    grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${innerAlpha * 0.36})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 64, 64);
    return c;
  }

  const STAMP_CRIMSON = makeGlowStamp(239, 68, 68, 0.94);
  const STAMP_EMBER = makeGlowStamp(251, 146, 60, 0.90);
  const STAMP_ICE = makeGlowStamp(186, 230, 253, 0.95);

  class GolemBoss {
    constructor(cfg, assets) {
      this.assets = assets || null;
      this.name = cfg.name || 'THE ABYSSAL STONE WARDEN';
      this.width = 84;
      this.height = 124;
      this.spawnX = cfg.x;
      this.spawnY = cfg.y - this.height;
      this.arenaLeft = cfg.arenaLeft;
      this.arenaRight = cfg.arenaRight;
      this.arenaFloorY = cfg.y;
      this.triggerX = cfg.triggerX || (cfg.arenaLeft + 90);
      this.maxHealth = cfg.hp || 480;
      this.audio = null; // V31: set by main.js (golemBoss.audio = audio) — boss SFX

      this._cachedHudGrad = null;
      this._cachedHudKey = '';
      this.reset();
    }

    reset() {
      this.x = this.spawnX;
      this.y = this.spawnY;
      this.vx = 0;
      this.vy = 0;
      this.onGround = false;
      this.facing = -1;
      this.introVisible = false;
      this.roarWaves = [];
      this.roarPulseTimer = 0;
      this.introBeamAlpha = 0;
      this.craterGlow = 0;

      this.health = this.maxHealth;
      this.phase = 1;
      this.engaged = false;
      this.defeated = false;
      this.dead = false;
      this.removed = false;

      this.state = 'dormant';
      this.stateTimer = 0;
      this.stateDuration = 1.0;
      this.attackCooldown = 0.9;
      this.specialCooldown = 3.2;
      this.slamCountRemaining = 1;
      this.slamShockwaveDone = false;
      this.chargeHitDone = false;
      this.leapAirTime = 0;
      this.introDropTime = 0;
      this._bossColliders = [];
      this.hitFlashTimer = 0;
      this.lastHitAttackId = -1;

      this.animTime = 0;
      this.walkFrame = 0;
      this.lastStepFootIdx = -1;
      this.isWalking = false;
      this.stompPauseTimer = 0;
      this.stompSquash = 0;
      this.bodyLean = 0;
      this.chargeGhosts = [];
      this.chargeGhostTimer = 0;
      this.stompThuds = [];

      this.deathTimer = 0;
      this.deathDuration = 1.75;
      this.deathAlpha = 1;
      this.shockwaves = [];
      this.fallingRocks = [];
    }

    getCenterX() {
      return this.x + this.width * 0.5;
    }

    getArenaBarriers() {
      if (!this.engaged || this.defeated) {
        if (!this._emptyBarriers) this._emptyBarriers = [];
        return this._emptyBarriers;
      }
      if (!this._arenaBarriers) {
        this._arenaBarriers = [
          { x: this.arenaLeft - 42, y: this.arenaFloorY - 900, w: 46, h: 960, isEchoBarrier: true },
          { x: this.arenaRight - 4, y: this.arenaFloorY - 900, w: 46, h: 960, isEchoBarrier: true }
        ];
      }
      return this._arenaBarriers;
    }

    // V31: game SFX — plays a loaded file via AudioManager, stays
    // silent (never crashes) when no audio manager is attached.
    _sfx(key, rate = 1, volScale = 1) {
      if (this.audio) this.audio.playGameSfx(key, rate, volScale);
    }

    stunByCrystal(particles, camera, effects) {
      if (!this.engaged || !this.introVisible || this.dead) return;
      this.state = 'stunned';
      this.stateDuration = 3.2;
      this._sfx('boss_stun'); // V45: NEW crystal-shatter stun cue (was boss_hurt — Jalitha wanted a different, better stun sound)
      this.stateTimer = this.stateDuration;
      this.vx = 0;
      this.isWalking = false;
      this.hitFlashTimer = 0.25;
      if (camera) {
        camera.shake(6.8, 0.24);
        if (camera.pulseZoom) camera.pulseZoom(0.045, 0.36);
      }
      if (effects) {
        effects.spawn('ice_burst', this.getCenterX(), this.y + 54, { scale: 1.55 });
        effects.spawn('lightning', this.getCenterX(), this.y + 44, { scale: 1.35 });
      }
      if (particles) {
        particles.emit(this.getCenterX(), this.y + 54, 24, {
          type: 'spark', color: '#7dd3fc', minSpeed: 80, maxSpeed: 245, minSize: 1.6, maxSize: 2.8, life: 0.55, gravity: 70
        });
      }
    }

    _spawnCeilingBoulders(count, playerX) {
      const span = this.arenaRight - this.arenaLeft - 120;
      for (let i = 0; i < count; i++) {
        const rx = i === 0
          ? Math.max(this.arenaLeft + 60, Math.min(this.arenaRight - 60, playerX + (Math.random() - 0.5) * 60))
          : this.arenaLeft + 60 + Math.random() * span;
        this.fallingRocks.push({
          x: rx,
          y: this.arenaFloorY - 360 - i * 35,
          vy: 0,
          r: 14 + Math.random() * 6,
          telegraph: 0.55 + i * 0.14,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 7,
          hitPlayer: false
        });
      }
    }

    _triggerSlamImpact(impactX, impactY, player, particles, camera, effects, big = false) {
      this.shockwaves.push({ x: impactX, y: impactY, r: 18, life: big ? 0.52 : 0.42, maxLife: big ? 0.52 : 0.42, speed: big ? 410 : 340 });
      if (big) {
        this.shockwaves.push({ x: impactX, y: impactY, r: 8, life: 0.40, maxLife: 0.40, speed: 270 });
      }

      if (camera) camera.shake(big ? 10.5 : 8.5, big ? 0.34 : 0.26);
      if (effects) {
        effects.spawn('explosion', impactX, impactY - 24, { scale: big ? 1.55 : 1.30 });
      }
      if (particles) {
        particles.emit(impactX, impactY - 10, big ? 28 : 20, {
          type: 'spark', color: '#f87171', minSpeed: 95, maxSpeed: 280, minSize: 1.6, maxSize: 3.1, life: 0.46, gravity: 190
        });
        particles.emit(impactX, impactY - 6, 8, {
          type: 'smoke', color: 'rgba(148, 163, 184, 0.55)', minSpeed: 35, maxSpeed: 120, minSize: 8, maxSize: 15, life: 0.48, gravity: -18, growRate: 14, alpha: 0.55
        });
      }

      const halfW = big ? 116 : 96;
      const slamBox = { x: impactX - halfW, y: impactY - 62, w: halfW * 2, h: 64 };
      const dx = (player.x + player.width * 0.5) - impactX;
      if (ECHO.Physics.aabb(slamBox, player)) {
        player.takeDamage(34, dx >= 0 ? 1 : -1, particles, camera);
      }
    }

    registerLights(lighting, viewLeft, viewRight) {
      if (!lighting || this.removed) return;
      const cx = this.getCenterX();
      if (cx < viewLeft - 240 || cx > viewRight + 240) return;
      if (!this.engaged) {
        lighting.addLight(this.spawnX + this.width * 0.5, this.arenaFloorY - 6, 85, 'red', 0.22);
        return;
      }
      if (!this.introVisible) {
        lighting.addLight(this.spawnX + this.width * 0.5, this.arenaFloorY - 24, 190, 'red', 0.65);
        return;
      }
      const col = this.state === 'stunned' ? 'cyan' : 'red';
      const isRoarOrDrop = this.state === 'intro_drop' || this.state === 'intro_roar' || this.state === 'phase_roar';
      const intensity = this.dead ? 0.16 : (isRoarOrDrop ? 0.85 : (this.phase >= 3 ? 0.68 : (this.state === 'windup' || this.state === 'slam' ? 0.72 : 0.48)));
      lighting.addLight(cx, this.y + 58, isRoarOrDrop || this.phase >= 3 ? 225 : 175, col, intensity);
    }

    update(dt, player, colliders, particles, camera, worldObjects, effects, callbacks) {
      if (this.removed) return;
      this.animTime += dt;
      if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      if (this.specialCooldown > 0) this.specialCooldown = Math.max(0, this.specialCooldown - dt);

      if (this.craterGlow > 0) this.craterGlow = Math.max(0, this.craterGlow - dt * 0.35);
      if (this.stompSquash > 0) this.stompSquash = Math.max(0, this.stompSquash - dt * 4.8);
      for (let i = this.stompThuds.length - 1; i >= 0; i--) {
        const th = this.stompThuds[i];
        th.life -= dt;
        th.r += th.speed * dt;
        if (th.life <= 0) this.stompThuds.splice(i, 1);
      }
      for (let i = this.chargeGhosts.length - 1; i >= 0; i--) {
        this.chargeGhosts[i].alpha -= dt * 3.8;
        if (this.chargeGhosts[i].alpha <= 0) this.chargeGhosts.splice(i, 1);
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.life -= dt;
        sw.r += (sw.speed || 340) * dt;
        if (sw.life <= 0) this.shockwaves.splice(i, 1);
      }
      for (let i = this.roarWaves.length - 1; i >= 0; i--) {
        const rw = this.roarWaves[i];
        rw.life -= dt;
        rw.r += rw.speed * dt;
        if (rw.life <= 0) this.roarWaves.splice(i, 1);
      }

      for (let i = this.fallingRocks.length - 1; i >= 0; i--) {
        const rk = this.fallingRocks[i];
        if (rk.telegraph > 0) {
          rk.telegraph -= dt;
          continue;
        }
        rk.vy += 1280 * dt;
        rk.y += rk.vy * dt;
        rk.rot += rk.vrot * dt;

        if (!rk.hitPlayer && !player.isDead) {
          const rBox = { x: rk.x - rk.r, y: rk.y - rk.r, w: rk.r * 2, h: rk.r * 2 };
          if (ECHO.Physics.aabb(rBox, player)) {
            rk.hitPlayer = true;
            player.takeDamage(34, (player.x + player.width * 0.5) >= rk.x ? 1 : -1, particles, camera);
          }
        }
        if (rk.y + rk.r >= this.arenaFloorY) {
          if (camera) camera.shake(3.4, 0.12);
          if (effects) effects.spawn('explosion', rk.x, this.arenaFloorY - 12, { scale: 0.72 });
          if (particles) {
            particles.emit(rk.x, this.arenaFloorY - 6, 8, {
              type: 'spark', color: '#fb923c', minSpeed: 45, maxSpeed: 155, minSize: 1.4, maxSize: 2.5, life: 0.34, gravity: 180
            });
          }
          this.fallingRocks.splice(i, 1);
        }
      }

      if (this.dead) {
        this.deathTimer += dt;
        this.vx *= Math.exp(-8 * dt);
        this.vy += 1500 * dt;
        this._bossColliders.length = 0;
        if (colliders) {
          for (let i = 0; i < colliders.length; i++) {
            const c = colliders[i];
            if (c.isEchoBarrier || c.y >= this.arenaFloorY - 12) this._bossColliders.push(c);
          }
        }
        ECHO.Physics.moveAndCollide(this, dt, this._bossColliders);
        if (this.deathTimer > this.deathDuration) {
          this.deathAlpha -= dt * 1.1;
          if (this.deathAlpha <= 0) this.removed = true;
        }
        return;
      }

      const pCx = player.x + player.width * 0.5;
      const dx = pCx - this.getCenterX();
      const distX = Math.abs(dx);

      if (!this.engaged) {
        // Subtle rising crimson sparks from the cracked stone floor while hiding in ambush
        if (particles && Math.abs(pCx - (this.spawnX + this.width * 0.5)) < 560 && Math.random() < 0.08) {
          particles.emit(this.spawnX + this.width * 0.5 + (Math.random() - 0.5) * 65, this.arenaFloorY - 2, 1, {
            type: 'spark', color: '#ef4444', minSpeed: 12, maxSpeed: 38, minSize: 1.1, maxSize: 1.9, life: 0.55, gravity: -32
          });
        }
        if (!player.isDead && pCx >= this.triggerX && pCx <= this.arenaRight - 20) {
          // === SURPRISE AMBUSH STAGE 1: OMINOUS CRIMSON SKY RIFT & FLOOR TREMOR (0.62s) ===
          this.engaged = true;
          this.introVisible = false;
          this.x = this.spawnX;
          this.y = this.arenaFloorY - 470;
          this.vx = 0;
          this.vy = 0;
          this.state = 'intro_warning';
          this.stateDuration = 0.62;
          this.stateTimer = this.stateDuration;
          this.introBeamAlpha = 1.0;
          this.facing = dx >= 0 ? 1 : -1;
          if (camera) {
            camera.shake(5.2, 0.62);
            if (camera.pulseZoom) camera.pulseZoom(0.04, 0.65);
          }
          if (particles) {
            particles.emit(this.spawnX + this.width * 0.5, this.arenaFloorY - 4, 22, {
              type: 'spark', color: '#f87171', minSpeed: 40, maxSpeed: 165, minSize: 1.5, maxSize: 2.8, life: 0.58, gravity: -135
            });
          }
        }
        return;
      }

      // === SURPRISE BOSS ENTRANCE SEQUENCE (Invulnerable during Meteor Crash & Colossal Roar -> Immediate Blitz Attack!) ===
      if (this.state === 'intro_warning') {
        this.stateTimer -= dt;
        const targetCx = this.spawnX + this.width * 0.5;
        if (particles && Math.random() < 0.65) {
          particles.emit(targetCx + (Math.random() - 0.5) * 84, this.arenaFloorY - 3, 2, {
            type: 'spark', color: Math.random() < 0.5 ? '#ef4444' : '#fb923c', minSpeed: 55, maxSpeed: 190, minSize: 1.4, maxSize: 2.6, life: 0.42, gravity: -180
          });
        }
        if (this.stateTimer <= 0) {
          // === SURPRISE AMBUSH STAGE 2: METEOR CRASH OUT OF THE MIDNIGHT SKY! ===
          this.state = 'intro_drop';
          this.introVisible = true;
          this.introDropTime = 0;
          this.x = this.spawnX;
          this.y = this.arenaFloorY - 460;
          this.vy = 1380;
          this.facing = pCx >= (this.x + this.width * 0.5) ? 1 : -1;
          if (effects) effects.spawn('lightning', targetCx, this.arenaFloorY - 120, { scale: 1.8 });
        }
        return;
      }

      if (this.state === 'intro_drop') {
        this.introDropTime += dt;
        this.vy += 2600 * dt;
        if (this.vy > 1950) this.vy = 1950;
        this.y += this.vy * dt;
        this.introBeamAlpha = Math.max(0, this.introBeamAlpha - dt * 2.5);

        const cxNow = this.getCenterX();
        if (particles) {
          particles.emit(cxNow + (Math.random() - 0.5) * 60, this.y + 50, 3, {
            type: 'spark', color: Math.random() < 0.55 ? '#ef4444' : '#fde047', minSpeed: 40, maxSpeed: 150, minSize: 1.6, maxSize: 3.0, life: 0.34, gravity: -90
          });
        }

        if (this.y + this.height >= this.arenaFloorY || this.introDropTime >= 1.25) {
          // === COLOSSAL CRASH IMPACT! ===
          this.y = this.arenaFloorY - this.height;
          this.vy = 0;
          this.onGround = true;
          this.introBeamAlpha = 0;
          this.craterGlow = 1.0;

          this.shockwaves.push({ x: cxNow, y: this.arenaFloorY, r: 22, life: 0.62, maxLife: 0.62, speed: 460 });
          this.shockwaves.push({ x: cxNow, y: this.arenaFloorY, r: 10, life: 0.48, maxLife: 0.48, speed: 300 });
          if (camera) {
            camera.shake(12.5, 0.48);
            if (camera.pulseZoom) camera.pulseZoom(0.08, 0.72);
          }
          if (effects) {
            effects.spawn('explosion', cxNow, this.arenaFloorY - 28, { scale: 1.9 });
            effects.spawn('lightning', cxNow, this.arenaFloorY - 62, { scale: 1.55 });
          }
          if (particles) {
            particles.emit(cxNow, this.arenaFloorY - 10, 38, {
              type: 'spark', color: '#f87171', minSpeed: 110, maxSpeed: 340, minSize: 1.8, maxSize: 3.4, life: 0.58, gravity: 210
            });
            particles.emit(cxNow, this.arenaFloorY - 8, 16, {
              type: 'smoke', color: 'rgba(148, 163, 184, 0.65)', minSpeed: 45, maxSpeed: 175, minSize: 10, maxSize: 18, life: 0.65, gravity: -22, growRate: 16, alpha: 0.62
            });
          }

          // === SURPRISE AMBUSH STAGE 3: TERRIFYING COLOSSAL ROAR! ===
          this.state = 'intro_roar';
          this.stateDuration = 1.22;
          this.stateTimer = this.stateDuration;
          this.roarPulseTimer = 0.05;
          this.facing = pCx >= cxNow ? 1 : -1;
          this._sfx('boss_drop'); // V31: meteor crash impact as the Warden lands
          this._sfx('boss_roar'); // V31: colossal roar as the fight begins
          if (callbacks && callbacks.onBossEngage) callbacks.onBossEngage(this.name);
        }
        return;
      }

      if (this.state === 'intro_roar') {
        this.stateTimer -= dt;
        this.roarPulseTimer -= dt;
        const cxNow = this.getCenterX();
        this.facing = pCx >= cxNow ? 1 : -1;

        if (this.roarPulseTimer <= 0 && this.stateTimer > 0.16) {
          this.roarPulseTimer = 0.30;
          this.roarWaves.push({ x: cxNow, y: this.y + 42, r: 22, speed: 390, life: 0.62, maxLife: 0.62 });
          if (camera) camera.shake(6.0, 0.24);
          if (particles) {
            particles.emit(cxNow, this.y + 44, 14, {
              type: 'spark', color: '#fb923c', minSpeed: 90, maxSpeed: 260, minSize: 1.5, maxSize: 2.8, life: 0.42, gravity: 40
            });
          }
        }

        if (this.stateTimer <= 0) {
          // === SURPRISE AMBUSH STAGE 4: IMMEDIATE BLITZ CHARGE ATTACK STRAIGHT AT NERO! ===
          this.state = 'charge_windup';
          this.stateDuration = 0.41; // V31: attack cycle ~15% faster (was 0.48)
          this.stateTimer = this.stateDuration;
          this.chargeHitDone = false;
          this.specialCooldown = 4.6;
          this.attackCooldown = 0.9;
          if (camera) camera.shake(4.0, 0.16);
        }
        return;
      }

      const atk = player.getAttackHitbox();
      if (atk && atk.attackId !== this.lastHitAttackId) {
        if (ECHO.Physics.aabb(atk, this)) {
          this.lastHitAttackId = atk.attackId;
          const mult = this.state === 'stunned' ? 1.5 : 1.0;
          const dmg = Math.round(atk.damage * mult);
          this.health = Math.max(0, this.health - dmg);
          this.hitFlashTimer = 0.14;
          if (camera) camera.shake(atk.isHeavy ? 5.4 : 3.2, 0.12);
          if (effects) effects.spawn('hit_spark', this.getCenterX(), this.y + 58, { scale: atk.isHeavy ? 1.35 : 1.0 });
          if (particles) {
            particles.emit(this.getCenterX(), this.y + 54, atk.isHeavy ? 16 : 10, {
              type: 'spark', color: this.state === 'stunned' ? '#fef08a' : '#f87171', minSpeed: 75, maxSpeed: 215, minSize: 1.5, maxSize: 2.8, life: 0.36, gravity: 140
            });
          }

          if (this.health <= 0) {
            this.dead = true;
            this.defeated = true;
            this.state = 'dead';
            this.isWalking = false;
            this.fallingRocks.length = 0;
            this.deathTimer = 0;
            this._sfx('boss_death'); // V31: the Warden collapses and crumbles apart
            if (camera) {
              camera.shake(10.5, 0.50);
              if (camera.pulseZoom) camera.pulseZoom(0.065, 0.70);
            }
            if (effects) {
              effects.spawn('explosion', this.getCenterX(), this.y + 58, { scale: 1.8 });
              effects.spawn('ice_burst', this.getCenterX(), this.y + 58, { scale: 1.7 });
            }
            if (worldObjects) worldObjects.spawnLoot(this.getCenterX(), this.y + 54, 30, 0);
            if (callbacks && callbacks.onBossDefeat) callbacks.onBossDefeat(this.name);
            return;
          }

          const hpFrac = this.health / this.maxHealth;
          if (this.phase === 1 && hpFrac <= 0.65) {
            this.phase = 2;
            this.state = 'phase_roar';
            this.stateDuration = 1.0;
            this.stateTimer = this.stateDuration;
            this.vx = 0;
            this.isWalking = false;
            this._sfx('boss_roar'); // V31: phase II roar
            if (camera) {
              camera.shake(8.5, 0.42);
              if (camera.pulseZoom) camera.pulseZoom(0.06, 0.55);
            }
            if (effects) effects.spawn('explosion', this.getCenterX(), this.y + 58, { scale: 1.5 });
            this._spawnCeilingBoulders(3, pCx);
            if (callbacks && callbacks.onBossPhase) {
              callbacks.onBossPhase('PHASE II  •  ABYSSAL AWAKENING', 'SEISMIC LEAP & FALLING STONE DEBRIS!');
            }
            return;
          } else if (this.phase === 2 && hpFrac <= 0.30) {
            this.phase = 3;
            this.state = 'phase_roar';
            this.stateDuration = 1.05;
            this.stateTimer = this.stateDuration;
            this.vx = 0;
            this.isWalking = false;
            this._sfx('boss_roar'); // V31: phase III roar
            if (camera) {
              camera.shake(10.0, 0.48);
              if (camera.pulseZoom) camera.pulseZoom(0.065, 0.60);
            }
            if (effects) {
              effects.spawn('explosion', this.getCenterX(), this.y + 58, { scale: 1.7 });
              effects.spawn('lightning', this.getCenterX(), this.y + 44, { scale: 1.35 });
            }
            this._spawnCeilingBoulders(4, pCx);
            if (callbacks && callbacks.onBossPhase) {
              callbacks.onBossPhase('PHASE III  •  CURSED RAGE', 'DOUBLE SLAM & ABYSSAL CHARGE UNLEASHED!');
            }
            return;
          }
        }
        this._sfx('boss_hurt'); // V31: stone cracking on a plain hit (death + phase changes return above)
      }

      if (this.phase >= 3 && particles && Math.random() < 0.35) {
        particles.emit(this.getCenterX() + (Math.random() - 0.5) * 60, this.y + 30 + Math.random() * 70, 1, {
          type: 'spark', color: Math.random() < 0.65 ? '#ef4444' : '#fb923c', minSpeed: 20, maxSpeed: 75, minSize: 1.4, maxSize: 2.3, life: 0.42, gravity: -45
        });
      }

      this.isWalking = false;

      if (this.state === 'intro' || this.state === 'phase_roar') {
        this.stateTimer -= dt;
        this.vx = 0;
        if (this.stateTimer <= 0) this.state = 'chase';
      } else if (this.state === 'stunned') {
        this.stateTimer -= dt;
        this.vx *= Math.exp(-10 * dt);
        if (this.stateTimer <= 0) this.state = 'chase';
      } else if (this.state === 'windup') {
        this.stateTimer -= dt;
        this.vx *= Math.exp(-10 * dt);
        if (this.stateTimer <= 0) {
          this.state = 'slam';
          this.stateDuration = this.phase >= 3 ? 0.48 : (this.phase === 2 ? 0.56 : 0.63); // V31: ~15% faster (was 0.56/0.66/0.74)
          this.stateTimer = this.stateDuration;
          this.slamShockwaveDone = false;
        }
      } else if (this.state === 'slam') {
        this.stateTimer -= dt;
        this.vx *= Math.exp(-8 * dt);
        const prog = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);

        if (!this.slamShockwaveDone && prog >= 0.45) {
          this.slamShockwaveDone = true;
          const impactX = this.getCenterX() + this.facing * 56;
          this._triggerSlamImpact(impactX, this.y + this.height, player, particles, camera, effects, this.phase >= 3);
          this._sfx('boss_slam'); // V31: double-fist slam + shockwave rumble
        }

        if (this.stateTimer <= 0) {
          this.slamCountRemaining--;
          if (this.slamCountRemaining > 0 && !player.isDead) {
            this.facing = dx >= 0 ? 1 : -1;
            this.state = 'windup';
            this.stateDuration = 0.24; // V31: ~15% faster (was 0.28)
            this.stateTimer = this.stateDuration;
          } else {
            this.state = 'recover';
            this.stateDuration = this.phase >= 3 ? 0.43 : (this.phase === 2 ? 0.54 : 0.66); // V31: ~15% faster (was 0.50/0.64/0.78)
            this.stateTimer = this.stateDuration;
            this.attackCooldown = this.phase >= 3 ? 0.53 : (this.phase === 2 ? 0.68 : 0.85); // V31: ~15% faster (was 0.62/0.80/1.00)
          }
        }
      } else if (this.state === 'leap_windup') {
        this.stateTimer -= dt;
        this.vx *= Math.exp(-10 * dt);
        this.facing = dx >= 0 ? 1 : -1;
        if (this.stateTimer <= 0) {
          this.state = 'leap';
          this.leapAirTime = 0;
          this.onGround = false;
          const targetLeapVx = Math.max(-340, Math.min(340, dx * 1.18));
          this.vx = targetLeapVx;
          this.vy = -575;
          if (camera) camera.shake(4.5, 0.16);
        }
      } else if (this.state === 'leap') {
        this.leapAirTime += dt;
        const landedOnFloor = (this.onGround && this.leapAirTime > 0.14)
          || (this.y + this.height >= this.arenaFloorY - 2 && this.leapAirTime > 0.20)
          || this.leapAirTime >= 1.55;
        if (landedOnFloor) {
          this.vx = 0;
          this.vy = 0;
          this.leapAirTime = 0;
          if (this.y + this.height > this.arenaFloorY) {
            this.y = this.arenaFloorY - this.height;
          }
          this.stompSquash = 1.0;
          this._triggerSlamImpact(this.getCenterX(), this.arenaFloorY, player, particles, camera, effects, true);
          this._sfx('boss_leap'); // V31: leap landing crash
          this._spawnCeilingBoulders(this.phase >= 3 ? 3 : 2, pCx);
          this.state = 'recover';
          this.stateDuration = 0.61; // V31: ~15% faster (was 0.72)
          this.stateTimer = this.stateDuration;
          this.attackCooldown = 0.72; // V31: ~15% faster (was 0.85)
          this.specialCooldown = this.phase >= 3 ? 3.8 : 4.8;
        }
      } else if (this.state === 'charge_windup') {
        this.stateTimer -= dt;
        this.vx *= Math.exp(-10 * dt);
        this.facing = dx >= 0 ? 1 : -1;
        if (this.stateTimer <= 0) {
          this.state = 'charge';
          this.stateDuration = 0.66; // V31: attack cycle ~15% faster (was 0.78)
          this.stateTimer = this.stateDuration;
          this.chargeHitDone = false;
          this._sfx('boss_charge'); // V31: charging rumble as the Warden rushes
          if (camera) camera.shake(4.8, 0.18);
        }
      } else if (this.state === 'charge') {
        this.stateTimer -= dt;
        this.vx = this.facing * 355;
        this.isWalking = true;
        this.stompPauseTimer = 0;

        // Heavy forward juggernaut lean & continuous ground-tearing dust/sparks + crimson afterimages
        this.chargeGhostTimer -= dt;
        if (this.chargeGhostTimer <= 0) {
          this.chargeGhostTimer = 0.055;
          this.chargeGhosts.push({
            x: this.getCenterX(),
            y: this.y + this.height,
            facing: this.facing,
            frame: Math.floor(this.walkFrame) % 20,
            alpha: 0.44
          });
          if (particles) {
            const heelX = this.getCenterX() - this.facing * 24;
            const footY = this.y + this.height;
            particles.emit(heelX, footY - 2, 3, {
              type: 'smoke', color: 'rgba(148, 163, 184, 0.62)', minSpeed: 28, maxSpeed: 95, minSize: 6, maxSize: 12, life: 0.38, gravity: -16, growRate: 12, alpha: 0.56
            });
            particles.emit(heelX, footY - 4, 3, {
              type: 'spark', color: '#fb923c', minSpeed: 45, maxSpeed: 155, minSize: 1.3, maxSize: 2.3, life: 0.26, gravity: 130
            });
          }
        }

        if (!this.chargeHitDone && !player.isDead) {
          const chargeBox = { x: this.x - 6, y: this.y + 16, w: this.width + 12, h: this.height - 16 };
          if (ECHO.Physics.aabb(chargeBox, player)) {
            const hit = player.takeDamage(34, this.facing, particles, camera);
            if (hit) this.chargeHitDone = true;
          }
        }
        const hitWall = (this.facing < 0 && this.x <= this.arenaLeft + 24) || (this.facing > 0 && this.x + this.width >= this.arenaRight - 24);
        if (this.stateTimer <= 0 || hitWall) {
          if (hitWall) {
            if (camera) camera.shake(7.5, 0.28);
            this._spawnCeilingBoulders(2, pCx);
          }
          this.vx = 0;
          this.stompSquash = 0.75;
          this.state = 'recover';
          this.stateDuration = 0.58; // V31: ~15% faster (was 0.68)
          this.stateTimer = this.stateDuration;
          this.specialCooldown = 3.6;
        }
      } else if (this.state === 'recover') {
        this.stateTimer -= dt;
        this.vx *= Math.exp(-10 * dt);
        if (this.stateTimer <= 0) this.state = 'chase';
      } else {
        this.facing = dx >= 0 ? 1 : -1;

        if (!player.isDead && this.phase >= 2 && this.specialCooldown <= 0 && distX >= 150) {
          if (this.phase >= 3 && Math.random() < 0.5) {
            this.state = 'charge_windup';
            this.stateDuration = 0.44; // V31: ~15% faster (was 0.52)
            this.stateTimer = this.stateDuration;
            this.vx = 0;
          } else {
            this.state = 'leap_windup';
            this.stateDuration = 0.43; // V31: ~15% faster (was 0.50)
            this.stateTimer = this.stateDuration;
            this.vx = 0;
          }
        } else if (distX <= 126 && this.attackCooldown <= 0 && !player.isDead) {
          this.state = 'windup';
          this.stateDuration = this.phase >= 3 ? 0.32 : (this.phase === 2 ? 0.38 : 0.46); // V31: ~15% faster (was 0.38/0.45/0.54)
          this.stateTimer = this.stateDuration;
          this.slamCountRemaining = this.phase >= 3 ? 2 : 1;
          this.vx = 0;
        } else if (distX > 84 && !player.isDead) {
          // === TRUE HEAVY TITAN FOOT-LOCKED STOMP WALK (Zero floating, zero walking-in-place!) ===
          this.isWalking = true;
          if (this.stompPauseTimer > 0) {
            // Planted stone boot is bolted firmly to the floor during heavy weight settle!
            this.stompPauseTimer = Math.max(0, this.stompPauseTimer - dt);
            this.vx *= Math.exp(-26 * dt);
          } else {
            // Deliberate lumbering forward stride push
            const strideSpeed = this.phase >= 3 ? 198 : (this.phase === 2 ? 174 : 152);
            const targetVx = this.facing * strideSpeed;
            this.vx += (targetVx - this.vx) * Math.min(1, dt * 15);
          }
        } else {
          this.stompPauseTimer = 0;
          this.vx *= Math.exp(-12 * dt);
        }
      }

      // Smooth physical body lean (leans forward when striding or charging, upright when planted/idle)
      const targetLean = this.state === 'charge'
        ? this.facing * 0.135
        : (this.isWalking && this.stompPauseTimer <= 0 && Math.abs(this.vx) > 25 ? this.facing * 0.048 : 0);
      this.bodyLean += (targetLean - this.bodyLean) * Math.min(1, dt * 12);

      // Filter colliders so the 124px-tall Boss glides cleanly underneath the floating crystal platforms (y=408)
      // and collides ONLY with the main arena floor and Echo Arena Barriers!
      this._bossColliders.length = 0;
      if (colliders) {
        for (let i = 0; i < colliders.length; i++) {
          const c = colliders[i];
          if (c.isEchoBarrier || c.y >= this.arenaFloorY - 12) {
            this._bossColliders.push(c);
          }
        }
      }

      const prevX = this.x;
      this.vy += 1500 * dt;
      if (this.vy > 700) this.vy = 700;
      ECHO.Physics.moveAndCollide(this, dt, this._bossColliders);
      if (this.x < this.arenaLeft + 18) this.x = this.arenaLeft + 18;
      if (this.x + this.width > this.arenaRight - 18) this.x = this.arenaRight - 18 - this.width;

      // === DISTANCE-LOCKED WALK FRAME ENGINE ===
      // Legs advance ONLY proportional to actual ground pixels moved -> 100% eliminates walking-in-place!
      if (this.isWalking) {
        const movedPx = Math.abs(this.x - prevX);
        if (movedPx > 0.05) {
          const prevFrame = this.walkFrame;
          const cyclePx = this.state === 'charge' ? 116 : 144;
          this.walkFrame = (this.walkFrame + (movedPx / cyclePx) * 20) % 20;

          // Detect exact heavy foot-plant crossing at frame 0 (front boot) & frame 10 (rear boot)
          const crossedStep1 = prevFrame > 17 && this.walkFrame < 3;
          const crossedStep2 = prevFrame < 10 && this.walkFrame >= 10;
          if ((crossedStep1 || crossedStep2) && this.onGround) {
            const stepSide = crossedStep1 ? 1 : 2;
            if (stepSide !== this.lastStepFootIdx) {
              this.lastStepFootIdx = stepSide;
              const footX = this.getCenterX() + (stepSide === 1 ? this.facing * 20 : -this.facing * 12);
              const footY = this.y + this.height;

              // Lock planted foot briefly on regular walk so massive weight visibly settles into the stone!
              if (this.state !== 'charge') {
                this.stompPauseTimer = this.phase >= 3 ? 0.075 : (this.phase === 2 ? 0.105 : 0.135);
                this.vx = 0;
              }
              this.stompSquash = this.state === 'charge' ? 0.55 : 0.95;
              this.stompThuds.push({ x: footX, y: footY + 2, r: 10, speed: 120, life: 0.28, maxLife: 0.28 });
              this._sfx('boss_step', 0.95 + Math.random() * 0.1); // V31: heavy stone stomp on each foot plant

              if (camera) camera.shake(this.phase >= 2 ? 2.8 : 2.1, 0.11);
              if (particles) {
                particles.emit(footX, footY - 1, 7, {
                  type: 'smoke', color: 'rgba(148, 163, 184, 0.62)', minSpeed: 22, maxSpeed: 84, minSize: 5, maxSize: 11, life: 0.40, gravity: -12, growRate: 12, alpha: 0.58
                });
                particles.emit(footX, footY - 3, 5, {
                  type: 'spark', color: '#f87171', minSpeed: 34, maxSpeed: 105, minSize: 1.3, maxSize: 2.3, life: 0.28, gravity: 150
                });
              }
            }
          }
        }
      }
    }

    _selectAnimFrame() {
      if (this.dead) {
        const idx = Math.min(23, Math.floor((this.deathTimer / Math.max(0.01, this.deathDuration)) * 24));
        return { key: 'golem_death', frame: idx };
      }
      if (this.state === 'stunned') {
        return { key: 'golem_hurt', frame: Math.floor(this.animTime * 9) % 8 };
      }
      if (this.state === 'intro_drop') {
        return { key: 'golem_attack', frame: 14 };
      }
      if (this.state === 'intro_roar') {
        const p = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        const f = p < 0.22 ? 15 : Math.min(9, Math.floor(((p - 0.22) / 0.78) * 10));
        return { key: 'golem_attack', frame: f };
      }
      if (this.state === 'windup' || this.state === 'leap_windup' || this.state === 'charge_windup' || this.state === 'phase_roar') {
        const p = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        return { key: 'golem_attack', frame: Math.min(9, Math.floor(p * 10)) };
      }
      if (this.state === 'slam' || this.state === 'leap') {
        const p = this.state === 'leap' ? 0.45 : (1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration));
        return { key: 'golem_attack', frame: 10 + Math.min(17, Math.floor(p * 18)) };
      }
      if (this.state === 'recover') {
        const p = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        if (p < 0.58) {
          const fp = p / 0.58;
          return { key: 'golem_attack', frame: 22 + Math.min(5, Math.floor(fp * 6)) };
        }
        const ip = (p - 0.58) / 0.42;
        return { key: 'golem_idle', frame: Math.min(5, Math.floor(ip * 6)) };
      }
      if (this.isWalking) {
        return { key: 'golem_walk', frame: Math.floor(this.walkFrame) % 20 };
      }
      return { key: 'golem_idle', frame: Math.floor(this.animTime * 7) % 21 };
    }

    render(ctx, time) {
      if (this.removed) return;

      if (this.engaged && !this.defeated) {
        const pulse = 0.72 + Math.sin(time * 5.2) * 0.22;
        const xs = [this.arenaLeft - 14, this.arenaRight];
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < xs.length; i++) {
          const bx = xs[i];
          const by = this.arenaFloorY - 460;
          ctx.fillStyle = `rgba(239, 68, 68, ${0.28 * pulse})`;
          ctx.fillRect(bx, by, 14, 464);
          ctx.fillStyle = `rgba(254, 202, 202, ${0.78 * pulse})`;
          ctx.fillRect(bx + 5, by, 4, 464);
        }
        ctx.restore();
      }

      for (let i = 0; i < this.fallingRocks.length; i++) {
        const rk = this.fallingRocks[i];
        if (rk.telegraph > 0) {
          const blink = 0.45 + Math.sin(time * 28 + i) * 0.4;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = `rgba(239, 68, 68, ${0.35 * blink})`;
          ctx.fillRect(rk.x - 10, this.arenaFloorY - 320, 20, 320);
          ctx.strokeStyle = `rgba(254, 202, 202, ${0.85 * blink})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(rk.x, this.arenaFloorY, 20, 5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(rk.x, rk.y);
          ctx.rotate(rk.rot);
          ctx.fillStyle = '#1e1b2e';
          ctx.beginPath();
          ctx.moveTo(-rk.r, -rk.r * 0.4);
          ctx.lineTo(-rk.r * 0.3, -rk.r);
          ctx.lineTo(rk.r * 0.85, -rk.r * 0.5);
          ctx.lineTo(rk.r, rk.r * 0.5);
          ctx.lineTo(0, rk.r);
          ctx.lineTo(-rk.r * 0.85, rk.r * 0.4);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.78)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
        }
      }

      // === HIDDEN AMBUSH STATE: Arena looks empty with only an eerie glowing crimson floor fissure! ===
      if (!this.introVisible) {
        const fx = this.spawnX + this.width * 0.5;
        const fy = this.arenaFloorY;
        const pulse = 0.65 + Math.sin(time * (this.engaged ? 22 : 3.2)) * 0.35;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (!this.engaged) {
          ctx.globalAlpha = 0.34 * pulse;
          ctx.drawImage(STAMP_CRIMSON, fx - 54, fy - 18, 108, 28);
          ctx.strokeStyle = `rgba(239, 68, 68, ${0.42 * pulse})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(fx - 34, fy);
          ctx.lineTo(fx - 12, fy - 4);
          ctx.lineTo(fx + 10, fy + 1);
          ctx.lineTo(fx + 36, fy - 2);
          ctx.stroke();
        } else {
          const wp = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
          const beamW = 28 + wp * 68;
          ctx.fillStyle = `rgba(239, 68, 68, ${(0.18 + wp * 0.36) * pulse})`;
          ctx.fillRect(fx - beamW * 0.5, fy - 440, beamW, 442);
          ctx.fillStyle = `rgba(254, 226, 226, ${(0.35 + wp * 0.55) * pulse})`;
          ctx.fillRect(fx - beamW * 0.14, fy - 440, beamW * 0.28, 442);

          ctx.globalAlpha = (0.55 + wp * 0.45) * pulse;
          ctx.drawImage(STAMP_EMBER, fx - 92, fy - 34, 184, 56);
          ctx.strokeStyle = `rgba(254, 202, 202, ${0.85 * pulse})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(fx, fy, 42 + wp * 44, 10 + wp * 7, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      const cx = this.getCenterX();
      const bottomY = this.y + this.height;
      const scale = 0.62;
      const anim = this._selectAnimFrame();
      const sheet = this.assets && (this.assets.get(anim.key) || this.assets.get('golem_idle'));

      ctx.save();
      ctx.globalAlpha = Math.max(0, this.deathAlpha);

      if (this.shockwaves.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.shockwaves.length; i++) {
          const sw = this.shockwaves[i];
          const t = Math.max(0, sw.life / sw.maxLife);
          ctx.strokeStyle = `rgba(239, 68, 68, ${t * 0.80})`;
          ctx.lineWidth = 11 * t;
          ctx.beginPath();
          ctx.ellipse(sw.x, sw.y, sw.r, sw.r * 0.22, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = `rgba(254, 226, 226, ${t * 0.96})`;
          ctx.lineWidth = 2.8 * t;
          ctx.beginPath();
          ctx.ellipse(sw.x, sw.y, sw.r * 0.88, sw.r * 0.18, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Heavy Ground-Anchored Dual Contact Shadows (eliminates floating illusion 100%!)
      const airH = Math.max(0, this.arenaFloorY - bottomY);
      const shadScale = Math.max(0.35, 1 - airH / 260);
      const strideSin = this.isWalking ? Math.sin((this.walkFrame / 20) * Math.PI * 2) : 0;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
      ctx.beginPath();
      ctx.ellipse(cx, this.arenaFloorY + 3, 60 * shadScale, 11 * shadScale, 0, 0, Math.PI * 2);
      ctx.fill();
      if (airH < 10) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.80)';
        ctx.beginPath();
        ctx.ellipse(cx - 18 + strideSin * 9, this.arenaFloorY + 3, 21, 5.5, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 18 - strideSin * 9, this.arenaFloorY + 3, 21, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle Ground-Impact Footstep Thud Rings on every heavy stomp
      if (this.stompThuds.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.stompThuds.length; i++) {
          const th = this.stompThuds[i];
          const tp = Math.max(0, th.life / Math.max(0.01, th.maxLife));
          ctx.strokeStyle = `rgba(248, 113, 113, ${tp * 0.45})`;
          ctx.lineWidth = 2.6 * tp;
          ctx.beginPath();
          ctx.ellipse(th.x, th.y, th.r, th.r * 0.22, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const isTelegraph = this.state === 'windup' || this.state === 'leap_windup' || this.state === 'charge_windup' || this.state === 'phase_roar' || this.state === 'intro_roar' || this.state === 'intro_drop';
      const auraStamp = this.state === 'stunned' ? STAMP_ICE : (isTelegraph ? STAMP_EMBER : STAMP_CRIMSON);
      const pulse = 0.85 + Math.sin(time * (this.phase >= 3 ? 8.5 : 5.2)) * 0.15;
      ctx.globalAlpha = (isTelegraph ? 0.72 : (this.phase >= 3 ? 0.56 : 0.42)) * pulse * this.deathAlpha;
      ctx.drawImage(auraStamp, cx - 84, bottomY - 70 - 84, 168, 168);
      ctx.restore();

      // Crimson-Obsidian Juggernaut Charge Afterimages
      const walkSheet = this.assets && this.assets.get('golem_walk');
      if (this.chargeGhosts.length > 0 && walkSheet) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const gdx = -PIVOT_X * scale;
        const gdy = -PIVOT_Y * scale;
        const gdw = CELL_W * scale;
        const gdh = CELL_H * scale;
        for (let i = 0; i < this.chargeGhosts.length; i++) {
          const gh = this.chargeGhosts[i];
          const gc = gh.frame % COLS;
          const gr = Math.floor(gh.frame / COLS);
          ctx.save();
          ctx.translate(gh.x, gh.y + 11);
          ctx.rotate(gh.facing * 0.135);
          ctx.scale(-gh.facing * 1.04, 0.95);
          ctx.globalAlpha = Math.max(0, gh.alpha) * 0.55;
          ctx.drawImage(walkSheet, gc * CELL_W, gr * CELL_H, CELL_W, CELL_H, gdx, gdy, gdw, gdh);
          ctx.restore();
        }
        ctx.restore();
      }

      if (sheet) {
        const col = anim.frame % COLS;
        const row = Math.floor(anim.frame / COLS);
        const sx = col * CELL_W;
        const sy = row * CELL_H;
        const dx = -PIVOT_X * scale;
        const dy = -PIVOT_Y * scale;
        const dw = CELL_W * scale;
        const dh = CELL_H * scale;

        ctx.save();
        // Ground-seated boots (+8px) + physical stomp compression squash + subtle stride lift & torso lean!
        const squash = this.stompSquash;
        const strideLift = (this.isWalking && this.stompPauseTimer <= 0 && this.state !== 'charge')
          ? -Math.abs(strideSin) * 2.2
          : 0;
        const chargeCrouch = this.state === 'charge' ? 4.5 : 0;
        const recoverFrac = this.state === 'recover'
          ? Math.max(0, Math.min(1, this.stateTimer / Math.max(0.01, this.stateDuration)))
          : 0;
        const recoverDip = recoverFrac * 3.8;
        const dipY = squash * 4.2 + strideLift + chargeCrouch + recoverDip;
        const sxScale = (1 + squash * 0.048 + recoverFrac * 0.024) * (this.state === 'charge' ? 1.04 : 1.0);
        const syScale = (1 - squash * 0.052 - recoverFrac * 0.028) * (this.state === 'charge' ? 0.95 : 1.0);

        ctx.translate(cx, bottomY + 8 + dipY);
        if (Math.abs(this.bodyLean) > 0.002) {
          ctx.rotate(this.bodyLean);
        }
        ctx.scale(-this.facing * sxScale, syScale);
        ctx.drawImage(sheet, sx, sy, CELL_W, CELL_H, dx, dy, dw, dh);
        if (this.hitFlashTimer > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.75 * Math.max(0, this.deathAlpha);
          ctx.drawImage(sheet, sx, sy, CELL_W, CELL_H, dx, dy, dw, dh);
        }
        ctx.restore();
      }

      // Blazing Meteor Descent Trail during Surprise Sky Crash!
      if (this.state === 'intro_drop') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(239, 68, 68, 0.36)';
        ctx.fillRect(cx - 44, this.y - 220, 88, 280);
        ctx.fillStyle = 'rgba(254, 215, 170, 0.58)';
        ctx.fillRect(cx - 16, this.y - 180, 32, 235);
        ctx.globalAlpha = 0.90;
        ctx.drawImage(STAMP_EMBER, cx - 95, bottomY - 95, 190, 190);
        ctx.restore();
      }

      // Glowing cracked crater floor after Meteor Landing
      if (this.craterGlow > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = this.craterGlow * 0.72;
        ctx.drawImage(STAMP_CRIMSON, this.spawnX + this.width * 0.5 - 95, this.arenaFloorY - 24, 190, 40);
        ctx.restore();
      }

      // Expanding Circular Crimson Sonic Roar Waves!
      if (this.roarWaves.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.roarWaves.length; i++) {
          const rw = this.roarWaves[i];
          const rt = Math.max(0, rw.life / Math.max(0.01, rw.maxLife));
          ctx.strokeStyle = `rgba(239, 68, 68, ${rt * 0.82})`;
          ctx.lineWidth = 8.5 * rt;
          ctx.beginPath();
          ctx.arc(rw.x, rw.y, rw.r, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(254, 226, 226, ${rt * 0.95})`;
          ctx.lineWidth = 2.4 * rt;
          ctx.beginPath();
          ctx.arc(rw.x, rw.y, rw.r * 0.93, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (this.state === 'intro_roar') {
        const jx = (Math.random() - 0.5) * 4;
        const jy = (Math.random() - 0.5) * 3;
        ctx.save();
        ctx.font = '800 14px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#7f1d1d';
        ctx.fillText('ROOOAAARRR!!', cx + jx + 1.5, this.y - 18 + jy + 1.5);
        ctx.fillStyle = '#fecaca';
        ctx.fillText('ROOOAAARRR!!', cx + jx, this.y - 18 + jy);
        ctx.restore();
      } else if (this.state === 'stunned') {
        ctx.fillStyle = '#bae6fd';
        ctx.font = '700 11px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('STUNNED! (1.5x DMG)', cx, this.y - 12);
      } else if (this.state === 'charge_windup') {
        ctx.fillStyle = '#fca5a5';
        ctx.font = '700 11px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('ABYSSAL CHARGE!', cx, this.y - 12);
      } else if (this.state === 'leap_windup') {
        ctx.fillStyle = '#fdba74';
        ctx.font = '700 11px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('SEISMIC LEAP!', cx, this.y - 12);
      }

      ctx.restore();
    }

    renderBossHud(ctx, viewWidth, viewHeight) {
      if (!this.engaged || !this.introVisible || this.dead) return;
      const bw = Math.min(350, viewWidth * 0.46);
      const bh = 10;
      const bx = (viewWidth - bw) * 0.5;
      const by = viewHeight - 36;
      const pct = Math.max(0, this.health / this.maxHealth);

      const gradKey = `${bx.toFixed(0)}:${bw.toFixed(0)}`;
      if (!this._cachedHudGrad || this._cachedHudKey !== gradKey) {
        const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        grad.addColorStop(0, '#7f1d1d');
        grad.addColorStop(0.55, '#dc2626');
        grad.addColorStop(1, '#fb923c');
        this._cachedHudGrad = grad;
        this._cachedHudKey = gradKey;
      }

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10, 4, 12, 0.88)';
      ctx.fillRect(bx - 6, by - 23, bw + 12, 39);
      ctx.strokeStyle = this.phase >= 3 ? 'rgba(251, 146, 60, 0.72)' : 'rgba(248, 113, 113, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx - 6, by - 23, bw + 12, 39);

      const phaseTag = this.phase === 1 ? 'I' : (this.phase === 2 ? 'II' : 'III');
      ctx.fillStyle = '#fecaca';
      ctx.font = '700 10px Georgia, serif';
      ctx.fillText(`${this.name}  •  PHASE ${phaseTag}`, viewWidth * 0.5, by - 8);

      ctx.fillStyle = 'rgba(20, 10, 18, 0.95)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = this._cachedHudGrad;
      ctx.fillRect(bx, by, bw * pct, bh);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(bx + bw * 0.30, by, 1.5, bh);
      ctx.fillRect(bx + bw * 0.65, by, 1.5, bh);
      ctx.restore();
    }
  }

  ECHO.GolemBoss = GolemBoss;
})(window.ECHO);
