window.ECHO = window.ECHO || {};

(function (ECHO) {
  const FX_DEFS = {
    sword_slash: { key: 'fx_sword_slash', cellW: 339, cellH: 368, frames: 6, fps: 18, scale: 0.34 },
    hit_spark:   { key: 'fx_hit_spark',   cellW: 393, cellH: 368, frames: 6, fps: 22, scale: 0.28 },
    ice_burst:   { key: 'fx_ice_burst',   cellW: 388, cellH: 343, frames: 6, fps: 16, scale: 0.44 },
    explosion:   { key: 'fx_explosion',   cellW: 376, cellH: 360, frames: 6, fps: 16, scale: 0.42 },
    lightning:   { key: 'fx_lightning',   cellW: 391, cellH: 368, frames: 6, fps: 18, scale: 0.48 }
  };

  class EffectsManager {
    constructor(assets) {
      this.assets = assets;
      this.active = [];
    }

    clear() {
      this.active.length = 0;
    }

    spawn(type, x, y, options = {}) {
      const def = FX_DEFS[type];
      if (!def) return;
      if (this.active.length > 36) this.active.shift();

      this.active.push({
        type,
        def,
        x,
        y,
        facing: options.facing || 1,
        scale: (options.scale || 1) * def.scale,
        rotation: options.rotation || 0,
        alpha: options.alpha ?? 0.95,
        fps: options.fps || def.fps,
        frame: 0,
        additive: options.additive !== false
      });
    }

    update(dt) {
      for (let i = this.active.length - 1; i >= 0; i--) {
        const fx = this.active[i];
        fx.frame += dt * fx.fps;
        if (fx.frame >= fx.def.frames) {
          this.active.splice(i, 1);
        }
      }
    }

    render(ctx, viewLeft, viewRight) {
      if (this.active.length === 0 || !this.assets) return;

      for (let i = 0; i < this.active.length; i++) {
        const fx = this.active[i];
        if (fx.x < viewLeft - 140 || fx.x > viewRight + 140) continue;
        const sheet = this.assets.get(fx.def.key);
        if (!sheet) continue;

        const idx = Math.min(fx.def.frames - 1, Math.floor(fx.frame));
        const col = idx % 8;
        const row = Math.floor(idx / 8);
        const sx = col * fx.def.cellW;
        const sy = row * fx.def.cellH;
        const dw = fx.def.cellW * fx.scale;
        const dh = fx.def.cellH * fx.scale;

        ctx.save();
        if (fx.additive) ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fx.alpha;
        ctx.translate(fx.x, fx.y);
        if (fx.rotation) ctx.rotate(fx.rotation);
        ctx.scale(fx.facing, 1);
        ctx.drawImage(sheet, sx, sy, fx.def.cellW, fx.def.cellH, -dw * 0.5, -dh * 0.5, dw, dh);
        ctx.restore();
      }
    }
  }

  ECHO.EffectsManager = EffectsManager;
})(window.ECHO);
