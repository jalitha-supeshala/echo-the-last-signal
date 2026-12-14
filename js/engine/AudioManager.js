window.ECHO = window.ECHO || {};

(function (ECHO) {
  class AudioManager {
    constructor() {
      this.ctx = null;
      this.buffers = new Map();
      this.bgmEl = null;
      this.voiceEl = null;
      this.bgmVolume = 0.45;
      this.voiceVolume = 1.0;
      this.sfxVolume = 0.85;
      // V31: music channel — separate master volume for the 3 music
      // tracks (S1 loud/prominent at game start, per Jalitha).
      // V32: 1.0 — v31's 0.85 (and the save's 0.7) left all three
      // tracks too quiet on Jalitha's phone; the masters are already
      // loud (-11 to -12 LUFS, ~0 dBTP), so the channel must run full.
      // V35: 1.0 -> 0.92 — a small trim for the overall mix balance
      // (Jalitha: "sound thawa poddk balance karanna"); still
      // prominent, but leaves headroom for Titan/boss/SFX clarity.
      // musicDuck is a SEPARATE multiplier (1.0 = full) used by the
      // Titan-cutscene duck in main.js — it never changes musicVolume.
      // V42: musicBoost is the same idea for CUTSCENES (1.0 = off):
      // story/Titan cutscenes raise the music, gameplay never does.
      // The per-track MUSIC_DEFS vol is now honoured too (it was dead
      // data — _musicVol() never read it), so S2 can sit lower than S1.
      this.musicVolume = 0.92;
      this.musicDuck = 1.0;
      this.musicBoost = 1.0;
      this.muted = false;
      this.unlocked = false;
      this._musicA = null;
      this._musicB = null;
      this._musicActive = null; // the <audio> element currently audible
      this._musicKey = null;    // which track the active element plays
      this._musicFadeTimer = null;
      this._musicPendingKey = null;
      this._musicPendingFade = 0;
    }

    unlock() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !this.ctx) {
        try { this.ctx = new AC(); } catch (_) {}
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
      // V28: a preload asked for before the first tap resumes here.
      if (this._sfxPreloadPending) this.preloadSfx();
      // V28: a Section 2 ambience start asked for before unlock resumes here.
      if (this._ambPendingSection) { const s = this._ambPendingSection; this._ambPendingSection = 0; this.startAmbience(s); }
      // V31: a music start asked for before unlock resumes here.
      if (this._musicPendingKey) { const k = this._musicPendingKey; const f = this._musicPendingFade; this._musicPendingKey = null; this._musicPendingFade = 0; if (f > 0) this.crossfadeTo(k, f); else this.startMusic(k); }
    }

    // V28: Nero + enemy game SFX (19 files, assets/audio/*.mp3).
    // vol = base volume (multiplied by sfxVolume and the per-call volScale).
    // fallback = synth cue played ONLY if the file is missing / not decoded
    // yet — and only where a cue actually fits (a wrong synth sound is
    // worse than a silent one-shot). No fallback = stay silent, never crash.
    // nero_hurt is already a voice (fighting-man cry) — no separate
    // voice file for hurt. Voices sit UNDER the matching weapon sound.
    static SFX_DEFS = {
      nero_step:   { src: 'assets/audio/nero_step.mp3',   vol: 0.68, fallback: null }, // V43: 0.55 -> 0.68 — Nero's run steps a bit louder (Jalitha)
      nero_jump:   { src: 'assets/audio/nero_jump.mp3',   vol: 0.70, fallback: null },
      nero_land:   { src: 'assets/audio/nero_land.mp3',   vol: 0.55, fallback: null }, // V43: 0.80 -> 0.55 — landing thud stays but quieter (Jalitha); only the landing VOICE is removed
      nero_swing:  { src: 'assets/audio/nero_swing.mp3',  vol: 0.80, fallback: null },
      nero_hit:    { src: 'assets/audio/nero_hit.mp3',    vol: 0.90, fallback: null },
      nero_hurt:   { src: 'assets/audio/nero_hurt.mp3',   vol: 0.80, fallback: null },
      nero_death:  { src: 'assets/audio/nero_death.mp3',  vol: 0.90, fallback: 'dark_pulse' },
      nero_dash:   { src: 'assets/audio/nero_dash.mp3',   vol: 0.85, fallback: 'thunder_ignite' },
      // V29: Thunder Bind cast — real energy crackle/zap file (replaces
      // the thunder_ignite synth call in main.js; the synth stays as
      // the fallback if the file is missing).
      power_thunder: { src: 'assets/audio/power_thunder.mp3', vol: 0.90, fallback: 'thunder_ignite' },
      // V43: Titan pound = the S2 final boss's ground-pound (boss_slam,
      // the Stone Warden's double-fist slam + shockwave rumble), at a
      // slightly reduced volume (boss 1.0 -> Titan 0.80). The v42
      // digging.wav is gone from the def (its file stays in the audio
      // folder as an orphan, restorable). Fired by the onTitanSlam hook
      // from ParallaxRenderer on every Titan slam impact (Zone 1 cliff
      // cutscene); volume scales with the Titan's on-screen visibility.
      // No fallback — a wrong synth thud would be worse than silence.
      titan_pound: { src: 'assets/audio/boss_slam.mp3', vol: 0.40, fallback: null }, // V44: 0.80 -> 0.55. V45: 0.55 -> 0.40 — still too loud in the cutscene (Jalitha)
      // V31: NO nero_voice_attack — Jalitha does NOT want an attack shout
      // at all (the v28/v29 voice file is orphaned on disk, never played).
      // V43: nero_voice_dash REMOVED (Jalitha — only Nero's voice when
      // dashing goes; the dash whoosh nero_dash stays). The file stays
      // in the audio folder, restorable.
      nero_voice_jump:   { src: 'assets/audio/nero_voice_jump.mp3',   vol: 0.55, fallback: null },
      nero_voice_death:  { src: 'assets/audio/nero_voice_death.mp3',  vol: 0.65, fallback: null },
      // V31: Nero dialogue hmm — plays ONCE per dialogue line start
      // (StorySystem._showDialogueLine), never during the line.
      // V32: hmm VARIETY — 5 slots per character, picked at random
      // with no immediate repeat (playHmm). hmm1 = the v31 AI file;
      // hmm2..5 = free-site files (Freesound CC0 / CC-BY, see
      // SOURCES.txt): mmm / ahh / aha / ooh. A slot whose file is
      // missing falls back to hmm1 with a tiny pitch wobble, never
      // silence, never a wrong sound.
      // V33 (Jalitha): Nero + Nyra keep ONLY hmm1 — their hmm2..5
      // defs/files are deleted. Titan KEEPS all 5 slots.
      nero_hmm:       { src: 'assets/audio/nero_hmm.mp3',       vol: 0.55, fallback: null },
      // V33 (Jalitha): nero_hmm2-5 DELETED — Nero keeps ONLY the original 'hmm'; mmm/ahh/aha/ooh removed from his dialogues.
      // V31: Nyra (AI) — appear/chime/fade on the intro phases, wings
      // one soft beat per flap cycle (StorySystem), hmm once per line.
      nyra_appear:   { src: 'assets/audio/nyra_appear.mp3',   vol: 0.80, fallback: null },
      nyra_wings:    { src: 'assets/audio/nyra_wings.mp3',    vol: 0.50, fallback: null },
      nyra_hmm:      { src: 'assets/audio/nyra_hmm.mp3',      vol: 0.55, fallback: null },
      // V33 (Jalitha): nyra_hmm2-5 DELETED — Nyra keeps ONLY the original 'hmm'.
      nyra_chime:    { src: 'assets/audio/nyra_chime.mp3',    vol: 0.85, fallback: 'echo_chime' },
      nyra_fade:     { src: 'assets/audio/nyra_fade.mp3',     vol: 0.75, fallback: null },
      // V31: Titan hmm — NEW hook on entering 'noticing' (ParallaxRenderer).
      titan_hmm:     { src: 'assets/audio/titan_hmm.mp3',     vol: 0.85, fallback: null },
      titan_hmm2:    { src: 'assets/audio/titan_hmm2.mp3',    vol: 0.85, fallback: null },
      titan_hmm3:    { src: 'assets/audio/titan_hmm3.mp3',    vol: 0.85, fallback: null },
      titan_hmm4:    { src: 'assets/audio/titan_hmm4.mp3',    vol: 0.85, fallback: null },
      titan_hmm5:    { src: 'assets/audio/titan_hmm5.mp3',    vol: 0.85, fallback: null },
      // V31: Shadow Captain (AI) — heavier/deeper than the normal enemy;
      // SilentGuard._sfx maps enemy_* -> captain_* when isCaptain.
      captain_step:  { src: 'assets/audio/captain_step.mp3',  vol: 0.40, fallback: null }, // V41: 0.85 -> 0.40 — captain steps were as loud as close ones from anywhere; now distance-attenuated in SilentGuard.js and quieter overall (still louder than normal enemies at 0.25)
      captain_swing: { src: 'assets/audio/captain_swing.mp3', vol: 0.85, fallback: null },
      captain_hit:   { src: 'assets/audio/captain_hit.mp3',   vol: 0.90, fallback: null },
      captain_hurt:  { src: 'assets/audio/captain_hurt.mp3',  vol: 0.80, fallback: null },
      captain_death: { src: 'assets/audio/captain_death.mp3', vol: 0.90, fallback: null },
      // V31: Stone Warden boss (AI) — wired in GolemBoss states.
      // V32: all vols -> 1.0 — the boss fight was too quiet on
      // Jalitha's phone; the files are loud masters (RMS 0.16-0.31),
      // so the channel runs full and the music no longer buries them.
      boss_roar:     { src: 'assets/audio/boss_roar.mp3',     vol: 0.75, fallback: null },
      boss_drop:     { src: 'assets/audio/boss_drop.mp3',     vol: 0.75, fallback: null },
      boss_step:     { src: 'assets/audio/boss_step.mp3',     vol: 0.75, fallback: null },
      boss_slam:     { src: 'assets/audio/boss_slam.mp3',     vol: 0.75, fallback: null },
      boss_leap:     { src: 'assets/audio/boss_leap.mp3',     vol: 0.75, fallback: null },
      boss_charge:   { src: 'assets/audio/boss_charge.mp3',   vol: 0.75, fallback: null },
      boss_hurt:     { src: 'assets/audio/boss_hurt.mp3',     vol: 0.75, fallback: null },
      boss_death:    { src: 'assets/audio/boss_death.mp3',    vol: 0.75, fallback: null },
      // V45: NEW — boss stun cue. stunByCrystal() used to play boss_hurt
      // (a stone-crack rumble); Jalitha wanted a different, better stun
      // sound. Crystal-shatter impact + freeze shimmer (Freesound CC0,
      // "OWI_Crystalclass shatter.wav" by matthewHoldenSound, s/542565).
      boss_stun:     { src: 'assets/audio/boss_stun.mp3',     vol: 0.75, fallback: null },
      enemy_step:  { src: 'assets/audio/enemy_step.mp3',  vol: 0.25, fallback: null }, // V41: 0.80 -> 0.25 — far-away enemies sounded as loud as close ones; now distance-attenuated in SilentGuard.js (full <=250px, silent >=700px) and much quieter up close
      enemy_alert: { src: 'assets/audio/enemy_alert.mp3', vol: 0.45, fallback: 'dark_pulse' }, // V42: 0.90 -> 0.63 (x0.7, ~-3 dB) — the spotted-Nero alert was too loud (Jalitha). V45: 0.63 -> 0.45 (~-3 dB more) — still too loud
      enemy_swing: { src: 'assets/audio/enemy_swing.mp3', vol: 0.85, fallback: null },
      enemy_hit:   { src: 'assets/audio/enemy_hit.mp3',   vol: 0.90, fallback: null },
      enemy_hurt:  { src: 'assets/audio/enemy_hurt.mp3',  vol: 0.80, fallback: null },
      enemy_death: { src: 'assets/audio/enemy_death.mp3', vol: 0.90, fallback: null },
      // V30: world + UI + event sounds (NO retro/8-bit — modern realistic cinematic only).
      ui_click:       { src: 'assets/audio/ui_click.mp3',       vol: 0.35, fallback: null },
      ui_pause_open:  { src: 'assets/audio/ui_pause_open.mp3',  vol: 0.39, fallback: null },
      ui_pause_close: { src: 'assets/audio/ui_pause_close.mp3', vol: 0.39, fallback: null },
      ui_coin:        { src: 'assets/audio/ui_coin.mp3',        vol: 0.14, fallback: null }, // V32: 0.70 -> 0.45 — the pickup ping was too loud on her phone (sharp attack transient); file also softened. V41: 0.45 -> 0.30 — still too loud in chains. V43: 0.30 -> 0.20 — still too loud. V45: 0.20 -> 0.14 — crystal + coin pickups still too loud
      ui_fragment:    { src: 'assets/audio/ui_fragment.mp3',    vol: 0.53, fallback: null },
      ui_crystal:     { src: 'assets/audio/ui_crystal.mp3',     vol: 0.42, fallback: null }, // V44: 0.85 -> 0.60 (all UI x0.7). V45: 0.60 -> 0.42 — crystal pickup still too loud (Jalitha)
      ui_crate:       { src: 'assets/audio/ui_crate.mp3',       vol: 0.90, fallback: null },
      ui_wood_gate:   { src: 'assets/audio/ui_wood_gate.mp3',   vol: 0.6, fallback: null }, // V42: dedicated wooden-barricade knock/break (Freesound CC0) — the barricade used ui_crate, which v40+v41 cut to RMS -30.8 dBFS, so the gate was effectively silent on her phone
      ui_gate_first:  { src: 'assets/audio/ui_gate_first.mp3',  vol: 0.63, fallback: null },
      ui_gate_small:  { src: 'assets/audio/ui_gate_small.mp3',  vol: 0.56, fallback: null },
      ui_lever:       { src: 'assets/audio/ui_lever.mp3',       vol: 0.56, fallback: null },
      ui_climb:       { src: 'assets/audio/ui_climb.mp3',       vol: 0.39, fallback: null },
      ui_save:        { src: 'assets/audio/ui_save.mp3',        vol: 0.53, fallback: 'echo_chime' }, // V45: file REPLACED — soft crystal-bell chime (Freesound CC0, "2022-01-14-crystal-bell-08.flac" by arseniiv, s/614832). Old file was a plain melodic chime (ElevenLabs-era)
      ui_floor:       { src: 'assets/audio/ui_floor.mp3',       vol: 0.6, fallback: null },
      ui_wheel:       { src: 'assets/audio/ui_wheel.mp3',       vol: 0.21, fallback: null }, // V41: RESTORED — the wheel was innocent (the "creak" was ui_floor on crumbling platforms under W2/W6, silenced in v40, plus unattenuated enemy steps). v33 logic restored with range 250 -> 300 (WorldObjects) and def vol 0.10 -> 0.30 (v32 was 0.35; slightly reduced as she asked). File is the cleaner v32 lowpassed master.
      death_music:    { src: 'assets/audio/death_music.mp3',    vol: 0.80, fallback: 'dark_pulse' },
      ui_respawn:     { src: 'assets/audio/ui_respawn.mp3',     vol: 0.53, fallback: null },
      titan_speak:    { src: 'assets/audio/titan_speak.mp3',    vol: 0.85, fallback: null },
      captain_wave:   { src: 'assets/audio/captain_wave.mp3',   vol: 0.85, fallback: null },
      ui_section:     { src: 'assets/audio/ui_section.mp3',     vol: 0.53, fallback: null },
      titan_dissolve: { src: 'assets/audio/titan_dissolve.mp3', vol: 0.80, fallback: null },
      power_bind:     { src: 'assets/audio/power_bind.mp3',     vol: 0.85, fallback: null }
    };

    // V43: waterfall + wind REMOVED entirely (Jalitha — too many
    // sounds in the game). The files stay in the audio folder,
    // restorable. Only crickets + the leaves rustle remain in the
    // ambient bed. V28: Section 2 ambient bed. Waterfall + wind are seamless loops
    // (mono 64k, 51s / 45s); leaves is a 1.1s one-shot fired at random
    // intervals by updateAmbience(). Tune the bed here — one line each.
    // V31: AI versions (10s loop crossfades) replace the site files;
    // crickets loop added; volumes stay LOW — the music track needs
    // room. Waterfall was POSITIONAL (near the S2 cascade ~x5400) via
    // updateAmbience(); the def vol was its NEAR volume. Section 1 ran
    // wind + crickets only (no waterfall in the forest cliff).
    static AMB_DEFS = {
      amb_leaves:    { src: 'assets/audio/amb_leaves.mp3',    vol: 0.20, loop: false }, // V35: 0.25 -> 0.20 — the leaf rustle read as hiss on a phone speaker; bed stays audible, just less sharp
      amb_crickets:  { src: 'assets/audio/amb_crickets.mp3',  vol: 0.08, loop: true } // V33: 0.10 -> 0.08
    };

    // V31: background music — 3 tracks, ~2m40s each, looped via two
    // <audio> elements (streaming, low memory) so S1 -> S2 -> boss
    // crossfades are smooth gain ramps, not hard cuts. S1 starts
    // LOUD/prominent at game start (musicVolume 0.85); the track
    // continues UNCHANGED through the Nyra cutscene (still Section 1).
    static MUSIC_DEFS = {
      music_section1: { src: 'assets/audio/music_section1.mp3', vol: 0.87 }, // V43: 1.0 -> 0.87 — S1 music a bit lower after the cutscene (Jalitha); S1 gameplay 0.92 -> 0.80, cutscene still 1.0 (clamped).
      music_section2: { src: 'assets/audio/music_section2.mp3', vol: 0.54 }, // V42: 1.0 -> 0.65 — S2 music drowned the other sounds in gameplay (Jalitha); S1 stays 1.0 (loud at game start). Cutscenes boost it back up via musicBoost (main.js). The def vol is now honoured by _musicVol() (it was dead data before). V43: 0.65 -> 0.54 — S2 music lower still (Jalitha); S2 gameplay 0.60 -> 0.50, cutscene 0.90 -> 0.75.
      music_boss:     { src: 'assets/audio/music_boss.mp3',     vol: 1.0 }
    };

    // V28: decode all SFX files once (called from unlockAudioOnce in
    // main.js, right after unlock()). Safe to call repeatedly and safe
    // to call before unlock — it defers until the AudioContext exists.
    preloadSfx() {
      if (this._sfxPreloadStarted) return;
      if (!this.ctx) { this._sfxPreloadPending = true; return; }
      this._sfxPreloadStarted = true;
      this._sfxPreloadPending = false;
      const defs = AudioManager.SFX_DEFS;
      for (const key of Object.keys(defs)) {
        this.loadSfx(key, defs[key].src);
      }
    }

    // V28: play one game SFX by name, with pitch (rate), volume scaling
    // and optional stereo pan (-1 left .. +1 right). Falls back to the
    // def's synth cue when the file is not available; never throws, never
    // plays when muted. Pan uses StereoPannerNode when the browser has it.
    playGameSfx(key, rate = 1, volScale = 1, pan = 0) {
      const def = AudioManager.SFX_DEFS[key] || AudioManager.AMB_DEFS[key];
      if (!def || this.muted) return;
      if (this.ctx && this.buffers.has(key)) {
        try {
          const src = this.ctx.createBufferSource();
          const gain = this.ctx.createGain();
          src.buffer = this.buffers.get(key);
          src.playbackRate.value = Math.max(0.5, Math.min(1.6, rate || 1));
          gain.gain.value = Math.max(0, Math.min(1, def.vol * volScale * this.sfxVolume));
          src.connect(gain);
          if (pan && this.ctx.createStereoPanner) {
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-1, Math.min(1, pan));
            gain.connect(panner);
            panner.connect(this.ctx.destination);
          } else {
            gain.connect(this.ctx.destination);
          }
          src.start(0);
          return;
        } catch (_) {}
      }
      if (def.fallback) this.playSynthCue(def.fallback);
    }

    // V31: ambient bed for BOTH sections — V43: waterfall + wind
    // REMOVED (Jalitha), so the bed is now crickets + the leaves
    // rustle via updateAmbience() only. Called from
    // enterSection02WithLoading (S2) and from the S1 start / restart
    // (S1). Safe before unlock (defers) and safe to call twice; a
    // call for the other section stops the old bed first.
    startAmbience(section) {
      if (section !== 1 && section !== 2) return;
      if (this._ambRunning && this._ambSection === section) return;
      if (!this.ctx) { this._ambPendingSection = section; return; }
      if (this._ambRunning) this.stopAmbience();
      this._ambRunning = true;
      this._ambSection = section;
      this._ambLeavesTimer = 8 + Math.random() * 7;
      this._ambNodes = [];
      this._ambWaterfall = null;
      const keys = ['amb_crickets'];
      // V31 FIX: the leaves one-shot is an AMB_DEF, so preloadSfx()
      // (SFX_DEFS only) never loads it and playGameSfx() never loads
      // a missing buffer on demand — the rustle was silently dead
      // since v28. Load it here so the updateAmbience() timer can play it.
      this.loadSfx('amb_leaves', AudioManager.AMB_DEFS.amb_leaves.src);
      for (const key of keys) {
        const def = AudioManager.AMB_DEFS[key];
        this.loadSfx(key, def.src).then(() => {
          if (!this._ambRunning || this._ambSection !== section || !this.ctx || !this.buffers.has(key)) return;
          try {
            const src = this.ctx.createBufferSource();
            const gain = this.ctx.createGain();
            src.buffer = this.buffers.get(key);
            src.loop = true;
            const target = Math.max(0, Math.min(1, def.vol * this.sfxVolume));
            gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
            gain.gain.linearRampToValueAtTime(this.muted ? 0.0001 : target, this.ctx.currentTime + 3);
            src.connect(gain);
            // V43: the waterfall panner branch is gone with amb_waterfall
            // (removed) — every remaining bed loop connects straight out.
            gain.connect(this.ctx.destination);
            src.start(0);
            this._ambNodes.push({ src, gain, target });
          } catch (_) {}
        });
      }
    }

    // V28: stop the ambient bed (1s fade-out). Called when leaving
    // Section 2 (Section 1 restart). Safe to call when not running.
    stopAmbience() {
      this._ambPendingSection = 0;
      this._ambSection = 0;
      this._ambWaterfall = null;
      if (!this._ambRunning) return;
      this._ambRunning = false;
      const nodes = this._ambNodes || [];
      this._ambNodes = [];
      try {
        if (this.ctx) {
          for (const n of nodes) {
            n.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.3);
            n.src.stop(this.ctx.currentTime + 1.2);
          }
        }
      } catch (_) {}
    }

    // V28: call once per frame from the game loop (main.js update).
    // Fires a soft leaves-rustle one-shot every ~8-15s at a random pan
    // and volume, only while the bed is running.
    // V43: waterfall + wind are REMOVED (Jalitha) — the positional
    // waterfall block below is kept but can never fire (_ambWaterfall
    // is always null now); only the leaves rustle remains.
    updateAmbience(dt, playerX, camX, viewW) {
      if (!this._ambRunning || this.muted || !this.ctx) return;
      this._ambLeavesTimer -= dt || 0;
      if (this._ambLeavesTimer <= 0) {
        this._ambLeavesTimer = 8 + Math.random() * 7;
        this.playGameSfx('amb_leaves', 1, 0.7 + Math.random() * 0.3, Math.random() * 1.4 - 0.7);
      }
      const wf = this._ambWaterfall;
      if (wf && this._ambSection === 2 && typeof playerX === 'number') {
        const WATERFALL_X = 6600; // V51: main grand cascade, Zone 3 (dead code — waterfall sound removed in v43, _ambWaterfall always null; shifted +1200 for consistency)
        const dist = Math.abs(playerX - WATERFALL_X);
        const volScale = Math.max(0.12, Math.min(1, 1 - dist / 2600));
        try {
          wf.gain.gain.setTargetAtTime(Math.max(0.0001, wf.target * volScale), this.ctx.currentTime, 0.25);
          if (typeof camX === 'number' && typeof viewW === 'number' && viewW > 0) {
            const pan = Math.max(-0.9, Math.min(0.9, (WATERFALL_X - (camX + viewW / 2)) / (viewW / 2)));
            wf.panner.pan.setTargetAtTime(pan, this.ctx.currentTime, 0.25);
          }
        } catch (_) {}
      }
    }

    // V31: MUSIC — two <audio> elements so a new track can fade in
    // while the old one fades out (crossfade, ~3s), never a hard cut.
    // startMusic plays a track at full musicVolume (used at game start:
    // Section 1 music LOUD/prominent). crossfadeTo swaps tracks
    // smoothly (S1 -> S2 inside the loading screen, S2 -> boss at the
    // boss trigger, boss -> S2 on victory). Safe before unlock: the
    // request is remembered and starts on the first tap/key.
    _musicEls() {
      if (!this._musicA) {
        this._musicA = new Audio();
        this._musicA.loop = true;
        this._musicA.preload = 'auto';
        this._musicB = new Audio();
        this._musicB.loop = true;
        this._musicB.preload = 'auto';
      }
      return [this._musicA, this._musicB];
    }

    // V42: key-aware — the per-track MUSIC_DEFS vol now counts (S2
    // sits at 0.54 so gameplay music never drowns SFX; S1 at 0.87),
    // and the cutscene boost multiplies on top. V43: S1 def 0.87, S2
    // def 0.54.
    // Effective: S1 gameplay 0.80, S1 cutscene 1.0 (clamped), S2
    // gameplay 0.50, S2 cutscene 0.75, Titan pounding 0.17 (ducked, S2)
    // / 0.28 (ducked, S1).
    _musicVol(key = this._musicKey) {
      const defVol = (key && AudioManager.MUSIC_DEFS[key]) ? AudioManager.MUSIC_DEFS[key].vol : 1.0;
      // V44: S2 music stays at ONE steady level — the v42 cutscene boost
      // (x1.5) made it jump up in cutscenes and drop after, which Jalitha
      // hears as the music going up and down. S2 ignores the boost
      // entirely (gameplay and cutscenes alike: 0.50 flat); S1 keeps the
      // boost (cutscene 1.0). The brief pre-cutscene Titan duck (pounding
      // phase only) still applies to S2 so the pound cuts through.
      const boost = (key === 'music_section2') ? 1.0 : this.musicBoost;
      return this.muted ? 0 : Math.max(0, Math.min(1, this.musicVolume * this.musicDuck * boost * defVol));
    }

    // V35: Titan-cutscene music duck — the Titan's pounds fire BEFORE
    // the cinematic starts, while S2 music plays at full volume and
    // masks them. Ducking to 0.35 while the Titan is visible/audible
    // lets the pound + cry cut through; unduck restores full music.
    // Cheap: it just retargets the active <audio> element's volume.
    duckMusic(level = 0.35) {
      this.musicDuck = Math.max(0, Math.min(1, level));
      if (this._musicActive) {
        try { this._musicActive.volume = this._musicVol(); } catch (_) {}
      }
    }

    unduckMusic() {
      if (this.musicDuck !== 1.0) this.duckMusic(1.0);
    }

    // V42: cutscene music boost — raises the music ONLY while a story
    // or Titan cutscene plays (main.js), then restores it. Mirrors
    // duckMusic exactly: it just retargets the active <audio> volume.
    boostMusic(level = 1.5) {
      this.musicBoost = Math.max(1.0, Math.min(2.0, level));
      if (this._musicActive) {
        try { this._musicActive.volume = this._musicVol(); } catch (_) {}
      }
    }

    unboostMusic() {
      if (this.musicBoost !== 1.0) this.boostMusic(1.0);
    }

    startMusic(key) {
      const def = AudioManager.MUSIC_DEFS[key];
      if (!def) return;
      if (this._musicKey === key && this._musicActive && !this._musicActive.paused) return;
      if (!this.unlocked) { this._musicPendingKey = key; this._musicPendingFade = 0; return; }
      try {
        const [a] = this._musicEls();
        if (this._musicFadeTimer) { clearInterval(this._musicFadeTimer); this._musicFadeTimer = null; }
        if (this._musicActive && this._musicActive !== a) {
          try { this._musicActive.pause(); } catch (_) {}
        }
        this._musicActive = a;
        this._musicKey = key;
        if (!a.src || !a.src.endsWith(def.src)) a.src = def.src;
        a.volume = this._musicVol();
        a.play().catch(() => {});
      } catch (_) {}
    }

    // V32: resumeMusic — the S1-restart fix. Android Chrome pauses
    // <audio> when the tab is backgrounded (app switch / screen lock);
    // on return nothing ever called play() again: crossfadeTo()
    // early-returned on a matching key, startMusic() is only called
    // at boot unlock, and the visibilitychange handler resumed only
    // the game loop. So the music stayed silent forever after one
    // backgrounding. Call this on visibilitychange->visible, on
    // btn-resume, and from crossfadeTo's same-key branch. Safe to
    // call any time: no-op when nothing is loaded or already playing.
    resumeMusic() {
      if (!this.unlocked) return;
      try {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        if (!this._musicKey) return;
        const el = this._musicActive;
        if (el && el.paused) {
          el.volume = this._musicVol();
          el.play().catch(() => {});
        } else if (!el) {
          this.startMusic(this._musicKey);
        }
      } catch (_) {}
    }

    // V39: restartMusic — an EXPLICIT in-game restart (pause-menu
    // restart, mission replay, death respawn) resets the current
    // section's track to the BEGINNING (currentTime = 0) and plays
    // from the start. This fixes Jalitha's report that restart kept
    // the music playing from where it was: the old restart paths
    // called crossfadeTo() with the already-active key, which only
    // resumed (resumeMusic) mid-track. resumeMusic() itself is
    // untouched — returning from a backgrounded tab still resumes
    // from where the music was, never restarts.
    restartMusic(key) {
      const def = AudioManager.MUSIC_DEFS[key];
      if (!def) return;
      if (!this.unlocked) { this._musicPendingKey = key; this._musicPendingFade = 0; return; }
      try {
        const [a] = this._musicEls();
        if (this._musicFadeTimer) { clearInterval(this._musicFadeTimer); this._musicFadeTimer = null; }
        if (this._musicActive && this._musicActive !== a) {
          try { this._musicActive.pause(); } catch (_) {}
        }
        this._musicActive = a;
        this._musicKey = key;
        if (!a.src || !a.src.endsWith(def.src)) a.src = def.src;
        // Seek to the beginning. If metadata is not loaded yet
        // (fresh src), this throws harmlessly and the element plays
        // from 0 anyway; if the element already played this track,
        // the seek is what actually restarts it.
        try { a.currentTime = 0; } catch (_) {}
        a.volume = this._musicVol();
        a.play().catch(() => {});
      } catch (_) {}
    }

    // V32: hmm VARIETY — one of five slots per character, random with
    // no immediate repeat, so no dialogue line sounds the same twice
    // in a row. who = 'nero' | 'nyra' | 'titan'. Slot 1 = the v31 AI
    // file; slots 2-5 = mmm / ahh / aha / ooh (free-site files).
    // If a slot's file never decoded (missing), playGameSfx falls
    // through silently — so a missing slot re-rolls to hmm1 with a
    // tiny pitch wobble instead of silence.
    _hmmLast = {};
    playHmm(who) {
      const base = who === 'nyra' ? 'nyra_hmm' : who === 'titan' ? 'titan_hmm' : 'nero_hmm';
      // V33 (Jalitha): Nero + Nyra dialogues keep ONLY the original
      // 'hmm' — the mmm/ahh/aha/ooh variety is removed for them (their
      // files are deleted; the defs are gone too). Titan KEEPS his 5
      // slots (mmm/ahh/aha/ooh) — she did not ask to change his variety.
      if (who !== 'titan') { this.playGameSfx(base, 1, 1); return; }
      let pick = 1 + Math.floor(Math.random() * 5);
      if (pick === this._hmmLast[who]) pick = (pick % 5) + 1;
      this._hmmLast[who] = pick;
      const key = pick === 1 ? base : base + pick;
      if (this.ctx && this.buffers.has(key)) {
        this.playGameSfx(key, 1, 1);
        return;
      }
      // Slot file not decoded yet (or missing): the v31 hmm with a
      // tiny random pitch variation (+/-3%) for slight variety.
      this.playGameSfx(base, 0.97 + Math.random() * 0.06, 1);
    }

    crossfadeTo(key, seconds = 3) {
      const def = AudioManager.MUSIC_DEFS[key];
      if (!def) return;
      // V32 FIX: same key used to return silently — but if the active
      // element is PAUSED (Android backgrounded the tab, or a restart
      // asked for the track that is already keyed), nothing ever
      // resumed it and the music stayed dead. Resume instead.
      if (this._musicKey === key) { this.resumeMusic(); return; }
      if (!this.unlocked) { this._musicPendingKey = key; this._musicPendingFade = seconds; return; }
      try {
        const [a, b] = this._musicEls();
        const from = this._musicActive || a;
        const to = from === a ? b : a;
        if (this._musicFadeTimer) { clearInterval(this._musicFadeTimer); this._musicFadeTimer = null; }
        if (!to.src || !to.src.endsWith(def.src)) to.src = def.src;
        to.volume = 0;
        to.play().catch(() => {});
        const total = Math.max(0.5, seconds || 3);
        const stepMs = 50;
        const steps = Math.max(1, Math.round(total * 1000 / stepMs));
        const fromStart = from.volume;
        const toKey = key;
        let i = 0;
        const fromEl = from;
        const toEl = to;
        this._musicFadeTimer = setInterval(() => {
          i++;
          const t = Math.min(1, i / steps);
          try {
            // V44: equal-power crossfade (cos/sin) — a linear crossfade
            // dips in the middle and the ear hears the swap. Equal-power
            // keeps the perceived level constant so the S1->S2 change is
            // imperceptible.
            fromEl.volume = Math.max(0, fromStart * Math.cos(t * Math.PI / 2));
            // V42: live target (was a frozen snapshot) so a duck/boost
            // change mid-fade is honoured instead of being overwritten.
            toEl.volume = Math.max(0, this._musicVol(toKey) * Math.sin(t * Math.PI / 2));
          } catch (_) {}
          if (t >= 1) {
            clearInterval(this._musicFadeTimer);
            this._musicFadeTimer = null;
            try { fromEl.pause(); } catch (_) {}
            this._musicActive = toEl;
            this._musicKey = key;
          }
        }, stepMs);
        this._musicActive = to;
        this._musicKey = key;
      } catch (_) {}
    }

    setMusicVolume(vol) {
      this.musicVolume = Math.max(0, Math.min(1, vol));
      if (this._musicActive) {
        try { this._musicActive.volume = this._musicVol(); } catch (_) {}
      }
    }

    async loadSfx(key, src) {
      if (!this.ctx || this.buffers.has(key)) return;
      try {
        const res = await fetch(src);
        if (!res.ok) return;
        const arr = await res.arrayBuffer();
        const buf = await this.ctx.decodeAudioData(arr);
        this.buffers.set(key, buf);
      } catch (_) {}
    }

    playSfx(key, volume = 1.0) {
      if (this.muted || !this.ctx || !this.buffers.has(key)) return;
      try {
        const src = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        src.buffer = this.buffers.get(key);
        gain.gain.value = Math.max(0, Math.min(1, volume * this.sfxVolume));
        src.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(0);
      } catch (_) {}
    }

    playVoice(src, volume = 1.0) {
      if (!src) return;
      this.stopVoice();
      try {
        const el = new Audio(src);
        el.loop = false;
        el.volume = this.muted ? 0 : Math.max(0, Math.min(1, volume * this.voiceVolume));
        this.voiceEl = el;
        el.play().catch(() => {});
      } catch (_) {}
    }

    stopVoice() {
      if (this.voiceEl) {
        try {
          this.voiceEl.pause();
          this.voiceEl.currentTime = 0;
        } catch (_) {}
        this.voiceEl = null;
      }
    }

    playBgm(src, volume = null) {
      if (!src) return;
      if (!this.bgmEl) {
        this.bgmEl = new Audio();
        this.bgmEl.loop = true;
      }
      const vol = volume !== null ? volume : this.bgmVolume;
      if (this.bgmEl.src && this.bgmEl.src.endsWith(src) && !this.bgmEl.paused) {
        this.bgmEl.volume = this.muted ? 0 : Math.max(0, Math.min(1, vol));
        return;
      }
      this.bgmEl.src = src;
      this.bgmEl.volume = this.muted ? 0 : Math.max(0, Math.min(1, vol));
      this.bgmEl.play().catch(() => {});
    }

    setBgmVolume(vol) {
      this.bgmVolume = Math.max(0, Math.min(1, vol));
      if (this.bgmEl) {
        this.bgmEl.volume = this.muted ? 0 : this.bgmVolume;
      }
    }

    stopBgm() {
      if (this.bgmEl) {
        try {
          this.bgmEl.pause();
          this.bgmEl.currentTime = 0;
        } catch (_) {}
      }
    }

    // Subtle zero-file synthesized cinematic audio cues (Echo Chime, Deep Rumble, Lightning Surge)
    playSynthCue(type) {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      try {
        const now = this.ctx.currentTime;
        if (type === 'echo_chime') {
          const freqs = [392.0, 587.33, 783.99];
          for (let i = 0; i < freqs.length; i++) {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = i === 0 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(freqs[i], now + i * 0.08);
            g.gain.setValueAtTime(0.0001, now + i * 0.08);
            g.gain.exponentialRampToValueAtTime(0.055 * this.sfxVolume, now + i * 0.08 + 0.14);
            g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 2.4);
            osc.connect(g);
            g.connect(this.ctx.destination);
            osc.start(now + i * 0.08);
            osc.stop(now + i * 0.08 + 2.5);
          }
        } else if (type === 'dark_pulse') {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(68, now);
          osc.frequency.exponentialRampToValueAtTime(34, now + 1.6);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(0.14 * this.sfxVolume, now + 0.18);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);
          osc.connect(g);
          g.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 1.75);
        } else if (type === 'thunder_ignite') {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sawtooth';
          const flt = this.ctx.createBiquadFilter();
          flt.type = 'lowpass';
          flt.frequency.setValueAtTime(1400, now);
          flt.frequency.exponentialRampToValueAtTime(120, now + 0.65);
          osc.frequency.setValueAtTime(190, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.65);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(0.095 * this.sfxVolume, now + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.70);
          osc.connect(flt);
          flt.connect(g);
          g.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.72);
        } else if (type === 'blip_nero' || type === 'blip_nyra') {
          // V28: dialogue typewriter blip — Nero low (triangle 174→150 Hz),
          // Nyra higher (sine 392→340 Hz), so the ear knows who speaks.
          // 0.06s, very quiet (gain 0.035 x sfxVolume). No file needed.
          const isNyra = type === 'blip_nyra';
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = isNyra ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(isNyra ? 392 : 174, now);
          osc.frequency.exponentialRampToValueAtTime(isNyra ? 340 : 150, now + 0.06);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(0.035 * this.sfxVolume, now + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
          osc.connect(g);
          g.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.07);
        }
      } catch (_) {}
    }

    setMuted(flag) {
      this.muted = !!flag;
      if (this.bgmEl) this.bgmEl.volume = this.muted ? 0 : this.bgmVolume;
      if (this.voiceEl) this.voiceEl.volume = this.muted ? 0 : this.voiceVolume;
      // V31: mute/unmute the music channel too.
      if (this._musicA) { try { this._musicA.volume = this._musicVol(); } catch (_) {} }
      if (this._musicB) { try { this._musicB.volume = this._musicVol(); } catch (_) {} }
      // V28: mute/unmute the ambient bed gains too.
      try {
        for (const n of (this._ambNodes || [])) {
          n.gain.gain.value = this.muted ? 0 : n.target;
        }
      } catch (_) {}
    }
  }

  ECHO.AudioManager = AudioManager;
  ECHO.SFX_DEFS = AudioManager.SFX_DEFS; // V28: sound table (for debug/smoke tests)
  ECHO.AMB_DEFS = AudioManager.AMB_DEFS; // V28: ambient table (for debug/smoke tests)
  ECHO.MUSIC_DEFS = AudioManager.MUSIC_DEFS; // V31: music table (for debug/smoke tests)
})(window.ECHO);
