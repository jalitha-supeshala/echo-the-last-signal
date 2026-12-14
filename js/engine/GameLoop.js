window.ECHO = window.ECHO || {};

(function (ECHO) {
  class GameLoop {
    constructor(updateFn, renderFn) {
      this.updateFn = updateFn;
      this.renderFn = renderFn;
      this.running = false;
      this.paused = false;
      this.targetFps = 0; // 0 = uncapped (60 FPS); 30 = smooth paced 30 FPS on 2GB RAM devices
      this.minFrameMs = 0;
      this.lastTime = 0;
      this.smoothDt = 1 / 60;
      this.rafId = null;
      // Heartbeat: timestamp (performance.now) of the last update() that completed
      // without throwing. render() uses this to detect a stalled game instead of
      // showing a stale "~60 FPS". 0 = no frame has completed yet.
      this.lastUpdateDone = 0;
      // Consecutive frames that threw. Used only for diagnostics / watchdog.
      this.frameErrors = 0;
      this._loop = this._loop.bind(this);
    }

    setTargetFps(fps) {
      this.targetFps = fps > 0 ? fps : 0;
      this.minFrameMs = this.targetFps > 0 ? (1000 / (this.targetFps + 1.2)) : 0;
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      if (!this.paused) {
        this.rafId = requestAnimationFrame(this._loop);
      } else {
        this.renderFn();
      }
    }

    stop() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    setPaused(state) {
      const next = !!state;
      this.paused = next;
      if (!next) {
        this.lastTime = performance.now();
        this.smoothDt = 1 / 60;
        // A previous frame error left rafId holding a spent (truthy) id, which
        // used to make resume a no-op. Clear it so resume can always re-arm.
        if (this.rafId && this.frameErrors > 0) this.rafId = null;
        if (this.running && !this.rafId) {
          this.rafId = requestAnimationFrame(this._loop);
        }
        if (this.onResume) this.onResume();
      } else {
        if (this.rafId) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
        if (this.running) this.renderFn();
      }
    }

    _loop(timestamp) {
      if (!this.running || this.paused) {
        this.rafId = null;
        return;
      }

      const elapsedMs = timestamp - this.lastTime;
      if (this.minFrameMs > 0 && elapsedMs < this.minFrameMs) {
        this.rafId = requestAnimationFrame(this._loop);
        return;
      }

      let dt = elapsedMs / 1000;
      this.lastTime = timestamp;
      if (dt > 0.033) dt = 0.033;
      if (dt < 0.001) dt = 1 / 60;

      // Snap micro-jitter within ±0.6ms of native 60/90/120Hz display vSync without adding smoothing lag!
      if (Math.abs(dt - 1 / 60) < 0.0006) dt = 1 / 60;
      else if (Math.abs(dt - 1 / 90) < 0.0005) dt = 1 / 90;
      else if (Math.abs(dt - 1 / 120) < 0.0004) dt = 1 / 120;

      try {
        this.updateFn(dt);
        this.lastUpdateDone = performance.now();
        this.frameErrors = 0;
        this.renderFn();
      } catch (err) {
        // One bad frame must NEVER kill the game permanently: log it with
        // context and keep the loop alive. Previously an exception here escaped
        // the rAF callback before the next frame was scheduled, leaving the
        // game frozen on a static frame while the FPS pill kept its last (~60)
        // value, with no way to recover except reload.
        this.frameErrors++;
        try { console.error('[GameLoop] frame error #' + this.frameErrors, err); } catch (_) {}
        this.lastTime = performance.now();
      } finally {
        if (this.running && !this.paused) {
          this.rafId = requestAnimationFrame(this._loop);
        } else {
          this.rafId = null;
        }
      }
    }
  }

  ECHO.GameLoop = GameLoop;
})(window.ECHO);
