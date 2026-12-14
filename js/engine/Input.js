window.ECHO = window.ECHO || {};

(function (ECHO) {
  class Input {
    constructor() {
      // Vibration is GONE entirely: the gameplay controls are <div> elements
      // (not native <button>, which is what Android's system haptic fires on),
      // and as a belt-and-braces net every real touch cancels any vibration
      // that might still be in flight. Guarded by userActivation so synthetic
      // events never trip Chrome's "blocked vibrate call" error.
      document.addEventListener('pointerdown', () => {
        try {
          if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.isActive)) {
            navigator.vibrate(0);
          }
        } catch (_) { /* vibration is best-effort only */ }
      }, true);

      this.moveX = 0;
      this.moveY = 0;
      this.jumpPressed = false;
      this.jumpReleased = false;
      this.attackPressed = false;
      this.attackHeld = false;
      this.dashPressed = false;
      this.invisPressed = false;
      this.interactPressed = false;

      this._keys = {};
      this._touchDir = 0;
      this._movePointerId = null;

      this._btnLeft = document.getElementById('btn-left');
      this._btnRight = document.getElementById('btn-right');
      this._btnJump = document.getElementById('btn-jump');
      this._btnSlash = document.getElementById('btn-slash');
      this._btnDash = document.getElementById('btn-dash');
      this._btnInvis = document.getElementById('btn-invis');
      this._btnInteract = document.getElementById('btn-interact');
      this._movePad = document.getElementById('move-pad');

      this._bindKeyboard();
      this._bindMoveArrows();
      this._bindActionButtons();
    }

    clearAll() {
      this._keys = {};
      this._touchDir = 0;
      this._movePointerId = null;
      this._updateMoveX();
      this.attackHeld = false;
      this.endFrame();
      const btns = [this._btnJump, this._btnSlash, this._btnDash, this._btnInvis, this._btnInteract];
      for (let i = 0; i < btns.length; i++) {
        if (btns[i]) btns[i].classList.remove('pressed');
      }
    }

    setInteractVisible() {
      // #btn-interact is permanently visible as Nero's Lightning Petrify / Freeze skill!
      if (!this._btnInteract) return;
      this._btnInteract.classList.remove('hidden');
    }

    _updateMoveX() {
      let keyDir = 0;
      if (this._keys.ArrowLeft || this._keys.KeyA) keyDir -= 1;
      if (this._keys.ArrowRight || this._keys.KeyD) keyDir += 1;

      this.moveX = this._touchDir !== 0 ? this._touchDir : keyDir;
      this.moveY = (this._keys.ArrowDown || this._keys.KeyS) ? 1 : 0;

      if (this._btnLeft) this._btnLeft.classList.toggle('pressed', this.moveX < -0.1);
      if (this._btnRight) this._btnRight.classList.toggle('pressed', this.moveX > 0.1);
    }

    _bindKeyboard() {
      window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        this._keys[e.code] = true;

        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          this.jumpPressed = true;
        }
        if (e.code === 'KeyJ' || e.code === 'KeyZ') {
          this.attackPressed = true;
          this.attackHeld = true;
        }
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK' || e.code === 'KeyX') {
          this.dashPressed = true;
        }
        if (e.code === 'KeyC' || e.code === 'KeyQ' || e.code === 'KeyV') {
          this.invisPressed = true;
        }
        if (e.code === 'KeyE' || e.code === 'KeyF') {
          this.interactPressed = true;
        }

        this._updateMoveX();
      });

      window.addEventListener('keyup', (e) => {
        this._keys[e.code] = false;
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          this.jumpReleased = true;
        }
        if (e.code === 'KeyJ' || e.code === 'KeyZ') {
          this.attackHeld = false;
        }
        this._updateMoveX();
      });

      window.addEventListener('blur', () => this.clearAll());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.clearAll();
      });
    }

    _resolveArrowDir(clientX) {
      if (!this._btnLeft || !this._btnRight) return 0;
      const leftRect = this._btnLeft.getBoundingClientRect();
      const rightRect = this._btnRight.getBoundingClientRect();
      const midX = (leftRect.right + rightRect.left) * 0.5;
      return clientX < midX ? -1 : 1;
    }

    _bindMoveArrows() {
      if (!this._movePad) return;

      this._movePad.addEventListener('contextmenu', (e) => e.preventDefault());

      this._movePad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this._movePointerId !== null && this._movePointerId !== e.pointerId) return;
        this._movePointerId = e.pointerId;
        try {
          this._movePad.setPointerCapture(e.pointerId);
        } catch (_) {}
        this._touchDir = this._resolveArrowDir(e.clientX);
        this._updateMoveX();
      });

      this._movePad.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this._movePointerId) return;
        e.preventDefault();
        this._touchDir = this._resolveArrowDir(e.clientX);
        this._updateMoveX();
      });

      const releaseMove = (e) => {
        if (e.pointerId !== this._movePointerId) return;
        this._movePointerId = null;
        this._touchDir = 0;
        this._updateMoveX();
      };

      this._movePad.addEventListener('pointerup', releaseMove);
      this._movePad.addEventListener('pointercancel', releaseMove);
      this._movePad.addEventListener('lostpointercapture', releaseMove);
    }

    _bindPressButton(btn, onDown, onUp) {
      if (!btn) return;
      let activeId = null;

      btn.addEventListener('contextmenu', (e) => e.preventDefault());

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (activeId !== null) return;
        activeId = e.pointerId;
        btn.classList.add('pressed');
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (_) {}
        if (onDown) onDown();
      });

      const release = (e) => {
        if (e.pointerId !== activeId) return;
        activeId = null;
        btn.classList.remove('pressed');
        if (onUp) onUp();
      };

      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    }

    _bindActionButtons() {
      this._bindPressButton(
        this._btnJump,
        () => { this.jumpPressed = true; },
        () => { this.jumpReleased = true; }
      );
      this._bindPressButton(
        this._btnSlash,
        () => { this.attackPressed = true; this.attackHeld = true; },
        () => { this.attackHeld = false; }
      );
      this._bindPressButton(this._btnDash, () => { this.dashPressed = true; });
      this._bindPressButton(this._btnInvis, () => { this.invisPressed = true; });
      this._bindPressButton(this._btnInteract, () => { this.interactPressed = true; });
    }

    endFrame() {
      this.jumpPressed = false;
      this.jumpReleased = false;
      this.attackPressed = false;
      this.dashPressed = false;
      this.invisPressed = false;
      this.interactPressed = false;
    }
  }

  ECHO.Input = Input;
})(window.ECHO);
