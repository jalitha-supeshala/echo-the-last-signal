window.ECHO = window.ECHO || {};

(function (ECHO) {
  const Physics = {
    aabb(a, b) {
      if (!a || !b) return false;
      const aw = a.width !== undefined ? a.width : a.w;
      const ah = a.height !== undefined ? a.height : a.h;
      const bw = b.width !== undefined ? b.width : b.w;
      const bh = b.height !== undefined ? b.height : b.h;
      if (aw === undefined || ah === undefined || bw === undefined || bh === undefined) return false;
      return (
        a.x < b.x + bw &&
        a.x + aw > b.x &&
        a.y < b.y + bh &&
        a.y + ah > b.y
      );
    },

    moveAndCollide(entity, dt, platforms) {
      entity.onGround = false;
      entity.onWallLeft = false;
      entity.onWallRight = false;

      // Swept Sub-Stepping: prevents high-speed Lightning Dash (975 px/s) from EVER tunneling through walls or Boss Barriers!
      const maxDisp = Math.max(Math.abs(entity.vx * dt), Math.abs(entity.vy * dt));
      const steps = maxDisp > 14 ? Math.min(8, Math.ceil(maxDisp / 14)) : 1;
      const stepDt = dt / steps;

      for (let s = 0; s < steps; s++) {
        entity.x += entity.vx * stepDt;
        for (let i = 0; i < platforms.length; i++) {
          const p = platforms[i];
          if (this.aabb(entity, p)) {
            const pw = p.w !== undefined ? p.w : p.width;
            if (entity.vx > 0) {
              entity.x = p.x - entity.width;
              entity.vx = 0;
              entity.onWallRight = true;
            } else if (entity.vx < 0) {
              entity.x = p.x + pw;
              entity.vx = 0;
              entity.onWallLeft = true;
            }
          }
        }

        entity.y += entity.vy * stepDt;
        for (let i = 0; i < platforms.length; i++) {
          const p = platforms[i];
          if (this.aabb(entity, p)) {
            const ph = p.h !== undefined ? p.h : p.height;
            if (entity.vy > 0) {
              entity.y = p.y - entity.height;
              entity.vy = 0;
              entity.onGround = true;
            } else if (entity.vy < 0) {
              entity.y = p.y + ph;
              entity.vy = 0;
            }
          }
        }
      }

      if (!entity.onGround) {
        // Scalar wall probes avoid allocating two temporary objects on every physics step.
        const probeY = entity.y + 6;
        const probeH = Math.max(0, entity.height - 12);
        const leftX = entity.x - 2;
        const rightX = entity.x + entity.width;
        for (let i = 0, len = platforms.length; i < len; i++) {
          const p = platforms[i];
          const pw = p.w !== undefined ? p.w : p.width;
          const ph = p.h !== undefined ? p.h : p.height;
          const py = p.y;
          if (leftX < p.x + pw && leftX + 2 > p.x &&
              probeY < py + ph && probeY + probeH > py) entity.onWallLeft = true;
          if (rightX < p.x + pw && rightX + 2 > p.x &&
              probeY < py + ph && probeY + probeH > py) entity.onWallRight = true;
          if (entity.onWallLeft && entity.onWallRight) break;
        }
      }
    }
  };

  ECHO.Physics = Physics;
})(window.ECHO);
