window.ECHO = window.ECHO || {};

(function (ECHO) {
  class Camera {
    constructor(viewWidth, viewHeight) {
      this.x = 0;
      this.y = 0;
      this.viewWidth = viewWidth;
      this.viewHeight = viewHeight;
      this.smoothSpeedX = 10.2;
      this.smoothSpeedY = 7.2;

      // Smooth directional look-ahead (prevents jarring snap when flipping facing)
      this.lookAhead = 55;

      // Subtle cinematic zoom (1.0 = default gameplay framing)
      this.zoom = 1.0;
      this.targetZoom = 1.0;
      this.zoomPulseTimer = 0;
      this.zoomPulseAmount = 0;

      // Smooth trauma-based impact shake
      this.shakeTime = 0;
      this.shakeDuration = 0.2;
      this.shakeIntensity = 0;
      this.offsetX = 0;
      this.offsetY = 0;
      this._shakeSeed = 0;
    }

    resize(viewWidth, viewHeight) {
      this.viewWidth = viewWidth;
      this.viewHeight = viewHeight;
    }

    shake(intensity = 6, duration = 0.2) {
      if (intensity >= this.shakeIntensity || this.shakeTime <= 0.02) {
        this.shakeIntensity = intensity;
        this.shakeDuration = Math.max(0.05, duration);
        this.shakeTime = this.shakeDuration;
      }
    }

    setZoom(zoom = 1.0) {
      this.targetZoom = Math.max(1.0, Math.min(1.16, zoom));
    }

    pulseZoom(amount = 0.045, duration = 0.28) {
      this.zoomPulseAmount = Math.max(this.zoomPulseAmount, Math.min(0.10, amount));
      this.zoomPulseTimer = Math.max(this.zoomPulseTimer, duration);
    }

    snapTo(target, worldWidth, worldHeight) {
      this.lookAhead = (target.facing || 1) * 58;
      this.x = target.x + target.width * 0.5 + this.lookAhead - this.viewWidth * 0.45;
      this.y = target.y + target.height * 0.5 - this.viewHeight * 0.58;
      this.zoom = 1.0;
      this.targetZoom = 1.0;
      this.zoomPulseTimer = 0;
      this.zoomPulseAmount = 0;
      this._clamp(worldWidth, worldHeight);
    }

    update(dt, target, worldWidth, worldHeight) {
      const speedFrac = Math.min(1, Math.abs(target.vx || 0) / 300);
      const desiredLookAhead = (target.facing || 1) * (48 + speedFrac * 28);
      this.lookAhead += (desiredLookAhead - this.lookAhead) * (1 - Math.exp(-5.5 * dt));

      const desiredX = target.x + target.width * 0.5 + this.lookAhead - this.viewWidth * 0.45;
      const desiredY = target.y + target.height * 0.5 - this.viewHeight * 0.58;

      const fx = 1 - Math.exp(-this.smoothSpeedX * dt);
      const fy = 1 - Math.exp(-this.smoothSpeedY * dt);
      this.x += (desiredX - this.x) * fx;
      this.y += (desiredY - this.y) * fy;

      this._clamp(worldWidth, worldHeight);

      // Update controlled cinematic zoom
      let goalZoom = this.targetZoom;
      if (this.zoomPulseTimer > 0) {
        this.zoomPulseTimer = Math.max(0, this.zoomPulseTimer - dt);
        goalZoom += this.zoomPulseAmount;
        if (this.zoomPulseTimer === 0) this.zoomPulseAmount = 0;
      }
      this.zoom += (goalZoom - this.zoom) * (1 - Math.exp(-7.5 * dt));
      if (Math.abs(this.zoom - 1.0) < 0.0008 && goalZoom === 1.0) this.zoom = 1.0;

      // Smooth decaying impact shake
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        this._shakeSeed += dt * 62;
        const decay = this.shakeTime / Math.max(0.05, this.shakeDuration);
        const amp = this.shakeIntensity * decay * decay;
        this.offsetX = Math.sin(this._shakeSeed * 1.37) * amp + (Math.random() - 0.5) * amp * 0.6;
        this.offsetY = Math.cos(this._shakeSeed * 1.91) * amp + (Math.random() - 0.5) * amp * 0.6;
      } else {
        this.offsetX = 0;
        this.offsetY = 0;
        this.shakeIntensity = 0;
      }
    }

    updateCinematicFocus(dt, desiredX, desiredY, worldWidth, worldHeight, targetZoom = 1.05) {
      const fx = 1 - Math.exp(-3.4 * dt);
      const fy = 1 - Math.exp(-3.4 * dt);
      this.x += (desiredX - this.x) * fx;
      this.y += (desiredY - this.y) * fy;
      this._clamp(worldWidth, worldHeight);

      this.targetZoom = Math.max(1.0, Math.min(1.16, targetZoom));
      let goalZoom = this.targetZoom;
      if (this.zoomPulseTimer > 0) {
        this.zoomPulseTimer = Math.max(0, this.zoomPulseTimer - dt);
        goalZoom += this.zoomPulseAmount;
        if (this.zoomPulseTimer === 0) this.zoomPulseAmount = 0;
      }
      this.zoom += (goalZoom - this.zoom) * (1 - Math.exp(-4.5 * dt));

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        this._shakeSeed += dt * 62;
        const decay = this.shakeTime / Math.max(0.05, this.shakeDuration);
        const amp = this.shakeIntensity * decay * decay;
        this.offsetX = Math.sin(this._shakeSeed * 1.37) * amp + (Math.random() - 0.5) * amp * 0.6;
        this.offsetY = Math.cos(this._shakeSeed * 1.91) * amp + (Math.random() - 0.5) * amp * 0.6;
      } else {
        this.offsetX = 0;
        this.offsetY = 0;
        this.shakeIntensity = 0;
      }
    }

    _clamp(worldWidth, worldHeight) {
      const maxX = Math.max(0, worldWidth - this.viewWidth);
      const maxY = Math.max(0, worldHeight - this.viewHeight);
      this.x = Math.max(0, Math.min(this.x, maxX));
      this.y = Math.max(0, Math.min(this.y, maxY));
    }
  }

  ECHO.Camera = Camera;
})(window.ECHO);
