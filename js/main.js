(function (ECHO) {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });

  // Mobile-Optimized 5-Tier Graphics Presets (Sharp DPR + 3072px 4K Sky Bake + Procedural Texture Detail!)
  const GRAPHICS_PRESETS = {
    extremely_ultra: {
      label: 'EXTREMELY ULTRA',
      tier: 4,
      dprMax: 3.00,
      minDpr: 2.00,
      superSample: 1.15,
      smoothing: 'high',
      rays: true,
      rayCount: 3,
      bloom: true,
      lighting: true,
      waterfallStreaks: 1.38,
      waterfallMode: 'extreme',
      maxParticles: 240,
      maxBakeDim: 4096,
      texDim: 640,
      propScale: 1.0,
      cloudLayers: 3,
      swayBgTrees: true,
      swayProps: true,
      fgFoliage: true,
      screenGrading: 'full',
      starCount: 28,
      meteorCount: 2,
      lightning: true,
      leafCount: 60,
      leafGlow: true,
      fireflyStride: 1,
      dustCount: 18,
      rainCount: 44,
      fogCount: 4,
      moteCount: 48,
      chasmShimmer: true,
      fastDecor: false,
      lowRam: false,
      grassStride: 1,
      detailLevel: 3
    },
    ultra: {
      label: 'ULTRA',
      tier: 3,
      dprMax: 2.45,
      minDpr: 1.65,
      superSample: 1.05,
      smoothing: 'high',
      rays: true,
      rayCount: 2,
      bloom: true,
      lighting: true,
      waterfallStreaks: 1.08,
      waterfallMode: 'ultra',
      maxParticles: 190,
      maxBakeDim: 2688,
      texDim: 512,
      propScale: 1.0,
      cloudLayers: 3,
      swayBgTrees: true,
      swayProps: true,
      fgFoliage: true,
      screenGrading: 'full',
      starCount: 28,
      meteorCount: 2,
      lightning: true,
      leafCount: 48,
      leafGlow: true,
      fireflyStride: 1,
      dustCount: 18,
      rainCount: 30,
      fogCount: 4,
      moteCount: 48,
      chasmShimmer: true,
      fastDecor: false,
      lowRam: false,
      grassStride: 1,
      detailLevel: 2
    },
    high: {
      label: 'HIGH',
      tier: 2,
      dprMax: 2.00,
      minDpr: 1.35,
      superSample: 1.0,
      smoothing: 'medium',
      rays: true,
      rayCount: 1,
      bloom: false,
      lighting: true,
      waterfallStreaks: 0.82,
      waterfallMode: 'high',
      maxParticles: 155,
      maxBakeDim: 2160,
      texDim: 512,
      propScale: 1.0,
      cloudLayers: 2,
      swayBgTrees: true,
      swayProps: true,
      fgFoliage: true,
      screenGrading: 'full',
      starCount: 28,
      meteorCount: 2,
      lightning: true,
      leafCount: 36,
      leafGlow: true,
      fireflyStride: 1,
      dustCount: 11,
      rainCount: 16,
      fogCount: 3,
      moteCount: 30,
      chasmShimmer: true,
      fastDecor: false,
      lowRam: false,
      grassStride: 1,
      detailLevel: 1
    },
    medium: {
      label: 'MEDIUM',
      tier: 1,
      dprMax: 1.38,
      minDpr: 0.94,
      superSample: 1.0,
      smoothing: 'low',
      // BEAUTY (A full + B-lite): god-rays on for MEDIUM — one beam, the
      // same single moonbeam HIGH draws (rayCount 1). The beam is one
      // cached-stamp drawImage per frame; bloom stays OFF (too expensive).
      rays: true,
      rayCount: 1,
      bloom: false,
      lighting: true,
      waterfallStreaks: 0.58,
      waterfallMode: 'medium',
      maxParticles: 100,
      maxBakeDim: 1440,
      texDim: 384,
      propScale: 0.85,
      cloudLayers: 1,
      swayBgTrees: true,
      swayProps: true, // V18: sway is cheap math on ~26 props — on for EVERY preset at full quality
      fgFoliage: true,
      screenGrading: 'light',
      starCount: 18,
      meteorCount: 1,
      lightning: false,
      // BEAUTY (A full): more air on MEDIUM — fog 0->2 banks, leaves
      // 28->40 (array holds 60), all 14 fireflies (stride 2->1),
      // dust 8->14 (array holds 18), motes 16->30 (array holds 48).
      // Rain stays 0, maxParticles stays 100, dprMax stays 1.38.
      leafCount: 32,  // V14: next agreed FPS step (courtyard 21, Zone 2 43 — below the 55 threshold)
      leafGlow: false,
      fireflyStride: 1,
      dustCount: 14,
      rainCount: 0,
      fogCount: 2,  // V23: both textured fog banks (moon-blue + purple) on MEDIUM — 1 draw each, cheap; if FPS drops below 55 the first step back is fog 2->1 (agreed ladder)
      moteCount: 20,  // V14: next agreed FPS step (see leafCount)
      chasmShimmer: false,
      fastDecor: true,
      lowRam: false,
      grassStride: 2,
      detailLevel: 0
    },
    low: {
      label: 'LOW',
      tier: 0,
      dprMax: 0.96,
      minDpr: 0.72,
      superSample: 1.0,
      smoothing: 'low',
      rays: false,
      rayCount: 0,
      bloom: false,
      lighting: false,
      waterfallStreaks: 0.35,
      waterfallMode: 'low',
      maxParticles: 48,
      maxBakeDim: 960,
      texDim: 256,
      propScale: 0.65,
      cloudLayers: 1,
      swayBgTrees: true,
      swayProps: true, // V18: sway is cheap math on ~26 props — on for EVERY preset at full quality
      fgFoliage: false,
      screenGrading: false,
      starCount: 12,
      meteorCount: 0,
      lightning: false,
      leafCount: 14,
      leafGlow: false,
      fireflyStride: 4,
      dustCount: 0,
      rainCount: 0,
      fogCount: 1,  // V23: one textured fog bank on LOW too — a single 'screen' draw is cheap, and both fog textures must be visible somewhere on every tier
      moteCount: 0,
      chasmShimmer: false,
      fastDecor: true,
      lowRam: true,
      grassStride: 3,
      detailLevel: 0
    }
  };

  const savedData = ECHO.SaveSystem ? ECHO.SaveSystem.load() : {};
  const audio = ECHO.AudioManager ? new ECHO.AudioManager() : null;
  if (audio && savedData.audio) {
    audio.bgmVolume = savedData.audio.bgm ?? 0.7;
    // V32: music runs at 1.0 ALWAYS — there is no user-facing music
    // volume control, so the save's stored bgm (0.7, the old default)
    // is not a player choice; honouring it kept every track too
    // quiet on Jalitha's phone. bgmVolume above keeps the legacy
    // channel's stored value; the v31 music channel ignores it.
    audio.musicVolume = 0.92; // V35: small balance trim from the v31/v32 1.0 — still prominent/loud at game start, but leaves headroom so SFX (boss, Titan) are not buried under the music. (The AudioManager default is 0.92 too; this line is the one that actually runs at boot.)
    audio.sfxVolume = savedData.audio.sfx ?? 0.9;
    audio.setMuted(!!savedData.audio.muted);
  }
  const unlockAudioOnce = () => {
    if (audio) {
      audio.unlock(); audio.preloadSfx(); // V28: decode the 14 Nero/enemy SFX files once, on first tap/key
      // V31: Section 1 music starts LOUD/prominent on the first tap,
      // and the Section 1 ambient bed (wind + crickets) starts too.
      // Both defer if audio is not unlocked yet (handled in AudioManager).
      if (currentSection === 1) {
        audio.startMusic('music_section1');
        audio.startAmbience(1);
      }
    }
    // V33: remove with the SAME capture flag used to register (a
    // capture listener is only removed by a capture-flagged removal).
    window.removeEventListener('pointerdown', unlockAudioOnce, { capture: true });
    window.removeEventListener('keydown', unlockAudioOnce, { capture: true });
  };
  // V33 BOOT-SOUND ROOT CAUSE: this listener used to be registered in
  // the BUBBLE phase, but the very first things a player taps — SKIP on
  // the title screen, the dialogue box, the story-skip button, the FPS
  // pill — all call stopPropagation() on pointerdown, so the event
  // never bubbled up to window and audio NEVER unlocked: no sound at
  // all on entry, and a restart only "fixed" it when a later tap
  // happened to land on a control button (which do bubble). Capture
  // phase runs BEFORE the target's handler, so stopPropagation can no
  // longer block the unlock.
  window.addEventListener('pointerdown', unlockAudioOnce, { passive: true, capture: true });
  window.addEventListener('keydown', unlockAudioOnce, { passive: true, capture: true });
  // V33 safety net: on EVERY later gesture, retry unlock + resume the
  // music (cheap no-ops when already playing) — so even if the first
  // tap's play() was rejected or the tab was backgrounded, the next
  // tap brings the sound back. Never removes itself.
  const unlockAudioRetry = () => { if (audio) { audio.unlock(); audio.resumeMusic(); } };
  window.addEventListener('pointerdown', unlockAudioRetry, { passive: true, capture: true });
  window.addEventListener('keydown', unlockAudioRetry, { passive: true, capture: true });

  const isMobileLike = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  const devMemGb = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : null;
  const isLowRamDevice = (devMemGb !== null && devMemGb <= 2.5);
  const is4GbRamDevice = (devMemGb !== null && devMemGb > 2.5 && devMemGb <= 4.5);
  const defaultPreset = (savedData.graphicsPreset && GRAPHICS_PRESETS[savedData.graphicsPreset])
    ? savedData.graphicsPreset
    : (isLowRamDevice ? 'low' : (is4GbRamDevice ? 'medium' : (isMobileLike ? 'high' : 'ultra')));
  const defaultResMode = is4GbRamDevice ? '1080p' : 'auto';

  const VALID_RES_MODES = { auto: 1, '480p': 1, '540p': 1, '720p': 1, '1080p': 1, '2k': 1, '4k': 1 };
  const savedResMode = savedData.graphicsOptions && savedData.graphicsOptions.resolutionMode;
  const userGfxOpts = {
    resolutionMode: defaultResMode,
    resolutionScale: 1.0,
    bloomEnabled: null,
    envFxEnabled: true,
    adaptiveFps: true,
    showFps: true,
    darkShader: true,
    // V18: expensive-effect overrides (tri-state null = preset default).
    // Cheap effects (sway, grain, vignette, texture, gusts) are always on
    // at full quality on every preset and have NO menu toggle by design.
    raysEnabled: null, // God Rays override (menu: GOD RAYS)
    fogEnabled: null, // Fog override (menu: FOG)
    particlesLow: false, // Particle density (menu: PARTICLES FULL/LOW — halves leaves/motes/dust)
    ...(savedData.graphicsOptions || {})
  };
  if (!savedResMode || !VALID_RES_MODES[String(userGfxOpts.resolutionMode || '').toLowerCase()]) {
    userGfxOpts.resolutionMode = defaultResMode;
  }

  let adaptiveScale = 1.0;
  let adaptiveTier = 0; // 0 = full preset, 1 = disable rays/bloom, 2 = scale DPR down
  let lowFpsStreak = 0;
  let highFpsStreak = 0;
  let _cachedGfxCfg = null;
  let _cachedGfxKey = '';

  ECHO.Graphics = {
    preset: defaultPreset,
    presets: Object.keys(GRAPHICS_PRESETS),
    options: userGfxOpts,
    get adaptiveEnabled() {
      return this.options.adaptiveFps !== false;
    },
    get config() {
      const darkVal = this.options.darkShader !== false;
      const k = `${this.preset}:${adaptiveTier}:${this.options.bloomEnabled}:${this.options.envFxEnabled}:${darkVal}:${this.options.raysEnabled}:${this.options.fogEnabled}:${this.options.particlesLow}`;
      if (_cachedGfxCfg && _cachedGfxKey === k) return _cachedGfxCfg;
      const baseCfg = GRAPHICS_PRESETS[this.preset] || GRAPHICS_PRESETS.high;
      const bloomVal = this.options.bloomEnabled !== null ? !!this.options.bloomEnabled : !!baseCfg.bloom;
      const envFxVal = this.options.envFxEnabled !== false;
      // V18: explicit GOD RAYS override wins over the preset (and over the
      // bloom-forces-rays quirk); ENV FX off still kills rays (master switch).
      const effRays = envFxVal && (this.options.raysEnabled !== null && this.options.raysEnabled !== undefined
        ? !!this.options.raysEnabled
        : (this.options.bloomEnabled === true ? true : !!baseCfg.rays));
      // V18: FOG override — false = no fog banks at all; true = at least 1 bank even on LOW.
      const effFog = this.options.fogEnabled === false ? 0
        : (this.options.fogEnabled === true ? Math.max(1, baseCfg.fogCount) : baseCfg.fogCount);
      // V18: PARTICLES LOW halves the leaf / mote / dust counts (menu toggle).
      const pLow = this.options.particlesLow === true;
      const effLeaf = pLow ? Math.max(4, Math.round(baseCfg.leafCount / 2)) : baseCfg.leafCount;
      const effMote = pLow ? Math.round(baseCfg.moteCount / 2) : baseCfg.moteCount;
      const effDust = pLow ? Math.round(baseCfg.dustCount / 2) : baseCfg.dustCount;
      _cachedGfxKey = k;
      if (adaptiveTier <= 0) {
        _cachedGfxCfg = {
          ...baseCfg,
          bloom: bloomVal,
          rays: effRays,
          fogCount: effFog,
          leafCount: effLeaf,
          moteCount: effMote,
          dustCount: effDust,
          envFx: envFxVal,
          darkShader: darkVal
        };
      } else {
        _cachedGfxCfg = {
          ...baseCfg,
          rays: false,
          bloom: false,
          fogCount: effFog,
          leafCount: effLeaf,
          moteCount: effMote,
          dustCount: effDust,
          envFx: envFxVal,
          darkShader: darkVal,
          lighting: adaptiveTier < 2 ? baseCfg.lighting : false
        };
      }
      return _cachedGfxCfg;
    },
    setPreset(name) {
      if (!GRAPHICS_PRESETS[name]) return;
      this.preset = name;
      // Reset explicit bloom override back to preset default when switching quality tier
      this.options.bloomEnabled = null;
      // V18: same for the expensive-effect overrides (rays / fog / particles)
      this.options.raysEnabled = null;
      this.options.fogEnabled = null;
      this.options.particlesLow = false;
      adaptiveScale = 1.0;
      adaptiveTier = 0;
      lowFpsStreak = 0;
      highFpsStreak = 0;
      _cachedGfxCfg = null;
      if (ECHO.SaveSystem) {
        ECHO.SaveSystem.save({ graphicsPreset: name, graphicsOptions: this.options });
      }
      applyGraphicsSideEffects();
      if (typeof syncFpsPillVisibility === 'function') syncFpsPillVisibility();
      resizeCanvas();
      if (typeof loop !== 'undefined' && loop && loop.paused) render();
    },
    setOption(key, val) {
      this.options[key] = val;
      if (key === 'adaptiveFps' && !val) {
        adaptiveScale = 1.0;
        adaptiveTier = 0;
        lowFpsStreak = 0;
        highFpsStreak = 0;
      }
      _cachedGfxCfg = null;
      if (ECHO.SaveSystem) {
        ECHO.SaveSystem.save({ graphicsOptions: this.options });
      }
      applyGraphicsSideEffects();
      if (typeof syncFpsPillVisibility === 'function') syncFpsPillVisibility();
      resizeCanvas();
      if (typeof loop !== 'undefined' && loop && loop.paused) render();
    }
  };

  const VIRTUAL_HEIGHT = 450;
  let viewWidth = 800;
  let viewHeight = VIRTUAL_HEIGHT;
  let activeDpr = 1;
  let time = 0;
  // Wall-clock timestamp of the previous update() call. GameLoop clamps the
  // dt it passes in to 0.033s, so at low FPS every timer driven by that dt
  // (opening cinematic, Nyra intro) runs in slow motion — e.g. the 14.2s
  // cinematic took ~110s of wall time at 4 FPS in testing, which reads as
  // a freeze. wallDt below is the real elapsed time (capped at 0.1s) and is
  // used ONLY for cinematic/story timers, never for gameplay physics.
  let lastWallTs = 0;

  // 100% Real Rolling Frame-Time FPS Meter (30-frame circular buffer — reflects true live frame rate!)
  const FPS_BUF_LEN = 30;
  const fpsFrameBuf = new Float64Array(FPS_BUF_LEN);
  let fpsBufIdx = 0;
  let fpsBufCount = 0;
  let fpsBufSum = 0;
  let fpsPrevTs = performance.now();
  let fpsHudSyncTs = performance.now();
  let fpsAdaptTs = performance.now();
  let currentFps = 60;
  let currentFrameMs = 16.7;
  let deathVeilAlpha = 0;
  let isLoadingSection = false;

  const LOADING_TIPS = [
    'Follow the blue moonlight ruins. Watch for traps and hidden chambers.',
    'Reverse direction mid-air and jump to perform an acrobatic Backflip.',
    'Press Jump during an Echo Lightning Dash to Backflip high across deadly chasms.',
    'Smash wooden crates with your sword or dash to recover Echo Coins & Health.'
  ];

  function resetFpsClock() {
    fpsBufIdx = 0;
    fpsBufCount = 0;
    fpsBufSum = 0;
    const nowTs = performance.now();
    fpsPrevTs = nowTs;
    fpsHudSyncTs = nowTs;
    fpsAdaptTs = nowTs;
  }

  // === UNIFIED DETERMINISTIC ASSET MANIFESTS (100% Accurate Progress + Group Unloading!) ===
  const assets = new ECHO.AssetLoader();

  const BOOT_MANIFEST = [
    // Core Hero & Shared Props
    { key: 'sm_idle', src: 'assets/sprites/swordsman-idle.png?v=38', options: { group: 'core' } },
    { key: 'sm_run', src: 'assets/sprites/swordsman-run.png?v=50', options: { group: 'core' } },
    { key: 'sm_jump', src: 'assets/sprites/swordsman-jump.png?v=38', options: { group: 'core' } },
    { key: 'sm_attack', src: 'assets/sprites/swordsman-attack.png?v=38', options: { group: 'core' } },
    { key: 'sm_skill', src: 'assets/sprites/swordsman-skill.png?v=38', options: { group: 'core' } },
    { key: 'sm_hurt', src: 'assets/sprites/swordsman-hurt.png?v=38', options: { group: 'core' } },
    { key: 'sm_death', src: 'assets/sprites/swordsman-death.png?v=38', options: { group: 'core' } },
    { key: 'grass_tuft', src: 'assets/props/grass_tuft.png?v=38', options: { group: 'core', trim: true } },
    { key: 'ruined_archway', src: 'assets/props/ruined_archway.png?v=38', options: { group: 'core', trim: true, maxHeight: 560 } },
    // Nyra (The Winged Echo Guardian — 6-Layer 60 FPS Live2D Puppet!)
    { key: 'nyra_body', src: 'assets/sprites/nyra_body.png?v=53', options: { group: 'core', trim: false } },
    { key: 'nyra_wing_l', src: 'assets/sprites/nyra_wing_l.png?v=53', options: { group: 'core', trim: false } },
    { key: 'nyra_wing_r', src: 'assets/sprites/nyra_wing_r.png?v=53', options: { group: 'core', trim: false } },
    { key: 'nyra_skirt', src: 'assets/sprites/nyra_skirt.png?v=53', options: { group: 'core', trim: false } },
    { key: 'nyra_legs', src: 'assets/sprites/nyra_legs.png?v=53', options: { group: 'core', trim: false } },
    { key: 'nyra_arm_l', src: 'assets/sprites/nyra_arm_l.png?v=53', options: { group: 'core', trim: false } },
    // Section 01 Specific — 4K Living Moonlit Forest (Full Moon + Big Moving Clouds + Cathedral/Mountain/Trunk Depth + Unbroken Swaying Trees!)
    { key: 'bg_world1', src: 'assets/backgrounds/bg_world1.png?v=38', options: { group: 'section1', lowRamMaxW: 1280, opaque: true } },
    { key: 's1_bg_moon_clouds', src: 'assets/backgrounds/s1_bg_moon_clouds.png?v=38', options: { group: 'section1', lowRamMaxW: 1200 } },
    { key: 's1_clouds', src: 'assets/backgrounds/s1_clouds.png?v=38', options: { group: 'section1', lowRamMaxW: 1200 } },
    { key: 's1_trunk_occluder', src: 'assets/backgrounds/s1_trunk_occluder.png?v=38', options: { group: 'section1', trim: false } },
    { key: 's1_mountain_fg', src: 'assets/backgrounds/s1_mountain_fg.png?v=38', options: { group: 'section1', trim: false } },
    { key: 's1_cathedral_fg', src: 'assets/backgrounds/s1_cathedral_fg.png?v=38', options: { group: 'section1', trim: false } },
    { key: 's1_huge_tree_canopy', src: 'assets/backgrounds/s1_huge_tree_canopy.png?v=38', options: { group: 'section1', trim: false } },
    { key: 's1_bg_purple_left', src: 'assets/backgrounds/s1_bg_purple_left.png?v=38', options: { group: 'section1', trim: false } },
    { key: 's1_bg_purple_center', src: 'assets/backgrounds/s1_bg_purple_center.png?v=38', options: { group: 'section1', trim: false } },
    { key: 's1_bg_purple_right', src: 'assets/backgrounds/s1_bg_purple_right.png?v=38', options: { group: 'section1', trim: false } },
    { key: 's1_fg_flora', src: 'assets/backgrounds/s1_fg_flora.png?v=38', options: { group: 'section1', trim: false } },
    { key: 'ground_tile', src: 'assets/tiles/ground_tile.png?v=38', options: { group: 'section1', trim: true } },
    { key: 'ground_body', src: 'assets/tiles/ground_body.png?v=38', options: { group: 'section1' } },
    { key: 'tree_1', src: 'assets/props/tree_1.png?v=38', options: { group: 'section1', trim: true, maxHeight: 540 } },
    { key: 'broken_bell', src: 'assets/props/broken_bell.png', options: { group: 'section1', trim: true } },
    { key: 'stone_bridge_arch', src: 'assets/props/stone_bridge_arch.png?v=38', options: { group: 'section1', trim: true, maxHeight: 460 } },
    { key: 'gothic_lantern', src: 'assets/props/gothic_lantern.png', options: { group: 'section1', trim: true } },
    // V32: the two fog textures moved here from S2_MANIFEST — the
    // Section 1 mist veil bakes from s2_fog_moon, but S2_MANIFEST
    // only loads on entering Section 2, so in S1 assets.get() was
    // null and the S1 veil could NEVER draw (same class of bug as
    // the v32 canvas guard). They now load at boot; S2_MANIFEST
    // still lists them but loadImage dedupes by key+src, so no
    // double load. +2.8MB at boot, trimmed to ~512px canvases.
    { key: 's2_fog_moon', src: 'assets/backgrounds/s2_fog_moon.png?v=40', options: { group: 'section1', trim: true, maxHeight: 512, lowRamMaxW: 640, opaque: true } },
    { key: 's2_fog_purple', src: 'assets/backgrounds/s2_fog_purple.png?v=40', options: { group: 'section1', trim: true, maxHeight: 512, lowRamMaxW: 640, opaque: true } }
  ];

  const S2_MANIFEST = [
    { key: 's2_far_moon_cathedral', src: 'assets/backgrounds/s2_far_moon_cathedral.png?v=38', options: { group: 'section2', lowRamMaxW: 1280, opaque: true } },
    { key: 's2_moon_clouds', src: 'assets/backgrounds/s2_moon_clouds.png?v=38', options: { group: 'section2', lowRamMaxW: 1200 } },
    { key: 's2_cathedral_fg', src: 'assets/backgrounds/s2_cathedral_fg.png?v=38', options: { group: 'section2', trim: false } },
    { key: 's2_tree_left', src: 'assets/backgrounds/s2_tree_left.png?v=38', options: { group: 'section2', trim: false } },
    { key: 's2_tree_right', src: 'assets/backgrounds/s2_tree_right.png?v=38', options: { group: 'section2', trim: false } },
    // BEAUTY (C-lite): distant ruined tree silhouettes for Section 2 —
    // these files are already on disk (assets/backgrounds/) but were
    // never in any manifest, so they never drew. Loaded for S2 only.
    { key: 's1_bg_tree_1', src: 'assets/backgrounds/s1_bg_tree_1.png?v=38', options: { group: 'section2', trim: true, maxHeight: 540 } },
    { key: 's1_bg_tree_2', src: 'assets/backgrounds/s1_bg_tree_2.png?v=38', options: { group: 'section2', trim: true, maxHeight: 540 } },
    { key: 's1_bg_tree_3', src: 'assets/backgrounds/s1_bg_tree_3.png?v=38', options: { group: 'section2', trim: true, maxHeight: 540 } },
    // V11: ChatGPT-painted assets, wired in as live layers —
    // skyline silhouette (moon keyed out by colour + component),
    // Titan vista (moon cropped out), god-ray overlay (alpha from
    // brightness). New files only; nothing else changes.
    { key: 's2_skyline_ruins', src: 'assets/backgrounds/s2_skyline_ruins.png?v=38', options: { group: 'section2', trim: true, maxHeight: 540 } },
    // V23: the fall-leaves atlas. The moon-sky asset (s2_moonsky)
    // was removed in V25 — the original game's moon is back, so the
    // asset moon is gone for good. (V32: the two fog textures moved
    // to BOOT_MANIFEST so the Section 1 veil can bake at boot.)
    { key: 's2_leaves_atlas', src: 'assets/sprites/s2_leaves_atlas.png?v=40', options: { group: 'section2', trim: false } },
    // V25: ONE big fern tuft + ONE wide vine garland — single static images, white-keyed to transparent, code sway only, no sheet animation. (Replaces the v24 sheets s2_vines + s2_ferns.)
    // V26: all three plant images re-processed with colour-to-alpha (no white fringe) + a baked moonlight gradient; the hanging vines are new (4 vertical vines, one sheet).
    { key: 's2_fern_big', src: 'assets/sprites/s2_fern_big.png?v=43', options: { group: 'section2', trim: false } },
    { key: 's2_vine_garland', src: 'assets/sprites/s2_vine_garland.png?v=43', options: { group: 'section2', trim: false } },
    { key: 's2_vines_hanging', src: 'assets/sprites/s2_vines_hanging.png?v=43', options: { group: 'section2', trim: false } },
    { key: 's2_willow_pillar', src: 'assets/backgrounds/s2_willow_pillar.png?v=39', options: { group: 'section2', trim: true, maxHeight: 540 } },  // V15: ChatGPT pillar asset under the willow (ParallaxRenderer 4.5); replaces the v10 flat fills + v14 dressing
    { key: 's2_godrays', src: 'assets/backgrounds/s2_godrays.png?v=38', options: { group: 'section2', trim: true, maxHeight: 540 } },
    { key: 's2_waterfall_tex', src: 'assets/backgrounds/s2_waterfall_tex.png?v=38', options: { group: 'section2', trim: false } },
    { key: 's2_fg_foliage', src: 'assets/backgrounds/s2_fg_foliage.png?v=38', options: { group: 'section2', trim: true } },
    { key: 's2_stone_top', src: 'assets/tiles/s2_stone_top.png?v=38', options: { group: 'section2', trim: true } },
    { key: 's2_stone_body', src: 'assets/tiles/s2_stone_body.png?v=38', options: { group: 'section2' } },
    { key: 's2_stone_arch', src: 'assets/props/s2_stone_arch.png?v=38', options: { group: 'section2', trim: true, maxHeight: 520 } },
    { key: 's2_spike_wheel', src: 'assets/props/s2_spike_wheel.png', options: { group: 'section2', trim: true } },
    { key: 's2_mech_gear', src: 'assets/props/s2_mech_gear.png?v=38', options: { group: 'section2', trim: true, maxHeight: 320 } },
    // V46: Section 2 entry redesign — ChatGPT assets (generated by Jalitha
    // from the exact prompts in asset-prompts.md) + blue/purple recolours
    // of the banner & gear + on-disk orphans now wired in.
    { key: 's2_entry_bridge_broken_01', src: 'assets/props/s2_entry_bridge_broken_01.png?v=46', options: { group: 'section2', trim: true } },
    { key: 's2_entry_bridge_railing_01', src: 'assets/props/s2_entry_bridge_railing_01.png?v=46', options: { group: 'section2', trim: true } },
    { key: 's2_entry_rubble_01', src: 'assets/props/s2_entry_rubble_01.png?v=46', options: { group: 'section2', trim: true } },
    { key: 's2_entry_broken_statue_01', src: 'assets/props/s2_entry_broken_statue_01.png?v=46', options: { group: 'section2', trim: true } },
    { key: 's2_entry_banner_blue', src: 'assets/props/s2_entry_banner_blue.png?v=46', options: { group: 'section2', trim: true } },
    { key: 's2_entry_gear_iron', src: 'assets/props/s2_entry_gear_iron.png?v=46', options: { group: 'section2', trim: true } },
    { key: 'fallen_tree', src: 'assets/props/fallen_tree.png?v=46', options: { group: 'section2', trim: true } },
    { key: 'iron_chain', src: 'assets/props/iron_chain.png?v=46', options: { group: 'section2', trim: true } },
    { key: 's2_iron_gate', src: 'assets/props/s2_iron_gate.png?v=38', options: { group: 'section2', trim: true, maxHeight: 520 } },
    { key: 's2_blue_crystal', src: 'assets/props/s2_blue_crystal.png', options: { group: 'section2', trim: true } },
    { key: 's2_hanging_cage', src: 'assets/props/s2_hanging_cage.png', options: { group: 'section2', trim: true } },

    // Gothic Save Statue (Supports BOTH Save_statue.png & save_statue.png!) & Real Lever PNG
    { key: 'save_statue', src: 'assets/props/save_statue.png?v=38', options: { group: 'section2', trim: true, maxHeight: 520, altSrc: 'assets/props/save_statue.png?v=38' } },
    { key: 's2_winch_lever', src: 'assets/props/s2_winch_lever.png?v=38', options: { group: 'section2', trim: true, maxHeight: 220 } },

    // Zone 1 ChatGPT HD Props
    { key: 's2_rune_seal_gate', src: 'assets/props/s2_rune_seal_gate.png?v=38', options: { group: 'section2', trim: true, maxHeight: 540 } },
    { key: 's2_wooden_barricade', src: 'assets/props/s2_wooden_barricade.png?v=38', options: { group: 'section2', trim: true, maxHeight: 320 } },
    { key: 's2_echo_crystal_switch', src: 'assets/props/s2_echo_crystal_switch.png?v=38', options: { group: 'section2', trim: true, maxHeight: 300 } },

    { key: 'purple_tree', src: 'assets/props/purple_tree.png?v=38', options: { group: 'section2', trim: true, maxHeight: 580 } },
    // V49: tall gothic entry door (Jalitha's ChatGPT asset) — drawn 200x300.
    { key: 's2_entry_door_01', src: 'assets/props/s2_entry_door_01.png', options: { group: 'section2', trim: true, maxHeight: 768 } },
    // V54: big dark enemy tower (Jalitha's ChatGPT asset — the v53
    // v2 tower was swapped for it; the v53 flat 2D staircase is
    // DELETED with its key, the climb is broken stone ledges now).
    // trim:true crops to the content box — the drawn placement in
    // world1_s2.js entryProps is measured against the CROPPED box
    // (tower content x[58,968] y[6,1522], flat deck surface raw y183,
    // fraction 0.1167), so the tower deck lands at y360. Verified by
    // capture in VERIFICATION.txt. The v53 asset files are DELETED
    // (see README).
    { key: 's2_enemy_tower_big_dark_01', src: 'assets/props/s2_enemy_tower_big_dark_01.png', options: { group: 'section2', trim: true, maxHeight: 768 } },
    // V56: tall-legged C4 support (Jalitha's ChatGPT asset - two tall
    // legs + pointed gothic arch, flat top, dark stone, moss, purple
    // wisteria, blue runes). trim:true crops to the content box
    // (1231x1278 PNG, content x[13,1218] y[14,1252] = 1205x1238),
    // so the drawn placement in world1_s2.js entryProps IS the
    // content box: {1426,386,274,282} spans x1426-1700 (C4's east
    // edge) and y386-668 (C4 underside -> floor).
    { key: 's2_c4_support_tall_legs_01', src: 'assets/props/s2_c4_support_tall_legs_01.png', options: { group: 'section2', trim: true, maxHeight: 768 } },
    { key: 'orange_lantern', src: 'assets/props/orange_lantern.png', options: { group: 'section2', trim: true } },
    { key: 'hanging_banner', src: 'assets/props/hanging_banner.png', options: { group: 'section2', trim: true } },
    { key: 'wooden_crate', src: 'assets/props/wooden_crate.png', options: { group: 'section2', trim: true } },
    { key: 'crumbling_platform', src: 'assets/props/crumbling_platform.png', options: { group: 'section2', trim: true } },
    { key: 'stone_pillar', src: 'assets/props/stone_pillar.png', options: { group: 'section2', trim: true } },
    { key: 'hanging_chain', src: 'assets/props/hanging_chain.png', options: { group: 'section2', trim: true } },
    { key: 'memory_fragment', src: 'assets/props/memory_fragment.png', options: { group: 'section2', trim: true } },
    { key: 'popup_spikes', src: 'assets/props/popup_spikes.png', options: { group: 'section2', trim: true } },

    // Lantern-Samurai Gate Guards
    { key: 'ls_idle', src: 'assets/sprites/lantern-samurai-idle.png?v=38', options: { group: 'section2' } },
    { key: 'ls_walk', src: 'assets/sprites/lantern-samurai-walk.png?v=38', options: { group: 'section2' } },
    { key: 'ls_iaijutsu', src: 'assets/sprites/lantern-samurai-iaijutsu.png?v=38', options: { group: 'section2' } },
    { key: 'ls_death', src: 'assets/sprites/lantern-samurai-death.png?v=38', options: { group: 'section2' } },

    // Abyssal Stone Warden Boss (Golem)
    { key: 'golem_idle', src: 'assets/sprites/golem-idle.png?v=38', options: { group: 'section2' } },
    { key: 'golem_walk', src: 'assets/sprites/golem-walk.png?v=38', options: { group: 'section2' } },
    { key: 'golem_attack', src: 'assets/sprites/golem-attack.png?v=38', options: { group: 'section2' } },
    { key: 'golem_hurt', src: 'assets/sprites/golem-hurt.png?v=38', options: { group: 'section2' } },
    { key: 'golem_death', src: 'assets/sprites/golem-death.png?v=38', options: { group: 'section2' } },

    // HD VFX Sprite Sheets
    { key: 'fx_sword_slash', src: 'assets/sprites/effects-sword-slash.png?v=38', options: { group: 'section2' } },
    { key: 'fx_hit_spark', src: 'assets/sprites/effects-hit-spark.png?v=38', options: { group: 'section2' } },
    { key: 'fx_ice_burst', src: 'assets/sprites/effects-ice-burst.png?v=38', options: { group: 'section2' } },
    { key: 'fx_explosion', src: 'assets/sprites/effects-explosion.png?v=38', options: { group: 'section2' } },
    { key: 'fx_lightning', src: 'assets/sprites/effects-lightning.png?v=38', options: { group: 'section2' } }
  ];

  function createGlowStamp(r, g, b, innerAlpha) {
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

  function createVerticalStripGrad(topColor, botColor, h) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = h;
    const sctx = c.getContext('2d');
    const grad = sctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, botColor);
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 4, h);
    return c;
  }

  const STAMP_CYAN = createGlowStamp(56, 189, 248, 0.92);
  const STAMP_ICE = createGlowStamp(186, 230, 253, 0.88);
  const STRIP_TOP_SHADE = createVerticalStripGrad('rgba(3, 6, 15, 0.34)', 'rgba(3, 6, 15, 0)', 44);
  const STRIP_BOT_MIST = createVerticalStripGrad('rgba(4, 8, 20, 0)', 'rgba(4, 8, 20, 0.56)', 74);

  let cachedBodySource = null;
  let cachedBodyPattern = null;
  const cachedScaledSprites = {};

  function clearScaledSpriteCache() {
    for (const k in cachedScaledSprites) {
      const c = cachedScaledSprites[k];
      if (c && c.canvas) {
        c.canvas.width = 0;
        c.canvas.height = 0;
      }
      delete cachedScaledSprites[k];
    }
  }

  function getDprSprite(cacheKey, img, drawW, drawH) {
    if (!img) return null;
    const pScale = (ECHO.Graphics.config && ECHO.Graphics.config.propScale) || 1.0;
    const effDpr = activeDpr * pScale;
    const targetW = Math.max(1, Math.min(img.width, Math.ceil(drawW * effDpr)));
    const targetH = Math.max(1, Math.min(img.height, Math.ceil(drawH * effDpr)));
    if (targetW >= img.width * 0.92 && targetH >= img.height * 0.92) return img;
    const entry = cachedScaledSprites[cacheKey];
    if (entry && entry.src === img && entry.w === targetW && entry.h === targetH) {
      return entry.canvas;
    }
    const c = document.createElement('canvas');
    c.width = targetW;
    c.height = targetH;
    const sctx = c.getContext('2d');
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = pScale < 0.9 ? 'medium' : 'high';
    sctx.drawImage(img, 0, 0, targetW, targetH);
    cachedScaledSprites[cacheKey] = { src: img, w: targetW, h: targetH, canvas: c };
    return c;
  }

  // Enhanced Procedural Gothic Stone Masonry Pattern (Micro-grain + Moonlight Bevel Contrast + Zero Seams!)
  function getBodyPattern(bodyImg) {
    if (!bodyImg) return '#0b1326';
    const cfg = ECHO.Graphics.config || {};
    const isLowRam = !!cfg.lowRam;
    const baseDim = cfg.texDim || (isLowRam ? 256 : 512);
    const dim = activeDpr >= 3.5 ? Math.max(baseDim, 768) : (activeDpr >= 2.6 ? Math.max(baseDim, 640) : baseDim);
    const detailTier = cfg.detailLevel || 0;
    const cacheKey = `${dim}:${detailTier}:${currentSection}`;
    if (cachedBodySource === bodyImg && cachedBodyPattern && cachedBodyPattern._key === cacheKey) {
      return cachedBodyPattern;
    }

    const tile = document.createElement('canvas');
    tile.width = dim;
    tile.height = dim;
    const tctx = tile.getContext('2d');
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = isLowRam ? 'low' : 'high';
    tctx.drawImage(bodyImg, 0, 0, dim, dim);

    // Subtle cool moonlit stone shading gradient
    const grad = tctx.createLinearGradient(0, 0, dim, dim);
    grad.addColorStop(0, 'rgba(186, 230, 253, 0.055)');
    grad.addColorStop(0.5, 'rgba(2, 6, 18, 0.08)');
    grad.addColorStop(1, currentSection === 2 ? 'rgba(107, 33, 168, 0.065)' : 'rgba(14, 116, 144, 0.05)');
    tctx.fillStyle = grad;
    tctx.fillRect(0, 0, dim, dim);

    // Procedural carved stone micro-speckles & weathered mortar fractures on HIGH / ULTRA / EXTREME
    if (detailTier >= 1) {
      const specks = detailTier >= 3 ? 210 : (detailTier === 2 ? 140 : 80);
      for (let i = 0; i < specks; i++) {
        const sx = ((i * 97 + 13) % dim);
        const sy = ((i * 53 + 29) % dim);
        const sz = (i % 5 === 0) ? 2.2 : 1.3;
        tctx.fillStyle = (i % 3 === 0) ? 'rgba(224, 242, 254, 0.075)' : 'rgba(2, 6, 18, 0.14)';
        tctx.fillRect(sx, sy, sz, sz);
      }
      // Faint hairline stone masonry cracks
      tctx.strokeStyle = 'rgba(2, 6, 18, 0.22)';
      tctx.lineWidth = 1.1;
      for (let c = 0; c < 4; c++) {
        const cx = ((c * 149 + 44) % (dim - 60)) + 20;
        const cy = ((c * 113 + 30) % (dim - 60)) + 20;
        tctx.beginPath();
        tctx.moveTo(cx, cy);
        tctx.lineTo(cx + 18, cy + 9);
        tctx.lineTo(cx + 34, cy + 4);
        tctx.stroke();
      }
    }

    const pat = ctx.createPattern(tile, 'repeat');
    if (pat && pat.setTransform && window.DOMMatrix) {
      const sc = (currentSection === 1 ? 184 : 176) / dim;
      pat.setTransform(new DOMMatrix().scale(sc, sc));
    }
    if (pat) pat._key = cacheKey;
    cachedBodySource = bodyImg;
    cachedBodyPattern = pat;
    return pat;
  }

  const input = new ECHO.Input();
  const particles = new ECHO.ParticleSystem();
  const effects = new ECHO.EffectsManager(assets);
  const parallax = new ECHO.ParallaxRenderer(assets);
  // V29: Titan ground-pound sound — ParallaxRenderer fires this hook on
  // every Titan slam impact (Zone 1 cliff cutscene 'pounding' phase);
  // volume follows the Titan's visibility (soft distant rumble -> heavy
  // close slam). Hook is a no-op if audio is unavailable.
  if (parallax) parallax.onTitanSlam = (vol) => { if (audio) audio.playGameSfx('titan_pound', 1, vol); };
  // V30: Titan speech + dissolve sounds — same hook pattern as onTitanSlam.
  if (parallax) parallax.onTitanSpeak = () => { if (audio) audio.playGameSfx('titan_speak'); };
  if (parallax) parallax.onTitanDissolve = () => { if (audio) audio.playGameSfx('titan_dissolve'); };
  // V31: Titan hmm — fires ONCE when the Titan notices Nero (enters
  // 'noticing'); he does NOT cry again after this.
  // V32: playHmm('titan') rotates his 5 slots (hmm / mmm / ahh /
  // aha / ooh) with no immediate repeat.
  if (parallax) parallax.onTitanHmm = () => { if (audio) audio.playHmm('titan'); };
  const lighting = new ECHO.LightingSystem();
  const cinematic = new ECHO.CinematicManager();
  const story = ECHO.StorySystem ? new ECHO.StorySystem(assets) : null;
  ECHO.getSubtitleLang = () => (story ? story.lang : ((savedData && savedData.subtitleLang) === 'en' ? 'en' : 'si'));
  ECHO.setSubtitleLang = (lang) => {
    const clean = lang === 'en' ? 'en' : 'si';
    if (story && story.setLanguage) story.setLanguage(clean);
    else if (ECHO.SaveSystem) ECHO.SaveSystem.save({ subtitleLang: clean });
    if (typeof loop !== 'undefined' && loop && loop.paused) render();
  };
  const worldObjects = new ECHO.WorldObjects(assets);

  let currentSection = 1;
  let level = ECHO.Levels.world1Mission1;
  let enemies = [];
  let golemBoss = null;
  let section2Complete = false;
  let section1ExitTriggered = false;
  let activeZoneBanners = [];
  let titanCinematicWasActive = false;
  // V46: summit vista reveal — first prayer at the entry shrine pans the
  // camera over the ruined city for ~3s (gameplay keeps running).
  let vistaRevealTimer = 0;
  let vistaRevealDone = false;
  const enemyColliders = [];

  function spawnEnemiesForLevel(lvl) {
    enemies = [];
    if (lvl && lvl.enemies && ECHO.SilentGuard) {
      for (let i = 0; i < lvl.enemies.length; i++) {
        const en = new ECHO.SilentGuard(lvl.enemies[i], assets);
        en.audio = audio; // V28: enemy SFX (steps, alert, swing, hit, hurt, death shatter)
        enemies.push(en);
      }
    }
    golemBoss = (lvl && lvl.golemBoss && ECHO.GolemBoss)
      ? new ECHO.GolemBoss(lvl.golemBoss, assets)
      : null;
    if (golemBoss) golemBoss.audio = audio; // V31: Stone Warden boss SFX (roar, drop, steps, slam, leap, charge, hurt, death)
    section2Complete = false;
  }

  worldObjects.resetFromLevel(level, true);
  spawnEnemiesForLevel(level);

  let activeSpawn = { x: level.spawn.x, y: level.spawn.y };
  let toastTimer = 0;
  let bellDustTimer = 0;

  const player = new ECHO.Player(activeSpawn.x, activeSpawn.y, assets);
  player.audio = audio; // V28: Nero SFX (steps, jump, land, swing, hit, hurt, death, dash)
  worldObjects.audio = audio; // V30: world SFX (coins, fragments, crystals, crates, gates, levers, floors, wheels)
  if (story) story.audio = audio; // V28: dialogue typewriter blips (Nero low / Nyra high)
  const camera = new ECHO.Camera(viewWidth, viewHeight);
  if (story) story.syncSkillHud(player);

  let motes = [];
  function buildMotes(worldW, worldH) {
    motes = Array.from({ length: 48 }, (_, i) => ({
      x: Math.random() * worldW,
      y: Math.random() * worldH,
      r: 1.2 + Math.random() * 1.8,
      speedY: -7 - Math.random() * 13,
      drift: Math.random() * Math.PI * 2,
      extremeOnly: i >= 30
    }));
  }
  buildMotes(level.worldWidth, level.worldHeight);

  function applyGraphicsSideEffects() {
    const preset = ECHO.Graphics.preset;
    const cfg = ECHO.Graphics.config;
    document.body.classList.remove('gfx-low', 'gfx-medium', 'gfx-high', 'gfx-ultra', 'gfx-extremely_ultra');
    document.body.classList.add(`gfx-${preset}`);
    document.body.classList.toggle('gothic-realism-on', cfg.darkShader !== false);
    assets.lowRamMode = isLowRamDevice;
    const resModeNow = String(ECHO.Graphics.options.resolutionMode || 'auto').toLowerCase();
    const resBoost = (resModeNow === '4k' || resModeNow === '2k') ? 1.25 : 1.0;
    assets.highResScale = Math.max(resBoost, cfg.detailLevel >= 3 ? 1.25 : (cfg.detailLevel === 2 ? 1.12 : 1.0));
    particles.setGraphicsConfig(cfg);
    cachedBodySource = null;
    cachedBodyPattern = null;
    if (typeof loop !== 'undefined' && loop && loop.setTargetFps) {
      // Lock to smooth 30 FPS ONLY on 2GB RAM phones running LOW; mid-range & higher run uncapped 60 FPS!
      loop.setTargetFps((isLowRamDevice && preset === 'low') ? 30 : 0);
    }
  }

  function resizeCanvas() {
    const cfg = ECHO.Graphics.config;
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    const aspect = cssW / Math.max(1, cssH);

    viewHeight = VIRTUAL_HEIGHT;
    viewWidth = Math.round(VIRTUAL_HEIGHT * aspect);

    const baseDpr = window.devicePixelRatio || 1;
    const resMode = String(ECHO.Graphics.options.resolutionMode || 'auto').toLowerCase();
    // Android WebView / Chrome 2D Canvas hardware texture limit safety cap (4096px max width prevents black screens on wide 4K!)
    const maxSafeDpr = Math.min(4.80, 4096 / Math.max(1, viewWidth));

    if (resMode === '480p') {
      activeDpr = Math.max(0.72, Math.min(maxSafeDpr, (480 / VIRTUAL_HEIGHT) * adaptiveScale));
    } else if (resMode === '540p') {
      activeDpr = Math.max(0.72, Math.min(maxSafeDpr, (540 / VIRTUAL_HEIGHT) * adaptiveScale));
    } else if (resMode === '720p') {
      activeDpr = Math.max(0.72, Math.min(maxSafeDpr, (720 / VIRTUAL_HEIGHT) * adaptiveScale));
    } else if (resMode === '1080p') {
      activeDpr = Math.max(0.72, Math.min(maxSafeDpr, (1080 / VIRTUAL_HEIGHT) * adaptiveScale));
    } else if (resMode === '2k') {
      activeDpr = Math.max(0.72, Math.min(maxSafeDpr, (1440 / VIRTUAL_HEIGHT) * adaptiveScale));
    } else if (resMode === '4k') {
      activeDpr = Math.max(0.72, Math.min(maxSafeDpr, (2160 / VIRTUAL_HEIGHT) * adaptiveScale));
    } else {
      // AUTO: Exact 1:1 Native Physical Screen Resolution (ZERO wasted invisible supersampling, 100% native crispness!)
      const nativeDpr = (cssH * baseDpr) / VIRTUAL_HEIGHT;
      const presetCap = (cfg.lowRam || cfg.fastDecor) ? cfg.dprMax : Math.max(cfg.dprMax, Math.min(3.2, nativeDpr));
      const rawDpr = Math.min(nativeDpr, presetCap);
      const minDpr = Math.min(cfg.minDpr || 0.95, nativeDpr);
      activeDpr = Math.max(minDpr, Math.min(maxSafeDpr, rawDpr * adaptiveScale));
    }

    canvas.width = Math.round(viewWidth * activeDpr);
    canvas.height = Math.round(viewHeight * activeDpr);
    ctx.setTransform(activeDpr, 0, 0, activeDpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = cfg.smoothing;

    clearScaledSpriteCache();
    if (worldObjects.setRenderDpr) worldObjects.setRenderDpr(activeDpr, cfg.propScale || 1.0);
    parallax.resize(viewWidth, viewHeight, activeDpr, ctx);
    lighting.resize(viewWidth, viewHeight);
    camera.resize(viewWidth, viewHeight);
    resetFpsClock();
    // A resize clears the main canvas to opaque black. If the loop is paused
    // (pause menu / loading), no next frame redraws it, so black persists
    // until resume. Render once immediately in that case. (The try/catch also
    // covers boot, when `loop` is still in its temporal dead zone.)
    try {
      if (loop && loop.paused && loop.running) render();
    } catch (_) {}
  }

  let resizeDebounce = null;
  function scheduleResize() {
    clearTimeout(resizeDebounce);
    resizeDebounce = setTimeout(resizeCanvas, 80);
  }
  // visualViewport fires repeatedly on mobile (toolbar show/hide, keyboard)
  // and each event used to wipe + re-bake every parallax layer. Debounce it
  // longer and ignore toolbar-only height wobbles under 24px.
  let viewportDebounce = null;
  let lastViewportW = window.visualViewport ? window.visualViewport.width : window.innerWidth;
  let lastViewportH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  function scheduleViewportResize() {
    if (!window.visualViewport) return;
    const vw = window.visualViewport.width;
    const vh = window.visualViewport.height;
    if (vw === lastViewportW && Math.abs(vh - lastViewportH) < 24) return;
    lastViewportW = vw;
    lastViewportH = vh;
    clearTimeout(viewportDebounce);
    viewportDebounce = setTimeout(resizeCanvas, 250);
  }
  window.addEventListener('resize', scheduleResize);
  window.addEventListener('orientationchange', scheduleResize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', scheduleViewportResize);
  resizeCanvas();

  // DOM References (All original IDs preserved 100%)
  const loadingOverlay = document.getElementById('loading-overlay');
  const loadingFill = document.getElementById('loading-fill');
  const pauseOverlay = document.getElementById('pause-overlay');
  const completeOverlay = document.getElementById('complete-overlay');
  const toastBanner = document.getElementById('toast-banner');
  const toastTextEl = document.getElementById('toast-text');
  const healthFill = document.getElementById('health-fill');
  const healthLagFill = document.getElementById('health-lag-fill');
  const echoFill = document.getElementById('echo-fill');
  const dashStatusTag = document.getElementById('dash-status-tag');
  const invisFill = document.getElementById('invis-fill');
  const invisStatusTag = document.getElementById('invis-status-tag');
  const coinCountEl = document.getElementById('coin-count');
  const coinHudEl = document.getElementById('coin-hud');
  const btnDash = document.getElementById('btn-dash');
  const btnInvis = document.getElementById('btn-invis');
  const btnBind = document.getElementById('btn-interact');
  const btnSkip = document.getElementById('btn-skip');
  const btnPause = document.getElementById('btn-pause');
  const btnResume = document.getElementById('btn-resume');
  const btnRestart = document.getElementById('btn-restart');
  const btnReplay = document.getElementById('btn-replay');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const btnJumpS2 = document.getElementById('btn-jump-s2');
  const pauseTitleEl = document.getElementById('pause-mission-title');
  if (pauseTitleEl) pauseTitleEl.textContent = level.title;
  const fpsPillEl = document.getElementById('fps-pill');
  const fpsPillTextEl = document.getElementById('fps-pill-text');

  function syncFpsPillVisibility() {
    if (!fpsPillEl) return;
    const isOn = ECHO.Graphics.options.showFps !== false;
    fpsPillEl.classList.toggle('collapsed', !isOn);
    if (!isOn && fpsPillTextEl) fpsPillTextEl.textContent = 'FPS';
  }
  if (fpsPillEl) {
    fpsPillEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const next = !(ECHO.Graphics.options.showFps !== false);
      ECHO.Graphics.setOption('showFps', next);
      syncFpsPillVisibility();
      if (window.ECHO && typeof window.ECHO.syncGraphicsUI === 'function') {
        window.ECHO.syncGraphicsUI();
      }
    });
    syncFpsPillVisibility();
  }

  let lastHudHealth = -1;
  let lastHudHealthLag = -1;
  let lastHudEcho = -1;
  let lastDashReady = null;
  let lastHudInvis = -1;
  let lastInvisState = '';
  let lastBindReady = null;
  let lastDashCdPct = -1;
  let lastBindCdPct = -1;
  let displayHealthLag = 100;

  function showToast(text) {
    if (!toastBanner) return;
    if (toastTextEl) toastTextEl.textContent = text;
    else toastBanner.textContent = text;
    toastBanner.classList.remove('hidden');
    toastBanner.style.animation = 'none';
    void toastBanner.offsetWidth;
    toastBanner.style.animation = '';
    toastTimer = 4.2; // Cinematic quest notification: slow 1.4s entrance needs time to be read.
  }

  function updateCoinDisplay(count) {
    if (coinCountEl) coinCountEl.textContent = String(count);
    if (coinHudEl) {
      coinHudEl.classList.remove('pop');
      void coinHudEl.offsetWidth;
      coinHudEl.classList.add('pop');
    }
  }

  function enterSection02WithLoading(restoreSavedStatue = false) {
    if (isLoadingSection) return;
    isLoadingSection = true;
    if (audio) audio.playGameSfx('ui_section'); // V30: level transition — Section 1 → 2 loads

    // Recovery for a failed S2 load: previously a throw anywhere in the
    // load chain left isLoadingSection true and the loop paused forever,
    // with the loading overlay on top and no way back except reload.
    const recoverS2Load = (err) => {
      try { console.error('[S2] section load failed, returning to Section 01', err); } catch (_) {}
      clearTimeout(pauseDelay);
      isLoadingSection = false;
      section1ExitTriggered = false;
      if (loadingOverlay) loadingOverlay.classList.add('hidden');
      if (loadingFill) loadingFill.style.width = '0%';
      resetFpsClock();
      loop.setPaused(false);
      if (typeof showToast === 'function') showToast('SECTION 02 FAILED TO LOAD — TRY AGAIN');
    };

    if (pauseOverlay) pauseOverlay.classList.add('hidden');
    if (loadingFill) loadingFill.style.width = '6%';

    // Slow, silky fade-in right as Nero steps past the Ruined Archway!
    if (loadingOverlay) {
      loadingOverlay.classList.add('fade-out');
      loadingOverlay.classList.remove('hidden');
      void loadingOverlay.offsetWidth;
      loadingOverlay.classList.remove('fade-out');
    }

    // Freeze gameplay softly once the fade-in settles (~550ms) while preloading Section 02 immediately in background
    const pauseDelay = setTimeout(() => {
      loop.setPaused(true);
      assets.unloadGroup('section1');
    }, 520);

    const startMs = performance.now();
    const minDurationMs = 1450;

    assets.loadManifest(S2_MANIFEST, (done, total) => {
      const pct = Math.min(98, Math.max(6, Math.round((done / total) * 100)));
      if (loadingFill) loadingFill.style.width = `${pct}%`;
    }).then(() => {
      const waitMore = Math.max(0, minDurationMs - (performance.now() - startMs));
      setTimeout(() => {
        try {
        clearTimeout(pauseDelay);
        loop.setPaused(true);
        assets.unloadGroup('section1');
        if (loadingFill) loadingFill.style.width = '100%';

        currentSection = 2;
        level = ECHO.Levels.world1Section2;
        cachedBodySource = null;
        cachedBodyPattern = null;

        activeZoneBanners = (level.zoneBanners || []).map((zb) => ({ ...zb, triggered: false }));

        parallax.setSection(2);
        if (audio) audio.startAmbience(2); // V28: waterfall + wind bed, 3s fade-in; leaves rustle via updateAmbience()
        // V31 MUSIC: Section 1 -> Section 2 crossfade inside the
        // loading screen, so the player does NOT notice the music
        // change. S1 music keeps playing unchanged through the Nyra
        // cutscene (still Section 1) — it only changes here.
        // V44: 3s -> 6s + equal-power curve (AudioManager) — the 3s
        // linear crossfade was audible as a swap; 6s equal-power is
        // imperceptible. The fade keeps running into early S2 gameplay.
        if (audio) audio.crossfadeTo('music_section2', 6);
        // V4/V5: a FRESH entry into Section 02 from Section 01
        // (restoreSavedStatue === false) resets the replayable Section 02
        // cutscene flags, so the Titan, the rune-hint whisper and the
        // boss-victory dialogue can all play again in the new visit.
        // Continuing from a saved statue / Jump-to-S2
        // (restoreSavedStatue === true) does NOT reset them, so
        // already-seen cutscenes stay skipped there.
        if (!restoreSavedStatue && parallax.clearTitanSeen) parallax.clearTitanSeen();
        if (!restoreSavedStatue && story && story.resetReplayableCutsceneFlags) story.resetReplayableCutsceneFlags();
        if (parallax.resetTitan) parallax.resetTitan();
        // V46: a fresh visit re-arms the shrine, so the vista may play again.
        if (!restoreSavedStatue) { vistaRevealDone = false; vistaRevealTimer = 0; }
        titanCinematicWasActive = false;
        document.body.classList.remove('in-cinematic');
        lighting.setSection(2);
        particles.clear();
        effects.clear();
        worldObjects.resetFromLevel(level, false);
        spawnEnemiesForLevel(level);
        buildMotes(level.worldWidth, level.worldHeight);

        const latestSave = ECHO.SaveSystem ? ECHO.SaveSystem.load() : {};
        // Number.isFinite — typeof NaN is 'number', so a poisoned spawn
        // would otherwise teleport Nero/camera/physics to NaN.
        if (restoreSavedStatue && latestSave.section === 2 && Number.isFinite(latestSave.spawnX) && Number.isFinite(latestSave.spawnY)) {
          activeSpawn = { x: latestSave.spawnX, y: latestSave.spawnY };
          worldObjects.coins = latestSave.coins || 0;
          updateCoinDisplay(worldObjects.coins);
          if (latestSave.statueId) {
            for (let i = 0; i < worldObjects.saveStatues.length; i++) {
              if (worldObjects.saveStatues[i].id === latestSave.statueId) {
                worldObjects.saveStatues[i].lit = true;
                worldObjects.saveStatues[i].litGlow = 1;
              }
            }
          }
        } else {
          activeSpawn = { x: level.spawn.x, y: level.spawn.y };
        }

        if (ECHO.SaveSystem) {
          const prevUnlocked = Number.isFinite(latestSave.unlockedSection) ? latestSave.unlockedSection : 2;
          ECHO.SaveSystem.save({ section: 2, unlockedSection: Math.max(2, prevUnlocked) });
        }

        deathVeilAlpha = 0;
        player.reset(activeSpawn.x, activeSpawn.y);
        if (story) story.resetForSection(2, player, false);
        camera.snapTo(player, level.worldWidth, level.worldHeight);

        if (pauseTitleEl) pauseTitleEl.textContent = level.title;
        cinematic.active = false;
        cinematic.watched.opening = true;
        cinematic._syncDomState();
        cinematic.showBanner('THE FALLEN STREETS', 'ZONE 01  •  BREAK THE TWO ECHO SEALS', 4.8);
        cinematic.setObjective('STRIKE BOTH ECHO CRYSTALS TO BREAK THE SEAL');

        setTimeout(() => {
          try {
          resetFpsClock();
          loop.setPaused(false);
          if (loadingOverlay) loadingOverlay.classList.add('fade-out');
          setTimeout(() => {
            if (loadingOverlay) loadingOverlay.classList.add('hidden');
            isLoadingSection = false;
            if (story && currentSection === 2) {
              story.showOverheadBubble('s2_arrival', 5.4);
            }
          }, 860);
          } catch (err) { recoverS2Load(err); }
        }, 180);
        } catch (err) { recoverS2Load(err); }
      }, waitMore);
    }).catch(recoverS2Load);
  }

  function restartCurrentSection() {
    // Never restart in the middle of an S2 load: the pending load handler
    // would later swap currentSection/level underneath the restarted section.
    if (isLoadingSection) return;
    if (pauseOverlay) pauseOverlay.classList.add('hidden');
    if (completeOverlay) completeOverlay.classList.add('hidden');
    deathVeilAlpha = 0;
    particles.clear();

    if (currentSection === 2) {
      // V5 FIX 1: RESTART replays the cutscenes. The old code called
      // resetTitan() here, but resetTitan() re-reads titanCutsceneSeen
      // from the save — true after one watch — so the Titan always came
      // back as 'gone' and Restart never replayed it. Clear the flags
      // FIRST (save + in-memory), then resetTitan() reads false and the
      // Titan starts 'pounding' again. Same for the rune hint and the
      // boss-victory dialogue (StorySystem flags). Death / respawn do
      // NOT call this — they keep the flags, so dying mid-Section 02
      // still does not replay cutscenes within the same visit.
      if (parallax.clearTitanSeen) parallax.clearTitanSeen();
      if (story && story.resetReplayableCutsceneFlags) story.resetReplayableCutsceneFlags();
      if (parallax.resetTitan) parallax.resetTitan();
      titanCinematicWasActive = false;
      document.body.classList.remove('in-cinematic');
      activeZoneBanners = (level.zoneBanners || []).map((zb) => ({ ...zb, triggered: false }));
      effects.clear();
      worldObjects.resetFromLevel(level, true);
      spawnEnemiesForLevel(level);
      updateCoinDisplay(0);
      activeSpawn = { x: level.spawn.x, y: level.spawn.y };
      player.reset(activeSpawn.x, activeSpawn.y);
      if (story) story.resetForSection(2, player, false);
      camera.snapTo(player, level.worldWidth, level.worldHeight);
      cinematic.showBanner('THE FALLEN STREETS', 'ZONE 01  •  BREAK THE TWO ECHO SEALS', 4.4);
      cinematic.setObjective('STRIKE BOTH ECHO CRYSTALS TO BREAK THE SEAL');
      if (story) story.showOverheadBubble('s2_arrival', 5.4);
      if (audio) audio.restartMusic('music_section2'); // V39: Restart in S2 — S2 music back from the BEGINNING (Jalitha: restart kept playing mid-track)
      resetFpsClock();
      loop.setPaused(false);
      return;
    }

    section1ExitTriggered = false;
    if (audio) audio.stopAmbience(); // V28: leaving Section 2 stops the waterfall/wind bed
    // V31: Restart in Section 1 — S1 music back (loud/prominent) +
    // the S1 ambient bed (wind + crickets) restarts.
    // V39: restartMusic resets S1 music to the BEGINNING (Jalitha:
    // restart kept playing mid-track) — crossfadeTo only resumed.
    if (audio) { audio.restartMusic('music_section1'); audio.startAmbience(1); }
    worldObjects.resetFromLevel(level, true);
    updateCoinDisplay(0);
    activeSpawn = { x: level.spawn.x, y: level.spawn.y };
    // V5 note: no cutscene-flag call is needed here. The opening pan
    // replays because watched.opening is cleared just below, the Nyra
    // intro replays because startNyraIntro is called with forceReplay
    // (true) just below, and the Section 02 flags are reset when Nero
    // re-enters Section 02 fresh (enterSection02WithLoading, above).
    cinematic.watched.opening = false;
    player.reset(activeSpawn.x, activeSpawn.y);
    if (story) story.resetForSection(1, player, true);
    cinematic.startOpening(level, player, camera, viewWidth, viewHeight, () => {
      if (currentSection === 1 && story) {
        // V39: Chapter 1 title card AFTER the Nyra cutscene. The
        // intro (omen + dialogue + power bestowing) plays fully
        // first; the card shows when StorySystem completes it
        // (natural end or skip), over the running game. If the
        // intro cannot start at all, show the card directly so it
        // is never lost.
        const introRefs = { player, camera, level, particles, lighting, input, cinematic, showToast };
        const started = story.startNyraIntro(introRefs, true, () => {
          if (currentSection === 1) cinematic.showChapterCard(audio, null);
        });
        if (!started && currentSection === 1) cinematic.showChapterCard(audio, null);
        // V41 LETTERBOX (root-cause fix): _finishOpening treats a
        // truthy return as "handed off to StorySystem" and keeps
        // cinema mode (in-cinematic stays ON, Nero stays locked).
        // Returning false here used to make it run the non-handoff
        // path — setObjective() -> _syncDomState() stripped the class
        // startNyraIntro had JUST added, so the full HUD stayed
        // visible through the whole Nyra dialogue.
        return started;
      }
      return false;
    });
    resetFpsClock();
    loop.setPaused(false);
  }

  let pauseGuardUntil = 0;
  let _titleSwellActive = false; // V38: opening-title music swell state
  ECHO.guardPause = (ms = 550) => {
    pauseGuardUntil = Math.max(pauseGuardUntil, performance.now() + ms);
  };

  if (btnSkip) {
    btnSkip.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ECHO.guardPause(600);
      if (cinematic.active) {
        cinematic.skip(player, camera, level, viewWidth, viewHeight);
      } else if (parallax.isTitanCinematicActive && parallax.isTitanCinematicActive()) {
        parallax.skipTitanCinematic();
      }
    });
    btnSkip.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'Space') {
      if (cinematic.active) {
        cinematic.skip(player, camera, level, viewWidth, viewHeight);
      } else if (parallax.isTitanCinematicActive && parallax.isTitanCinematicActive()) {
        parallax.skipTitanCinematic();
      }
    }
  });

  function updateBrokenBell(dt) {
    const bell = level.brokenBell;
    if (!bell) return;

    if (bell.hitCooldown > 0) bell.hitCooldown = Math.max(0, bell.hitCooldown - dt);
    const springAcc = -14.0 * bell.impulse - 2.2 * bell.vel;
    bell.vel += springAcc * dt;
    bell.impulse += bell.vel * dt;

    bellDustTimer -= dt;
    if (bellDustTimer <= 0) {
      bellDustTimer = 0.75 + Math.random() * 0.85;
      particles.emit(bell.x + (Math.random() - 0.5) * 26, bell.y + bell.chainLen + 28, 1, {
        type: 'smoke', color: 'rgba(148, 163, 184, 0.35)', minSpeed: 4, maxSpeed: 14, minSize: 2.5, maxSize: 5.0, life: 0.9, gravity: 34, growRate: 3, alpha: 0.36
      });
    }

    const atk = player.getAttackHitbox();
    if (atk && bell.hitCooldown <= 0) {
      const bellBox = { x: bell.x - 34, y: bell.y + bell.chainLen - 8, w: 68, h: 72 };
      if (ECHO.Physics.aabb(atk, bellBox)) {
        bell.hitCooldown = 0.45;
        bell.vel += (player.facing || 1) * 3.2;
        camera.shake(2.6, 0.12);
        camera.pulseZoom(0.03, 0.22);
        player.echoRings.push({ x: bell.x, y: bell.y + bell.chainLen + 36, r: 12, alpha: 0.85, rgb: '125, 211, 252' });
      }
    }
  }

  // Reusable zero-GC event callbacks for enemies, boss & world objects
  const enemyUpdateCallbacks = {
    onGuardAwaken: (b) => {
      cinematic.showBanner(b.title, b.subtitle, 3.6);
    }
  };

  const bossUpdateCallbacks = {
    onBossEngage: (name) => {
      cinematic.showBanner(name, 'SLASH SIDE ECHO CRYSTALS TO STUN THE WARDEN!', 4.4);
      cinematic.setObjective(`DEFEAT ${name}`);
      // V31 MUSIC: boss fight — crossfade to the boss battle track.
      if (audio) audio.crossfadeTo('music_boss', 3);
    },
    onBossPhase: (phaseTitle, phaseSub) => {
      cinematic.showBanner(phaseTitle, phaseSub, 3.8);
      if (audio) audio.playSynthCue('dark_pulse'); // V24: first sound - boss phase change (rebased from v22)
      if (ECHO.Graphics.config.lighting !== false) lighting.triggerSkyFlash(0.28, '248, 113, 113');
    },
    onBossDefeat: (name) => {
      cinematic.showBanner(`${name} FALLEN`, 'PROCEED RIGHT TO THE LANTERN GATE', 4.8);
      cinematic.setObjective('PROCEED RIGHT TO THE LANTERN GATE');
      // V31 MUSIC: boss defeated — crossfade back to Section 2 music.
      if (audio) audio.crossfadeTo('music_section2', 3);
      if (ECHO.SaveSystem) {
        const cur = ECHO.SaveSystem.load();
        const bosses = cur.defeatedBosses || [];
        if (bosses.indexOf(name) === -1) bosses.push(name);
        ECHO.SaveSystem.save({ defeatedBosses: bosses, coins: worldObjects.coins });
      }
      if (story) {
        setTimeout(() => {
          if (currentSection === 2 && !player.isDead && !section2Complete) {
            story.startSection2BossVictoryDialogue({ player, camera, level, particles, lighting, input, cinematic, showToast });
          }
        }, 1600);
      }
    }
  };

  const worldObjectUpdateCallbacks = {
    onCoinCollect: updateCoinDisplay,
    onToast: showToast,
    onStatueSave: (st) => {
      activeSpawn = { x: st.spawnX, y: st.spawnY };
      if (ECHO.SaveSystem) {
        ECHO.SaveSystem.save({
          section: currentSection,
          statueId: st.id,
          spawnX: st.spawnX,
          spawnY: st.spawnY,
          coins: worldObjects.coins,
          memoryFragments: worldObjects.memoryFragments
        });
      }
      if (audio) audio.playGameSfx('ui_save'); // V30: save statue — calm melodic chime file (echo_chime synth stays as its fallback in AudioManager)
      // V49: the shrine moved to a mid ledge, so the vista reveal is no
      // longer tied to it — it triggers when Nero first stands on the
      // entry summit (see the update loop below).
    }
  };

  function update(realDt) {
    // Real elapsed wall time since the last update (cap 0.1s so a tab-switch
    // gap cannot jump a cinematic forward). See the lastWallTs note above.
    const nowWall = performance.now();
    const wallDt = lastWallTs > 0 ? Math.min(0.1, Math.max(0, (nowWall - lastWallTs) / 1000)) : Math.min(0.1, realDt);
    lastWallTs = nowWall;
    let timeScale = 1.0;
    if (player.isDead) {
      const elapsed = player.deathDuration - Math.max(0, player.deathTimer);
      if (elapsed < 0.85) timeScale = 0.28;
      else timeScale = 0.28 + Math.min(1, (elapsed - 0.85) / 0.55) * 0.32;

      camera.setZoom(1.06);
      const fadeStart = Math.max(0.4, player.deathDuration - 1.05);
      if (elapsed > fadeStart) {
        const fp = Math.min(1, (elapsed - fadeStart) / 0.95);
        deathVeilAlpha = Math.max(deathVeilAlpha, fp * 0.88);
      }
    } else if (player.isRespawning) {
      timeScale = 0.85;
      camera.setZoom(1.0);
      deathVeilAlpha = Math.max(0, deathVeilAlpha - realDt * 1.10);
    } else {
      if (!cinematic.active && !(story && story.isActive()) && !(parallax.isTitanCinematicActive && parallax.isTitanCinematicActive())) {
        camera.setZoom(1.0);
      }
      if (deathVeilAlpha > 0) deathVeilAlpha = Math.max(0, deathVeilAlpha - realDt * 2.0);
    }

    const dt = realDt * timeScale;
    time += dt;

    lighting.beginFrame(realDt);
    parallax.update(dt, camera, player);
    // V35: Titan-cutscene music duck — the Titan's pounds fire during
    // 'pounding', BEFORE the cinematic starts, while S2 music plays
    // at full volume and masks them. Ducking to 0.35 while the Titan
    // is visible/audible lets the pounds cut through; unduck restores
    // full music. Cheap: one state read per frame, volume retarget
    // only on change.
    // V42: duck narrowed to 'pounding' ONLY (the pre-cutscene phase
    // it was built for). Once the cutscene starts (noticing/speaking/
    // farewell/dissolving) the CUTSCENE BOOST below takes over, so the
    // music is louder during cutscenes and normal in gameplay, exactly
    // as Jalitha asked. The two never overlap: pounding is not a
    // cutscene state. S2 gameplay music itself is now quieter
    // (music_section2 def 0.65), so the duck is a light touch.
    // The opening cinematic keeps its own v38 swell — the boost
    // deliberately does NOT apply to cinematic.active.
    if (audio && parallax.getTitanState) {
      const _ts = parallax.getTitanState();
      const _tsx = (parallax.getTitanScreenX ? parallax.getTitanScreenX() : 0);
      const _titanAudible = currentSection === 2 && _ts.alpha > 0.05 && _tsx > -250 && _tsx < viewWidth + 250 &&
        (_ts.state === 'pounding');
      if (_titanAudible) { if (audio.musicDuck !== 0.35) audio.duckMusic(0.35); }
      else if (audio.musicDuck !== 1.0) audio.unduckMusic();
      // V42: cutscene boost — story sequences (Nyra intro, boss intro)
      // and the Titan cutscene raise the music (x1.5, clamped to 1.0);
      // gameplay never boosts. S1 gameplay stays 0.92 (loud), S2
      // gameplay 0.60, S2 cutscene 0.90.
      const _anyStoryCin = (story && story.isActive()) || (parallax.isTitanCinematicActive && parallax.isTitanCinematicActive());
      if (_anyStoryCin) { if (audio.musicBoost !== 1.5) audio.boostMusic(1.5); }
      else if (audio.musicBoost !== 1.0) audio.unboostMusic();
    }
    if (audio) audio.updateAmbience(dt, player.x + player.width / 2, camera.x, viewWidth); // V28: occasional leaves rustle while the bed runs; V31: positional waterfall (near x5400) + Section 1 bed too
    updateBrokenBell(dt);

    // If Nero died, fell, or is respawning, cancel any active Titan cutscene immediately so it NEVER plays while dead!
    if ((player.isDead || player.isRespawning || player.y > 670) && parallax.isTitanCinematicActive && parallax.isTitanCinematicActive()) {
      if (parallax.abortTitanCinematic) parallax.abortTitanCinematic();
    }

    const titanCin = (parallax.getTitanCinematicInfo && !cinematic.active && !player.isDead && !player.isRespawning)
      ? parallax.getTitanCinematicInfo()
      : null;
    const isTitanCin = !!(titanCin && titanCin.active);

    worldObjects.updatePrePlayer(player, input, particles, camera);
    const bossBarriers = golemBoss ? golemBoss.getArenaBarriers() : null;
    const colliders = worldObjects.getColliders(level.platforms, bossBarriers);

    if (isTitanCin) {
      if (!titanCinematicWasActive) {
        input.clearAll();
        player.vx = 0; // Immediate stop so Nero NEVER slides off the stone pillar!
        if (story && story.hideOverheadBubble) story.hideOverheadBubble();
      } else if (player.onGround) {
        player.vx = 0;
      }
      const pScreenX = (player.x + player.width * 0.5) - camera.x;
      const faceTitan = titanCin.titanScreenX >= pScreenX ? 1 : -1;
      player.setCinematicMode(true, { moveX: 0, facing: faceTitan, signalBoost: 0.35 });
      document.body.classList.add('in-cinematic');
      // Delay normal Titan skip button until midway through the cutscene (~6.0s)
      if (btnSkip) btnSkip.classList.toggle('hidden', titanCin.elapsed < 6.0);
      const objBannerEl = document.getElementById('objective-banner');
      if (objBannerEl) objBannerEl.classList.add('hidden');
      titanCinematicWasActive = true;
    } else if (titanCinematicWasActive) {
      titanCinematicWasActive = false;
      if (story && story.overheadBubble && story.overheadBubble.key === 'titan_react') {
        story.hideOverheadBubble();
      }
      if (!cinematic.active && !(story && story.isActive()) && !(parallax.isTitanCinematicActive && parallax.isTitanCinematicActive())) {
        player.setCinematicMode(false);
        document.body.classList.remove('in-cinematic');
        if (btnSkip) btnSkip.classList.add('hidden');
        cinematic._syncDomState();
      }
    }

    // Safety net for the Titan-exit race: if no cinematic/story/Titan is
    // active but Nero is still stuck in cinematic mode (input zeroed), free
    // him. The guards above mean this only fires when nothing is playing.
    if (player.cinematicMode && !isTitanCin && !cinematic.active && !(story && story.isActive()) && !(parallax.isTitanCinematicActive && parallax.isTitanCinematicActive())) {
      player.setCinematicMode(false);
      document.body.classList.remove('in-cinematic');
    }

    player.update(dt, input, colliders, particles, camera, realDt, effects); // V35: effects threaded in so Nero's attacks can spawn the sword-slash FX

    // Hard Boss Arena Boundary Lock: Guarantees Nero can NEVER dash/backflip out of the Arena until the Boss dies!
    if (golemBoss && golemBoss.engaged && !golemBoss.defeated && !player.isDead) {
      const minBossX = golemBoss.arenaLeft + 8;
      const maxBossX = golemBoss.arenaRight - player.width - 8;
      let hitSealX = null;
      if (player.x < minBossX) {
        player.x = minBossX;
        if (player.vx < 0) player.vx = 0;
        if (player.dashTimer > 0 && player.dashDir < 0) hitSealX = minBossX;
      } else if (player.x > maxBossX) {
        player.x = maxBossX;
        if (player.vx > 0) player.vx = 0;
        if (player.dashTimer > 0 && player.dashDir > 0) hitSealX = golemBoss.arenaRight - 6;
      }
      if (hitSealX !== null) {
        player.dashTimer = 0;
        player.dashEmergeTimer = 0;
        player.bodyAlpha = 1;
        player.activeDashBolt = null;
        player.dashWrapArcs = [];
        camera.shake(3.4, 0.12);
        particles.emit(hitSealX, player.y + player.height * 0.5, 10, {
          type: 'spark', color: '#f87171', minSpeed: 45, maxSpeed: 165, minSize: 1.5, maxSize: 2.6, life: 0.28, gravity: 60
        });
      }
    }

    if (!isTitanCin && !(story && story.isActive()) && input.interactPressed && player.isBindReady && player.isBindReady()) {
      const castOk = player.triggerThunderBind(enemies, particles, camera, effects);
      if (castOk && audio) audio.playGameSfx('power_thunder'); // V29: Thunder Bind cast now plays a REAL energy crackle/zap file (v28's thunder_ignite synth sounded wrong — soft puff); the synth cue stays as the file's fallback in AudioManager (and still backs nero_dash)
      if (castOk && ECHO.Graphics.config.lighting !== false) {
        lighting.triggerSkyFlash(0.24, '125, 211, 252');
      }
    }
    player.updateEchoWaves(dt, enemies, golemBoss, colliders, particles, camera, worldObjects, effects);
    particles.update(dt);
    effects.update(dt);

    // Zero-GC collider buffer for enemies (ignores crates & wooden barricades cleanly!)
    enemyColliders.length = 0;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.isCrate && !c.isBarricade) enemyColliders.push(c);
    }

    // Enemies stay naturally alive (smooth patrol & idle animations) during cinematics while peacefully ignoring Nero!
    for (let i = 0; i < enemies.length; i++) {
      enemies[i].update(dt, player, enemyColliders, particles, camera, worldObjects, effects, enemyUpdateCallbacks);
    }

    if (golemBoss) {
      golemBoss.update(dt, player, colliders, particles, camera, worldObjects, effects, bossUpdateCallbacks);
    }

    // Compute dynamic Horror Danger / Threat Level (drives pulsing blood-obsidian terror shader!)
    if (lighting && lighting.setThreatLevel) {
      let threat = 0;
      if (!player.isDead && !cinematic.active && !(story && story.isActive())) {
        const pMidX = player.x + player.width * 0.5;
        const pMidY = player.y + player.height * 0.5;
        // Low HP panic tension
        if (player.health <= 45) {
          threat = Math.max(threat, (45 - player.health) / 45 * 0.85);
        }
        // Nearby hostile enemies & Elite Shadow Captain pressure
        for (let ei = 0; ei < enemies.length; ei++) {
          const en = enemies[ei];
          if (!en || en.dead || en.removed) continue;
          const dist = Math.hypot((en.x + en.width * 0.5) - pMidX, (en.y + en.height * 0.5) - pMidY);
          if (dist < 280) {
            const agg = (en.state === 'windup' || en.state === 'attack') ? 0.62 : (en.state === 'chase' ? 0.42 : 0.16);
            const capBonus = en.isCaptain ? 0.24 : 0;
            threat = Math.max(threat, (1 - dist / 280) * (agg + capBonus));
          }
        }
        // Golem Boss fight intensifies horror aura across all 3 phases!
        if (golemBoss && golemBoss.engaged && !golemBoss.defeated) {
          const bossThreat = golemBoss.phase >= 3 ? 0.88 : (golemBoss.phase === 2 ? 0.68 : 0.48);
          threat = Math.max(threat, bossThreat);
        }
        // Subtle ambient dread inside Zone 5 Cursed Courtyard
        if (currentSection === 2 && pMidX >= 7820 && pMidX <= 9350) {
          threat = Math.max(threat, 0.22);
        }
      }
      lighting.setThreatLevel(threat);
    }

    worldObjects.updatePostPlayer(dt, time, player, input, colliders, particles, camera, worldObjectUpdateCallbacks, effects, golemBoss, enemies);

    // Smooth HUD Sync (including delayed crimson damage-trail bar)
    const hpPct = Math.round(player.health);
    const enPct = Math.round(player.echoEnergy);
    const dashReady = player.isDashReady();

    if (displayHealthLag > player.health) {
      displayHealthLag = Math.max(player.health, displayHealthLag - realDt * 38);
    } else {
      displayHealthLag = player.health;
    }
    const lagPct = Math.round(displayHealthLag);
    if (healthLagFill && lagPct !== lastHudHealthLag) {
      lastHudHealthLag = lagPct;
      healthLagFill.style.transform = `scaleX(${Math.max(0, Math.min(1, lagPct * 0.01))})`;
    }

    if (healthFill && hpPct !== lastHudHealth) {
      lastHudHealth = hpPct;
      healthFill.style.transform = `scaleX(${Math.max(0, Math.min(1, hpPct * 0.01))})`;
    }
    if (echoFill && enPct !== lastHudEcho) {
      lastHudEcho = enPct;
      echoFill.style.transform = `scaleX(${Math.max(0, Math.min(1, enPct * 0.01))})`;
    }
    const dashCdPct = dashReady ? 0 : Math.max(0, Math.min(100, Math.round(100 - (player.echoEnergy || 0))));
    if (btnDash && dashCdPct !== lastDashCdPct) {
      lastDashCdPct = dashCdPct;
      btnDash.style.setProperty('--cd-pct', `${dashCdPct}%`);
    }
    if (dashReady !== lastDashReady) {
      const becameReady = lastDashReady === false && dashReady;
      lastDashReady = dashReady;
      if (echoFill) echoFill.classList.toggle('full', dashReady);
      if (btnDash) {
        btnDash.classList.toggle('dash-ready', dashReady);
        btnDash.classList.toggle('dash-charging', !dashReady);
        if (becameReady) {
          btnDash.classList.remove('cd-ready-pop');
          void btnDash.offsetWidth;
          btnDash.classList.add('cd-ready-pop');
        }
      }
      if (dashStatusTag) {
        dashStatusTag.textContent = dashReady ? 'DASH READY' : 'CHARGING';
        dashStatusTag.classList.toggle('charging', !dashReady);
      }
    }

    const invPct = Math.round(player.invisEnergy || 0);
    const invState = player.isInvisible ? 'active' : (player.isInvisReady() ? 'ready' : 'charging');
    if (invisFill && invPct !== lastHudInvis) {
      lastHudInvis = invPct;
      invisFill.style.transform = `scaleX(${Math.max(0, Math.min(1, invPct * 0.01))})`;
    }
    if (invState !== lastInvisState) {
      lastInvisState = invState;
      if (invisFill) {
        invisFill.classList.toggle('active', invState === 'active');
        invisFill.classList.toggle('full', invState === 'ready');
      }
      if (btnInvis) {
        btnInvis.classList.toggle('invis-active', invState === 'active');
        btnInvis.classList.toggle('invis-ready', invState === 'ready');
        btnInvis.classList.toggle('invis-charging', invState === 'charging');
      }
      if (invisStatusTag) {
        invisStatusTag.textContent = invState === 'active' ? 'HIDDEN' : (invState === 'ready' ? 'VEIL READY' : 'CHARGING');
        invisStatusTag.classList.toggle('active', invState === 'active');
        invisStatusTag.classList.toggle('charging', invState === 'charging');
      }
    }

    const bindReady = player.isBindReady ? player.isBindReady() : true;
    const bindMaxCd = player.bindCooldownDuration || 6.0;
    const bindCdPct = bindReady ? 0 : Math.max(0, Math.min(100, Math.round(((player.bindCooldown || 0) / bindMaxCd) * 100)));
    if (btnBind && bindCdPct !== lastBindCdPct) {
      lastBindCdPct = bindCdPct;
      btnBind.style.setProperty('--cd-pct', `${bindCdPct}%`);
    }
    if (btnBind && bindReady !== lastBindReady) {
      const bindBecameReady = lastBindReady === false && bindReady;
      lastBindReady = bindReady;
      btnBind.classList.toggle('bind-ready', bindReady);
      btnBind.classList.toggle('bind-charging', !bindReady);
      if (bindBecameReady) {
        btnBind.classList.remove('cd-ready-pop');
        void btnBind.offsetWidth;
        btnBind.classList.add('cd-ready-pop');
      }
    }

    if (toastTimer > 0) {
      toastTimer -= realDt;
      if (toastTimer <= 0 && toastBanner) toastBanner.classList.add('hidden');
    }

    cinematic.update(wallDt, player, camera, level, particles, viewWidth, viewHeight);
    // V38: opening-title music swell — a gentle 0.75x -> 1.0 envelope
    // on the existing S1 music channel during the title fade-in only
    // (t 0.96-2.16s of the 17s cinematic), restoring exactly 0.92
    // the moment the cinematic ends or is skipped. Never touches
    // the duck (musicDuck) or any other audio.
    if (audio) {
      if (cinematic.active && cinematic.type === 'opening') {
        const swT = cinematic.t;
        let swF = 1.0;
        if (swT < 0.96) swF = 0.75;
        else if (swT < 2.16) {
          const sp = (swT - 0.96) / 1.2;
          swF = 0.75 + 0.25 * (sp * sp * (3 - 2 * sp));
        }
        audio.setMusicVolume(0.92 * swF);
        _titleSwellActive = true;
      } else if (_titleSwellActive) {
        audio.setMusicVolume(0.92);
        _titleSwellActive = false;
      }
    }
    if (story) {
      story.update(dt, wallDt, currentSection, player, camera, level, particles, lighting, input, cinematic, showToast);
    }
    const isStoryActiveNow = !!(story && story.isActive());
    // V41 LETTERBOX: in-cinematic is DERIVED state — ANY active cutscene
    // (opening cinematic, StorySystem sequence, Titan cutscene) keeps it
    // on. Re-assert every frame AFTER cinematic.update()/story.update()
    // so a stray _syncDomState() (which only knows cinematic.active)
    // can never strip it mid-dialogue again — that strip is what left
    // the full HUD visible during the Nyra intro. This only ever ADDS
    // the class; removal stays with the explicit end paths
    // (StorySystem._completeSequence, Titan exit, section transitions),
    // so it can never show bars during pause or normal gameplay.
    if (cinematic.active || isStoryActiveNow || isTitanCin) {
      document.body.classList.add('in-cinematic');
    }
    // V49: summit vista reveal — first time Nero stands on the entry
    // V51: summit (x1380-1700, standing on C4 y360), pan over the ruined city.
    if (!vistaRevealDone && currentSection === 2 && !player.isDead && !cinematic.active && player.x >= 1380 && player.x + player.width <= 1700 && player.y + player.height <= 362) {
      vistaRevealDone = true;
      vistaRevealTimer = 3.0;
      cinematic.showBanner('THE FALLEN CITY', 'THE RUINED STREETS BENEATH THE BLUE MOON', 3.6);
    }
    if (!cinematic.active && !isStoryActiveNow) {
      if (isTitanCin && camera.updateCinematicFocus) {
        // Frame Nero nicely on left-third and the Colossal Echo Titan prominently in center-right!
        const desiredX = (player.x + player.width * 0.5) - viewWidth * 0.34;
        const desiredY = (player.y + player.height * 0.5) - viewHeight * 0.60;
        camera.updateCinematicFocus(realDt, desiredX, desiredY, level.worldWidth, level.worldHeight, titanCin.zoom || 1.06);
      } else if (vistaRevealTimer > 0 && currentSection === 2 && !player.isDead && camera.updateCinematicFocus) {
        // V46: summit vista reveal — pan right/up over the ruined city and
        // the blue moon; gameplay keeps running, camera eases back after.
        vistaRevealTimer -= realDt;
        const vpx = player.x + player.width * 0.5;
        const vpy = player.y + player.height * 0.5;
        camera.updateCinematicFocus(realDt, vpx - viewWidth * 0.16, vpy - viewHeight * 0.52, level.worldWidth, level.worldHeight, 1.08);
      } else {
        camera.update(dt, player, level.worldWidth, level.worldHeight);
      }
    }

    if (player.readyToRespawn) {
      worldObjects.resetHazardsOnRespawn();
      if (golemBoss && golemBoss.engaged && !golemBoss.defeated) {
        golemBoss.reset();
      }
      player.startRespawn(activeSpawn.x, activeSpawn.y, particles, camera);
      if (audio) audio.playGameSfx('ui_respawn'); // V30: Nero respawn — soft rebirth/echo sound
      // V31 MUSIC: respawn resets the boss, so the music returns to
      // the current section's track (boss music restarts at the trigger).
      // V39: restartMusic — the section track restarts from the
      // BEGINNING on respawn, like every other in-game restart.
      if (audio) audio.restartMusic(currentSection === 2 ? 'music_section2' : 'music_section1');
      camera.snapTo(player, level.worldWidth, level.worldHeight);
    }

    if (!player.isDead && !player.isRespawning && !cinematic.active && player.y > level.worldHeight + 35) {
      if (parallax.abortTitanCinematic) parallax.abortTitanCinematic();
      player.die(particles, camera, 'pit');
    }

    if (currentSection === 1) {
      const arch = level.ruinedArchway;
      if (arch && !cinematic.active && !player.isDead) {
        const distToArch = Math.abs((player.x + player.width / 2) - arch.x);
        if (distToArch < 68) {
          player.signalBoost = Math.max(player.signalBoost, (1 - distToArch / 68) * 0.75);
        }
      }

      const exit1 = level.sectionExit;
      if (exit1 && !section1ExitTriggered && !cinematic.active && !player.isDead) {
        const box = { x: exit1.x - exit1.w / 2, y: exit1.y - exit1.h, w: exit1.w, h: exit1.h };
        if (ECHO.Physics.aabb(player, box)) {
          section1ExitTriggered = true;
          enterSection02WithLoading(false);
        }
      }
    } else {
      for (let i = 0; i < activeZoneBanners.length; i++) {
        const zb = activeZoneBanners[i];
        if (zb.triggered || player.isDead) continue;
        const box = { x: zb.x - zb.w * 0.5, y: zb.y - zb.h, w: zb.w, h: zb.h };
        if (ECHO.Physics.aabb(player, box)) {
          zb.triggered = true;
          if (zb.bannerTitle) cinematic.showBanner(zb.bannerTitle, zb.bannerSub || '', 4.6);
          if (zb.objective) cinematic.setObjective(zb.objective);
        }
      }

      if (
        !section2Complete &&
        level.sectionCompleteX &&
        golemBoss &&
        golemBoss.defeated &&
        !player.isDead &&
        player.x >= level.sectionCompleteX
      ) {
        section2Complete = true;
        if (audio) audio.playGameSfx('ui_section'); // V30: section complete — short modern transition sound
        loop.setPaused(true);
        if (completeOverlay) {
          const h2 = completeOverlay.querySelector('h2');
          const sub = completeOverlay.querySelector('.overlay-sub');
          if (h2) h2.textContent = 'SECTION 02 COMPLETE';
          if (sub) sub.textContent = 'THE FALLEN STREETS CLEARED  •  NEXT: SECTION 03 — THE LANTERN GATE';
          completeOverlay.classList.remove('hidden');
        }
      }
    }

    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.y += m.speedY * dt;
      // V18: gust envelope — the sideways drift breathes instead of a pure sine
      m.x += Math.sin(time * 1.4 + m.drift) * 9 * (0.7 + Math.sin(time * 0.31 + 0.9) * 0.3) * dt;
      if (m.y < 0) {
        m.y = level.worldHeight;
        m.x = Math.random() * level.worldWidth;
      }
    }

    input.endFrame();
  }

  function renderBridgeArches(viewLeft, viewRight) {
    if (!level.bridgeArches) return;
    const archImg = assets.get('stone_bridge_arch');
    if (!archImg) return;
    for (let i = 0; i < level.bridgeArches.length; i++) {
      const a = level.bridgeArches[i];
      if (a.x + a.w < viewLeft || a.x > viewRight) continue;
      const fastArch = getDprSprite(`s1_arch_${Math.round(a.w)}_${Math.round(a.h)}`, archImg, a.w, a.h);
      ctx.drawImage(fastArch, a.x, a.y - 6, a.w, a.h);
    }
  }

  function renderBrokenBell(viewLeft, viewRight) {
    const bell = level.brokenBell;
    if (!bell || bell.x < viewLeft - 140 || bell.x > viewRight + 140) return;

    const bellImg = assets.get('broken_bell');
    const windAngle = Math.sin(time * 1.15) * bell.swayAmp + Math.sin(time * 0.45) * 0.025;
    const totalAngle = windAngle + bell.impulse;

    ctx.save();
    // Overhead weathered iron chain extending cleanly up into the unseen archway (NO floating black box!)
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(bell.x, -40);
    ctx.lineTo(bell.x, bell.y);
    ctx.stroke();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(bell.x, -40);
    ctx.lineTo(bell.x, bell.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ornate Gothic iron shackle ring where the broken bell pivots
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bell.x, bell.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.translate(bell.x, bell.y);
    ctx.rotate(totalAngle);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, bell.chainLen);
    ctx.stroke();

    if (bellImg) {
      const bh = bell.size;
      const bw = bh * (bellImg.width / bellImg.height);
      ctx.drawImage(bellImg, -bw / 2, bell.chainLen - 10, bw, bh);
    }
    ctx.restore();
  }

  function renderLanterns(viewLeft, viewRight) {
    if (!level.lanterns) return;
    const lanternImg = assets.get('gothic_lantern');
    const cfg = ECHO.Graphics.config;
    const bloom = cfg.bloom;

    if (!cfg.lowRam) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < level.lanterns.length; i++) {
        const l = level.lanterns[i];
        if (l.x < viewLeft - 90 || l.x > viewRight + 90) continue;
        const flicker = 0.78 + Math.sin(time * 4.2 + l.phase) * 0.14 + Math.sin(time * 9.5 + l.phase) * 0.08;
        const lightY = l.y - l.height + 16;
        const r = (bloom ? 62 : 48) * flicker;
        ctx.globalAlpha = (bloom ? 0.54 : 0.44) * flicker;
        ctx.drawImage(STAMP_CYAN, l.x - r, lightY - r, r * 2, r * 2);
        if (cfg.lighting !== false) lighting.addLight(l.x, lightY, 112 * flicker, 'cyan', 0.36 * flicker);
      }
      ctx.restore();
    }

    if (lanternImg) {
      const aspect = lanternImg.width / lanternImg.height;
      const fastLant = getDprSprite('s1_gothic_lantern', lanternImg, 112 * aspect, 112);
      for (let i = 0; i < level.lanterns.length; i++) {
        const l = level.lanterns[i];
        if (l.x < viewLeft - 90 || l.x > viewRight + 90) continue;
        const lh = l.height;
        const lw = lh * aspect;
        ctx.drawImage(fastLant, l.x - lw / 2, l.y - lh + 4, lw, lh);
      }
    }
  }

  function renderRuinedArchwayBack(viewLeft, viewRight) {
    const arch = level.ruinedArchway;
    if (!arch || arch.x < viewLeft - 180 || arch.x > viewRight + 180) return;

    const archImg = assets.get('ruined_archway');
    const pulse = 0.76 + Math.sin(time * 2.6) * 0.24;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.58 * pulse;
    ctx.drawImage(STAMP_CYAN, arch.x - 98, arch.y - 88 - 98, 196, 196);
    ctx.globalAlpha = 0.38 * pulse;
    ctx.drawImage(STAMP_ICE, arch.x - 54, arch.y - 86 - 54, 108, 108);
    ctx.restore();
    if (ECHO.Graphics.config.lighting !== false) lighting.addLight(arch.x, arch.y - 86, 155 * pulse, 'cyan', 0.50 * pulse);

    if (archImg) {
      const ah = arch.h + 16;
      const aw = ah * (archImg.width / archImg.height);
      const halfSrcW = archImg.width * 0.5;
      const halfDrawW = aw * 0.5;
      ctx.drawImage(archImg, 0, 0, halfSrcW, archImg.height, arch.x - halfDrawW, arch.y - ah + 8, halfDrawW + 0.5, ah);
    }
  }

  function renderRuinedArchwayFront(viewLeft, viewRight) {
    const arch = level.ruinedArchway;
    if (!arch || arch.x < viewLeft - 180 || arch.x > viewRight + 180) return;

    const archImg = assets.get('ruined_archway');
    if (archImg) {
      const ah = arch.h + 16;
      const aw = ah * (archImg.width / archImg.height);
      const halfSrcW = archImg.width * 0.5;
      const halfDrawW = aw * 0.5;
      ctx.drawImage(archImg, halfSrcW, 0, archImg.width - halfSrcW, archImg.height, arch.x, arch.y - ah + 8, halfDrawW, ah);
    }
  }

  function renderTrees(viewLeft, viewRight) {
    const treeImg = assets.get('tree_1');
    if (!treeImg || !level.trees) return;
    const aspect = treeImg.width / treeImg.height;
    const fastTree = getDprSprite('s1_tree_1', treeImg, 188 * aspect, 188);
    const treeGust = 0.78 + Math.sin(time * 0.55) * 0.22;

    for (let i = 0; i < level.trees.length; i++) {
      const t = level.trees[i];
      if (t.x < viewLeft - 140 || t.x > viewRight + 140) continue;
      const th = 178 * t.scale;
      const tw = th * aspect;

      // Grounded root shadow seated flush on stone surface
      ctx.fillStyle = 'rgba(2, 6, 16, 0.58)';
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 3, 46 * t.scale, 7 * t.scale, 0, 0, Math.PI * 2);
      ctx.fill();

      const sway = (Math.sin(time * 1.50 + t.x * 0.02) * 0.044 + Math.sin(time * 3.1 + t.x * 0.05) * 0.013) * treeGust;
      ctx.save();
      ctx.translate(t.x, t.y + 14 * t.scale);
      ctx.transform(1, 0, sway, 1, 0, 0);
      if (t.flip) ctx.scale(-1, 1);
      ctx.drawImage(fastTree, -tw / 2, -th, tw, th);
      ctx.restore();
    }
  }

  function renderCrystals(viewLeft, viewRight) {
    if (!level.crystals || ECHO.Graphics.config.lowRam) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < level.crystals.length; i++) {
      const c = level.crystals[i];
      if (c.x < viewLeft || c.x > viewRight) continue;
      const pulse = 0.78 + Math.sin(time * 3 + c.x) * 0.22;
      const r = 42 * c.size;
      ctx.globalAlpha = 0.48 * pulse;
      ctx.drawImage(STAMP_CYAN, c.x - r, c.y - 10 - r, r * 2, r * 2);
      if (ECHO.Graphics.config.lighting !== false) lighting.addLight(c.x, c.y - 12, 85 * c.size * pulse, 'cyan', 0.34 * pulse);
    }
    ctx.restore();
  }

  // Enhanced Ground-Flush Stone Platforms with Moonlight Rim Edge Highlights & Zero Seam Look
  function renderPlatforms(viewLeft, viewRight) {
    const isS2 = currentSection === 2;
    const tileImg = isS2
      ? (assets.get('s2_stone_top') || assets.get('ground_tile'))
      : assets.get('ground_tile');
    const bodyImg = isS2
      ? (assets.get('s2_stone_body') || assets.get('ground_body'))
      : assets.get('ground_body');
    const bodyPattern = getBodyPattern(bodyImg);
    const tileAspect = tileImg ? tileImg.width / tileImg.height : 1;

    for (let i = 0; i < level.platforms.length; i++) {
      const p = level.platforms[i];
      if (p.hidden) continue;
      if (p.x + p.w < viewLeft || p.x > viewRight) continue;

      ctx.fillStyle = bodyPattern;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Left moonlight rim highlight & right deep cliff shadow
      ctx.fillStyle = 'rgba(186, 230, 253, 0.20)';
      ctx.fillRect(p.x, p.y, 2.5, p.h);
      ctx.fillStyle = 'rgba(2, 5, 14, 0.68)';
      ctx.fillRect(p.x + p.w - 4.5, p.y, 4.5, p.h);

      if (tileImg) {
        // New 4K Historical Gothic s2_stone_top.png has 52% ornate carved stone deck + 48% hanging purple vines!
        const tileH = isS2 ? Math.min(66, Math.max(56, p.h + 24)) : Math.min(54, Math.max(46, p.h + 14));
        const tileW = tileH * tileAspect;
        const fastTile = getDprSprite(`plat_top_${isS2 ? 2 : 1}_${Math.round(tileH)}`, tileImg, tileW, tileH);
        const yOff = -5;
        const endX = p.x + p.w + 4;
        const step = tileW - 2;
        const startX = Math.max(p.x - 4, Math.floor((viewLeft - p.x) / step) * step + p.x - 4);
        const drawEndX = Math.min(endX, viewRight + tileW);

        for (let tx = startX; tx < drawEndX; tx += step) {
          if (tx + tileW < p.x - 4) continue;
          const remW = endX - tx;
          if (remW < tileW) {
            const frac = Math.max(0.05, remW / tileW);
            ctx.drawImage(fastTile, 0, 0, fastTile.width * frac, fastTile.height, tx, p.y + yOff, remW, tileH);
          } else {
            ctx.drawImage(fastTile, tx, p.y + yOff, tileW, tileH);
          }
        }
      }

      // Top-cap ambient occlusion shadow beneath stone slab + crisp moonlight lip highlight
      const detailTier = (ECHO.Graphics.config && ECHO.Graphics.config.detailLevel) || 0;
      if (detailTier >= 1) {
        // Subtle under-bridge hanging moss/vine silhouettes on Section 01 bridges (Section 02 uses real 4K purple vines on s2_stone_top!)
        if (!isS2 && p.style === 'bridge' && p.w >= 110) {
          ctx.fillStyle = isS2 ? 'rgba(30, 18, 56, 0.72)' : 'rgba(10, 28, 42, 0.68)';
          const vineStep = detailTier >= 2 ? 34 : 52;
          const vStart = Math.max(p.x + 14, Math.floor((viewLeft - p.x) / vineStep) * vineStep + p.x + 14);
          const vEnd = Math.min(p.x + p.w - 14, viewRight);
          for (let vx = vStart; vx < vEnd; vx += vineStep) {
            const vLen = 7 + ((Math.abs(Math.floor(vx * 0.37)) * 11) % 13);
            const sway = Math.sin(time * 1.9 + vx * 0.04) * 2.2;
            ctx.beginPath();
            ctx.moveTo(vx - 2.5, p.y + p.h - 2);
            ctx.quadraticCurveTo(vx + sway * 0.5, p.y + p.h + vLen * 0.55, vx + sway, p.y + p.h + vLen);
            ctx.lineTo(vx + 2.2, p.y + p.h - 2);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      // Razor-sharp moonlit silver-cyan top lip + deep obsidian underside carved bevel (ZERO boxy shadows!)
      ctx.fillStyle = detailTier >= 2 ? 'rgba(224, 242, 254, 0.34)' : 'rgba(186, 230, 253, 0.24)';
      ctx.fillRect(p.x + 2, p.y - 1, Math.max(0, p.w - 4), 1.5);
      if (p.h <= 45) {
        ctx.fillStyle = 'rgba(2, 4, 12, 0.62)';
        ctx.fillRect(p.x + 1, p.y + p.h - 2, Math.max(0, p.w - 2), 2.5);
      }
    }
  }

  function render() {
    const now = performance.now();
    const frameDeltaMs = now - fpsPrevTs;
    fpsPrevTs = now;
    if (frameDeltaMs > 1.0) {
      // A frame slower than 250ms used to be silently discarded, so the pill
      // froze at its last good value (~60) while the game ran at <4 FPS.
      // Count it as a 250ms sample instead, so the FPS reading falls honestly.
      const sampleMs = Math.min(frameDeltaMs, 250.0);
      if (fpsBufCount < FPS_BUF_LEN) {
        fpsFrameBuf[fpsBufIdx] = sampleMs;
        fpsBufSum += sampleMs;
        fpsBufCount++;
      } else {
        fpsBufSum -= fpsFrameBuf[fpsBufIdx];
        fpsFrameBuf[fpsBufIdx] = sampleMs;
        fpsBufSum += sampleMs;
      }
      fpsBufIdx = (fpsBufIdx + 1) % FPS_BUF_LEN;
      currentFrameMs = fpsBufSum / fpsBufCount;
      currentFps = Math.max(1, Math.min(240, Math.round(1000 / Math.max(1, currentFrameMs))));
    }

    if (now - fpsAdaptTs >= 500) {
      fpsAdaptTs = now;
      // Smart Tiered Adaptive Performance Scaler (Never interferes with ultra/extremely_ultra or 30 FPS 2GB RAM lock!)
      const isUltraTier = ECHO.Graphics.preset === 'ultra' || ECHO.Graphics.preset === 'extremely_ultra';
      const targetFloor = (loop.targetFps === 30) ? 24 : 44;
      const recoverCeiling = (loop.targetFps === 30) ? 29 : 55;
      if (ECHO.Graphics.adaptiveEnabled && !isUltraTier && !isLoadingSection && !loop.paused && !cinematic.active && !(story && story.isActive()) && !(parallax.isTitanCinematicActive && parallax.isTitanCinematicActive())) {
        if (currentFps < targetFloor) {
          lowFpsStreak++;
          highFpsStreak = 0;
          if (lowFpsStreak >= 3) {
            lowFpsStreak = 0;
            if (adaptiveTier < 2) {
              adaptiveTier++;
              const targetSc = ECHO.Graphics.preset === 'low' ? 0.72 : 0.78;
              if (adaptiveTier === 2 && adaptiveScale > targetSc) {
                adaptiveScale = targetSc;
                resizeCanvas();
              }
            }
          }
        } else if (currentFps >= recoverCeiling && adaptiveTier > 0) {
          highFpsStreak++;
          lowFpsStreak = 0;
          if (highFpsStreak >= 8) {
            highFpsStreak = 0;
            adaptiveTier--;
            if (adaptiveTier === 0 && adaptiveScale < 1.0) {
              adaptiveScale = 1.0;
              resizeCanvas();
            }
          }
        } else {
          lowFpsStreak = 0;
        }
      }
    }

    const cfg = ECHO.Graphics.config;

    // Ironclad frame-start Canvas state reset (prevents transform zoom stacking or blend mode leaks!)
    ctx.setTransform(activeDpr, 0, 0, activeDpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // Apply subtle controlled cinematic zoom cleanly centered on viewport
    const rawZoom = Number.isFinite(camera.zoom) ? camera.zoom : 1.0;
    const zoom = Math.max(1.0, Math.min(1.16, rawZoom));
    const useZoom = Math.abs(zoom - 1.0) > 0.001;

    ctx.save();
    if (useZoom) {
      ctx.translate(viewWidth * 0.5, viewHeight * 0.5);
      ctx.scale(zoom, zoom);
      ctx.translate(-viewWidth * 0.5, -viewHeight * 0.5);
    }

    parallax.renderBackground(ctx, camera, level, time, cfg);
    // V35: the backlit valley mist band draws in Section 2 only —
    // Section 1 mist is FULLY removed (Jalitha).
    if (currentSection === 2 && lighting.renderBacklitValleyMist) {
      lighting.renderBacklitValleyMist(ctx, time, cfg);
    }

    const camX = camera.x + camera.offsetX;
    const camY = camera.y + camera.offsetY;
    const viewLeft = camX - 180;
    const viewRight = camX + viewWidth + 180;

    // Register dynamic lights when lighting OR Dark Horror Shader is active (carves realistic light pools!)
    if (cfg.lighting !== false || cfg.darkShader !== false) {
      const pCx = player.x + player.width * 0.5;
      const pCy = player.y + player.height * 0.45;
      if (player.isRespawning) {
        const rp = 1 - Math.max(0, player.respawnTimer) / Math.max(0.01, player.respawnDuration);
        const strikeGlow = rp < 0.22 ? (rp / 0.22) * 0.35 : Math.max(0, 1 - (rp - 0.22) / 0.72) * 0.72;
        lighting.addLight(pCx, pCy, 155, 'cyan', strikeGlow);
        lighting.addLight(pCx, pCy - 20, 120, 'violet', strikeGlow * 0.55);
      } else if (player.dashTimer > 0) {
        const boltFlicker = 0.88 + Math.sin(time * 80) * 0.12;
        lighting.addLight(pCx, pCy, 138 * boltFlicker, 'cyan', 0.62 * boltFlicker);
        lighting.addLight(pCx - player.dashDir * 44, pCy, 112 * boltFlicker, 'violet', 0.40 * boltFlicker);
      } else if (player.dashRetract || (player.lightningTrails && player.lightningTrails.length > 0)) {
        lighting.addLight(pCx, pCy, 115, 'cyan', 0.42);
      } else if (player.attackTimer > 0 || player.bladeChargeTime > 0.14) {
        lighting.addLight(pCx + player.facing * 26, pCy, 115, 'cyan', 0.44);
      } else if (!player.isDead) {
        // Subtle crisp rim light (no giant spotlight halo around Nero!)
        lighting.addLight(pCx, pCy, 48 + player.signalBoost * 24, 'ice', 0.07 + player.signalBoost * 0.20);
      }
      worldObjects.registerLights(lighting, level, time, viewLeft, viewRight);
      for (let i = 0; i < enemies.length; i++) {
        enemies[i].registerLights(lighting, viewLeft, viewRight);
      }
      if (golemBoss) golemBoss.registerLights(lighting, viewLeft, viewRight);
      if (story) story.registerLights(lighting, time);
    }

    const viewTop = camY - 36;

    ctx.save();
    ctx.translate(-camX, -camY);

    renderBridgeArches(viewLeft, viewRight);
    renderTrees(viewLeft, viewRight);
    worldObjects.renderAtmosphericPropsBehind(ctx, level, time, viewLeft, viewRight, cfg.bloom, cfg);
    renderRuinedArchwayBack(viewLeft, viewRight);
    renderLanterns(viewLeft, viewRight);
    renderCrystals(viewLeft, viewRight);
    renderPlatforms(viewLeft, viewRight);
    renderBrokenBell(viewLeft, viewRight);
    if (lighting.renderWorldShadows) {
      lighting.renderWorldShadows(ctx, level, player, enemies, golemBoss, camX, viewLeft, viewRight, cfg);
    }

    worldObjects.renderObjectsBehindPlayer(ctx, time, viewLeft, viewRight, cfg.bloom, viewTop);

    const moteCap = cfg.moteCount !== undefined ? cfg.moteCount : (cfg.lowRam ? 0 : motes.length);
    if (moteCap > 0) {
      ctx.fillStyle = cfg.bloom ? 'rgba(186, 230, 253, 0.72)' : 'rgba(125, 211, 252, 0.65)';
      const mLim = Math.min(motes.length, moteCap);
      for (let i = 0; i < mLim; i++) {
        const mt = motes[i];
        if (mt.x < viewLeft || mt.x > viewRight) continue;
        ctx.fillRect(mt.x, mt.y, mt.r * 1.4, mt.r * 1.4);
      }
    }

    for (let i = 0; i < enemies.length; i++) {
      const en = enemies[i];
      if (en.removed) continue;
      if (en.x + 170 < viewLeft || en.x - 170 > viewRight) continue;
      en.render(ctx);
    }
    if (golemBoss) golemBoss.render(ctx, time);

    if (story && story.renderBackdropDim) story.renderBackdropDim(ctx, camX, camY, viewWidth, viewHeight);
    if (story) story.renderWorld(ctx, time, cfg);
    player.render(ctx);
    if (story && story.renderWorldEffectsFront) story.renderWorldEffectsFront(ctx, time);
    if (story && story.renderOverheadBubble) story.renderOverheadBubble(ctx, player, camX, camY, viewWidth, time);
    renderRuinedArchwayFront(viewLeft, viewRight);
    worldObjects.renderObjectsInFrontOfPlayer(ctx, time, viewLeft, viewRight, cfg);
    effects.render(ctx, viewLeft, viewRight);
    particles.render(ctx, viewLeft, viewRight);

    ctx.restore();

    if (cfg.darkShader !== false && lighting.renderDarknessMask) {
      lighting.renderDarknessMask(ctx, camX, camY, player, level, currentSection, story, golemBoss, time, cfg);
    }

    if (cfg.lighting !== false || cfg.darkShader !== false) {
      lighting.renderWorldLights(ctx, camX, camY, cfg);
    }

    parallax.renderForeground(ctx, camera, time, cfg);

    ctx.restore(); // End controlled camera zoom

    // 100% CORS-Proof GPU Filmic Gothic Realism Post-Pass (Overlay S-Curve + Obsidian Crush + Selective Bloom!)
    if (cfg.darkShader !== false && lighting.renderGothicRealismPass) {
      lighting.renderGothicRealismPass(ctx, canvas, cfg);
    }

    // Dark Horror Threat Shader & Cinema Grading (Active on ALL tiers when Dark Shader is ON!)
    if (cfg.darkShader !== false || (cfg.screenGrading !== false && !cfg.lowRam)) {
      lighting.renderScreenGrading(ctx, cfg, time);
    }

    if (player.isDead && player.deathCause === 'hazard') {
      const dp = 1 - Math.max(0, player.deathTimer) / Math.max(0.01, player.deathDuration);
      if (dp < 0.28) {
        ctx.fillStyle = `rgba(185, 28, 28, ${(1 - dp / 0.28) * 0.24})`;
        ctx.fillRect(0, 0, viewWidth, viewHeight);
      }
    }

    if (deathVeilAlpha > 0.01) {
      ctx.fillStyle = `rgba(2, 6, 16, ${deathVeilAlpha})`;
      ctx.fillRect(0, 0, viewWidth, viewHeight);
    }

    if (golemBoss) golemBoss.renderBossHud(ctx, viewWidth, viewHeight);
    if (parallax.renderTitanSubtitle) parallax.renderTitanSubtitle(ctx, viewWidth, viewHeight);
    if (story) story.renderOverlay(ctx, viewWidth, viewHeight);
    cinematic.renderOverlay(ctx, viewWidth, viewHeight, parallax);

    // Sync Live Real Rolling FPS Pill (120ms cadence -> crisp real-time readout, 1-tap toggle anytime!)
    if (fpsPillEl && fpsPillTextEl && now - fpsHudSyncTs >= 120) {
      fpsHudSyncTs = now;
      const showFpsHud = ECHO.Graphics.options.showFps !== false;
      fpsPillEl.classList.toggle('collapsed', !showFpsHud);
      if (showFpsHud) {
        const rMode = String(ECHO.Graphics.options.resolutionMode || 'auto').toLowerCase();
        const resTag = rMode === 'auto' ? `AUTO ${canvas.height}p` : rMode.toUpperCase();
        const scaleTag = adaptiveScale < 0.99 ? ` (${Math.round(adaptiveScale * 100)}%)` : '';
        // Never show a stale "~60 FPS" while the game is stalled: the loop
        // heartbeat (lastUpdateDone) proves whether update() is still running.
        // (Not while paused — a paused game is stalled by design, not broken.)
        const stalled = loop && !loop.paused && loop.lastUpdateDone > 0 && (now - loop.lastUpdateDone > 500);
        const fpsLabel = stalled ? 'STALLED' : `${currentFps} FPS`;
        fpsPillTextEl.textContent = `${fpsLabel} • ${cfg.label} • ${resTag}${scaleTag}`;
        fpsPillEl.classList.toggle('fps-good', currentFps >= 48);
        fpsPillEl.classList.toggle('fps-mid', currentFps >= 28 && currentFps < 48);
        fpsPillEl.classList.toggle('fps-low', currentFps < 28);
      } else {
        fpsPillTextEl.textContent = 'FPS';
      }
    }
  }

  const loop = new ECHO.GameLoop(update, render);
  // Reset the FPS clock on every resume so the first post-resume frame
  // (always >250ms after a pause) is not silently discarded.
  loop.onResume = () => { resetFpsClock(); };
  applyGraphicsSideEffects();

  if (btnPause) {
    btnPause.addEventListener('click', (e) => {
      if (performance.now() < pauseGuardUntil || document.body.classList.contains('in-cinematic')) {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        return;
      }
      input.clearAll();
      loop.setPaused(true);
      if (pauseOverlay) pauseOverlay.classList.remove('hidden');
      if (audio) audio.playGameSfx('ui_pause_open'); // V30: pause menu opens — soft modern whoosh
    });
  }
  if (btnResume) {
    btnResume.addEventListener('click', () => {
      if (pauseOverlay) pauseOverlay.classList.add('hidden');
      resetFpsClock();
      loop.setPaused(false);
      // V32: resume the music too — after Android backgrounded the
      // tab the <audio> element is paused and Resume is the moment
      // the player comes back. resumeMusic() no-ops if already playing.
      if (audio) audio.resumeMusic();
      if (audio) audio.playGameSfx('ui_pause_close'); // V30: pause menu closes — soft modern whoosh
    });
  }
  // V30: one delegated click sound for every other button inside the pause
  // overlay (quality / resolution / language / toggles / Section 02 /
  // fullscreen / restart). btn-resume is excluded — it plays ui_pause_close.
  if (pauseOverlay) {
    pauseOverlay.addEventListener('click', (e) => {
      const t = e.target && e.target.closest ? e.target.closest('button') : null;
      if (t && t.id !== 'btn-resume' && audio) audio.playGameSfx('ui_click');
    });
  }
  if (btnRestart) btnRestart.addEventListener('click', restartCurrentSection);
  if (btnReplay) btnReplay.addEventListener('click', restartCurrentSection);
  if (btnJumpS2) btnJumpS2.addEventListener('click', () => enterSection02WithLoading(true));
  const toggleFullscreenMode = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };
  if (btnFullscreen) btnFullscreen.addEventListener('click', toggleFullscreenMode);

  // TEMP DEV TESTING BUTTONS (Plain side FS + Instant Skip — remove before public release!)
  const devBtnFs = document.getElementById('dev-btn-fs');
  const devBtnSkip = document.getElementById('dev-btn-skip');
  if (devBtnFs) {
    devBtnFs.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleFullscreenMode();
    });
  }
  if (devBtnSkip) {
    devBtnSkip.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ECHO.guardPause(600);
      if (cinematic.active) {
        cinematic.skip(player, camera, level, viewWidth, viewHeight);
      } else if (story && story.isActive()) {
        story.skipSequence();
      } else if (parallax.isTitanCinematicActive && parallax.isTitanCinematicActive()) {
        parallax.skipTitanCinematic();
      }
    });
    devBtnSkip.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
  }

  // Auto-pause cleanly when switching apps/tabs on Android to prevent unfair deaths & save battery!
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !loop.paused && !isLoadingSection) {
      loop.setPaused(true);
      if (pauseOverlay && (!completeOverlay || completeOverlay.classList.contains('hidden'))) {
        pauseOverlay.classList.remove('hidden');
      }
    } else if (!document.hidden) {
      // V32: Android Chrome pauses <audio> when the tab is hidden;
      // the game loop resumes from the pause overlay, but nothing
      // ever resumed the music — it stayed silent after one app
      // switch (the S1 "music never plays again" bug). Resume it
      // here AND on btn-resume; resumeMusic() is a safe no-op when
      // the music is already playing.
      if (audio) audio.resumeMusic();
    }
  });

  // Deterministic Minimalist Boot Preloader
  if (loadingOverlay) loadingOverlay.classList.remove('hidden', 'fade-out');
  if (loadingFill) loadingFill.style.width = '10%';

  assets.loadManifest(BOOT_MANIFEST, (done, total) => {
    const pct = Math.min(100, Math.max(10, Math.round((done / total) * 100)));
    if (loadingFill) loadingFill.style.width = `${pct}%`;
  }).then(() => {
    if (loadingOverlay) {
      loadingOverlay.classList.add('fade-out');
      setTimeout(() => loadingOverlay.classList.add('hidden'), 820);
    }
    // Fresh launch starts at the beginning of Section 01 -> always play full Opening + Nyra Intro cleanly!
    if (story) story.resetForSection(1, player, true);
    cinematic.startOpening(level, player, camera, viewWidth, viewHeight, () => {
      if (currentSection === 1 && story) {
        // V39: Chapter 1 title card AFTER the Nyra cutscene. The
        // intro (omen + dialogue + power bestowing) plays fully
        // first; the card shows when StorySystem completes it
        // (natural end or skip), over the running game. If the
        // intro cannot start at all, show the card directly so it
        // is never lost.
        const introRefs = { player, camera, level, particles, lighting, input, cinematic, showToast };
        const started = story.startNyraIntro(introRefs, true, () => {
          if (currentSection === 1) cinematic.showChapterCard(audio, null);
        });
        if (!started && currentSection === 1) cinematic.showChapterCard(audio, null);
        // V41 LETTERBOX (root-cause fix): _finishOpening treats a
        // truthy return as "handed off to StorySystem" and keeps
        // cinema mode (in-cinematic stays ON, Nero stays locked).
        // Returning false here used to make it run the non-handoff
        // path — setObjective() -> _syncDomState() stripped the class
        // startNyraIntro had JUST added, so the full HUD stayed
        // visible through the whole Nyra dialogue.
        return started;
      }
      return false;
    });
    resetFpsClock();
    loop.start();
  }).catch((err) => {
    // Boot used to have no .catch(): a throw here meant the loop never
    // started, the loading overlay had already faded, and the FPS pill still
    // showed its hard-coded "60 FPS". Start the loop anyway so the game can
    // render, and tell the player to refresh if assets failed.
    try { console.error('[Boot] load failed', err); } catch (_) {}
    if (loadingOverlay) loadingOverlay.classList.add('hidden');
    if (typeof showToast === 'function') showToast('LOAD ERROR — PLEASE REFRESH THE PAGE');
    try { resetFpsClock(); loop.start(); } catch (_) {}
  });
  // __CAPTURE_SHIM__ (STAGING ONLY — real-screenshot capture harness; NOT part of any pack, never shipped)
  window.__ECHO_DEBUG = {
    state() {
      try {
        return { section: currentSection, px: player ? player.x : null, py: player ? player.y : null,
          camX: camera ? camera.x : null, camY: camera ? camera.y : null,
          cinematic: !!(cinematic && cinematic.active),
          storyActive: !!(story && story.isActive && story.isActive()),
          paused: (typeof loop !== 'undefined' && loop) ? !!loop.paused : null,
          loading: isLoadingSection, dead: player ? !!player.isDead : null,
          preset: (window.ECHO && window.ECHO.Graphics) ? (window.ECHO.Graphics.preset || window.ECHO.Graphics.currentPreset || null) : null };
      } catch (e) { return { error: String(e && e.message) }; }
    },
    skipAll() {
      try { if (cinematic && cinematic.active) cinematic.skip(player, camera, level, viewWidth, viewHeight); } catch (e) { return 'cin-err:' + e.message; }
      try { if (story && story.isActive && story.isActive()) story.skipSequence(); } catch (e) { return 'story-err:' + e.message; }
      return 'ok';
    },
    // STAGING ONLY (v33 verify): skip ONLY the opening cinematic, WITHOUT
    // touching the story — so the Nyra intro dialogue appears with NO user
    // gesture yet, letting the test tap the dialogue box (stopPropagation)
    // as the very first gesture. Direct JS call: no pointerdown/keydown.
    skipOpening() {
      try { if (cinematic && cinematic.active) cinematic.skip(player, camera, level, viewWidth, viewHeight); } catch (e) { return 'cin-err:' + e.message; }
      return 'ok';
    },
    enterS2() { enterSection02WithLoading(false); return 'ok'; },
    // Suppress the Titan cutscene for captures: the Zone 2 bridge (x2378-2666)
    // is a Titan trigger, so placing Nero at x2550 would start the ~17s
    // cinematic (HUD hidden, Titan dialogue) mid-shoot. Staging only.
    noTitan() {
      try {
        if (parallax) {
          parallax._titanSeen = true;
          if (parallax.abortTitanCinematic) parallax.abortTitanCinematic();
          if (parallax.skipTitanCinematic && parallax.isTitanCinematicActive && parallax.isTitanCinematicActive()) parallax.skipTitanCinematic();
        }
        if (player && player.setCinematicMode) player.setCinematicMode(false);
        document.body.classList.remove('in-cinematic');
      } catch (e) { return 'noTitan-err:' + e.message; }
      return 'ok';
    },
    place(x, y) { player.reset(x, y); camera.snapTo(player, level.worldWidth, level.worldHeight); return 'ok'; },
    // Hide the S2 arrival overhead bubble for clean shots (staging only).
    hideBubble() { try { if (story && story.hideOverheadBubble) story.hideOverheadBubble(); } catch (e) {} return 'ok'; },
    // STAGING ONLY: read the game instance's own AudioManager (local `audio`).
    audioState() {
      try {
        if (!audio) return { hasAudio: false };
        return { hasAudio: true, unlocked: audio.unlocked,
          ctxState: audio.ctx ? audio.ctx.state : 'no-ctx',
          buffers: [...audio.buffers.keys()].sort(),
          ambRunning: !!audio._ambRunning,
          ambSection: audio._ambSection || 0,
          ambNodes: (audio._ambNodes || []).length,
          ambPending: audio._ambPendingSection || 0,
          musicKey: audio._musicKey || null,
          musicPending: audio._musicPendingKey || null,
          musicVol: audio._musicActive ? +audio._musicActive.volume.toFixed(2) : null,
          musicPaused: audio._musicActive ? audio._musicActive.paused : null,
          musicTime: audio._musicActive ? +audio._musicActive.currentTime.toFixed(2) : null, // V39: verify music restart (currentTime ~0 after restart)
          musicSrc: audio._musicActive ? (audio._musicActive.currentSrc || '').split('/').pop() : null };
      } catch (e) { return { error: e.message }; }
    },
    // V29 staging only: Titan pound test helpers.
    armTitanCounter() {
      try {
        if (!parallax || parallax.__slamWrapped) return 'already';
        const prev = parallax.onTitanSlam;
        window.__titanSlams = 0;
        parallax.onTitanSlam = (vol) => { window.__titanSlams++; if (prev) prev(vol); };
        parallax.__slamWrapped = true;
        return 'ok';
      } catch (e) { return 'err:' + e.message; }
    },
    titanSlams() { return window.__titanSlams || 0; },
    reviveTitan() {
      try {
        if (!parallax || !parallax.titan) return 'no-titan';
        parallax._titanSeen = false;
        const t = parallax.titan;
        t.state = 'pounding'; t.alpha = 0; t.stateTimer = 0;
        t.slamPause = 0.5; t.slamImpactDone = false; t.animFrame = 0;
        t.cinematicActive = false;
        return 'ok';
      } catch (e) { return 'err:' + e.message; }
    },
    titanState() {
      try {
        const t = parallax.titan;
        return t ? { state: t.state, alpha: +t.alpha.toFixed(2), cinematic: !!t.cinematicActive } : null;
      } catch (e) { return { error: e.message }; }
    },
    // V32 staging only: full music-element state (both <audio> els).
    musicEls() {
      try {
        if (!audio) return { hasAudio: false };
        const el = (e) => e ? { paused: e.paused, vol: +e.volume.toFixed(2), t: +e.currentTime.toFixed(2), ready: e.readyState, src: (e.currentSrc || '').split('/').pop() } : null;
        return { key: audio._musicKey || null, muted: !!audio.muted, musicVolume: audio.musicVolume,
          fadeActive: !!audio._musicFadeTimer, pending: audio._musicPendingKey || null,
          A: el(audio._musicA), B: el(audio._musicB),
          activeIsA: audio._musicActive === audio._musicA, activeIsB: audio._musicActive === audio._musicB };
      } catch (e) { return { error: e.message }; }
    },
    // V32 staging only: call the hmm rotation directly (black-box
    // check: playHmm 30x per character, collect the distinct keys
    // logged — all 5 slots must appear, proving all 12 files decoded).
    playHmm(who) { try { if (audio && audio.playHmm) { audio.playHmm(who); return 'ok'; } return 'no-audio'; } catch (e) { return 'err:' + e.message; } },
    // V32 staging only: pause the active music element (simulates
    // Android Chrome pausing <audio> when the tab is backgrounded).
    pauseMusicEl() { try { if (audio && audio._musicActive) { audio._musicActive.pause(); return 'paused'; } return 'no-el'; } catch (e) { return 'err:' + e.message; } },
    // V32 staging only: call resumeMusic / crossfadeTo directly.
    resumeMusic() { try { if (audio && audio.resumeMusic) { audio.resumeMusic(); return 'ok'; } return 'no-audio'; } catch (e) { return 'err:' + e.message; } },
    xfade(key, s) { try { if (audio && audio.crossfadeTo) { audio.crossfadeTo(key, s); return 'ok'; } return 'no-audio'; } catch (e) { return 'err:' + e.message; } },
    gfx() {
      try {
        const c = window.ECHO && window.ECHO.Graphics ? window.ECHO.Graphics.config : null;
        return c ? { preset: window.ECHO.Graphics.preset, fogEnabled: window.ECHO.Graphics.options.fogEnabled, fogCount: c.fogCount, leafCount: c.leafCount } : null;
      } catch (e) { return { error: e.message }; }
    },
    // V32 staging only: count real mist draws + veil bake state.
    mist() {
      try {
        return { veilReady: !!parallax._mistVeil, banksReady: parallax._mistBanks ? Object.keys(parallax._mistBanks) : [],
          fogBanks: parallax.fogBanks ? parallax.fogBanks.length : 0, section: parallax.activeSection };
      } catch (e) { return { error: e.message }; }
    },
    // V38 staging only: Section 1 rebuild state — cinematic/card/
    // bird, leaf counts per preset, moon screen rect, music volume.
    v38() {
      try {
        const cin = (cinematic && cinematic.v38Debug) ? cinematic.v38Debug() : null;
        const cfg = (window.ECHO && window.ECHO.Graphics) ? window.ECHO.Graphics.config : null;
        const leafArr = parallax && parallax.leaves ? parallax.leaves.length : null;
        const effLeaf = cfg ? cfg.leafCount : null;
        return { cin, preset: cfg ? (window.ECHO.Graphics.preset || null) : null,
          leafArray: leafArr, effLeafCount: effLeaf,
          s1LeafRender: (leafArr !== null && effLeaf !== null) ? Math.min(leafArr, effLeaf + 30) : null,
          s2LeafRender: (leafArr !== null && effLeaf !== null) ? Math.min(leafArr, effLeaf) : null,
          moon: parallax && parallax._moonScreen ? { x: Math.round(parallax._moonScreen.x), y: Math.round(parallax._moonScreen.y), r: Math.round(parallax._moonScreen.r) } : null,
          musicVolume: audio ? audio.musicVolume : null,
          musicDuck: audio ? audio.musicDuck : null,
          playerCinematic: player ? !!player.cinematicMode : null };
      } catch (e) { return { error: e.message }; }
    },
    // V39 staging only: Nyra intro phase (verification only).
    storyPhase() {
      try {
        return { active: !!(story && story.isActive && story.isActive()),
          sequenceId: story ? story.sequenceId : null,
          phase: story ? story.phase : null,
          phaseTimer: story ? +story.phaseTimer.toFixed(2) : null,
          lineIdx: story ? story.lineIdx : null,
          nyraIntroDone: story ? !!story.flags.nyraIntroDone : null,
          cardCbPending: story ? (story._nyraIntroOnComplete ? true : false) : null };
      } catch (e) { return { error: e.message }; }
    },
  };
})(window.ECHO);
