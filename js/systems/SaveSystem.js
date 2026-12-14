window.ECHO = window.ECHO || {};

(function (ECHO) {
  const STORAGE_KEY = 'echo_last_signal_save_v12';
  const LEGACY_KEY = 'echo_last_signal_save_v11';

  const DEFAULT_GFX_OPTS = {
    resolutionMode: null,   // null = use smart device default (1080p on 4GB RAM, auto otherwise)
    resolutionScale: 1.0,
    bloomEnabled: null,     // null = follow preset default; true/false = user override
    envFxEnabled: true,     // Rain, falling petals, cathedral embers, mist, fireflies
    adaptiveFps: true,      // Auto-protect FPS on budget phones
    showFps: true,
    darkShader: true        // Realistic Dynamic Shadows & Dark Horror Atmosphere Shader
  };

  const DEFAULT_STORY_FLAGS = {
    nyraIntroDone: false,
    // V5: these are REPLAYABLE cutscene flags, not once-forever flags.
    // They are cleared on in-game Restart and on a fresh Section 02
    // entry from Section 01 (StorySystem.resetReplayableCutsceneFlags),
    // so the cutscenes replay in a new run. They are PRESERVED on
    // death, respawn, reload and statue-Continue, so already-seen
    // cutscenes stay skipped inside one visit.
    // V6: the rune-gate whisper flag was removed with the whisper itself.
    s2TitanMet: false,
    // Titan cutscene in Section 02: once watched (completed or skipped),
    // it must not play again within the same Section 02 visit — even after
    // death, respawn, reload or statue-Continue. A fresh entry into
    // Section 02 from Section 01, or an in-game Restart, clears this flag
    // (V4/V5, see ParallaxRenderer.clearTitanSeen) so the Titan returns.
    // Old saves merge this as false, so it plays once more, then once
    // per visit.
    titanCutsceneSeen: false,
    s2BossPostShown: false
  };

  const DEFAULT_SKILLS = {
    dash: false,
    bind: false,
    invis: false
  };

  const DEFAULT_SAVE = {
    version: 14,
    subtitleLang: 'si',
    section: 1,
    unlockedSection: 1,
    statueId: null,
    spawnX: null,
    spawnY: null,
    coins: 0,
    memoryFragments: 0,
    defeatedBosses: [],
    storyFlags: { ...DEFAULT_STORY_FLAGS },
    unlockedSkills: { ...DEFAULT_SKILLS },
    graphicsPreset: null,
    graphicsOptions: { ...DEFAULT_GFX_OPTS },
    audio: { bgm: 1.0, sfx: 0.9, muted: false } // V32: bgm default 1.0 (was 0.7) — music too quiet on her phone; main.js also forces musicVolume 1.0 at boot so old saves are covered too
  };

  const KNOWN_PRESETS = ['extremely_ultra', 'ultra', 'high', 'medium', 'low'];
  const _isFiniteNum = (v) => typeof v === 'number' && Number.isFinite(v);

  const SaveSystem = {
    // Last successfully parsed save (in memory). Used by save() so a corrupt
    // stored value is never overwritten with defaults — the stored bytes are
    // only replaced by a valid new save.
    _lastGood: null,

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
        if (!raw) {
          return {
            ...DEFAULT_SAVE,
            storyFlags: { ...DEFAULT_STORY_FLAGS },
            unlockedSkills: { ...DEFAULT_SKILLS },
            graphicsOptions: { ...DEFAULT_GFX_OPTS },
            audio: { ...DEFAULT_SAVE.audio },
            defeatedBosses: []
          };
        }
        const parsed = JSON.parse(raw);
        // A parsed value must be a plain object; anything else is corrupt.
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('bad save shape');
        // Per-field validation: a single bad value (NaN/Infinity/wrong type)
        // must never poison position, physics or section logic. JSON cannot
        // even store NaN/Infinity (they become null), but an in-memory or
        // hand-edited value can still reach here — validate everything.
        const section = parsed.section === 2 ? 2 : 1;
        const unlockedSection = _isFiniteNum(parsed.unlockedSection)
          ? Math.max(1, Math.min(2, Math.floor(parsed.unlockedSection))) : 1;
        const spawnX = _isFiniteNum(parsed.spawnX) ? parsed.spawnX : null;
        const spawnY = _isFiniteNum(parsed.spawnY) ? parsed.spawnY : null;
        const coins = _isFiniteNum(parsed.coins) && parsed.coins >= 0 ? Math.floor(parsed.coins) : 0;
        const memoryFragments = _isFiniteNum(parsed.memoryFragments) && parsed.memoryFragments >= 0
          ? Math.floor(parsed.memoryFragments) : 0;
        const graphicsPreset = KNOWN_PRESETS.includes(parsed.graphicsPreset) ? parsed.graphicsPreset : null;
        const audio = { ...DEFAULT_SAVE.audio, ...(parsed.audio || {}) };
        if (!_isFiniteNum(audio.bgm) || audio.bgm < 0 || audio.bgm > 1) audio.bgm = DEFAULT_SAVE.audio.bgm;
        if (!_isFiniteNum(audio.sfx) || audio.sfx < 0 || audio.sfx > 1) audio.sfx = DEFAULT_SAVE.audio.sfx;
        audio.muted = !!audio.muted;
        const merged = {
          ...DEFAULT_SAVE,
          ...parsed,
          section,
          unlockedSection,
          spawnX,
          spawnY,
          coins,
          memoryFragments,
          graphicsPreset,
          storyFlags: { ...DEFAULT_STORY_FLAGS, ...(parsed.storyFlags || {}) },
          unlockedSkills: { ...DEFAULT_SKILLS, ...(parsed.unlockedSkills || {}) },
          graphicsOptions: { ...DEFAULT_GFX_OPTS, ...(parsed.graphicsOptions || {}) },
          audio,
          defeatedBosses: Array.isArray(parsed.defeatedBosses) ? parsed.defeatedBosses : []
        };
        this._lastGood = merged;
        return merged;
      } catch (_) {
        return {
          ...DEFAULT_SAVE,
          storyFlags: { ...DEFAULT_STORY_FLAGS },
          unlockedSkills: { ...DEFAULT_SKILLS },
          graphicsOptions: { ...DEFAULT_GFX_OPTS },
          audio: { ...DEFAULT_SAVE.audio },
          defeatedBosses: []
        };
      }
    },

    save(patch) {
      try {
        // If the stored value is corrupt JSON, base the write on the last
        // good in-memory save instead of defaults, so saving never destroys
        // the only copy of the player's progress.
        let base = null;
        try {
          const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
          if (raw) JSON.parse(raw);
        } catch (_) {
          base = this._lastGood;
        }
        const current = base || this.load();
        const next = {
          ...current,
          ...patch,
          storyFlags: patch && patch.storyFlags
            ? { ...current.storyFlags, ...patch.storyFlags }
            : current.storyFlags,
          unlockedSkills: patch && patch.unlockedSkills
            ? { ...current.unlockedSkills, ...patch.unlockedSkills }
            : current.unlockedSkills,
          graphicsOptions: patch && patch.graphicsOptions
            ? { ...current.graphicsOptions, ...patch.graphicsOptions }
            : current.graphicsOptions,
          audio: patch && patch.audio
            ? { ...current.audio, ...patch.audio }
            : current.audio,
          updatedAt: Date.now()
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        this._lastGood = next;
        return true;
      } catch (_) {
        return false;
      }
    },

    clearProgress() {
      try {
        const cur = this.load();
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          ...DEFAULT_SAVE,
          storyFlags: { ...DEFAULT_STORY_FLAGS },
          unlockedSkills: { ...DEFAULT_SKILLS },
          graphicsPreset: cur.graphicsPreset,
          graphicsOptions: cur.graphicsOptions,
          audio: cur.audio
        }));
      } catch (_) {}
    }
  };

  ECHO.SaveSystem = SaveSystem;
})(window.ECHO);
