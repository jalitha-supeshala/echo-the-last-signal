window.ECHO = window.ECHO || {};

(function (ECHO) {
  function makeSoftCircleStamp(r, g, b, innerAlpha, midAlpha, size = 48) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const h = size * 0.5;
    const grad = gctx.createRadialGradient(h, h, size * 0.06, h, h, h);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${innerAlpha})`);
    grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${midAlpha})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  // Pre-rendered smoke & magical glow stamps -> ZERO per-frame createRadialGradient on mobile!
  const SMOKE_STAMPS = {
    slate: makeSoftCircleStamp(120, 140, 168, 0.72, 0.38, 48),
    dark: makeSoftCircleStamp(12, 18, 36, 0.85, 0.45, 48),
    gold: makeSoftCircleStamp(250, 204, 21, 0.78, 0.36, 48),
    cyan: makeSoftCircleStamp(56, 189, 248, 0.72, 0.32, 48)
  };

  const GLOW_STAMPS = {
    cyan: makeSoftCircleStamp(56, 189, 248, 0.92, 0.40, 32),
    ice: makeSoftCircleStamp(186, 230, 253, 0.95, 0.42, 32),
    gold: makeSoftCircleStamp(253, 224, 71, 0.95, 0.42, 32),
    red: makeSoftCircleStamp(248, 113, 113, 0.92, 0.40, 32),
    green: makeSoftCircleStamp(74, 222, 128, 0.92, 0.40, 32),
    violet: makeSoftCircleStamp(192, 132, 252, 0.90, 0.38, 32)
  };

  function pickSmokeStamp(color) {
    if (!color) return SMOKE_STAMPS.slate;
    if (color.indexOf('250') !== -1 || color.indexOf('fde') !== -1 || color.indexOf('eab') !== -1) return SMOKE_STAMPS.gold;
    if (color.indexOf('56, 189') !== -1 || color.indexOf('7dd3') !== -1 || color.indexOf('38bd') !== -1) return SMOKE_STAMPS.cyan;
    if (color.indexOf('10, 14') !== -1 || color.indexOf('4, 6') !== -1) return SMOKE_STAMPS.dark;
    return SMOKE_STAMPS.slate;
  }

  function pickGlowStamp(color) {
    if (!color) return GLOW_STAMPS.cyan;
    const c = color.toLowerCase();
    if (c.indexOf('fde') !== -1 || c.indexOf('fef') !== -1 || c.indexOf('250') !== -1) return GLOW_STAMPS.gold;
    if (c.indexOf('f87') !== -1 || c.indexOf('ef4') !== -1 || c.indexOf('239') !== -1) return GLOW_STAMPS.red;
    if (c.indexOf('4ad') !== -1 || c.indexOf('bbf') !== -1) return GLOW_STAMPS.green;
    if (c.indexOf('c08') !== -1 || c.indexOf('a85') !== -1 || c.indexOf('a78') !== -1) return GLOW_STAMPS.violet;
    if (c.indexOf('bae') !== -1 || c.indexOf('e0f') !== -1) return GLOW_STAMPS.ice;
    return GLOW_STAMPS.cyan;
  }

  const MAX_PARTICLES = 260;

  class ParticleSystem {
    constructor() {
      this.particles = [];
      this._pool = [];
      this.maxActive = MAX_PARTICLES;
      this.lowRam = false;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        this._pool.push({
          type: 'dot',
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          size: 2,
          life: 0,
          maxLife: 0.5,
          gravity: 120,
          drag: 0.96,
          growRate: 0,
          color: '#38bdf8',
          glow: true,
          baseAlpha: 1,
          stamp: GLOW_STAMPS.cyan
        });
      }
    }

    _acquire() {
      if (this.particles.length >= this.maxActive) {
        return this.particles.shift();
      }
      if (this._pool.length > 0) return this._pool.pop();
      if (this.particles.length > 0) return this.particles.shift();
      return {};
    }

    setGraphicsConfig(cfg) {
      if (!cfg) return;
      this.maxActive = cfg.maxParticles || MAX_PARTICLES;
      this.lowRam = !!cfg.lowRam;
      while (this.particles.length > this.maxActive) {
        this._pool.push(this.particles.pop());
      }
    }

    clear() {
      while (this.particles.length > 0) {
        this._pool.push(this.particles.pop());
      }
    }

    emit(x, y, count, options = {}) {
      const {
        type = 'dot', // 'dot' | 'smoke' | 'spark' | 'ring' | 'ember'
        color = '#38bdf8',
        minSpeed = 20,
        maxSpeed = 90,
        minSize = 1.5,
        maxSize = 3.5,
        life = 0.45,
        gravity = 120,
        drag = 0.96,
        growRate = 0,
        spread = Math.PI * 2,
        angle = 0,
        glow = true,
        alpha = 1
      } = options;

      const stamp = type === 'smoke' ? pickSmokeStamp(color) : pickGlowStamp(color);
      const jitterX = type === 'smoke' ? 12 : 4;
      const jitterY = type === 'smoke' ? 14 : 4;

      for (let i = 0; i < count; i++) {
        const p = this._acquire();
        const a = angle + (Math.random() - 0.5) * spread;
        const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
        const pLife = life * (0.75 + Math.random() * 0.45);

        p.type = type;
        p.x = x + (Math.random() - 0.5) * jitterX;
        p.y = y + (Math.random() - 0.5) * jitterY;
        p.vx = Math.cos(a) * speed;
        p.vy = Math.sin(a) * speed;
        p.size = minSize + Math.random() * (maxSize - minSize);
        p.life = pLife;
        p.maxLife = pLife;
        p.gravity = gravity;
        p.drag = drag;
        p.growRate = growRate;
        p.color = color;
        p.glow = glow;
        p.baseAlpha = alpha;
        p.stamp = stamp;

        this.particles.push(p);
      }
    }

    update(dt) {
      const frameDrag = Math.pow(0.94, dt * 60);
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          // O(1) swap-and-pop back into object pool (Zero GC churn!)
          const last = this.particles.pop();
          if (i < this.particles.length) {
            this.particles[i] = last;
          }
          this._pool.push(p);
          continue;
        }
        p.vy += p.gravity * dt;
        if (p.type === 'smoke' || p.type === 'ember') {
          p.vx *= frameDrag;
          p.vy *= frameDrag;
          p.size += p.growRate * dt;
        } else if (p.type === 'ring') {
          p.size += (p.growRate || 140) * dt;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    render(ctx, viewLeft = -99999, viewRight = 99999) {
      const list = this.particles;
      const len = list.length;
      if (len === 0) return;

      const minX = viewLeft - 48;
      const maxX = viewRight + 48;

      ctx.save();

      // PASS 1: Standard alpha-blended smoke & dust puffs (Viewport-culled, zero gradient allocation!)
      ctx.globalCompositeOperation = 'source-over';
      let hasAdditive = false;
      for (let i = 0; i < len; i++) {
        const p = list[i];
        if (p.type !== 'smoke') {
          hasAdditive = true;
          continue;
        }
        if (p.x < minX || p.x > maxX) continue;
        const t = Math.max(0, p.life / p.maxLife);
        const alpha = Math.sin(t * Math.PI * 0.85) * p.baseAlpha;
        if (alpha <= 0.01) continue;
        ctx.globalAlpha = alpha;
        const d = p.size * 2;
        ctx.drawImage(p.stamp, p.x - p.size, p.y - p.size, d, d);
      }

      if (!hasAdditive) {
        ctx.restore();
        return;
      }

      // PASS 2: Single-batch additive glowing sparks, embers, rings & magic motes (Viewport-culled!)
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (let i = 0; i < len; i++) {
        const p = list[i];
        if (p.type === 'smoke' || p.x < minX || p.x > maxX) continue;
        const t = Math.max(0, p.life / p.maxLife);

        if (p.type === 'spark') {
          ctx.globalAlpha = t * p.baseAlpha;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.036, p.y - p.vy * 0.036);
          ctx.stroke();

          // Skip extra tip-bloom blit on LOW (2GB RAM) for double spark speed!
          if (!this.lowRam) {
            const r = p.size * 3.0;
            ctx.globalAlpha = t * p.baseAlpha * 0.52;
            ctx.drawImage(p.stamp, p.x - r, p.y - r, r * 2, r * 2);
          }
        } else if (p.type === 'ring') {
          ctx.globalAlpha = t * p.baseAlpha;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.2, 2.8 * t);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // 'dot' or 'ember'
          ctx.globalAlpha = t * p.baseAlpha;
          if (p.glow) {
            const r = p.size * 3.2;
            ctx.drawImage(p.stamp, p.x - r, p.y - r, r * 2, r * 2);
          }
          ctx.fillStyle = p.glow ? '#f0f9ff' : p.color;
          ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        }
      }

      ctx.restore();
    }
  }

  ECHO.ParticleSystem = ParticleSystem;
})(window.ECHO);
