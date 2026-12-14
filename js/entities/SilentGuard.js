window.ECHO = window.ECHO || {};

(function (ECHO) {
  const CELL_W = 320;
  const CELL_H = 256;
  const PIVOT_X = 160;
  const PIVOT_Y = 242;

  // Exact sheet layouts for The Hushed Stalker HD Sprite Pack
  // V3: walk uses ALL 97 source frames in one 10x10 sheet (3200x2560,
  // cell 320x256, last 3 cells blank). Idle/attack/death stay at 24
  // frames (6 cols x 4 rows = 1920x1024) — Jalitha said those are fine.
  const SHEET_LAYOUT = {
    ls_idle:     { cols: 6, frames: 24 },
    ls_walk:     { cols: 10, frames: 97 },
    ls_iaijutsu: { cols: 6, frames: 24 },
    ls_death:    { cols: 6, frames: 24 }  // no fifth sheet: the Hushed Revenant uses idle/walk/attack/death only
  };
  // V3 walk phase: the 97-frame clip holds ~4 gait cycles (measured
  // period ~24 frames; frame 97 is ~1 frame past 4 cycles). One full
  // 97-frame sweep therefore covers 4 strides — walkFrame advances by
  // movedPx / (strideCyclePx * 4) so every frame stays foot-locked.
  const WALK_FRAMES = 97;
  const WALK_CYCLES_IN_CLIP = 4;

  // V3: walk is NOT driven by walkPhase thresholds any more. walkPhase
  // still drives the body bob/lean (one gait cycle per stride), while a
  // separate walkFrame phase (0..1, see update) sweeps all 97 sheet
  // frames foot-locked: frame = floor(walkFrame * 97).

  // V2: seamless 46-step ping-pong breathing loop over all 24 idle frames.
  const IDLE_PINGPONG = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 22, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

  // Dynamic recoil sequence for Hurt state (replaces static 1-frame freeze with fluid stagger!)
  const HURT_SEQ = [0, 1, 2, 1, 0];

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

  const STAMP_RED = makeGlowStamp(248, 113, 113, 0.92);
  const STAMP_CYAN = makeGlowStamp(56, 189, 248, 0.85);
  const STAMP_VIOLET = makeGlowStamp(168, 85, 247, 0.84);

  class SilentGuard {
    constructor(cfg, assets) {
      this.assets = assets || null;
      this.audio = null; // V28: set by main.js (en.audio = audio) — enemy SFX
      this.id = cfg.id || 'guard';
      this.tier = cfg.tier || (cfg.isCaptain ? 4 : (cfg.elite ? 3 : 1));
      this.isCaptain = Boolean(cfg.isCaptain || this.tier >= 4);
      this.isElite = this.tier >= 3;
      this.displayName = cfg.name || (this.isCaptain ? 'SHADOW CAPTAIN' : '');

      this.width = 36;
      this.height = 68;
      this.x = cfg.x;
      this.y = cfg.y - this.height;
      this.vx = 0;
      this.vy = 0;
      this.onGround = false;
      this.onWallLeft = false;
      this.onWallRight = false;

      this.patrolMinX = cfg.patrolMinX ?? (cfg.x - 115);
      this.patrolMaxX = cfg.patrolMaxX ?? (cfg.x + 115);
      this.facing = cfg.facing || -1;

      // Balanced HP across Tiers 1..3 + Hard Mini-Boss Tier 4 Shadow Captain!
      const tierHp = this.isCaptain ? 170 : (this.tier === 1 ? 65 : (this.tier === 2 ? 75 : 85));
      const tierSpeed = this.isCaptain ? 150 : (this.tier === 1 ? 106 : (this.tier === 2 ? 120 : 133));

      this.maxHealth = cfg.hp || tierHp;
      this.health = this.maxHealth;
      this.speed = cfg.speed || tierSpeed;
      this.attackDamage = cfg.damage || (this.isCaptain ? 38 : 34);
      this.detectRange = cfg.detectRange || (this.isCaptain ? 320 : (this.tier >= 3 ? 285 : 255));
      // V5: alertRange is KEPT (same value, 1.5x detectRange) only so older
      // saves/code reading it do not break. It is NO LONGER a detection
      // trigger: the enemy only ever notices Nero inside detectRange
      // (see the patrol branch). Nothing in v5 reads alertRange to spot
      // the player, face him, or enter alert.
      this.alertRange = Math.round(this.detectRange * 1.5);
      this.attackRange = this.isCaptain ? 112 : (this.tier >= 3 ? 102 : 94);

      // No block move: the Hushed Revenant never blocks (no block sheet exists).
      // V3 turn state (see 'turn' branch in update): 0.50s, deeper crouch/
      // lean, dust at start AND midpoint, 4 pivot steps in place, and the
      // facing flips ONLY at the midpoint. Brake-then-turn: a running enemy
      // slows to a stop first (_pendingTurnTo). The sprite is never drawn
      // at scaleX near 0 — render always uses facing (+1/-1).
      this._displayFacing = this.facing; // kept in sync with facing (never eased through 0)
      this._lastFacing = this.facing;
      this._turnToFacing = this.facing;
      this._turnMidFlipped = false;
      this._turnStartDust = false;
      this._pendingTurnTo = 0; // turn requested while running: brake first
      this._returning = false; // V4: walking back into the patrol area (never teleports)
      this._returnState = 'patrol';
      // V8 death: fall to the ground FIRST, then shatter (see dead
      // branch). The body plays the full fall (death frames 0-19,
      // ~0.65s, fully solid) and only when it hits the ground does
      // it break into very tiny blue pieces that scatter away in
      // the wind. No Titan dissolve, no big smoke puffs, no grey ash,
      // no lying-flat phase. V7 dissolve fields removed.
      this._crumbleTick = 0;
      this._shattered = false;

      this.awakenBanner = cfg.awakenBanner || null;
      this.awakenTriggered = false;

      this.state = 'patrol';
      this.stateTimer = 0;
      this.stateDuration = 0.4;
      this.attackCooldown = 0;
      this.hitFlashTimer = 0;
      this.lastHitAttackId = -1;
      this.hasDealtDamageThisSwing = false;

      this.petrifyTimer = 0;
      this.petrifyMax = 2.0;
      this.frozenAnim = null;
      this.petrifySparkTick = 0;

      // Calibrated Root-Motion Walk Phase (0..1) & Fluid Action Polish State
      this.walkPhase = Math.random();
      // V3: separate phase across the whole 97-frame walk sheet (0..1).
      // Advances foot-locked: one full sweep = 4 strides (see update).
      this.walkFrame = Math.random();
      this.isWalking = false;
      this.walkBlend = 0;
      this.stepSquash = 0;
      this.actionStretchX = 1;
      this.actionStretchY = 1;
      this.bodyLean = 0;
      this.lastStepFlag = false;
      this.patrolPauseTimer = 0;
      this.pendingTurnDir = 0;

      this.animTime = Math.random() * 6;
      this.deathTimer = 0;
      this.deathDuration = 1.0; // V8: hard fallback — shatter at the latest 1.0s even if the body never lands (fell off a ledge / into a pit)
      this.deathFallDur = 0.65; // V8: the full fall plays for 0.65s (death frames 0-19); shatter only after the fall AND after landing on the ground
      this.deathShatterAt = 0.65; // same as deathFallDur: earliest shatter time
      this.dead = false;
      this.deathAlpha = 1;
      this.removed = false;
      this.lootDropped = false;
      this.waveCooldown = this.isCaptain ? 1.6 : 99;
      this.cursedWaves = [];
    }

    getCenterX() {
      return this.x + this.width * 0.5;
    }

    _getRenderScale() {
      return this.isCaptain ? 0.66 : (this.tier === 1 ? 0.55 : (this.tier === 2 ? 0.57 : 0.60));
    }

    // Freeze / Petrify ("gal wenna") normal enemy solid for `duration` seconds via Lightning Strike!
    petrify(duration = 2.0, particles, camera, effects) {
      if (this.dead || this.removed) return false;
      this.petrifyMax = Math.max(0.5, duration);
      this.petrifyTimer = this.petrifyMax;
      this.frozenAnim = this._selectAnimFrame();
      this.state = 'petrified';
      this.stateTimer = duration;
      this.vx = 0;
      this.isWalking = false;
      this.hitFlashTimer = 0.20;
      this.hasDealtDamageThisSwing = true;

      const cx = this.getCenterX();
      if (effects) {
        effects.spawn('lightning', cx, this.y + 24, { scale: 1.05 });
        effects.spawn('ice_burst', cx, this.y + 34, { scale: 0.92 });
      }
      if (particles) {
        particles.emit(cx, this.y + 30, 14, {
          type: 'spark', color: '#7dd3fc', minSpeed: 65, maxSpeed: 210, minSize: 1.5, maxSize: 2.7, life: 0.42, gravity: 70
        });
        particles.emit(cx, this.y + 26, 8, {
          type: 'spark', color: '#f0f9ff', minSpeed: 40, maxSpeed: 145, minSize: 1.3, maxSize: 2.2, life: 0.34, gravity: 35
        });
      }
      return true;
    }

    registerLights(lighting, viewLeft, viewRight) {
      if (!lighting || this.removed) return;
      const cx = this.getCenterX();
      if (cx < viewLeft - 140 || cx > viewRight + 140) return;
      const glowX = cx + this.facing * 12;
      const glowY = this.y + 24;
      const col = this.petrifyTimer > 0
        ? 'ice'
        : (this.state === 'windup' || this.state === 'attack'
          ? 'red'
          : (this.tier >= 3 ? 'violet' : 'cyan'));
      lighting.addLight(glowX, glowY, this.tier >= 3 ? 120 : 100, col, this.dead ? 0.14 : 0.40);
    }

    update(dt, player, colliders, particles, camera, worldObjects, effects, callbacks) {
      if (this.removed) return;
      this.animTime += dt;
      if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      if (this.waveCooldown > 0) this.waveCooldown = Math.max(0, this.waveCooldown - dt);

      // Update Shadow Captain's Cursed Crescent Blade Waves!
      for (let wi = this.cursedWaves.length - 1; wi >= 0; wi--) {
        const w = this.cursedWaves[wi];
        w.life -= dt;
        w.x += w.vx * dt;
        w.y += w.vy * dt;
        if (particles && Math.random() < 0.4) {
          particles.emit(w.x, w.y, 1, {
            type: 'spark', color: '#f43f5e', minSpeed: 12, maxSpeed: 48, minSize: 1.2, maxSize: 2.0, life: 0.22, gravity: 0
          });
        }
        if (player && !player.isDead && !player.isRespawning && !player.cinematicMode) {
          const wBox = { x: w.x - 14, y: w.y - 20, w: 28, h: 40 };
          if (ECHO.Physics.aabb(wBox, player)) {
            const hit = player.takeDamage(26, w.vx >= 0 ? 1 : -1, particles, camera);
            if (hit && effects) effects.spawn('hit_spark', w.x, w.y, { scale: 0.95 });
            w.life = 0;
          }
        }
        if (w.life <= 0) this.cursedWaves.splice(wi, 1);
      }

      if (this.dead) {
        this.deathTimer += dt;
        this.isWalking = false;
        this.walkBlend = 0;
        this.bodyLean *= Math.exp(-10 * dt);
        this.actionStretchX += (1 - this.actionStretchX) * Math.min(1, dt * 12);
        this.actionStretchY += (1 - this.actionStretchY) * Math.min(1, dt * 12);
        this.vx *= Math.exp(-9 * dt);
        this.vy += 1450 * dt;
        ECHO.Physics.moveAndCollide(this, dt, colliders);
        // V8 SHATTER ON THE GROUND: the body falls first, fully solid,
        // playing the whole fall from the assets (death frames 0-19,
        // ~0.65s). It shatters ONLY once the fall is done AND the body
        // has landed on the ground (onGround, set by Physics after
        // moveAndCollide above). If it never lands — knocked off a
        // ledge, fell into a pit — the 1.0s fallback shatters it in
        // the air so it can never hang around forever. At the shatter
        // instant the body vanishes and breaks into VERY tiny pieces:
        // ~66 tiny 'dot' pieces (1.0-2.2px, the smallest the particle
        // system draws) in echo blue / pale ice, plus 16 tiny spark
        // streaks, bursting from 3 heights along the body (head,
        // chest, legs) so the pieces come from the whole body, not
        // one point — and blowing LEFT in the wind (angle PI, the
        // same way the petals drift), arcing down with gravity.
        // No big smoke puffs, no Titan dissolve, no grey ash.
        // The pieces live on in the shared ParticleSystem, so the
        // enemy itself can be removed at once.
        const fallDone = this.deathTimer >= this.deathShatterAt;
        const landed = this.onGround;
        const timeUp = this.deathTimer >= this.deathDuration;
        if (!this._shattered && ((fallDone && landed) || timeUp)) {
          this._shattered = true;
          this._sfx('enemy_death'); // V28: glass shatter as the body breaks apart
          this.deathAlpha = 0;
          if (particles) {
            const cx = this.getCenterX();
            const heights = [this.y + 10, this.y + 34, this.y + 58];
            const cols = ['#38bdf8', '#7dd3fc', '#e0f2fe'];
            for (const hy of heights) {
              for (const col of cols) {
                particles.emit(cx, hy, 7, {
                  type: 'dot', color: col,
                  angle: Math.PI, spread: 2.4,
                  minSpeed: 50, maxSpeed: 260,
                  minSize: 1.0, maxSize: 2.2,
                  life: 1.1, gravity: 240, alpha: 1
                });
              }
            }
            // A few faster tiny streaks mixed in, same wind.
            particles.emit(cx, this.y + 34, 16, {
              type: 'spark', color: '#a5f3fc',
              angle: Math.PI, spread: 2.6,
              minSpeed: 120, maxSpeed: 320,
              minSize: 1.0, maxSize: 1.8,
              life: 0.55, gravity: 200, alpha: 0.95
            });
          }
          this.removed = true;
          return;
        }
        // Still falling: fully solid, no fade, no dissolve.
        this.deathAlpha = 1;
        return;
      }

      const playerAtk = player.getAttackHitbox();
      if (playerAtk && playerAtk.attackId !== this.lastHitAttackId) {
        if (ECHO.Physics.aabb(playerAtk, this)) {
          this.lastHitAttackId = playerAtk.attackId;
          this.takeHit(playerAtk, player, particles, camera, worldObjects, effects);
          if (this.dead) return;
        }
      }

      // === PETRIFIED / LIGHTNING-FROZEN STATE ===
      if (this.petrifyTimer > 0) {
        this.petrifyTimer = Math.max(0, this.petrifyTimer - dt);
        this.isWalking = false;
        this.walkBlend = 0;
        this.vx *= Math.exp(-18 * dt);
        if (Math.abs(this.vx) < 8) this.vx = 0;
        this.vy += 1450 * dt;
        if (this.vy > 640) this.vy = 640;
        ECHO.Physics.moveAndCollide(this, dt, colliders);

        this.petrifySparkTick -= dt;
        if (this.petrifySparkTick <= 0 && particles) {
          this.petrifySparkTick = 0.14;
          particles.emit(this.getCenterX() + (Math.random() - 0.5) * 28, this.y + 12 + Math.random() * 44, 2, {
            type: 'spark', color: Math.random() < 0.5 ? '#f0f9ff' : '#38bdf8', minSpeed: 24, maxSpeed: 88, minSize: 1.2, maxSize: 2.0, life: 0.24, gravity: 20
          });
        }

        if (this.petrifyTimer <= 0) {
          this.frozenAnim = null;
          this.state = 'chase';
          if (particles) {
            particles.emit(this.getCenterX(), this.y + 30, 10, {
              type: 'spark', color: '#bae6fd', minSpeed: 45, maxSpeed: 155, minSize: 1.4, maxSize: 2.4, life: 0.34, gravity: 110
            });
          }
        }
        return;
      }

      const pCx = player.x + player.width * 0.5;
      const pCy = player.y + player.height * 0.5;
      const dx = pCx - this.getCenterX();
      const dy = pCy - (this.y + this.height * 0.5);
      const distX = Math.abs(dx);
      const sameFloor = Math.abs(dy) < (this.isCaptain ? 185 : 105);
      const playerHidden = !!player.isInvisible;
      const playerInCinematic = !!(player && player.cinematicMode);
      const ignorePlayer = playerHidden || playerInCinematic || player.isDead || player.isRespawning;
      const canSeePlayer = !ignorePlayer && distX < this.detectRange && sameFloor;

      // V5: the Captain's Cursed Wave is a RANGED answer, not a way to
      // notice Nero early. It now fires ONLY after detection: the Captain
      // must already be chasing (which in v5 requires Nero inside
      // detectRange on the same floor) and Nero must still be inside
      // detectRange. Range is therefore 125..detectRange (Captain 125..320,
      // was 125..360) — the 320..360 band no longer lets the Captain face
      // and shoot at a Nero it has not detected yet.
      if (
        this.isCaptain && !ignorePlayer && this.waveCooldown <= 0 &&
        this.state === 'chase' &&
        distX >= 125 && distX <= this.detectRange && Math.abs(dy) < 185
      ) {
        this.facing = dx >= 0 ? 1 : -1;
        this.waveCooldown = 3.15;
        this.state = 'attack';
        this.stateDuration = 0.34;
        this.stateTimer = this.stateDuration;
        this.hasDealtDamageThisSwing = true;
        this.vx = 0;
        const ox = this.getCenterX() + this.facing * 26;
        const oy = this.y + 30;
        const ang = Math.atan2(pCy - oy, pCx - ox);
        const spd = 335;
        this.cursedWaves.push({
          x: ox, y: oy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          angle: ang, life: 1.25, maxLife: 1.25
        });
        this._sfx('captain_wave'); // V30: Shadow Captain's cursed crescent wave launches — dark energy whoosh
        if (effects) effects.spawn('sword_slash', ox + this.facing * 14, oy, { facing: this.facing, scale: 1.12, alpha: 0.85 });
        if (particles) {
          particles.emit(ox, oy, 10, {
            type: 'spark', color: '#f43f5e', minSpeed: 55, maxSpeed: 165, minSize: 1.5, maxSize: 2.5, life: 0.30, gravity: 20
          });
        }
      }

      // Subtle natural gait speed wave (0.87x during heel bite -> 1.08x during mid-stride drive -> zero ice-skating!)
      const gaitMod = 0.87 + 0.21 * Math.sin(this.walkPhase * Math.PI);

      if (this.state === 'turn') {
        // V3 TURN (0.50s): the enemy stops dead, crouches deeper and leans
        // into the turn, takes 4 pivot steps in place (walk frames 0/8/16/24),
        // and flips its facing ONLY at the midpoint, when the body is most
        // compressed. Dust puffs at the start AND at the midpoint hide the
        // change. No cardboard flip: the sprite is drawn at full width the
        // whole time, facing the old way until the midpoint, then the new way.
        this.stateTimer -= dt;
        this.vx = 0;
        this.isWalking = false;
        const tp = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        if (tp < 0.12 && !this._turnStartDust) {
          this._turnStartDust = true;
          if (particles) {
            particles.emit(this.getCenterX(), this.y + this.height - 1, 4, {
              type: 'smoke', color: 'rgba(148, 163, 184, 0.40)',
              minSpeed: 8, maxSpeed: 36, minSize: 2.4, maxSize: 5.5,
              life: 0.28, gravity: -10, growRate: 7, alpha: 0.36
            });
          }
        }
        if (tp >= 0.5 && !this._turnMidFlipped) {
          this._turnMidFlipped = true;
          this.facing = this._turnToFacing;
          this._lastFacing = this.facing;
          if (particles) {
            particles.emit(this.getCenterX(), this.y + this.height - 1, 5, {
              type: 'smoke', color: 'rgba(148, 163, 184, 0.40)',
              minSpeed: 10, maxSpeed: 42, minSize: 2.6, maxSize: 6.0,
              life: 0.30, gravity: -10, growRate: 7, alpha: 0.38
            });
          }
        }
        if (this.stateTimer <= 0) {
          this.facing = this._turnToFacing;
          this._lastFacing = this.facing;
          this.state = this._returnState || 'patrol';
          // V5: the turn SHARES stateTimer with the state it returns to,
          // so the turn just overwrote the alert beat's 0.9s timer with
          // its own leftover (~0). Re-arm it here, or the spotted beat
          // would end the very next frame and the enemy would chase
          // without ever standing in alert-idle. (Chase/patrol do not
          // use stateTimer, so only 'alert' needs re-arming.)
          if (this.state === 'alert') {
            this.stateDuration = 0.9;
            this.stateTimer = 0.9;
          }
        }
      } else if (this.state === 'hurt') {
        this.stateTimer -= dt;
        this.vx *= Math.exp(-10 * dt);
        if (Math.abs(this.vx) < 8) this.vx = 0;
        if (this.stateTimer <= 0) {
          if (!ignorePlayer) this.facing = dx >= 0 ? 1 : -1;
          this.state = ignorePlayer ? 'patrol' : 'chase';
        }
      } else if (this.state === 'alert') {
        // V5 SPOTTED beat: the enemy stopped and stands facing Nero ONLY
        // because Nero was detected inside detectRange (see patrol branch).
        // It stands here for 0.9s ("!" marker), then chases. If Nero gets
        // away — beyond detectRange x 1.25 (a small hysteresis band, so the
        // enemy does not flicker at the exact edge) or onto another floor,
        // or hides / dies / a cinematic starts — it goes straight back to
        // patrol. It NEVER waits here for a far-away Nero any more.
        this.stateTimer -= dt;
        this.vx *= Math.exp(-16 * dt);
        if (Math.abs(this.vx) < 10) this.vx = 0;
        if (ignorePlayer || distX > this.detectRange * 1.25 || !sameFloor) {
          this.state = 'patrol';
          this.patrolPauseTimer = 0.45;
        } else {
          this.facing = dx >= 0 ? 1 : -1;
          if (this.stateTimer <= 0) {
            this.state = 'chase';
          }
        }
      } else if (this.state === 'windup') {
        this.stateTimer -= dt;
        const wp = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        if (ignorePlayer) {
          this.state = 'patrol';
        } else {
          // Subtle predatory coil-back step on early windup, then locks feet cleanly before lunge!
          if (wp < 0.45) {
            this.facing = dx >= 0 ? 1 : -1;
            const coilVx = -this.facing * 26 * (1 - wp / 0.45);
            this.vx += (coilVx - this.vx) * Math.min(1, dt * 14);
          } else {
            this.vx *= Math.exp(-18 * dt);
            if (Math.abs(this.vx) < 8) this.vx = 0;
          }
          if (this.stateTimer <= 0) {
            this.state = 'attack';
            this.stateDuration = this.tier >= 3 ? 0.30 : 0.34;
            this.stateTimer = this.stateDuration;
            this.hasDealtDamageThisSwing = false;
            this._sfx('enemy_swing', 0.95 + Math.random() * 0.08); // V28: heavy slash launch
            // V4: cap the lunge at the patrol edge — never lunge off the
            // platform. The old 355px/s Captain lunge could carry it off
            // its 330px balcony, and the fall is what looked like a vanish.
            let lunge = this.isCaptain ? 355 : (this.tier === 1 ? 230 : (this.tier === 2 ? 270 : 310));
            if (this.facing > 0 && this.x + this.width > this.patrolMaxX - 60) lunge = 0;
            if (this.facing < 0 && this.x < this.patrolMinX + 60) lunge = 0;
            this.vx = this.facing * lunge;
            this.actionStretchX = 1.06;
            this.actionStretchY = 0.95;
            if (effects) {
              effects.spawn('sword_slash', this.getCenterX() + this.facing * 42, this.y + 30, {
                facing: this.facing,
                scale: this.tier >= 3 ? 1.05 : 0.92,
                alpha: 0.72
              });
            }
            if (particles) {
              particles.emit(this.getCenterX() + this.facing * 32, this.y + 28, 8, {
                type: 'spark', color: this.tier >= 3 ? '#c084fc' : '#7dd3fc', minSpeed: 60, maxSpeed: 155, minSize: 1.4, maxSize: 2.4, life: 0.24, gravity: 25
              });
            }
          }
        }
      } else if (this.state === 'attack') {
        this.stateTimer -= dt;
        const swingProg = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        // Smooth weighted deceleration after explosive slash peak
        this.vx *= Math.exp(-(swingProg < 0.45 ? 4.8 : 11.5) * dt);

        if (!ignorePlayer && !this.hasDealtDamageThisSwing && swingProg >= 0.12 && swingProg <= 0.72) {
          const swingBox = {
            x: this.facing > 0 ? this.x + 8 : this.x - 62,
            y: this.y + 4,
            w: 88,
            h: 60
          };
          if (ECHO.Physics.aabb(swingBox, player)) {
            const hit = player.takeDamage(this.attackDamage, this.facing, particles, camera);
            if (hit) {
              this.hasDealtDamageThisSwing = true;
              this._sfx('enemy_hit'); // V28: the slash actually lands on Nero
              if (effects) effects.spawn('hit_spark', pCx, pCy, { scale: 1.0 });
            }
          }
        }

        if (this.stateTimer <= 0) {
          this.state = 'recover';
          this.stateDuration = this.tier === 1 ? 0.42 : (this.tier === 2 ? 0.36 : 0.30);
          this.stateTimer = this.stateDuration;
          this.attackCooldown = this.isCaptain ? 0.28 : (this.tier === 1 ? 0.50 : (this.tier === 2 ? 0.42 : 0.35));
        }
      } else if (this.state === 'recover') {
        this.stateTimer -= dt;
        this.vx *= Math.exp(-14 * dt);
        if (Math.abs(this.vx) < 8) this.vx = 0;
        if (this.stateTimer <= 0) this.state = ignorePlayer ? 'patrol' : 'chase';
      } else if (this.state === 'chase') {
        if (this._pendingTurnTo !== 0) {
          // V3: braking for a pending turn — no acceleration toward the
          // player, just stop. The turn itself starts once slow enough
          // (see the turn-request block below).
          this.vx *= Math.exp(-12 * dt);
          if (Math.abs(this.vx) < 10) this.vx = 0;
        } else if (ignorePlayer) {
          this.state = 'patrol';
          this.patrolPauseTimer = 0.45;
        } else if (!canSeePlayer && (distX > this.detectRange * 1.25 || !sameFloor)) {
          // V5: lost Nero -> straight back to patrol. The old code fell
          // back to alert here (up to 1.5x detectRange), so an enemy that
          // had chased Nero kept standing and staring at him from far
          // away. The 1.25x band is hysteresis only: inside it the enemy
          // keeps chasing (next branch), so it does not flicker at the
          // exact edge of detectRange.
          this.state = 'patrol';
          this.stateDuration = 0.4;
          this.stateTimer = this.stateDuration;
          this.patrolPauseTimer = 0.45;
        } else {
          this.facing = dx >= 0 ? 1 : -1;
          // V4: walking back to the patrol area after being knocked or
          // lunged out of it — ignore the player until back inside.
          if (this._returning) {
            const back = this.x < this.patrolMinX ? 1 : -1;
            this.facing = back;
            const targetVx = back * this.speed * 0.85 * gaitMod;
            this.vx += (targetVx - this.vx) * Math.min(1, 10 * dt);
          } else if (distX <= this.attackRange && Math.abs(dy) < 90 && this.attackCooldown <= 0) {
            // V4: melee range AND (nearly) the same floor (|dy| < 90px).
            // The old check used sameFloor (|dy| < 185 for the Captain),
            // so a Captain on the balcony slashed at air while Nero stood
            // 152px below. Different floor -> no attack (next branch).
            this.state = 'windup';
            this.stateDuration = this.tier === 1 ? 0.40 : (this.tier === 2 ? 0.34 : 0.28);
            this.stateTimer = this.stateDuration;
            this.vx = 0;
          } else if (Math.abs(dy) >= 90) {
            // V4: player on another floor (e.g. Nero below the balcony) —
            // NEVER slash the air. Walk toward the player's x at chase
            // speed (edge-stopped at the patrol bounds, see below) and
            // watch them, or wait at the edge when directly above/below.
            // The Captain's aimed Cursed Wave is still its ranged answer.
            if (distX > 58) {
              const targetVx = this.facing * this.speed * 1.40 * gaitMod;
              this.vx += (targetVx - this.vx) * Math.min(1, 10.5 * dt);
            } else {
              this.vx *= Math.exp(-18 * dt);
              if (Math.abs(this.vx) < 10) this.vx = 0;
            }
          } else if (distX < 42 && this.attackCooldown > 0) {
            const backVx = -this.facing * this.speed * 0.54 * gaitMod;
            this.vx += (backVx - this.vx) * Math.min(1, dt * 10);
          } else if (distX > 58) {
            const targetVx = this.facing * this.speed * 1.40 * gaitMod; // chase is faster than patrol
            this.vx += (targetVx - this.vx) * Math.min(1, dt * 10.5);
          } else {
            this.vx *= Math.exp(-18 * dt);
            if (Math.abs(this.vx) < 10) this.vx = 0;
          }
        }
      } else {
        // Calm Predatory Stalk Patrol (Crisp stop with ZERO ice-sliding when pausing!)
        if (this.patrolPauseTimer > 0) {
          this.patrolPauseTimer = Math.max(0, this.patrolPauseTimer - dt);
          this.vx *= Math.exp(-20 * dt);
          if (Math.abs(this.vx) < 12) this.vx = 0;
          if (this.patrolPauseTimer <= 0 && this.pendingTurnDir !== 0) {
            this.facing = this.pendingTurnDir;
            this.pendingTurnDir = 0;
          }
        } else {
          // V7: patrol 0.85x -> 0.68x of speed — Jalitha said the normal
          // patrol walk looked a bit too fast; a calm normal pace.
          // Chase (1.40x) and walk-back (0.85x) are NOT changed.
          const patrolSpeed = this.speed * 0.68 * gaitMod;
          const targetVx = this.facing * patrolSpeed;
          this.vx += (targetVx - this.vx) * Math.min(1, dt * 9.0);

          // V6: turn trigger MUST match the V4 edge-stop margin (+2/-2).
          // The edge-stop (below) zeroes vx while x is within 2px of a
          // patrol bound BEFORE physics moves, so the enemy stops at
          // patrolMinX+~1.6 and the old exact check (x <= patrolMinX)
          // could NEVER fire: no pause, no turn, parked facing left
          // forever — exactly what Jalitha saw on the phone (v5's headless
          // test only checked the x-range of the one-way walk left, so it
          // missed this). With the thresholds aligned the enemy now
          // pauses, turns (0.50s brake-then-turn) and walks back.
          if ((this.x <= this.patrolMinX + 2 && this.facing < 0) || this.onWallLeft) {
            this.patrolPauseTimer = 0.45 + Math.random() * 0.35;
            this.pendingTurnDir = 1;
            this.vx = 0;
          } else if ((this.x >= this.patrolMaxX - 2 && this.facing > 0) || this.onWallRight) {
            this.patrolPauseTimer = 0.45 + Math.random() * 0.35;
            this.pendingTurnDir = -1;
            this.vx = 0;
          }
        }

        // V5 DETECTION: detectRange ONLY. There is no far-spot any more:
        // a Nero further away than detectRange (T1 255, T3 285, Captain
        // 320) on the same floor is simply not seen — the enemy keeps
        // patrolling, facing its patrol direction, and never turns toward
        // him. canSeePlayer is exactly this check (distX < detectRange
        // and same floor, |dy| < 105 — Captain 185 — and Nero not hidden /
        // dead / in a cinematic).
        if (canSeePlayer) {
          this.patrolPauseTimer = 0;
          this.pendingTurnDir = 0;
          // Spotted! FIRST stop and stand in alert-idle for 0.9s (the
          // "!" marker, facing Nero — the turn-request block below turns
          // the body smoothly, 0.50s, if it was facing the other way),
          // THEN chase (see the 'alert' branch). Detection never goes
          // straight to chase, so the stand-and-watch beat is always
          // visible — but only after Nero is actually seen.
          this.state = 'alert';
          this.stateDuration = 0.9;
          this.stateTimer = this.stateDuration;
          this.facing = dx >= 0 ? 1 : -1;
          this.vx = 0;
          this._sfx('enemy_alert'); // V28: beast roar as it spots Nero

          if (!this.awakenTriggered && this.awakenBanner && callbacks && callbacks.onGuardAwaken) {
            this.awakenTriggered = true;
            callbacks.onGuardAwaken(this.awakenBanner);
          }
        }
      }

      // V3 turn request: if a locomotion/alert state just asked for a new
      // facing, do NOT flip yet — hold the old facing and enter the 'turn'
      // state (0.50s). The flip happens at the turn midpoint (see 'turn'
      // branch). Combat states (windup/attack/recover/hurt) flip instantly
      // and are left alone; _lastFacing is synced for them below.
      // Brake-then-turn: if the enemy is RUNNING (chase, |vx| > 30), it
      // does not turn mid-run — it brakes first (_pendingTurnTo) and the
      // turn starts once it has slowed to |vx| <= 30.
      const turnRequested = this.state !== 'turn' &&
          (this.state === 'patrol' || this.state === 'chase' || this.state === 'alert') &&
          this.facing !== this._lastFacing;
      if (turnRequested) {
        const wantFacing = this.facing;
        if (this.state === 'chase' && Math.abs(this.vx) > 30) {
          this.facing = this._lastFacing; // keep facing the old way while braking
          this._pendingTurnTo = wantFacing;
          this.vx *= Math.exp(-12 * dt);
        } else {
          this.facing = this._lastFacing; // keep facing the old way until the midpoint
          this._turnToFacing = wantFacing;
          this._turnMidFlipped = false;
          this._turnStartDust = false;
          this._pendingTurnTo = 0;
          this._returnState = this.state;
          this.state = 'turn';
          this.stateDuration = 0.50;
          this.stateTimer = this.stateDuration;
          this.vx = 0;
        }
      } else if (this._pendingTurnTo !== 0 &&
          (this.state === 'patrol' || this.state === 'chase' || this.state === 'alert')) {
        // V3: braking for a pending turn — keep the old facing, keep
        // braking, and start the turn once slow enough.
        this.facing = this._lastFacing;
        this.vx *= Math.exp(-12 * dt);
        if (Math.abs(this.vx) <= 30) {
          this._turnToFacing = this._pendingTurnTo;
          this._pendingTurnTo = 0;
          this._turnMidFlipped = false;
          this._turnStartDust = false;
          this._returnState = this.state;
          this.state = 'turn';
          this.stateDuration = 0.50;
          this.stateTimer = this.stateDuration;
          this.vx = 0;
        }
      } else {
        this._lastFacing = this.facing;
        if (this.state !== 'turn') this._pendingTurnTo = 0; // stale pending: player moved back / combat started
      }
      this._displayFacing = this.facing; // render scale is always exactly +1 or -1

      // V4 edge stop: never walk or lunge off the patrol platform. If the
      // enemy is at its patrol edge and still moving outward, stop it
      // there instead of letting it cross — falling off the balcony is
      // what made it vanish from view in the screenshots.
      if (this.onGround && !this.dead && this.x >= this.patrolMinX - 2 && this.x <= this.patrolMaxX + 2) {
        if (this.x <= this.patrolMinX + 2 && this.vx < 0) this.vx = 0;
        if (this.x >= this.patrolMaxX - 2 && this.vx > 0) this.vx = 0;
      }

      const prevX = this.x;
      this.vy += 1450 * dt;
      if (this.vy > 640) this.vy = 640;
      ECHO.Physics.moveAndCollide(this, dt, colliders);

      // V4 walk-back (replaces the old hard-clamp SNAP): if the enemy is
      // outside its patrol range (knocked or lunged out), it WALKS back
      // in at patrol speed instead of teleporting. The old clamp snapped
      // it up to 38px in one frame, and together with the balcony fall
      // and the render culling at the screen edge, that read as a
      // teleport. No position is ever assigned here now — only velocity.
      if (this.onGround && !this.dead) {
        if (this.x < this.patrolMinX || this.x > this.patrolMaxX) {
          this._returning = true;
          // Walk back in — but never during an attack, hurt or turn.
          if (this.state !== 'hurt' && this.state !== 'windup' && this.state !== 'attack' && this.state !== 'recover' && this.state !== 'turn') {
            if (this.x < this.patrolMinX) {
              this.facing = 1;
              this.vx = Math.max(this.vx, this.speed * 0.85);
            } else {
              this.facing = -1;
              this.vx = Math.min(this.vx, -this.speed * 0.85);
            }
          }
        } else {
          this._returning = false;
        }
      }

      // === SCALE-CALIBRATED FOOT-LOCKED WALK PHASE ENGINE (ZERO SLIDING, ZERO STUTTER!) ===
      // Measured planted boot travel in sprite space = 104px -> exact world stride = 104 * renderScale!
      if (this.stepSquash > 0) this.stepSquash = Math.max(0, this.stepSquash - dt * 5.8);

      const dxMoved = this.x - prevX;
      const movedPx = Math.abs(dxMoved);
      const isLocomotionState = this.state === 'patrol' || this.state === 'chase';
      const actualSpeed = dt > 0.0001 ? movedPx / dt : 0;

      if (isLocomotionState && this.onGround && actualSpeed > 9) {
        this.isWalking = true;
        this.walkBlend = Math.min(1, this.walkBlend + dt * 10.5);

        const renderScale = this._getRenderScale();
        const strideCyclePx = 104 * renderScale; // Exact mathematical lock: 52.0px / 54.1px / 57.2px!
        const moveSign = dxMoved * this.facing >= 0 ? 1 : -1;
        const prevPhase = this.walkPhase;
        this.walkPhase = (this.walkPhase + moveSign * (movedPx / strideCyclePx) + 100) % 1;
        // V3: the 97-frame walk phase — one full sweep = 4 strides, so the
        // legs advance at exactly ground speed (no fast shuffle, no sliding).
        this.walkFrame = (this.walkFrame + moveSign * (movedPx / (strideCyclePx * WALK_CYCLES_IN_CLIP)) + 100) % 1;

        // Detect crisp heel-plant crossing (wrap past 0.0) for grounded boot dust & weight settle
        const wrappedForward = moveSign > 0 && prevPhase > 0.80 && this.walkPhase < 0.20;
        const wrappedBack = moveSign < 0 && prevPhase < 0.20 && this.walkPhase > 0.80;
        if (wrappedForward || wrappedBack) {
          // V28: heavy footstep on each heel-plant (chase steps are
          // louder and a touch higher than patrol steps).
          // V41: DISTANCE ATTENUATION — enemy/captain steps had NO
          // falloff, so far-away enemies sounded as loud as close
          // ones and all mixed together. Full volume within 250px of
          // Nero, linear fade to silent at 700px, skipped beyond that.
          // (Captain maps to captain_step in _sfx; its def vol 0.40
          // stays slightly louder than the normal enemy's 0.25.)
          const stepDist = Math.hypot((player.x + player.width * 0.5) - this.getCenterX(), (player.y + player.height * 0.5) - (this.y + this.height * 0.5));
          const stepAtten = stepDist <= 250 ? 1 : stepDist >= 700 ? 0 : 1 - (stepDist - 250) / 450;
          if (stepAtten > 0) this._sfx('enemy_step', (this.state === 'chase' ? 1.0 : 0.92) * (0.96 + Math.random() * 0.08), (this.state === 'chase' ? 1.0 : 0.8) * stepAtten);
          this.stepSquash = this.state === 'chase' ? 0.65 : 0.42;
          if (particles && actualSpeed > 38) {
            const isChase = this.state === 'chase';
            particles.emit(this.getCenterX() - this.facing * 8, this.y + this.height - 1, isChase ? 3 : 1, {
              type: 'smoke',
              color: 'rgba(148, 163, 184, 0.34)',
              minSpeed: 8,
              maxSpeed: isChase ? 40 : 22,
              minSize: 2.4,
              maxSize: isChase ? 5.8 : 4.2,
              life: 0.26,
              gravity: -10,
              growRate: 6,
              alpha: isChase ? 0.34 : 0.22
            });
          }
        }
      } else {
        this.isWalking = false;
        this.walkBlend = Math.max(0, this.walkBlend - dt * 12.0);
      }

      // Smooth expressive squash/stretch & posture lean across EVERY combat & locomotion state!
      let targetSX = 1.0;
      let targetSY = 1.0;
      const walkRad = this.walkPhase * Math.PI * 2;
      let targetLean = Math.sin(this.animTime * 1.45) * 0.012;

      if (this.state === 'turn') {
        // V9 turn pose (user: "still bends a little too much"): a BARELY-THERE
        // crouch — 1.02 wide / 0.98 tall, lean 0.02 toward the new direction.
        // The 0.50s brake-then-turn, pivot steps and dust are unchanged.
        targetLean = this._turnToFacing * 0.02;
        targetSX = 1.02;
        targetSY = 0.98;
      } else if (this.state === 'alert') {
        targetLean = this.facing * 0.065;
        targetSX = 1.03;
        targetSY = 0.96;
      } else if (this.state === 'windup') {
        const wp = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        targetLean = -this.facing * (0.04 + wp * 0.055);
        targetSX = 0.97;
        targetSY = 1.03;
      } else if (this.state === 'attack') {
        const ap = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        targetLean = this.facing * (0.12 - ap * 0.05);
        targetSX = 1.04 - ap * 0.04;
        targetSY = 0.96 + ap * 0.04;
      } else if (this.state === 'hurt') {
        const hp = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        targetLean = -this.facing * (0.13 * (1 - hp * 0.65));
        targetSX = 0.95;
        targetSY = 1.04;
      } else if (this.isWalking) {
        const moveSign = dxMoved * this.facing >= 0 ? 1 : -1;
        const baseForwardLean = this.state === 'chase' ? 0.048 : 0.018;
        const stepRock = Math.sin(walkRad - 0.5) * (this.state === 'chase' ? 0.024 : 0.014);
        targetLean = this.facing * moveSign * (baseForwardLean + stepRock);
      }

      this.bodyLean += (targetLean - this.bodyLean) * Math.min(1, dt * 14);
      this.actionStretchX += (targetSX - this.actionStretchX) * Math.min(1, dt * 15);
      this.actionStretchY += (targetSY - this.actionStretchY) * Math.min(1, dt * 15);
    }

    // V28: game SFX — plays a loaded file via AudioManager, falls back
    // to a synth cue for a few sounds, stays silent (never crashes) when
    // no audio manager is attached (audio is set by main.js).
    // V31: the Shadow Captain uses his own heavier/deeper AI sounds —
    // enemy_* keys map to captain_* when isCaptain. The strange alert
    // stays enemy_alert for BOTH (Jalitha approved it; story-silent
    // enemies get one strange sound). captain_wave is called directly.
    _sfx(key, rate = 1, volScale = 1) {
      if (!this.audio) return;
      if (this.isCaptain) {
        const CAPTAIN_MAP = {
          enemy_step: 'captain_step', enemy_swing: 'captain_swing',
          enemy_hit: 'captain_hit', enemy_hurt: 'captain_hurt',
          enemy_death: 'captain_death'
        };
        key = CAPTAIN_MAP[key] || key;
      }
      this.audio.playGameSfx(key, rate, volScale);
    }

    takeHit(atk, player, particles, camera, worldObjects, effects) {
      const playerOnRight = (player.x + player.width * 0.5) >= this.getCenterX();
      const attackingFromFront = (this.facing > 0 && playerOnRight) || (this.facing < 0 && !playerOnRight);

      // V2 dash rule: one dash kills a normal enemy (Tier 1-3), but the
      // Captain survives a dash (60 damage vs 170 HP) and needs more hits.
      const appliedDmg = atk.isDash ? (this.isCaptain ? 60 : this.maxHealth) : atk.damage;
      this.health = Math.max(0, this.health - appliedDmg);
      this.hitFlashTimer = 0.13;
      // V28: sword connects — enemy pain cry (every hit) + sword impact
      // (sword hits only; dash / echo-wave hits already have their own sound).
      this._sfx('enemy_hurt', 0.95 + Math.random() * 0.1);
      if (!atk.isDash && !atk.isEchoWave) this._sfx('nero_hit');
      this.facing = playerOnRight ? 1 : -1;
      const pushDir = atk.knockback >= 0 ? 1 : -1;
      this.vx = pushDir * (atk.isHeavy ? 190 : 125);
      this.vy = -100;
      this.isWalking = false;
      this.actionStretchX = 0.93;
      this.actionStretchY = 1.06;

      if (camera) camera.shake(atk.isHeavy ? 4.6 : 2.8, 0.12);
      if (effects) {
        effects.spawn('hit_spark', this.getCenterX(), this.y + 30, { scale: atk.isHeavy ? 1.2 : 0.9 });
      }
      if (particles) {
        particles.emit(this.getCenterX(), this.y + 28, atk.isHeavy ? 14 : 9, {
          type: 'spark', color: '#7dd3fc', minSpeed: 75, maxSpeed: 210, minSize: 1.5, maxSize: 2.6, life: 0.34, gravity: 150
        });
      }

      if (this.health <= 0) {
        this.dead = true;
        this.state = 'dead';
        this.deathTimer = 0;
        if (camera) {
          camera.shake(5.4, 0.18);
          if (camera.pulseZoom) camera.pulseZoom(0.03, 0.22);
        }
        if (effects) {
          effects.spawn('ice_burst', this.getCenterX(), this.y + 32, { scale: atk.isDash ? 1.25 : 1.0 });
          if (atk.isDash) {
            effects.spawn('lightning', this.getCenterX(), this.y + 24, { scale: 1.05 });
          }
        }
        // V8: NO burst on the killing hit — the body falls first, and
        // only when it hits the ground does it shatter into very tiny
        // pieces (see the dead branch). The ice_burst / lightning
        // impact effects above are kept.
        this._crumbleTick = 0;
        this._shattered = false;
        if (!this.lootDropped && worldObjects) {
          this.lootDropped = true;
          worldObjects.spawnLoot(this.getCenterX(), this.y + 28, this.isCaptain ? 14 : (4 + this.tier * 2), this.isCaptain ? 1 : 0);
          if (player && !player.isDead) {
            if (player.health < player.maxHealth) {
              player.health = Math.min(player.maxHealth, player.health + (this.isCaptain ? 25 : 10));
              if (particles) {
                particles.emit(player.x + player.width * 0.5, player.y + 24, 6, {
                  type: 'spark', color: '#4ade80', minSpeed: 24, maxSpeed: 85, minSize: 1.3, maxSize: 2.1, life: 0.38, gravity: -45
                });
              }
            }
            player.invisEnergy = Math.min(100, player.invisEnergy + 14);
          }
        }
      } else if (this.petrifyTimer <= 0) {
        this.state = 'hurt';
        this.stateDuration = atk.isEchoWave ? 0.44 : (atk.isHeavy ? 0.28 : 0.18);
        this.stateTimer = this.stateDuration;
      }
    }

    _selectAnimFrame() {
      if (!this.dead && this.petrifyTimer > 0 && this.frozenAnim) {
        return this.frozenAnim;
      }
      if (this.state === 'turn') {
        // V3 turning in place: 4 pivot steps through one gait cycle
        // (walk frames 0/8/16/24) while crouched. The body never goes
        // flat — the flip is hidden by the crouch + dust.
        const tp = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        return { key: 'ls_walk', frame: [0, 8, 16, 24][Math.min(3, Math.floor(tp * 4))] };
      }
      if (this.dead) {
        // V8: the FULL fall from the assets plays — death frames 0-19
        // (the 20 fall frames of the 24-frame sheet; frames 20-23 are
        // the lying poses and are NEVER shown) over 0.65s. The body
        // is gone the instant it shatters on the ground, so no frame
        // is ever held while fading.
        const fallP = Math.min(1, this.deathTimer / this.deathFallDur);
        return { key: 'ls_death', frame: Math.min(19, Math.floor(fallP * 20)) };
      }
      if (this.state === 'windup') {
        const p = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        // V2: windup = frames 0-7 of the 24-frame attack sheet
        const eased = 1 - Math.pow(1 - p, 1.45);
        return { key: 'ls_iaijutsu', frame: Math.min(7, Math.floor(eased * 8)) };
      }
      if (this.state === 'attack') {
        const p = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        // V2: strike = frames 8-15 of the 24-frame attack sheet
        const eased = 1 - Math.pow(1 - p, 1.55);
        return { key: 'ls_iaijutsu', frame: 8 + Math.min(7, Math.floor(eased * 8)) };
      }
      if (this.state === 'recover') {
        const p = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        const eased = 1 - Math.pow(1 - p, 1.30);
        return { key: 'ls_iaijutsu', frame: 16 + Math.min(7, Math.floor(eased * 8)) };
      }
      if (this.state === 'hurt') {
        const p = 1 - Math.max(0, this.stateTimer) / Math.max(0.01, this.stateDuration);
        const hIdx = Math.min(HURT_SEQ.length - 1, Math.floor(p * HURT_SEQ.length));
        return { key: 'ls_death', frame: HURT_SEQ[hIdx] };
      }
      if (this.isWalking) {
        // V3: all 97 walk frames, foot-locked via walkFrame (see update).
        // walkFrame wraps 96 -> 0; the source wrap (frame 97 -> 1) is a
        // small step (mask diff 0.040 vs normal 0.015) — see REPORT.md.
        return { key: 'ls_walk', frame: Math.min(WALK_FRAMES - 1, Math.floor(this.walkFrame * WALK_FRAMES)) };
      }
      // Seamless 22-step ping-pong breathing Idle (ZERO loop snap!)
      const idleIdx = Math.floor(this.animTime * 7.5) % IDLE_PINGPONG.length;
      return { key: 'ls_idle', frame: IDLE_PINGPONG[idleIdx] };
    }

    render(ctx) {
      if (this.removed) return;

      const cx = this.getCenterX();
      const bottomY = this.y + this.height;
      const scale = this._getRenderScale();
      const anim = this._selectAnimFrame();
      const sheet = this.assets && (this.assets.get(anim.key) || this.assets.get('ls_idle'));
      const layout = SHEET_LAYOUT[anim.key] || SHEET_LAYOUT.ls_idle;

      ctx.save();
      ctx.globalAlpha = Math.max(0, this.deathAlpha);

      if (this.onGround) {
        const shadowSpread = this.walkBlend * Math.abs(Math.cos(this.walkPhase * Math.PI)) * 4.0;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
        ctx.beginPath();
        ctx.ellipse(cx, bottomY + 2, 26 + shadowSpread, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const auraStamp = (this.state === 'windup' || this.state === 'attack')
        ? STAMP_RED
        : (this.tier >= 3 ? STAMP_VIOLET : STAMP_CYAN);
      const auraR = this.isCaptain ? 66 : 52;
      ctx.globalAlpha = (this.state === 'windup' ? 0.66 : (this.isCaptain ? 0.38 : 0.24)) * this.deathAlpha;
      ctx.drawImage(auraStamp, cx - auraR, bottomY - 48 - auraR, auraR * 2, auraR * 2);
      if (this.isCaptain && this.state !== 'windup') {
        ctx.globalAlpha = (0.24 + Math.sin(this.animTime * 4.2) * 0.10) * this.deathAlpha;
        ctx.drawImage(STAMP_RED, cx - 44, bottomY - 52 - 44, 88, 88);
      }
      ctx.restore();

      if (sheet) {
        const fIdx = Math.min(layout.frames - 1, Math.max(0, anim.frame));
        const col = fIdx % layout.cols;
        const row = Math.floor(fIdx / layout.cols);
        const sx = col * CELL_W;
        const sy = row * CELL_H;
        const dx = -PIVOT_X * scale;
        const dy = -PIVOT_Y * scale;
        const dw = CELL_W * scale;
        const dh = CELL_H * scale;

        // Smooth single-step vertical arc synced to walkPhase + subtle heel weight settle & organic breathing!
        const walkRad = this.walkPhase * Math.PI * 2;
        const isChase = this.state === 'chase';
        const strideArc = Math.sin(walkRad - Math.PI * 0.5);
        const strideBobY = this.walkBlend > 0.01
          ? (-strideArc * (isChase ? 1.6 : 1.1) + this.stepSquash * 1.0) * this.walkBlend
          : 0;
        const idleBreath = (!this.isWalking && !this.dead && this.petrifyTimer <= 0 && this.state === 'patrol')
          ? Math.sin(this.animTime * 2.4) * 0.012
          : 0;
        const sxFinal = this.actionStretchX * (1 + this.stepSquash * 0.020 - idleBreath * 0.5);
        const syFinal = this.actionStretchY * (1 - this.stepSquash * 0.026 + idleBreath);

        // V8 death: the body sinks and squashes as it collapses to the
        // ground (fall progress over 0.65s), then shatters — no fade,
        // no lift, no dissolve. deathAlpha stays 1 until the shatter.
        let crumbleSink = 0, crumbleSX = 1, crumbleSY = 1;
        if (this.dead) {
          const p1 = Math.min(1, Math.max(0, this.deathTimer / Math.max(0.01, this.deathFallDur)));
          crumbleSink = 10 * p1;
          crumbleSX = 1 + 0.12 * p1;
          crumbleSY = 1 - 0.22 * p1;
        }

        ctx.save();
        ctx.translate(cx, bottomY + 3 + strideBobY + crumbleSink);
        // V2: render scale is exactly +1 or -1 (this.facing). The turn is a
        // real state with a crouch/lean/dust, never a scaleX squash to 0.
        if (Math.abs(this.bodyLean) > 0.002) {
          ctx.rotate(this.bodyLean);
        }
        ctx.scale(this.facing * sxFinal * crumbleSX, syFinal * crumbleSY);
        ctx.drawImage(sheet, sx, sy, CELL_W, CELL_H, dx, dy, dw, dh);
        if (this.hitFlashTimer > 0) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.78 * Math.max(0, this.deathAlpha);
          ctx.drawImage(sheet, sx, sy, CELL_W, CELL_H, dx, dy, dw, dh);
        }
        ctx.restore();
      }

      // === LIGHTNING PETRIFY / FROZEN CRYSTAL-STONE SHELL & CRACKLING ARCS ===
      if (!this.dead && this.petrifyTimer > 0) {
        const fp = Math.min(1, this.petrifyTimer / Math.max(0.01, this.petrifyMax));
        const flicker = 0.72 + Math.sin(this.animTime * 42) * 0.28;

        ctx.save();
        ctx.fillStyle = 'rgba(148, 197, 235, 0.34)';
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 24, bottomY + 1);
        ctx.lineTo(cx - 28, bottomY - 28);
        ctx.lineTo(cx - 15, bottomY - 64);
        ctx.lineTo(cx + 2, bottomY - 78);
        ctx.lineTo(cx + 19, bottomY - 58);
        ctx.lineTo(cx + 27, bottomY - 24);
        ctx.lineTo(cx + 22, bottomY + 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - 15, bottomY - 64);
        ctx.lineTo(cx + 4, bottomY - 30);
        ctx.lineTo(cx + 22, bottomY + 1);
        ctx.moveTo(cx + 2, bottomY - 78);
        ctx.lineTo(cx - 6, bottomY - 26);
        ctx.stroke();

        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.65 * flicker;
        ctx.drawImage(STAMP_CYAN, cx - 54, bottomY - 40 - 54, 108, 108);

        const j1 = Math.sin(this.animTime * 55) * 9;
        const j2 = Math.cos(this.animTime * 68) * 10;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx - 16, bottomY - 66);
        ctx.lineTo(cx + j1, bottomY - 44);
        ctx.lineTo(cx - j2, bottomY - 22);
        ctx.lineTo(cx + 14, bottomY - 4);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(240, 249, 255, 0.98)';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        const fbw = 44;
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = 'rgba(4, 12, 28, 0.85)';
        ctx.fillRect(cx - fbw * 0.5 - 1, this.y - 36, fbw + 2, 5);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(cx - fbw * 0.5, this.y - 35, fbw * fp, 3);
        ctx.restore();
      }

      if (!this.dead && this.state === 'alert') {
        ctx.fillStyle = '#fde047';
        ctx.font = '700 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', cx, this.y - 26);
      } else if (!this.dead && this.state === 'windup') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(STAMP_RED, cx + this.facing * 12 - 20, this.y - 18 - 20, 40, 40);
        ctx.restore();
      }

      if (!this.dead && (this.health < this.maxHealth || this.tier >= 3)) {
        const bw = this.isCaptain ? 66 : (this.tier >= 3 ? 50 : 42);
        const bh = this.isCaptain ? 5 : 4;
        const bx = cx - bw * 0.5;
        const by = this.y - (this.isCaptain ? 32 : 24);
        if (this.isCaptain && this.displayName) {
          ctx.fillStyle = '#fde047';
          ctx.font = '700 7.5px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText(`◆ ${this.displayName} ◆`, cx, by - 5);
        }
        ctx.fillStyle = 'rgba(4, 10, 22, 0.92)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = this.isCaptain ? '#f43f5e' : (this.tier >= 3 ? '#a855f7' : '#ef4444');
        ctx.fillRect(bx, by, bw * Math.max(0, this.health / this.maxHealth), bh);
        if (this.isCaptain) {
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
          ctx.lineWidth = 0.8;
          ctx.strokeRect(bx - 1, by - 1, bw + 2, bh + 2);
        }
      }

      ctx.restore();

      // Render active Crimson-Violet Cursed Crescent Waves (outside enemy deathAlpha transform!)
      if (this.cursedWaves && this.cursedWaves.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let wi = 0; wi < this.cursedWaves.length; wi++) {
          const w = this.cursedWaves[wi];
          const wt = Math.max(0, w.life / Math.max(0.01, w.maxLife));
          ctx.save();
          ctx.translate(w.x, w.y);
          ctx.rotate(w.angle);
          ctx.globalAlpha = Math.min(1, wt * 1.5);
          ctx.drawImage(STAMP_RED, -28, -28, 56, 56);
          ctx.fillStyle = 'rgba(244, 63, 94, 0.85)';
          ctx.beginPath();
          ctx.arc(-4, 0, 21, -1.08, 1.08);
          ctx.arc(-11, 0, 18, 0.96, -0.96, true);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(254, 226, 226, 0.96)';
          ctx.beginPath();
          ctx.arc(-2, 0, 18, -0.90, 0.90);
          ctx.arc(-7, 0, 16, 0.82, -0.82, true);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }
    }
  }

  ECHO.SilentGuard = SilentGuard;
})(window.ECHO);