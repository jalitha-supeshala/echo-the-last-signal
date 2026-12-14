window.ECHO = window.ECHO || {};

(function (ECHO) {
  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function easeInOutCubic(t) {
    t = clamp01(t);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutCubic(t) {
    t = clamp01(t);
    return 1 - Math.pow(1 - t, 3);
  }

  function smoothAlpha(t, inStart, inEnd, outStart, outEnd) {
    if (t < inStart || t > outEnd) return 0;
    if (t < inEnd) return clamp01((t - inStart) / Math.max(0.01, inEnd - inStart));
    if (t > outStart) return clamp01(1 - (t - outStart) / Math.max(0.01, outEnd - outStart));
    return 1;
  }

  class CinematicManager {
    constructor() {
      this.active = false;
      this.type = null;
      this.t = 0;
      this.duration = 22.0;
      this.watched = {};

      this.echoTriggered = false;
      this.letterboxHeight = 0;
      this.fadeBlack = 0;
      this.onOpeningComplete = null;

      this.objectiveText = '';
      this.objectiveIntroTimer = 0;
      this.banner = null;

      // V38 (Section 1 premium cinematic rebuild): Chapter 1 title
      // card state + the single cinematic bird. No silhouette, no
      // ghost, no humanoid — the bird is the only new figure.
      this.chapterCard = null;
      this._birdCrossed = false;
      this._cardMistPuff = null;
      this._titleDust = null; // V40: S1 title shatter dust (built lazily per opening)
      this._titleDustCy = 0;

      this._cachedMistCanvas = this._createMistBackdrop(520, 96);
      this._skipBtn = document.getElementById('btn-skip');
      this._objBanner = document.getElementById('objective-banner');
      this._objText = document.getElementById('objective-text');
    }

    _createMistBackdrop(w, h) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const gctx = c.getContext('2d');
      const grad = gctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'rgba(2, 6, 18, 0)');
      grad.addColorStop(0.22, 'rgba(4, 10, 26, 0.72)');
      grad.addColorStop(0.78, 'rgba(4, 10, 26, 0.72)');
      grad.addColorStop(1, 'rgba(2, 6, 18, 0)');
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, w, h);
      // Feather the hard top/bottom edges too (they read as a dark rectangle
      // on dark backgrounds). Same colour/alpha in the middle, transparent
      // at the outer ~12px — visual intent unchanged.
      gctx.globalCompositeOperation = 'destination-in';
      const vgrad = gctx.createLinearGradient(0, 0, 0, h);
      vgrad.addColorStop(0, 'rgba(0,0,0,0)');
      vgrad.addColorStop(12 / h, 'rgba(0,0,0,1)');
      vgrad.addColorStop(1 - 12 / h, 'rgba(0,0,0,1)');
      vgrad.addColorStop(1, 'rgba(0,0,0,0)');
      gctx.fillStyle = vgrad;
      gctx.fillRect(0, 0, w, h);
      gctx.globalCompositeOperation = 'source-over';
      return c;
    }

    _syncDomState() {
      document.body.classList.toggle('in-cinematic', this.active);

      if (this._skipBtn) {
        const showSkip = this.active && this.t >= (this.duration * 0.50) && this.letterboxHeight > 18;
        this._skipBtn.classList.toggle('hidden', !showSkip);
      }

      if (this._objBanner && this._objText) {
        const showObj = !this.active && !!this.objectiveText;
        this._objBanner.classList.toggle('hidden', !showObj);
        if (showObj) {
          this._objText.textContent = this.objectiveText;
          this._objBanner.classList.toggle('intro-glow', this.objectiveIntroTimer > 0);
        }
      }
    }

    startOpening(level, player, camera, viewWidth, viewHeight, onComplete = null) {
      this.onOpeningComplete = typeof onComplete === 'function' ? onComplete : null;
      if (this.watched.opening) {
        this.active = false;
        this.setObjective('FOLLOW THE FAINT BLUE SIGNAL');
        this._syncDomState();
        return;
      }

      this.active = true;
      this.type = 'opening';
      this.t = 0;
      this.duration = 17.0; // V38: 14.2s -> 17.0s (phases rescaled, no static padding)
      this.echoTriggered = false;
      this._birdCrossed = false; // V38: reset the single-bird moon crossing
      this._titleDust = null; // V40: fresh title shatter dust per opening
      this.chapterCard = null; // V38: a fresh opening gets a fresh card
      this.letterboxHeight = 48;
      this.fadeBlack = 1.0;

      player.setCinematicMode(true, { moveX: 0, facing: 1, signalBoost: 0 });

      const openingSpan = level.openingEndX || 1920;
      const startCamX = Math.max(0, openingSpan - viewWidth);
      camera.x = startCamX;
      camera.y = Math.max(0, level.worldHeight - viewHeight);
      this._syncDomState();
    }

    skip(player, camera, level, viewWidth, viewHeight) {
      if (!this.active) return;
      this._finishOpening(player, camera, level, viewWidth, viewHeight, true);
    }

    _finishOpening(player, camera, level, viewWidth, viewHeight, snapCamera) {
      this.active = false;
      this.watched.opening = true;
      this.fadeBlack = 0;
      if (snapCamera && camera) {
        camera.snapTo(player, level.worldWidth, level.worldHeight);
      }
      const cb = this.onOpeningComplete;
      this.onOpeningComplete = null;
      let handedOffToStory = false;
      if (cb) {
        handedOffToStory = !!cb(!!snapCamera);
      }
      if (handedOffToStory) {
        // Keep cinema mode seamlessly active while StorySystem takes over with Nyra's entrance!
        this.letterboxHeight = 0;
        if (this._skipBtn) this._skipBtn.classList.add('hidden');
        return;
      }
      this.letterboxHeight = 0;
      player.setCinematicMode(false);
      this.setObjective('FOLLOW THE FAINT BLUE SIGNAL');
      this._syncDomState();
    }

    setObjective(text) {
      this.objectiveText = text;
      this.objectiveIntroTimer = 4.5;
      this._syncDomState();
    }

    // Build Slow-Motion Letter-by-Letter Dust & Cloud-Dissolve Banner once on creation!
    // V40: geometry is parameterised (geom) so the S1 opening title
    // can bake its own dust from the SAME sampler — same words, same
    // fonts, same grain flight. No geom = the original S2 banner
    // geometry (520x92), so every existing showBanner call is
    // byte-for-byte identical in behaviour.
    _buildLetterDustBanner(title, subtitle, geom = {}) {
      const w = geom.w || 520;
      const h = geom.h || 92;
      const subFont = geom.subFont || '700 10.5px sans-serif';
      const titleFont = geom.titleFont || '700 22px Georgia, serif';
      const subY = geom.subY != null ? geom.subY : 22;
      const titleY = geom.titleY != null ? geom.titleY : 54;
      const lineY = geom.lineY != null ? geom.lineY : 76;
      const lineHalfW = geom.lineHalfW || 125;
      const lineH = geom.lineH || 1.8;
      const subSplitY = geom.subSplitY != null ? geom.subSplitY : 34;
      const lineSplitY = geom.lineSplitY != null ? geom.lineSplitY : 72;
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d');

      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      if (subtitle) {
        octx.fillStyle = '#7dd3fc';
        octx.font = subFont;
        octx.fillText(subtitle, w * 0.5, subY);
      }
      octx.fillStyle = '#f8fafc';
      octx.font = titleFont;
      octx.fillText(title, w * 0.5, titleY);
      octx.fillStyle = '#38bdf8';
      octx.fillRect(w * 0.5 - lineHalfW, lineY, lineHalfW * 2, lineH);

      // Measure actual text X span so letter-by-letter wave starts cleanly at letter 1 and ends at last letter!
      octx.font = titleFont;
      const titleW = Math.max(120, Math.min(w - 20, octx.measureText(title).width));
      const leftEdge = (w - titleW) * 0.5;
      const rightEdge = leftEdge + titleW;

      const grains = [];
      try {
        const imgData = octx.getImageData(0, 0, w, h).data;
        const step = 3;
        for (let y = 0; y < h; y += step) {
          for (let x = 0; x < w; x += step) {
            const idx = (y * w + x) * 4;
            if (imgData[idx + 3] > 90) {
              const normX = clamp01((x - leftEdge) / Math.max(1, rightEdge - leftEdge));
              const isSub = y < subSplitY;
              const isLine = y >= lineSplitY;
              const tx = x - w * 0.5;
              const ty = y - h * 0.5;
              // Swirling cloud drift angle for silky cloud-crumble exit
              const swirlAng = -0.35 + (Math.random() - 0.5) * 1.15;
              const swirlSpd = 68 + Math.random() * 140;
              grains.push({
                tx,
                ty,
                normX,
                sx: tx - (28 + Math.random() * 58),
                sy: ty + (Math.random() - 0.5) * 44,
                dx: Math.cos(swirlAng) * swirlSpd,
                dy: Math.sin(swirlAng) * swirlSpd - 18,
                wobble: Math.random() * Math.PI * 2,
                size: isLine ? 1.5 : (1.35 + Math.random() * 1.45),
                color: isLine ? '#38bdf8' : (isSub ? '#7dd3fc' : (Math.random() < 0.35 ? '#bae6fd' : '#f8fafc'))
              });
            }
          }
        }
      } catch (_) {}

      let sampled = grains;
      if (grains.length > 380) {
        sampled = [];
        const stride = grains.length / 380;
        for (let i = 0; i < 380; i++) sampled.push(grains[Math.floor(i * stride)]);
      }

      return { off, w, h, leftEdge, rightEdge, grains: sampled };
    }

    // V40: shared shatter renderer — the S2 banner exit AND the S1
    // opening-title exit both break letters into small drifting dust
    // pieces with this exact flight math (one implementation, two
    // callers). exitP: 0 -> 1 across the exit window. spanFrac: the
    // fraction of the window each grain's flight spans (0.66 = S2
    // banner as before; 0.52 = S1 title, so every title grain has
    // fully faded by the end of the exit).
    _drawShatterGrains(ctx, grains, cx, cy, exitP, spanFrac) {
      if (!grains || grains.length === 0 || exitP <= 0) return;
      const span = spanFrac || 0.66;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < grains.length; i++) {
        const g = grains[i];
        const startAt = g.normX * 0.48;
        const localP = clamp01((exitP - startAt) / span);
        if (localP <= 0 || localP >= 1) continue;
        const e = localP * localP;
        const curl = Math.sin(localP * 6.5 + g.wobble) * (10 * localP);
        const px = cx + g.tx + g.dx * e;
        const py = cy + g.ty + g.dy * e + curl;
        const a = localP < 0.16 ? (localP / 0.16) : Math.pow(1 - (localP - 0.16) / 0.84, 1.3);
        if (a <= 0.02) continue;
        ctx.globalAlpha = a * 0.92;
        ctx.fillStyle = g.color;
        const sz = g.size * (1 + localP * 0.45);
        ctx.fillRect(px, py, sz, sz);
      }
      ctx.restore();
    }

    // V40: dust for the S1 opening title, baked once per opening from
    // the SAME sampler as the S2 banner — same words, same fonts, same
    // layout as the solid title on screen, so the pieces break off
    // exactly where the letters are. Geometry is derived from the
    // real on-screen title positions (subtitle baseline 0.43H, title
    // baseline 0.515H, divider 0.548H), so it stays aligned at any
    // viewport height. Built lazily on the first frame; null on
    // failure (the title then falls back to a plain fade).
    _getTitleDust(viewWidth, viewHeight) {
      if (this._titleDust) return this._titleDust;
      try {
        const blockTop = viewHeight * 0.43 - 14;
        const blockBottom = viewHeight * 0.548 + 10;
        const h = Math.max(90, Math.round(blockBottom - blockTop));
        const geom = {
          w: 560, h,
          subFont: '600 11px sans-serif',
          titleFont: '700 26px Georgia, serif',
          subY: 11,
          titleY: Math.round(viewHeight * 0.085 + 7),
          lineY: Math.round(viewHeight * 0.118 + 14.7),
          lineHalfW: 84, lineH: 1.4,
          subSplitY: Math.round((11 + viewHeight * 0.085 + 7) / 2),
          lineSplitY: Math.round((viewHeight * 0.085 + 7 + viewHeight * 0.118 + 14.7) / 2)
        };
        this._titleDust = this._buildLetterDustBanner('THE SILENT ARRIVAL', 'WORLD 01 • SILENT CITY', geom);
        this._titleDustCy = blockTop + h / 2;
      } catch (_) {
        this._titleDust = null;
      }
      return this._titleDust;
    }

    showBanner(title, subtitle, duration = 4.6) {
      const dust = this._buildLetterDustBanner(title || '', subtitle || '');
      this.banner = {
        title: title || '',
        subtitle: subtitle || '',
        t: 0,
        duration: Math.max(3.6, duration),
        off: dust.off,
        w: dust.w,
        h: dust.h,
        leftEdge: dust.leftEdge,
        rightEdge: dust.rightEdge,
        grains: dust.grains
      };
    }

    // V38: Chapter 1 title card. Shown AFTER the opening cinematic
    // ends and BEFORE Nyra's intro, while the game keeps running:
    // the caller (main.js) returns false from the onOpeningComplete
    // callback, so _finishOpening releases the player from cinematic
    // mode first. The card is a pure canvas overlay — it never
    // pauses the loop, never disables input, never mutes audio.
    // onDone fires exactly once, when the card has fully faded out.
    showChapterCard(audio, onDone) {
      if (this.chapterCard) return;
      this.chapterCard = {
        t: 0,
        duration: 4.5, // fade in ~1s, hold ~2.5s, fade out ~1s
        onDone: typeof onDone === 'function' ? onDone : null,
        chimePlayed: false
      };
      // ONE soft Echo Chime, exactly when the card appears. The
      // synth cue (not the nyra_chime mp3) — soft by design.
      if (audio && typeof audio.playSynthCue === 'function') {
        try {
          audio.playSynthCue('echo_chime');
          this.chapterCard.chimePlayed = true;
        } catch (_) {}
      }
      if (!this._cardMistPuff) this._cardMistPuff = this._createCardMistPuff();
    }

    // V38: soft card-local mist puffs (cyan-white, very low alpha),
    // baked once and drifted behind the chapter card only. This is
    // NOT environmental mist — it is drawn only while the card is
    // visible and dies with it. Section 1 stays mist-free.
    _createCardMistPuff() {
      const w = 320, h = 140;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      const blob = (x, y, r, alpha) => {
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(165, 205, 255, ${alpha})`);
        grad.addColorStop(0.55, `rgba(147, 197, 253, ${alpha * 0.45})`);
        grad.addColorStop(1, 'rgba(147, 197, 253, 0)');
        g.fillStyle = grad;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      };
      blob(w * 0.30, h * 0.55, 95, 0.16);
      blob(w * 0.62, h * 0.42, 110, 0.13);
      blob(w * 0.85, h * 0.62, 80, 0.11);
      return c;
    }

    // V38: staging debug snapshot (used by the verify harness only).
    v38Debug() {
      const cardP = this.chapterCard ? (this.chapterCard.t / this.chapterCard.duration) : -1;
      return {
        active: this.active,
        type: this.type,
        t: +this.t.toFixed(2),
        duration: this.duration,
        cardActive: !!this.chapterCard,
        cardT: this.chapterCard ? +this.chapterCard.t.toFixed(2) : null,
        cardP: cardP >= 0 ? +cardP.toFixed(2) : null,
        // V39: opening-title linger/exit state (verification only).
        titleAlpha: (this.active && this.type === 'opening') ? +smoothAlpha(this.t, 0.96, 2.16, 8.60, 12.20).toFixed(2) : null,
        titleExitP: (this.active && this.type === 'opening' && this.t > 8.60) ? +clamp01((this.t - 8.60) / 3.60).toFixed(2) : 0,
        // V40: title shatter dust state (verification only).
        titleDustBuilt: !!this._titleDust,
        titleDustGrains: this._titleDust ? this._titleDust.grains.length : 0,
        chimePlayed: this.chapterCard ? !!this.chapterCard.chimePlayed : false,
        birdActive: !!(this.active && this.t >= 5.0 && this.t <= 12.0),
        birdP: (this.active && this.t >= 5.0 && this.t <= 12.0) ? +((this.t - 5.0) / 7.0).toFixed(2) : null,
        birdCrossed: this._birdCrossed
      };
    }

    update(dt, player, camera, level, particles, viewWidth, viewHeight) {
      if (this.objectiveIntroTimer > 0) {
        this.objectiveIntroTimer = Math.max(0, this.objectiveIntroTimer - dt);
        if (this.objectiveIntroTimer === 0 && this._objBanner) {
          this._objBanner.classList.remove('intro-glow');
        }
      }

      if (this.banner) {
        this.banner.t += dt;
        if (this.banner.t >= this.banner.duration) {
          this.banner = null;
        }
      }

      // V38: chapter card ticks on wall time while the game runs
      // underneath (the cinematic is already inactive by then).
      if (this.chapterCard) {
        const cc = this.chapterCard;
        cc.t += dt;
        if (cc.t >= cc.duration) {
          this.chapterCard = null;
          if (cc.onDone) { try { cc.onDone(); } catch (_) {} }
        }
      }

      if (!this.active || this.type !== 'opening') return;

      this.t += dt;
      const openingSpan = level.openingEndX || 1920;
      const maxOpeningCamX = Math.max(0, openingSpan - viewWidth);
      const baseCamY = Math.max(0, level.worldHeight - viewHeight);

      const bellFocusX = Math.max(0, Math.min(maxOpeningCamX, (level.brokenBell ? level.brokenBell.x : 690) - viewWidth * 0.5));
      const playerFocusX = Math.max(0, Math.min(maxOpeningCamX, player.x + player.width / 2 - viewWidth * 0.38));

      // V38: 14.2s -> 17.0s. Same phase structure, boundaries
      // rescaled proportionally (x17/14.2) — longer, smoother pans,
      // no static padding added.
      this.fadeBlack = this.t < 2.4 ? 1 - easeInOutCubic(this.t / 2.4) : 0;

      if (this.t < 4.55) {
        const drift = easeInOutCubic(this.t / 4.55) * 34;
        camera.x = Math.max(0, maxOpeningCamX - drift);
        camera.y = baseCamY;
      } else if (this.t < 9.34) {
        const p = easeInOutCubic((this.t - 4.55) / 4.79);
        const startX = Math.max(0, maxOpeningCamX - 34);
        camera.x = startX + (bellFocusX - startX) * p;
        camera.y = baseCamY;
      } else if (this.t < 10.77) {
        camera.x = bellFocusX;
        camera.y = baseCamY;
      } else if (this.t < 15.08) {
        const p = easeInOutCubic((this.t - 10.77) / 4.31);
        camera.x = bellFocusX + (playerFocusX - bellFocusX) * p;
        camera.y = baseCamY;
      } else {
        camera.x += (playerFocusX - camera.x) * (1 - Math.exp(-6 * dt));
        camera.y += (baseCamY - camera.y) * (1 - Math.exp(-6 * dt));
      }

      if (this.t >= 13.65) {
        const pulse = Math.sin(clamp01((this.t - 13.65) / 3.35) * Math.PI);
        player.setCinematicMode(true, { moveX: 0, facing: 1, signalBoost: Math.max(0.35, pulse * 1.15) });

        if (!this.echoTriggered) {
          this.echoTriggered = true;
          const cx = player.x + player.width / 2;
          const by = player.y + player.height;
          player.echoRings.push({ x: cx, y: by, r: 8, alpha: 0.92, rgb: '56, 189, 248' });
          if (particles) {
            particles.emit(cx + 12, by - 26, 16, {
              type: 'spark',
              color: '#7dd3fc',
              minSpeed: 18,
              maxSpeed: 76,
              minSize: 1.2,
              maxSize: 2.3,
              life: 0.90,
              gravity: -32,
              angle: -Math.PI / 2,
              spread: 1.6
            });
          }
        }
      }

      if (!this.onOpeningComplete && this.t >= 14.6) {
        const retract = easeInOutCubic((this.t - 14.6) / 2.4);
        this.letterboxHeight = 48 * (1 - retract);
      } else {
        this.letterboxHeight = 48;
      }

      this._syncDomState();

      if (this.t >= this.duration) {
        this._finishOpening(player, camera, level, viewWidth, viewHeight, false);
      }
    }

    renderOverlay(ctx, viewWidth, viewHeight, parallax = null) {
      if (this.active) {
        const barH = Math.ceil(this.letterboxHeight);
        if (barH > 0) {
          ctx.fillStyle = '#02040a';
          ctx.fillRect(0, 0, viewWidth, barH);
          ctx.fillRect(0, viewHeight - barH, viewWidth, barH);
        }

        // V38: title window rescaled with the 17s timeline (was
        // 0.8/1.8/3.6/4.9) — slower fade-in, same structure.
        // V39 (Jalitha): the title LINGERS in a slow-motion feel —
        // it holds until ~8.6s.
        // V40 (Jalitha): the exit is now a SHATTER — the title
        // breaks into small pieces and drifts away, the same
        // letter-dust cloud-crumble as the Section 2
        // 'THE FALLEN STREETS' banner exit (same grain sampler +
        // same flight math via _drawShatterGrains). Hold until
        // ~8.6s unchanged; only the exit changes (was: rise +
        // grow + glow fade). The 17s cinematic is unchanged.
        const TITLE_OUT_START = 8.60, TITLE_OUT_END = 12.20;
        const titleAlpha = smoothAlpha(this.t, 0.96, 2.16, TITLE_OUT_START, TITLE_OUT_END);
        if (titleAlpha > 0.01) {
          const exitP = this.t > TITLE_OUT_START ? clamp01((this.t - TITLE_OUT_START) / (TITLE_OUT_END - TITLE_OUT_START)) : 0;
          const dust = this._getTitleDust(viewWidth, viewHeight);
          const cx = viewWidth / 2;
          const cy = dust ? this._titleDustCy : viewHeight * 0.489;
          ctx.save();
          ctx.textAlign = 'center';

          // Soft mist behind the block, fading with the title.
          if (this._cachedMistCanvas) {
            ctx.globalAlpha = titleAlpha;
            ctx.drawImage(this._cachedMistCanvas, viewWidth * 0.5 - 220, viewHeight * 0.36, 440, 96);
          }

          if (dust) {
            // Solid text: progressive left-to-right cloud-shatter
            // clip + fade, exactly like the S2 banner exit.
            const span = (dust.rightEdge - dust.leftEdge + 36);
            const dissolveFrac = clamp01(exitP / 0.58);
            const clipStart = dust.leftEdge + span * dissolveFrac;
            const clipAlpha = clamp01(1 - exitP / 0.72);
            const originX = cx - dust.w * 0.5;
            ctx.save();
            ctx.beginPath();
            ctx.rect(originX + clipStart, cy - dust.h * 0.5 - 4, Math.max(0, dust.w - clipStart), dust.h + 8);
            ctx.clip();
            ctx.globalAlpha = titleAlpha * clipAlpha;
            // Subtitle.
            ctx.shadowColor = 'rgba(125, 211, 252, 0.75)';
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#7dd3fc';
            ctx.font = '600 11px sans-serif';
            ctx.fillText('WORLD 01  •  SILENT CITY', cx, viewHeight * 0.43);
            ctx.shadowBlur = 0;
            // Main title.
            ctx.shadowColor = 'rgba(147, 197, 253, 0.85)';
            ctx.shadowBlur = 4;
            ctx.fillStyle = '#f8fafc';
            ctx.font = '700 26px serif';
            ctx.fillText('THE SILENT ARRIVAL', cx, viewHeight * 0.515);
            ctx.shadowBlur = 0;
            // Divider.
            ctx.fillStyle = 'rgba(125, 211, 252, 0.65)';
            ctx.fillRect(cx - 84, viewHeight * 0.548, 168, 1.4);
            ctx.restore();
            // Flying dust pieces breaking off the letters.
            this._drawShatterGrains(ctx, dust.grains, cx, cy, exitP, 0.52);
          } else {
            // Fallback (dust bake failed): plain fade, no shatter.
            ctx.globalAlpha = titleAlpha;
            ctx.shadowColor = 'rgba(125, 211, 252, 0.75)';
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#7dd3fc';
            ctx.font = '600 11px sans-serif';
            ctx.fillText('WORLD 01  •  SILENT CITY', cx, viewHeight * 0.43);
            ctx.shadowBlur = 0;
            ctx.shadowColor = 'rgba(147, 197, 253, 0.85)';
            ctx.shadowBlur = 4;
            ctx.fillStyle = '#f8fafc';
            ctx.font = '700 26px serif';
            ctx.fillText('THE SILENT ARRIVAL', cx, viewHeight * 0.515);
            ctx.shadowBlur = 0;
            ctx.fillStyle = 'rgba(125, 211, 252, 0.65)';
            ctx.fillRect(cx - 84, viewHeight * 0.548, 168, 1.4);
          }
          ctx.restore();
        }

        // V38: EXACTLY ONE distant bird crossing the moon, once per
        // opening (t 5.0-12.0s). Small dark silhouette, slow
        // wingbeat, fading in/out at the ends, tracking the real
        // moon disc. No silhouette, no ghost, no humanoid.
        this._renderCineBird(ctx, viewWidth, viewHeight, parallax);

        if (this.fadeBlack > 0.01) {
          ctx.fillStyle = `rgba(2, 4, 10, ${this.fadeBlack})`;
          ctx.fillRect(0, 0, viewWidth, viewHeight);
        }
        return;
      }

      // V38: Chapter 1 title card (the game keeps running underneath).
      if (this.chapterCard) this._renderChapterCard(ctx, viewWidth, viewHeight);

      // === SLOW-MOTION LETTER-BY-LETTER DUST BUILD -> CLOUD-CRUMBLE DISSOLVE BANNER ===
      if (this.banner) {
        const b = this.banner;
        const cx = viewWidth * 0.5;
        const cy = viewHeight * 0.27;
        const waveInDur = 1.45; // Slow, dramatic letter-1 -> last-letter dust build!
        const outStart = Math.max(waveInDur + 0.85, b.duration - 1.35);
        const outDur = Math.max(0.4, b.duration - outStart);

        ctx.save();

        // Soft cached dark mist behind banner
        const bgAlpha = smoothAlpha(b.t, 0.08, 0.65, outStart + 0.15, b.duration - 0.15);
        if (bgAlpha > 0.01 && this._cachedMistCanvas) {
          ctx.globalAlpha = bgAlpha * 0.85;
          ctx.drawImage(this._cachedMistCanvas, cx - b.w * 0.5, cy - b.h * 0.5, b.w, b.h);
        }

        // Progressive Left-to-Right Letter Reveal (on Entry) & Progressive Cloud Shatter Clip (on Exit)!
        if (b.off) {
          const leftOrigin = cx - b.w * 0.5;
          let clipStart = 0;
          let clipEnd = b.w;

          if (b.t < waveInDur + 0.25) {
            const revealFrac = easeOutCubic(clamp01((b.t - 0.18) / (waveInDur * 0.92)));
            clipEnd = b.leftEdge + (b.rightEdge - b.leftEdge + 36) * revealFrac;
          } else if (b.t >= outStart) {
            const dissolveFrac = clamp01((b.t - outStart) / (outDur * 0.58));
            clipStart = b.leftEdge + (b.rightEdge - b.leftEdge + 36) * dissolveFrac;
          }

          if (clipEnd > clipStart + 1) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(leftOrigin + clipStart, cy - b.h * 0.5 - 4, clipEnd - clipStart, b.h + 8);
            ctx.clip();
            ctx.globalAlpha = b.t >= outStart
              ? clamp01(1 - (b.t - outStart) / (outDur * 0.72))
              : clamp01(b.t / 0.35);
            ctx.drawImage(b.off, leftOrigin, cy - b.h * 0.5);
            ctx.restore();
          }
        }

        // Shimmering Dust Grains ("kudu kudu") building each letter in slow-motion & swirling away like a dissolving cloud!
        const grains = b.grains;
        if (grains && grains.length > 0) {
          ctx.globalCompositeOperation = 'lighter';
          if (b.t < waveInDur + 0.35) {
            // ENTRY: Letter-by-letter slow-motion dust swirl coalescing into letters
            for (let i = 0; i < grains.length; i++) {
              const g = grains[i];
              const startAt = g.normX * (waveInDur * 0.72);
              const localP = clamp01((b.t - startAt) / 0.55);
              if (localP <= 0 || localP >= 1) continue;
              const e = easeOutCubic(localP);
              const px = cx + g.sx + (g.tx - g.sx) * e;
              const py = cy + g.sy + (g.ty - g.sy) * e + Math.sin(localP * Math.PI + g.wobble) * -6;
              const a = localP < 0.60 ? (localP / 0.60) : (1 - (localP - 0.60) / 0.40);
              if (a <= 0.02) continue;
              ctx.globalAlpha = a * 0.94;
              ctx.fillStyle = g.color;
              ctx.fillRect(px, py, g.size, g.size);
            }
          } else if (b.t >= outStart - 0.08) {
            // EXIT: Letters crumble like a moonlit cloud into drifting wind-swept dust!
            // (Shared _drawShatterGrains — same flight math as before.)
            this._drawShatterGrains(ctx, grains, cx, cy, clamp01((b.t - outStart) / Math.max(0.01, outDur)), 0.66);
          } else {
            // HOLD: Subtle floating stardust motes around crisp letters
            for (let i = 0; i < grains.length; i += 15) {
              const g = grains[i];
              const tw = (Math.sin(b.t * 5.8 + g.wobble) + 1) * 0.5;
              ctx.globalAlpha = tw * 0.48;
              ctx.fillStyle = '#bae6fd';
              ctx.fillRect(cx + g.tx + Math.sin(b.t * 2 + g.wobble) * 4, cy + g.ty - tw * 7, 1.7, 1.7);
            }
          }
        }

        ctx.restore();
      }
    }

    // V38: the single cinematic bird. Flies left -> right across the
    // whole sky over 7s, passing through the real moon disc (live
    // position from parallax._moonScreen, refreshed every frame).
    // Small and distant (~7px at 1080p), gentle arc + bob, slow
    // wingbeat, fades in/out at the ends. Cleaned up automatically:
    // it only renders while the opening is active in its window.
    _renderCineBird(ctx, viewWidth, viewHeight, parallax) {
      if (!this.active || this.type !== 'opening') return;
      const BIRD_START = 5.0, BIRD_END = 12.0;
      if (this.t < BIRD_START || this.t > BIRD_END) return;
      const p = (this.t - BIRD_START) / (BIRD_END - BIRD_START);
      const moon = (parallax && parallax._moonScreen) || null;
      const moonX = moon ? moon.x : viewWidth * 0.66;
      const moonY = moon ? moon.y : viewHeight * 0.20;
      const moonR = moon ? moon.r : viewHeight * 0.145;
      const bx = -60 + p * (viewWidth + 120);
      const by = moonY + Math.sin(p * Math.PI) * -moonR * 0.18 + Math.sin(this.t * 2.1) * 3;
      // Fade in over the first 12% of the flight, out over the last 12%.
      const a = p < 0.12 ? p / 0.12 : (p > 0.88 ? Math.max(0, (1 - p) / 0.12) : 1);
      if (a <= 0.02) return;
      // Track the real moon-disc crossing (verification + debug).
      if (bx >= moonX - moonR * 0.4 && bx <= moonX + moonR * 0.4) this._birdCrossed = true;
      const w = Math.max(5, viewHeight * 0.0065);
      const wingY = Math.sin(this.t * 7.5) * w * 0.95;
      ctx.save();
      ctx.globalAlpha = a * 0.88;
      ctx.strokeStyle = '#0b1732';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx - w, by - wingY * 0.65);
      ctx.quadraticCurveTo(bx - w * 0.45, by - wingY - w * 0.35, bx, by);
      ctx.quadraticCurveTo(bx + w * 0.45, by - wingY - w * 0.35, bx + w, by - wingY * 0.65);
      ctx.stroke();
      ctx.restore();
    }

    // V38: premium Chapter 1 title card — English only, exact text.
    // Rendered over the RUNNING game (never a pause screen). The
    // mist behind it is card-local: drifting layers that exist only
    // while the card does, then vanish with it.
    _renderChapterCard(ctx, viewWidth, viewHeight) {
      const c = this.chapterCard;
      if (!c) return;
      const a = smoothAlpha(c.t, 0, 1.0, 3.5, 4.5);
      if (a <= 0.01) return;
      const cx = viewWidth * 0.5;
      const cy = viewHeight * 0.40;
      // Scale the composition with the viewport (phones -> smaller).
      const titlePx = Math.max(26, Math.min(46, viewHeight * 0.042));
      const subPx = Math.max(13, Math.min(18, viewHeight * 0.016));
      const u = titlePx / 42;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Localized drifting mist directly behind the composition.
      const drift = Math.sin(c.t * 0.45) * 12;
      if (this._cachedMistCanvas) {
        ctx.globalAlpha = a * 0.85;
        ctx.drawImage(this._cachedMistCanvas, cx - 260 + drift, cy - 52 * u, 520, 104 * u);
      }
      if (this._cardMistPuff) {
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = a * 0.9;
        ctx.drawImage(this._cardMistPuff, cx - 170 + drift * 0.6, cy - 74 * u, 340, 148 * u);
        ctx.globalAlpha = a * 0.55;
        ctx.drawImage(this._cardMistPuff, cx - 150 - drift * 0.8, cy - 66 * u, 300, 132 * u);
        ctx.globalCompositeOperation = 'source-over';
      }

      // Main title — large, golden, glowing.
      ctx.globalAlpha = a;
      const gold = ctx.createLinearGradient(0, cy - 52 * u, 0, cy - 8 * u);
      gold.addColorStop(0, '#fef3c7');
      gold.addColorStop(0.55, '#f5d67a');
      gold.addColorStop(1, '#d4a437');
      ctx.shadowColor = 'rgba(245, 214, 122, 0.55)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = gold;
      try { ctx.letterSpacing = '7px'; } catch (_) {}
      ctx.font = `700 ${titlePx}px Georgia, serif`;
      ctx.fillText('CHAPTER 1', cx, cy - 30 * u);
      ctx.shadowBlur = 0;

      // Subtitle — smaller, soft cyan illumination.
      ctx.shadowColor = 'rgba(125, 211, 252, 0.65)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#a5e3ff';
      try { ctx.letterSpacing = '5px'; } catch (_) {}
      ctx.font = `600 ${subPx}px Georgia, serif`;
      ctx.fillText('THE SILENT ARRIVAL', cx, cy + 8 * u);
      ctx.shadowBlur = 0;

      // Divider — thin glowing golden/cyan line.
      const div = ctx.createLinearGradient(cx - 110, 0, cx + 110, 0);
      div.addColorStop(0, 'rgba(212, 164, 55, 0)');
      div.addColorStop(0.5, 'rgba(245, 214, 122, 0.95)');
      div.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.shadowColor = 'rgba(125, 211, 252, 0.7)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = div;
      ctx.fillRect(cx - 110, cy + 30 * u, 220, 1.8);
      ctx.shadowBlur = 0;
      try { ctx.letterSpacing = '0px'; } catch (_) {}
      ctx.restore();
    }
  }

  ECHO.CinematicManager = CinematicManager;
})(window.ECHO);
