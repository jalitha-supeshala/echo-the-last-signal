window.ECHO = window.ECHO || {};

(function (ECHO) {
  function makeOrbStamp(r, g, b, innerAlpha, size = 64) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const h = size * 0.5;
    const grad = gctx.createRadialGradient(h, h, 2, h, h, h);
    grad.addColorStop(0, `rgba(255, 253, 245, ${innerAlpha})`);
    grad.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, ${innerAlpha * 0.82})`);
    grad.addColorStop(0.62, `rgba(${r}, ${g}, ${b}, ${innerAlpha * 0.26})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  function makeDarkHaloStamp(size = 128) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const h = size * 0.5;
    const grad = gctx.createRadialGradient(h, h, h * 0.08, h, h, h);
    grad.addColorStop(0, 'rgba(3, 6, 20, 0.72)');
    grad.addColorStop(0.50, 'rgba(4, 9, 28, 0.44)');
    grad.addColorStop(0.82, 'rgba(4, 9, 28, 0.14)');
    grad.addColorStop(1, 'rgba(4, 9, 28, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  const STAMP_CYAN = makeOrbStamp(56, 189, 248, 0.94, 96);
  const STAMP_GOLD = makeOrbStamp(253, 224, 71, 0.95, 96);
  const STAMP_VIOLET = makeOrbStamp(168, 85, 247, 0.88, 96);
  const STAMP_DARK_HALO = makeDarkHaloStamp(128);
  const STAMP_DARK_FLICKER = makeOrbStamp(12, 18, 46, 0.95, 96);

  // Exact Normalized 6-Layer Live2D Pivots measured from Nyra's 543x560 puppet!
  const WING_L_PIVOT = { u: 0.364, v: 0.229 };
  const WING_R_PIVOT = { u: 0.632, v: 0.192 };
  const ARM_L_PIVOT  = { u: 0.357, v: 0.287 };
  const ARM_L_PALM   = { u: 0.192, v: 0.311 };
  const LEGS_PIVOT   = { u: 0.390, v: 0.555 };
  const ORB_R        = { u: 0.698, v: 0.365 };
  const SKIRT_START_V = 0.373;
  const SKIRT_WAVE_ZERO_V = 0.391;

  // === HEROIC NERO POWER-BESTOWAL CHOREOGRAPHY FRAMES ===
  // 1) Brace & kneel with sword planted into the moonlit stone as beam strikes
  // 2) Rise heroically & raise the awakened glowing blade toward the sky!
  // 3) Smoothly lower blade back into ready stance!
  const NERO_BRACE_SEQ = [
    { sheetKey: 'sm_skill', frameIdx: 0 },
    { sheetKey: 'sm_skill', frameIdx: 1 },
    { sheetKey: 'sm_skill', frameIdx: 2 },
    { sheetKey: 'sm_skill', frameIdx: 18 },
    { sheetKey: 'sm_skill', frameIdx: 14 }
  ];
  const NERO_ABSORB_RISE_SEQ = [
    { sheetKey: 'sm_skill', frameIdx: 14 },
    { sheetKey: 'sm_skill', frameIdx: 15 },
    { sheetKey: 'sm_skill', frameIdx: 16 },
    { sheetKey: 'sm_skill', frameIdx: 18 },
    { sheetKey: 'sm_skill', frameIdx: 19 },
    { sheetKey: 'sm_skill', frameIdx: 21 },
    { sheetKey: 'sm_skill', frameIdx: 23 },
    { sheetKey: 'sm_attack', frameIdx: 15 },
    { sheetKey: 'sm_attack', frameIdx: 17 },
    { sheetKey: 'sm_attack', frameIdx: 20 },
    { sheetKey: 'sm_attack', frameIdx: 22 },
    { sheetKey: 'sm_attack', frameIdx: 23 }
  ];
  const NERO_SETTLE_SEQ = [
    { sheetKey: 'sm_attack', frameIdx: 32 },
    { sheetKey: 'sm_attack', frameIdx: 34 },
    { sheetKey: 'sm_attack', frameIdx: 36 },
    { sheetKey: 'sm_attack', frameIdx: 37 }
  ];

  // === BILINGUAL UI & STORY SCRIPTS (SINHALA DEFAULT + ENGLISH) ===
  const UI_STRINGS = {
    si: {
      tapNext: 'ඉදිරියට යන්න ටැප් කරන්න ▸',
      skip: 'මඟහරින්න ▸▸',
      toastAwaken: 'බලයන් අවදි විය: SHADOW DASH සහ RESONANCE BIND',
      tutAwaken: 'බලයන් අවදි විය: SHADOW DASH වලින් දුර පනින්න  •  RESONANCE BIND වලින් සතුරන් ගල් කරන්න',
    },
    en: {
      tapNext: 'TAP TO CONTINUE ▸',
      skip: 'SKIP ▸▸',
      toastAwaken: 'ECHO AWAKENED: SHADOW DASH & RESONANCE BIND',
      tutAwaken: 'POWERS AWAKENED: SHADOW DASH  •  RESONANCE BIND (FREEZES GUARDS)',
    }
  };

  // Crisp Overhead Speech Bubbles above Nero's Head (Sinhala Default + English!)
  const OVERHEAD_BUBBLES = {
    s2_arrival: {
      si: 'මේ වැටුණු නගරය... නිල් පළිඟු මුද්‍රාව බිඳලා ඉස්සරහට යන්න ඕනේ.',
      en: 'The Fallen Streets... I need to shatter those crystals and push forward.'
    },
    titan_react: {
      si: 'ඒ මොකෙක්ද... අර මීදුම අස්සේ ඉන්න යෝධ සෙවණැල්ල? පරෙස්සමෙන් මෙතනින් යන්න ඕනේ...',
      en: 'What is that massive shadow in the mist...? Better slip past quietly...'
    }
  };

  // PHASE 1: NERO SEES THE BLINDING SKY LIGHT OMEN
  const OMEN_LINES = [
    {
      speaker: 'NERO',
      speakerSi: 'නීරෝ',
      title: 'ECHO SEEKER',
      titleSi: 'එකෝ ගවේෂකයා',
      portrait: 'assets/ui/nero_portrait.png',
      text: 'Wait... what is that blinding light tearing through the silent sky?! Why is my sword trembling on its own...?',
      textSi: 'මොකක්ද මේ නිහඬ අහස ඉරාගෙන මතු වුණු දීප්තිමත් ආලෝකය?! ඇයි මගේ කඩුව මෙහෙම ඉබේම දෙදරන්නේ...?'
    }
  ];

  // PHASE 3 & 4: DEEP CANONICAL CONVERSATION + POWER BESTOWAL BEAM
  const NYRA_INTRO_LINES = [
    {
      speaker: 'NERO',
      speakerSi: 'නීරෝ',
      title: 'ECHO SEEKER',
      titleSi: 'එකෝ ගවේෂකයා',
      portrait: 'assets/ui/nero_portrait.png',
      text: 'Who... are you? Those crystalline wings — you are not one of the hollow shadows haunting these ruins...',
      textSi: 'කවුද... ඔයා? මේ පළිඟු පියාපත්... ඔයා මේ නටබුන් අස්සේ ඉන්න අඳුරු සෙවණැලි වලින් කෙනෙක් නෙවෙයි...'
    },
    {
      speaker: 'NYRA',
      speakerSi: 'නයිරා',
      title: 'WINGED ECHO GUARDIAN',
      titleSi: 'පියාපත් ඇති එකෝ ආරක්ෂිකාව',
      portrait: 'assets/ui/nyra_portrait.png',
      text: 'Do not be afraid, traveler. I am Nyra — Guardian of the Echoes. I felt the ancient symbol on your blade awaken across the silence.',
      textSi: 'බිය වෙන්න එපා සංචාරකයා. මම නයිරා — දෝංකාරයන්ගේ ආරක්ෂිකාව. මේ නිහඬතාවය මැද ඔයාගේ කඩුවේ තියෙන පුරාණ සංකේතය අවදි වෙනවා මට දැනුණා.'
    },
    {
      speaker: 'NERO',
      speakerSi: 'නීරෝ',
      title: 'ECHO SEEKER',
      titleSi: 'එකෝ ගවේෂකයා',
      portrait: 'assets/ui/nero_portrait.png',
      text: 'This symbol? It belonged to my family... Please, tell me what happened to this world! One night every voice, every wind, every sound vanished — and my sister Lira disappeared with them.',
      textSi: 'මේ සංකේතය? මේක අපේ පවුලෙන් මට ලැබුණු කඩුවක්... කරුණාකරලා කියන්න, මේ ලෝකෙට මොකද වුණේ? එක රැයකින් හැම කටහඬක්ම, හුළඟක්ම, ශබ්දයක්ම අතුරුදන් වුණා — ඒ එක්කම මගේ නංගි ලීරාත් නැති වුණා.'
    },
    {
      speaker: 'NYRA',
      speakerSi: 'නයිරා',
      title: 'WINGED ECHO GUARDIAN',
      titleSi: 'පියාපත් ඇති එකෝ ආරක්ෂිකාව',
      portrait: 'assets/ui/nyra_portrait.png',
      text: 'That night was The Great Quiet. A terrible force tore sound and human memory from the world and sealed them deep beneath these fallen cities.',
      textSi: 'ඒ අඳුරු රාත්‍රිය තමයි "මහා නිහඬතාවය" (The Great Quiet). බිහිසුණු බලවේගයක් මේ ලෝකයේ සියලුම ශබ්දත්, මිනිසුන්ගේ මතකයනුත් උදුරාගෙන මේ වැටුණු නගර යට සිර කළා.'
    },
    {
      speaker: 'NYRA',
      speakerSi: 'නයිරා',
      title: 'WINGED ECHO GUARDIAN',
      titleSi: 'පියාපත් ඇති එකෝ ආරක්ෂිකාව',
      portrait: 'assets/ui/nyra_portrait.png',
      text: 'As the silence spread, people forgot who they were... cities collapsed, and corrupted Echo creatures rose to guard the stillness. Yet a single faint blue signal still survives ahead.',
      textSi: 'නිහඬතාවය පැතිරෙද්දී මිනිස්සුන්ට තමන් කවුද කියලත් අමතක වුණා... නගර පාළු වෙලා, දූෂිත වුණු එකෝ ජීවීන් මේ නිසලතාවය මුර කරන්න මතු වුණා. ඒත් ඉදිරියෙන් තවමත් දුර්වල නිල් ආලෝක සංඥාවක් දැල්වෙනවා.'
    },
    {
      speaker: 'NERO',
      speakerSi: 'නීරෝ',
      title: 'ECHO SEEKER',
      titleSi: 'එකෝ ගවේෂකයා',
      portrait: 'assets/ui/nero_portrait.png',
      text: 'That blue signal... could Lira still be alive out there? Tell me where it leads — I will cross every ruin in this city to bring her back.',
      textSi: 'ඒ නිල් සංඥාව... ලීරා තවමත් කොහේ හරි ජීවත් වෙලා ඉන්නවා ඇතිද? ඒක යන්නේ කොහාටද කියන්න — ඇයව හොයාගන්න මම මේ නගරයේ ඕනෑම අනතුරක් මැදින් යනවා.'
    },
    {
      speaker: 'NYRA',
      speakerSi: 'නයිරා',
      title: 'WINGED ECHO GUARDIAN',
      titleSi: 'පියාපත් ඇති එකෝ ආරක්ෂිකාව',
      portrait: 'assets/ui/nyra_portrait.png',
      text: 'The road ahead leads through The Fallen Streets, ancient gates, and forgotten stations buried below. Mortal steel alone will not carry you through what waits in the dark.',
      textSi: 'ඉදිරි මාවත වැටිලා තියෙන්නේ වැටුණු වීදි, පැරණි දොරටු, සහ පොළොව යට වැළලුණු දුම්රිය ස්ථාන මැදින්. සාමාන්‍ය මිනිස් ශක්තියෙන් විතරක් මේ අඳුරේ ඉන්න සතුරන් පරදවන්න ඔයාට බැහැ.'
    },
    {
      speaker: 'NYRA',
      speakerSi: 'නයිරා',
      title: 'WINGED ECHO GUARDIAN',
      titleSi: 'පියාපත් ඇති එකෝ ආරක්ෂිකාව',
      portrait: 'assets/ui/nyra_portrait.png',
      event: 'trigger_bestow_beam',
      text: 'Hold your sword steady, Nero. I will channel my Echo into your blade — receive Shadow Dash to tear through the dark, and Resonance Bind to freeze common guards solid!',
      textSi: 'කඩුව තදින් අල්ලාගන්න නීරෝ. මගේ එකෝ ශක්තිය ඔයාගේ කඩුවට මුසු කරන්නම් — අඳුර කපාගෙන වේගයෙන් පනින්න Shadow Dash බලයත්, මුරකරුවන් ගල් කරලා නවත්තන්න Resonance Bind බලයත් ලබාගන්න!'
    },
    {
      speaker: 'NERO',
      speakerSi: 'නීරෝ',
      title: 'ECHO SEEKER',
      titleSi: 'එකෝ ගවේෂකයා',
      portrait: 'assets/ui/nero_portrait.png',
      text: 'Incredible... I can feel lightning coursing through the steel! Thank you, Nyra.',
      textSi: 'පුදුමයි... මගේ කඩුව පුරාම විදුලි ශක්තියක් ගලාගෙන යනවා දැනෙනවා! ස්තූතියි නයිරා.'
    },
    {
      speaker: 'NYRA',
      speakerSi: 'නයිරා',
      title: 'WINGED ECHO GUARDIAN',
      titleSi: 'පියාපත් ඇති එකෝ ආරක්ෂිකාව',
      portrait: 'assets/ui/nyra_portrait.png',
      text: 'Remember my warning: Resonance Bind cannot hold ancient Bosses or Wardens. Against them, only your timing, your dash, and your courage will keep you alive.',
      textSi: 'මගේ අවවාදය හොඳින් මතක තියාගන්න නීරෝ: පුරාණ යෝධ මුරකරුවන්ට (Boss) Resonance Bind බලය ක්‍රියා කරන්නේ නැහැ. ඔවුන් ඉදිරියේ ඔයාව බේරගන්නේ ඔයාගේ කඩුව, වේගය, සහ ධෛර්යය විතරයි.'
    },
    {
      speaker: 'NYRA',
      speakerSi: 'නයිරා',
      title: 'WINGED ECHO GUARDIAN',
      titleSi: 'පියාපත් ඇති එකෝ ආරක්ෂිකාව',
      portrait: 'assets/ui/nyra_portrait.png',
      event: 'dark_flicker',
      text: '...Ah—! My form grows unstable in this heavy silence. Follow the blue signal through the ruined archway ahead, Nero... We will meet again.',
      textSi: '...ආහ්—! මේ බර නිහඬතාවය ඇතුළේ මගේ රූපය තවත් රඳවාගන්න අමාරුයි. ඉදිරියෙන් තියෙන පැරණි ගල් ආරුක්කුව හරහා නිල් සංඥාව පස්සෙන් යන්න නීරෝ... අපි ආයෙමත් හමුවෙමු.'
    }
  ];

  // V6 — NYRA DESCENDS AFTER THE BOSS VICTORY and explains Section 3.
  // Source: story.txt PART 12, SECTION 03 – THE LANTERN GATE (bible, not
  // invented): an ancient stone gate opened by a Light Reflection Puzzle —
  // one Blue Energy Crystal, two mirrors, three runes; turn the mirrors so
  // the light wakes all three runes and the gate opens. Beyond the gate the
  // bible puts the Forgotten Station (Section 05) and the Bell Warden
  // (Section 07, guardian of the first signal). Nothing here contradicts
  // the bible; the only bridging words are Nyra coming down in person
  // because she heard the Warden fall.
  const S2_NYRA_SECTION3_LINES = [
    {
      speaker: 'NYRA',
      speakerSi: 'නයිරා',
      title: 'WINGED ECHO GUARDIAN',
      titleSi: 'පියාපත් ඇති එකෝ ආරක්ෂිකාව',
      portrait: 'assets/ui/nyra_portrait.png',
      text: 'Nero — I heard the Warden fall, so I came down to you myself.',
      textSi: 'නීරෝ — මුරකරුවා වැටුණු හඬ මට ඇහුණා, ඒ නිසා මම ඔයා ළඟටම ආවා.'
    },
    {
      speaker: 'NYRA',
      speakerSi: 'නයිරා',
      title: 'WINGED ECHO GUARDIAN',
      titleSi: 'පියාපත් ඇති එකෝ ආරක්ෂිකාව',
      portrait: 'assets/ui/nyra_portrait.png',
      text: 'Ahead lies The Lantern Gate — an ancient stone gate sealed by light. One Blue Energy Crystal feeds it. Turn its two mirrors so the light wakes all three runes, and the gate will open.',
      textSi: 'ඉදිරියෙන් තියෙන්නේ පහන් දොරටුව (The Lantern Gate) — ආලෝකයෙන් මුද්‍රා වුණු පුරාණ ගල් දොරක්. එක නිල් ශක්ති පළිඟුවක් එයට බලය දෙනවා. දර්පණ දෙක හරවලා ආලෝකය රූන තුනම අවදි කරන්න, එතකොට දොර ඇරෙනවා.'
    },
    {
      speaker: 'NYRA',
      speakerSi: 'නයිරා',
      title: 'WINGED ECHO GUARDIAN',
      titleSi: 'පියාපත් ඇති එකෝ ආරක්ෂිකාව',
      portrait: 'assets/ui/nyra_portrait.png',
      text: 'Beyond the gate waits the Forgotten Station — and deeper still, the Bell Warden, guardian of the first signal. Lira’s voice is somewhere past them. Follow the blue signal, Nero.',
      textSi: 'දොරෙන් එහා තියෙන්නේ අමතක වුණු දුම්රිය ස්ථානය (The Forgotten Station) — ඊටත් එහා සීනු මුරකරුවා (Bell Warden), පළමු සංඥාවේ ආරක්ෂකයා. ලීරාගේ හඬ තියෙන්නේ ඒවට එහා කොහේ හරි. නිල් සංඥාව පස්සෙන් යන්න නීරෝ.'
    },
    {
      speaker: 'NERO',
      speakerSi: 'නීරෝ',
      title: 'ECHO SEEKER',
      titleSi: 'එකෝ ගවේෂකයා',
      portrait: 'assets/ui/nero_portrait.png',
      text: 'The Lantern Gate, then the Forgotten Station. I hear you, Nyra — I will light every rune and find Lira.',
      textSi: 'පහන් දොරටුව, ඊට පස්සෙ අමතක වුණු දුම්රිය ස්ථානය. මට ඇහුණා නයිරා — මම හැම රූනයක්ම ආලෝකමත් කරලා ලීරාව හොයාගන්නවා.'
    }
  ];

  const S2_BOSS_VICTORY_LINES = [
    {
      speaker: 'NERO',
      speakerSi: 'නීරෝ',
      title: 'ECHO SEEKER',
      titleSi: 'එකෝ ගවේෂකයා',
      portrait: 'assets/ui/nero_portrait.png',
      text: 'Rest now, ancient one... Whatever The Hush Engine is, it will not keep this city silent forever.',
      textSi: 'දැන් සුවසේ සැතපෙන්න පුරාණ මුරකරුවා... "Hush Engine" කියන්නේ මොකක් වුණත්, මේ නගරය හැමදාම නිහඬව තියන්න මම ඉඩ දෙන්නේ නැහැ.'
    },
  ]; // V15: premature Nyra line removed — it played BEFORE Nyra arrived; her Section 3 scene now follows Nero's line directly

  class StorySystem {
    constructor(assets) {
      this.assets = assets;
      const saved = ECHO.SaveSystem ? ECHO.SaveSystem.load() : {};
      this.lang = saved.subtitleLang === 'en' ? 'en' : 'si';

      this.flags = {
        nyraIntroDone: false,
        s2TitanMet: false,
        titanCutsceneSeen: false,
        s2BossPostShown: false,
        ...(saved.storyFlags || {})
      };

      // Shadow Veil (invis) stays temporarily locked until a future stage!
      this.unlockedSkills = {
        dash: !!this.flags.nyraIntroDone,
        bind: !!this.flags.nyraIntroDone,
        invis: false
      };

      // State Machine: idle | light_omen | omen_dialogue | descending | dialogue | bestowing | ascending
      this.active = false;
      this.sequenceId = null;
      this.phase = 'idle';
      this.phaseTimer = 0;
      this.lines = [];
      this.lineIdx = 0;
      this.charFloat = 0;
      this.lineComplete = false;
      this.audio = null; // V28: set by main.js (story.audio = audio) — dialogue blips
      this._lastBlipCount = 0; // V28: typewriter blip cadence
      this._nyraIntroOnComplete = null; // V39: Chapter 1 card hook — fired once when the Nyra intro fully ends
      this.letterboxH = 0;
      this.backdropDim = 0;
      this._ctxRefs = null;

      this.skyLight = {
        active: false,
        x: 375,
        y: 120,
        intensity: 0
      };

      // Nyra 6-Layer Live2D Puppet State (ZERO vibration!)
      this.nyra = {
        visible: false,
        x: 375,
        y: 95,
        startX: 375,
        startY: 95,
        targetX: 375,
        targetY: 222,
        alpha: 0,
        tilt: 0,
        wingPhase: 0,
        armLift: 0,
        flickerTimer: 0,
        awakenFlash: 0,
        shards: []
      };

      // Epic Power Bestowal Beam state
      this.beam = {
        active: false,
        charge: 0,
        strength: 0,
        progress: 0,
        unlockedSent: false,
        palmX: 0,
        palmY: 0,
        targetX: 0,
        targetY: 0,
        bolts: [],
        boltRefresh: 0,
        rings: []
      };

      this.whisperTimer = 0;
      this.tutorialActive = false;
      this.tutorialTimer = 0;
      this.tutorialUsedDash = false;
      this._activeWhisperKey = null;
      this._activeTutorialKey = null;
      this.s2TitanSpotted = false;
      this.overheadBubble = {
        active: false,
        key: null,
        customSi: '',
        customEn: '',
        timer: 0,
        duration: 5.0
      };

      this._dlgRoot = document.getElementById('story-dialogue');
      this._dlgPortrait = document.getElementById('story-portrait-img');
      this._dlgFallback = document.getElementById('story-portrait-fallback');
      this._dlgName = document.getElementById('story-speaker-name');
      this._dlgRole = document.getElementById('story-speaker-role');
      this._dlgText = document.getElementById('story-dialogue-text');
      this._dlgNext = document.getElementById('story-next-hint');
      this._dlgSkip = document.getElementById('btn-story-skip');
      this._dlgCard = document.getElementById('story-dialogue-card');

      this._whisperEl = document.getElementById('story-whisper');
      this._whisperSpeaker = document.getElementById('story-whisper-speaker');
      this._whisperText = document.getElementById('story-whisper-text');

      this._tutEl = document.getElementById('story-tutorial');
      this._tutText = document.getElementById('story-tutorial-text');

      this._bindUI();
      this._syncLangUI();
    }

    _uiStr() {
      return UI_STRINGS[this.lang] || UI_STRINGS.si;
    }

    _lineText(line) {
      if (!line) return '';
      return this.lang === 'si' ? (line.textSi || line.text || '') : (line.text || '');
    }

    _syncLangUI() {
      const s = this._uiStr();
      document.body.classList.toggle('lang-si', this.lang === 'si');
      if (this._dlgNext) this._dlgNext.textContent = s.tapNext;
      if (this._dlgSkip) this._dlgSkip.textContent = s.skip;
    }

    setLanguage(lang) {
      const next = lang === 'en' ? 'en' : 'si';
      this.lang = next;
      if (ECHO.SaveSystem) ECHO.SaveSystem.save({ subtitleLang: next });
      this._syncLangUI();

      // Live-refresh any currently visible dialogue / whisper / tutorial immediately!
      if (this.active && (this.phase === 'dialogue' || this.phase === 'omen_dialogue')) {
        const cur = this.lines[this.lineIdx];
        if (cur) {
          const txt = this._lineText(cur);
          if (this._dlgName) this._dlgName.textContent = this.lang === 'si' ? (cur.speakerSi || cur.speaker) : cur.speaker;
          if (this._dlgRole) this._dlgRole.textContent = this.lang === 'si' ? (cur.titleSi || cur.title || '') : (cur.title || '');
          if (this._dlgText) {
            this._dlgText.textContent = this.lineComplete ? txt : txt.slice(0, Math.min(txt.length, Math.floor(this.charFloat)));
          }
        }
      }
      if (this.tutorialActive && this._activeTutorialKey === 's1_awaken') {
        const s = this._uiStr();
        if (this._tutText) this._tutText.textContent = s.tutAwaken;
      }
    }

    _bindUI() {
      if (this._dlgRoot) {
        this._dlgRoot.addEventListener('pointerdown', (e) => {
          if (!this.active || (this.phase !== 'dialogue' && this.phase !== 'omen_dialogue')) return;
          if (e.target && (e.target.id === 'btn-story-skip' || e.target.closest('#btn-story-skip'))) return;
          e.preventDefault();
          e.stopPropagation();
          this.advanceDialogue();
        });
      }
      if (this._dlgSkip) {
        this._dlgSkip.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (ECHO.guardPause) ECHO.guardPause(600);
          this.skipSequence();
        });
        this._dlgSkip.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
        });
      }
      window.addEventListener('keydown', (e) => {
        if (!this.active) return;
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          if (this.phase === 'dialogue' || this.phase === 'omen_dialogue') this.advanceDialogue();
        } else if (e.code === 'Escape') {
          e.preventDefault();
          this.skipSequence();
        }
      });
    }

    isActive() {
      return !!this.active;
    }

    syncSkillHud(player) {
      if (player && player.setUnlockedSkills) {
        player.setUnlockedSkills(this.unlockedSkills);
      }
      const dashReady = !!this.unlockedSkills.dash;
      const bindReady = !!this.unlockedSkills.bind;
      const invisReady = !!this.unlockedSkills.invis;
      const btnDash = document.getElementById('btn-dash');
      const btnBind = document.getElementById('btn-interact');
      const btnInvis = document.getElementById('btn-invis');
      const staminaShell = document.querySelector('.stamina-shell');
      const invisShell = document.querySelector('.invis-shell');

      if (btnDash) btnDash.classList.toggle('skill-locked', !dashReady);
      if (btnBind) btnBind.classList.toggle('skill-locked', !bindReady);
      if (staminaShell) staminaShell.classList.toggle('skill-locked', !dashReady);
      if (btnInvis) btnInvis.classList.toggle('hidden', !invisReady);
      if (invisShell) invisShell.classList.toggle('hidden', !invisReady);
    }

    unlockCoreAbilities(player, particles, camera, showPulse = true) {
      this.unlockedSkills.dash = true;
      this.unlockedSkills.bind = true;
      this.unlockedSkills.invis = false;
      this.syncSkillHud(player);

      if (ECHO.SaveSystem) {
        ECHO.SaveSystem.save({ unlockedSkills: { ...this.unlockedSkills } });
      }

      if (showPulse) {
        const btnDash = document.getElementById('btn-dash');
        const btnBind = document.getElementById('btn-interact');
        [btnDash, btnBind].forEach((b) => {
          if (!b) return;
          b.classList.remove('skill-unlock-pop');
          void b.offsetWidth;
          b.classList.add('skill-unlock-pop');
          setTimeout(() => b.classList.remove('skill-unlock-pop'), 820);
        });
      }

      if (player) {
        player.echoEnergy = 100;
        player.bindCooldown = 0;
        player.signalBoost = 1.65;
        const px = player.x + player.width * 0.5;
        const py = player.y + player.height;
        player.echoRings.push({ x: px, y: py, r: 12, alpha: 1.0, rgb: '253, 224, 71' });
        player.echoRings.push({ x: px, y: py - 24, r: 10, alpha: 1.0, rgb: '56, 189, 248' });
        player.echoRings.push({ x: px, y: py - 28, r: 6, alpha: 0.95, rgb: '192, 132, 252' });
        if (particles) {
          particles.emit(px, py - 26, 32, {
            type: 'spark', color: '#fef08a', minSpeed: 65, maxSpeed: 245, minSize: 1.6, maxSize: 3.0, life: 0.78, gravity: -25
          });
          particles.emit(px, py - 26, 28, {
            type: 'spark', color: '#7dd3fc', minSpeed: 55, maxSpeed: 225, minSize: 1.5, maxSize: 2.8, life: 0.72, gravity: -30
          });
          particles.emit(px, py - 24, 18, {
            type: 'spark', color: '#c084fc', minSpeed: 40, maxSpeed: 175, minSize: 1.4, maxSize: 2.5, life: 0.65, gravity: -18
          });
        }
      }
      if (camera) {
        camera.shake(5.5, 0.30);
        if (camera.pulseZoom) camera.pulseZoom(0.065, 0.52);
      }
    }

    resetForSection(sectionNum, player, freshReplay = false) {
      this.active = false;
      this.phase = 'idle';
      this.sequenceId = null;
      this.letterboxH = 0;
      this.backdropDim = 0;
      this.skyLight.active = false;
      this.skyLight.intensity = 0;
      this.nyra.visible = false;
      this.nyra.alpha = 0;
      this.nyra.armLift = 0;
      this.nyra.shards = [];
      this.beam.active = false;
      this.beam.rings = [];
      this.hideDialogueUI();
      this.hideWhisper();
      this.hideTutorial();
      this.hideOverheadBubble();
      this.s2TitanSpotted = false;

      if (sectionNum === 1 && freshReplay) {
        this.flags.nyraIntroDone = false;
        this.unlockedSkills.dash = false;
        this.unlockedSkills.bind = false;
        this.unlockedSkills.invis = false;
      } else if (sectionNum >= 2) {
        this.unlockedSkills.dash = true;
        this.unlockedSkills.bind = true;
        this.unlockedSkills.invis = false;
      }
      this.syncSkillHud(player);
    }

    // V5: replay the Section 02 cutscenes on RESTART (and on a fresh
    // Section 02 entry from Section 01). Clears the replayable cutscene
    // flags in memory AND in the save, so the
    // boss-victory dialogue and the Titan react bubble can all fire
    // again in the new run. Called from main.js restartCurrentSection()
    // (Section 02) and enterSection02WithLoading() (fresh entry only).
    // NOT called on statue-Continue / Jump-to-S2 (restoreSavedStatue),
    // death or respawn — those keep the flags, so already-seen
    // cutscenes stay skipped there. nyraIntroDone is deliberately NOT
    // cleared here: the Section 01 Nyra intro already replays on
    // Restart through forceReplay (main.js restartCurrentSection /
    // boot), and this method must never take Nero's powers away.
    // titanCutsceneSeen is cleared here in the save too, but the Titan
    // itself is owned by ParallaxRenderer — main.js also calls
    // parallax.clearTitanSeen(), which clears the in-memory flag.
    // s2TitanMet is cleared for completeness; nothing reads it yet.
    resetReplayableCutsceneFlags() {
      // V6: the old rune-hint flag is gone — the rune-gate whisper was removed entirely, so there is nothing to clear for it any more.
      this.flags.s2TitanMet = false;
      this.flags.s2BossPostShown = false;
      this.flags.titanCutsceneSeen = false;
      this.s2TitanSpotted = false;
      if (ECHO.SaveSystem) {
        ECHO.SaveSystem.save({ storyFlags: {
          s2TitanMet: false,
          s2BossPostShown: false,
          titanCutsceneSeen: false
        } });
      }
    }

    showWhisper(speaker, text, duration = 4.6, key = null) {
      if (!this._whisperEl) return;
      this._activeWhisperKey = key;
      if (this._whisperSpeaker) this._whisperSpeaker.textContent = speaker;
      if (this._whisperText) this._whisperText.textContent = `"${text}"`;
      this._whisperEl.classList.remove('hidden');
      this.whisperTimer = duration;
    }

    hideWhisper() {
      if (this._whisperEl) this._whisperEl.classList.add('hidden');
      this.whisperTimer = 0;
      this._activeWhisperKey = null;
    }

    showTutorial(text, duration = 9.5, key = null) {
      if (!this._tutEl) return;
      this._activeTutorialKey = key;
      if (this._tutText) this._tutText.textContent = text;
      this._tutEl.classList.remove('hidden');
      this.tutorialActive = true;
      this.tutorialTimer = duration;
      this.tutorialUsedDash = false;
    }

    hideTutorial() {
      if (this._tutEl) this._tutEl.classList.add('hidden');
      this.tutorialActive = false;
      this.tutorialTimer = 0;
      this._activeTutorialKey = null;
    }

    showOverheadBubble(keyOrText, duration = 5.2, enFallback = '') {
      const b = this.overheadBubble;
      b.active = true;
      if (OVERHEAD_BUBBLES[keyOrText]) {
        b.key = keyOrText;
        b.customSi = '';
        b.customEn = '';
      } else {
        b.key = null;
        b.customSi = String(keyOrText || '');
        b.customEn = String(enFallback || keyOrText || '');
      }
      b.duration = Math.max(1.2, duration);
      b.timer = b.duration;
    }

    hideOverheadBubble() {
      if (this.overheadBubble) {
        this.overheadBubble.active = false;
        this.overheadBubble.timer = 0;
        this.overheadBubble.key = null;
      }
    }

    _getOverheadBubbleText() {
      const b = this.overheadBubble;
      if (!b || !b.active) return '';
      if (b.key && OVERHEAD_BUBBLES[b.key]) {
        const entry = OVERHEAD_BUBBLES[b.key];
        return this.lang === 'si' ? entry.si : entry.en;
      }
      return this.lang === 'si' ? b.customSi : b.customEn;
    }

    renderOverheadBubble(ctx, player, camX, camY, viewWidth, time) {
      const b = this.overheadBubble;
      if (!b || !b.active || !player || player.isDead || player.isRespawning) return;
      const text = this._getOverheadBubbleText();
      if (!text) return;

      const elapsed = b.duration - Math.max(0, b.timer);
      const fadeIn = Math.min(1, elapsed / 0.28);
      const fadeOut = Math.min(1, Math.max(0, b.timer) / 0.42);
      const alpha = Math.min(fadeIn, fadeOut);
      if (alpha <= 0.02) return;

      const isSi = this.lang === 'si';
      const fontStack = isSi
        ? "'Noto Sans Sinhala', 'Iskoola Pota', system-ui, sans-serif"
        : 'Georgia, serif';
      const fontSize = isSi ? 10.2 : 10.6;
      const lineH = isSi ? 14.5 : 13.5;

      ctx.save();
      ctx.font = `700 ${fontSize}px ${fontStack}`;

      // Smart 2-line word wrap so the bubble stays sleek, compact & crystal clear above Nero's head!
      const maxLineW = Math.min(220, viewWidth * 0.42);
      const words = text.split(' ');
      const lines = [];
      let cur = '';
      for (let i = 0; i < words.length; i++) {
        const test = cur ? `${cur} ${words[i]}` : words[i];
        if (ctx.measureText(test).width <= maxLineW || !cur) {
          cur = test;
        } else {
          lines.push(cur);
          cur = words[i];
        }
      }
      if (cur) lines.push(cur);

      let contentW = 0;
      for (let i = 0; i < lines.length; i++) {
        const mw = ctx.measureText(lines[i]).width;
        if (mw > contentW) contentW = mw;
      }

      const padX = 12;
      const padY = 7;
      const boxW = Math.ceil(contentW + padX * 2);
      const boxH = Math.ceil(lines.length * lineH + padY * 2);
      const radius = Math.min(14, boxH * 0.46);
      const arrowH = 7;
      const arrowW = 10;

      // Nero's visual hair top is ~87px above his feet -> place pointer arrow tip 95px above feet (clean ~8px gap above head!)
      const headX = player.x + player.width * 0.5;
      const footY = player.y + player.height;
      const headY = (footY - 95) + Math.sin(time * 2.8) * 1.5;
      const popScale = 0.88 + 0.12 * (1 - Math.pow(1 - fadeIn, 3));

      // Keep bubble safely clear of screen edges & left dev controls, and never clip under top HUD!
      const minBx = camX + 26;
      const maxBx = camX + viewWidth - boxW - 14;
      const bx = Math.max(minBx, Math.min(maxBx, headX - boxW * 0.5));
      const by = Math.max(camY + 62, headY - arrowH - boxH);
      const tipX = Math.max(bx + radius + 5, Math.min(bx + boxW - radius - 5, headX));

      // V14 DROP-IN: the bubble falls ~26px from above Nero's head
      // and lands on its pointer over the first ~0.38s (easeOutCubic),
      // while fading in — the entrance of the Section 2 start bubble.
      // Clamped so it never rises above the camY+62 top guard.
      const dropT = Math.min(1, elapsed / 0.38);
      const dropEase = 1 - Math.pow(1 - dropT, 3);
      const dropOffset = Math.min(26 * (1 - dropEase), Math.max(0, by - (camY + 62)));

      ctx.globalAlpha = alpha;
      ctx.translate(0, -dropOffset);
      ctx.translate(tipX, headY);
      ctx.scale(popScale, popScale);
      ctx.translate(-tipX, -headY);

      // Build unified rounded speech-bubble + downward pointer arrow path
      ctx.beginPath();
      ctx.moveTo(bx + radius, by);
      ctx.lineTo(bx + boxW - radius, by);
      ctx.quadraticCurveTo(bx + boxW, by, bx + boxW, by + radius);
      ctx.lineTo(bx + boxW, by + boxH - radius);
      ctx.quadraticCurveTo(bx + boxW, by + boxH, bx + boxW - radius, by + boxH);
      ctx.lineTo(tipX + arrowW * 0.5, by + boxH);
      ctx.lineTo(tipX, by + boxH + arrowH);
      ctx.lineTo(tipX - arrowW * 0.5, by + boxH);
      ctx.lineTo(bx + radius, by + boxH);
      ctx.quadraticCurveTo(bx, by + boxH, bx, by + boxH - radius);
      ctx.lineTo(bx, by + radius);
      ctx.quadraticCurveTo(bx, by, bx + radius, by);
      ctx.closePath();

      // Frosted dark sapphire glass fill + crisp ice-blue rim glow
      ctx.fillStyle = 'rgba(8, 16, 38, 0.92)';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.84)';
      ctx.lineWidth = 1.35;
      ctx.stroke();

      // Crisp centered text inside bubble
      ctx.fillStyle = '#f0f9ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const textCenterX = bx + boxW * 0.5;
      const firstLineY = by + padY + lineH * 0.5;
      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], textCenterX, firstLineY + i * lineH);
      }
      ctx.restore();
    }

    // V28: dialogue typewriter blip — one soft blip every 2nd typed
    // character, pitch by speaker (Nero low triangle, Nyra high sine),
    // so the ear knows who is speaking. No-ops when audio is not wired.
    _typeBlip(count, cur) {
      if (!this.audio || count <= this._lastBlipCount) return;
      if ((count - this._lastBlipCount) < 2) return;
      this._lastBlipCount = count;
      const spk = cur && cur.speaker;
      this.audio.playSynthCue(spk === 'NYRA' ? 'blip_nyra' : 'blip_nero');
    }

    _showDialogueLine(line) {
      if (!this._dlgRoot || !line) return;
      this._syncLangUI();
      this._dlgRoot.classList.remove('hidden');
      if (this._dlgCard) {
        this._dlgCard.classList.toggle('speaker-nyra', line.speaker === 'NYRA');
        this._dlgCard.classList.toggle('speaker-nero', line.speaker === 'NERO');
      }
      if (this._dlgName) this._dlgName.textContent = this.lang === 'si' ? (line.speakerSi || line.speaker) : line.speaker;
      if (this._dlgRole) this._dlgRole.textContent = this.lang === 'si' ? (line.titleSi || line.title || '') : (line.title || '');
      if (this._dlgPortrait) {
        this._dlgPortrait.style.display = '';
        this._dlgPortrait.src = line.portrait || 'assets/ui/nyra_portrait.png';
      }
      if (this._dlgFallback) {
        this._dlgFallback.style.display = 'none';
        this._dlgFallback.textContent = line.speaker ? line.speaker.charAt(0) : 'E';
      }
      if (this._dlgText) this._dlgText.textContent = '';
      if (this._dlgNext) this._dlgNext.classList.add('dim');
      this.charFloat = 0;
      this._lastBlipCount = 0; // V28: new line, blips start from the first character
      this.lineComplete = false;

      // V31 DIALOGUE HMM RULE (Jalitha): the speaking character's OWN
      // hmm plays ONCE when a dialogue line starts, so the player
      // knows who is speaking. It does NOT repeat during the line;
      // the per-character typing blips stay as-is.
      // V32: playHmm() rotates 5 slots (hmm / mmm / ahh / aha / ooh)
      // with no immediate repeat, so lines no longer sound identical.
      // V33 (Jalitha): hmm plays ONLY in the FIRST dialogue when the
      // game starts (Nyra intro, first line) — NOT in every dialogue
      // line. One flag for the whole game session; never reset.
      if (this.audio && !this._firstDialogueHmmDone) {
        this._firstDialogueHmmDone = true;
        if (line.speaker === 'NYRA') this.audio.playHmm('nyra');
        else if (line.speaker === 'NERO') this.audio.playHmm('nero');
      }

      // Delay normal Story Skip button until MIDWAY through the story (never right at the beginning!)
      if (this._dlgSkip) {
        const allowSkip =
          (this.phase === 'dialogue' && this.sequenceId === 's1_nyra_intro' && this.lineIdx >= 5) ||
          (this.phase === 'dialogue' && this.sequenceId !== 's1_nyra_intro' && this.lineIdx >= 1);
        this._dlgSkip.classList.toggle('hidden', !allowSkip);
      }

      // Ethereal smooth shadow shimmer ONLY (NO vibration / NO camera shake!)
      if (line.event === 'dark_flicker') {
        this.nyra.flickerTimer = 1.65;
      }
    }

    hideDialogueUI() {
      if (this._dlgRoot) this._dlgRoot.classList.add('hidden');
    }

    startNyraIntro(ctxRefs, forceReplay = false, onComplete = null) {
      if (this.active) return false;
      if (!forceReplay && this.flags.nyraIntroDone) return false;
      // V39: optional completion hook — fired exactly once from
      // _completeSequence() when the intro fully ends (natural end
      // or skip). main.js uses it to show the Chapter 1 card AFTER
      // the Nyra cutscene, never before it.
      this._nyraIntroOnComplete = typeof onComplete === 'function' ? onComplete : null;

      this._ctxRefs = ctxRefs;
      this.active = true;
      this.sequenceId = 's1_nyra_intro';
      this.phase = 'light_omen';
      this.phaseTimer = 0;
      this.letterboxH = 48;
      this.backdropDim = 0;
      this.lines = OMEN_LINES;
      this.lineIdx = 0;
      this.hideWhisper();
      this.hideTutorial();

      const p = ctxRefs.player;
      if (ctxRefs.input) ctxRefs.input.clearAll();

      const px = p.x + p.width * 0.5;
      const hoverX = Math.min(910, Math.max(355, px + 146));
      const hoverY = (p.y + p.height) - 128;

      this.skyLight.active = true;
      this.skyLight.x = hoverX + 26;
      this.skyLight.y = 104;
      this.skyLight.intensity = 0;

      this.nyra.visible = false;
      this.nyra.startX = hoverX + 26;
      this.nyra.startY = 104;
      this.nyra.targetX = hoverX;
      this.nyra.targetY = hoverY;
      this.nyra.x = this.nyra.startX;
      this.nyra.y = this.nyra.startY;
      this.nyra.alpha = 0;
      this.nyra.tilt = 0;
      this.nyra.armLift = 0;
      this.nyra.flickerTimer = 0;
      this.nyra.awakenFlash = 0;
      this.nyra.shards = [];

      this.beam.active = false;
      this.beam.charge = 0;
      this.beam.strength = 0;
      this.beam.progress = 0;
      this.beam.unlockedSent = false;
      this.beam.rings = [];

      this.unlockedSkills.dash = false;
      this.unlockedSkills.bind = false;
      this.unlockedSkills.invis = false;
      this.syncSkillHud(p);

      p.signalBoost = 1.05;
      // Nero enters a focused alert sword stance looking toward the sky light!
      p.setCinematicMode(true, { moveX: 0, facing: 1, signalBoost: 0.95, pose: { sheetKey: 'sm_skill', frameIdx: 0 } });
      document.body.classList.add('in-cinematic');

      if (ctxRefs.lighting) ctxRefs.lighting.triggerSkyFlash(0.24, '253, 224, 71');
      if (ctxRefs.camera) ctxRefs.camera.shake(2.4, 0.22);
      return true;
    }

    startSection2BossVictoryDialogue(ctxRefs) {
      if (this.active || this.flags.s2BossPostShown) return;
      this.flags.s2BossPostShown = true;
      if (ECHO.SaveSystem) ECHO.SaveSystem.save({ storyFlags: { s2BossPostShown: true } });

      this._ctxRefs = ctxRefs;
      this.active = true;
      this.sequenceId = 's2_boss_victory';
      this.phase = 'dialogue';
      this.phaseTimer = 0;
      this.lines = S2_BOSS_VICTORY_LINES;
      this.lineIdx = 0;
      this.nyra.visible = false;
      this.skyLight.active = false;
      this.hideWhisper();

      if (ctxRefs.input) ctxRefs.input.clearAll();
      if (ctxRefs.player) ctxRefs.player.setCinematicMode(true, { moveX: 0, facing: 1, signalBoost: 0.45 });
      document.body.classList.add('in-cinematic');
      this._showDialogueLine(this.lines[0]);
    }

    advanceDialogue() {
      if (!this.active || (this.phase !== 'dialogue' && this.phase !== 'omen_dialogue')) return;
      const cur = this.lines[this.lineIdx];
      if (!cur) {
        this._finishDialoguePhase();
        return;
      }
      const fullTxt = this._lineText(cur);
      if (!this.lineComplete) {
        this.charFloat = fullTxt.length;
        this.lineComplete = true;
        if (this._dlgText) this._dlgText.textContent = fullTxt;
        if (this._dlgNext) this._dlgNext.classList.remove('dim');
        return;
      }

      if (this.phase === 'omen_dialogue') {
        this.hideDialogueUI();
        this.phase = 'descending';
        this.phaseTimer = 0;
        this.nyra.visible = true;
        this.nyra.x = this.nyra.startX;
        this.nyra.y = this.nyra.startY;
        this.nyra.alpha = 0;
        if (this.audio) this.audio.playGameSfx('nyra_appear'); // V31: Nyra appears out of thin air
        this.lines = NYRA_INTRO_LINES;
        this.lineIdx = 0;
        if (this._ctxRefs && this._ctxRefs.player) {
          // Relax from alert brace into attentive standing stance as Nyra descends
          this._ctxRefs.player.setCinematicMode(true, { moveX: 0, facing: 1, signalBoost: 0.75 });
        }
        if (this._ctxRefs && this._ctxRefs.lighting) {
          this._ctxRefs.lighting.triggerSkyFlash(0.28, '186, 230, 253');
        }
        return;
      }

      if (cur.event === 'trigger_bestow_beam') {
        this.hideDialogueUI();
        this.lineIdx++;
        this.phase = 'bestowing';
        this.phaseTimer = 0;
        if (this.audio) this.audio.playGameSfx('nyra_chime'); // V31: Nyra bestows Dash + Bind
        this.beam.active = true;
        this.beam.charge = 0;
        this.beam.strength = 0;
        this.beam.progress = 0;
        this.beam.unlockedSent = false;
        this.beam.bolts = [];
        this.beam.boltRefresh = 0;
        this.beam.rings = [];
        return;
      }

      this.lineIdx++;
      if (this.lineIdx < this.lines.length) {
        this._showDialogueLine(this.lines[this.lineIdx]);
      } else {
        this._finishDialoguePhase();
      }
    }

    // V6: after the boss-victory lines finish, Nyra descends from the sky
    // in person (same presentation as her Section 1 intro — sky light from
    // above, 2.85s swooping descent with gold/cyan shards, wing flap, glow —
    // reusing the existing 'descending' phase, no new look invented) and
    // explains Section 3. No omen phase and no power bestowal: she only
    // talks, then rises away again (the existing 'ascending' phase).
    _startNyraSection3Scene() {
      const refs = this._ctxRefs;
      const p = refs && refs.player;
      this.active = true;
      this.sequenceId = 's2_nyra_section3';
      this.phase = 'descending';
      this.phaseTimer = 0;
      this.lines = S2_NYRA_SECTION3_LINES;
      this.lineIdx = 0;
      this.hideWhisper();
      if (refs && refs.input) refs.input.clearAll();
      // Hover beside Nero in the boss arena (NOT the Section 1 clamp
      // 355..910 — the arena is at x 10225-11065, so the hover follows Nero).
      const px = p ? p.x + p.width * 0.5 : 10700; // V51: arena-centre fallback was 9500, +1200
      const hoverX = px + 146;
      const hoverY = p ? (p.y + p.height) - 128 : 390;
      this.skyLight.active = true;
      this.skyLight.x = hoverX + 26;
      this.skyLight.y = 104;
      this.skyLight.intensity = 0;
      this.nyra.visible = true;
      this.nyra.startX = hoverX + 26;
      this.nyra.startY = 104;
      this.nyra.targetX = hoverX;
      this.nyra.targetY = hoverY;
      this.nyra.x = this.nyra.startX;
      this.nyra.y = this.nyra.startY;
      this.nyra.alpha = 0;
      this.nyra.tilt = 0;
      this.nyra.armLift = 0;
      if (this.audio) this.audio.playGameSfx('nyra_appear'); // V31: Nyra descends in person (Section 3 scene)
      this.nyra.flickerTimer = 0;
      this.nyra.awakenFlash = 0;
      this.nyra.shards = [];
      this.beam.active = false;
      if (p) p.setCinematicMode(true, { moveX: 0, facing: 1, signalBoost: 0.75 });
      if (refs && refs.lighting) refs.lighting.triggerSkyFlash(0.28, '186, 230, 253');
    }

    _finishDialoguePhase() {
      this.hideDialogueUI();
      // V6/V15: Nero's line is done — now Nyra descends in person
      // (V15: the old Nyra line that played before she
      // arrived is removed). Control returns only after her scene ends.
      if (this.sequenceId === 's2_boss_victory') {
        this._startNyraSection3Scene();
        return;
      }
      if (this.sequenceId === 's1_nyra_intro' || this.sequenceId === 's2_nyra_section3') {
        this.phase = 'ascending';
        this.phaseTimer = 0;
        if (this.audio) this.audio.playGameSfx('nyra_fade'); // V31: Nyra dissolves into shimmering light
        this.nyra.startX = this.nyra.x;
        this.nyra.startY = this.nyra.y;
        this.skyLight.active = true;
        this.skyLight.x = this.nyra.x;
        this.skyLight.y = this.nyra.y - 30;
        this.skyLight.intensity = 0;

        if (this._ctxRefs && this._ctxRefs.lighting) {
          this._ctxRefs.lighting.triggerSkyFlash(0.18, '186, 230, 253');
        }
      } else {
        this._completeSequence();
      }
    }

    skipSequence() {
      if (!this.active) return;
      this.hideDialogueUI();
      if (this.sequenceId === 's1_nyra_intro' && this._ctxRefs) {
        if (!this.unlockedSkills.dash || !this.unlockedSkills.bind) {
          this.unlockCoreAbilities(this._ctxRefs.player, this._ctxRefs.particles, this._ctxRefs.camera, true);
        }
      }
      this.nyra.visible = false;
      this.nyra.alpha = 0;
      this.skyLight.active = false;
      this.skyLight.intensity = 0;
      this.beam.active = false;
      this.backdropDim = 0;
      this._completeSequence();
    }

    _completeSequence() {
      if (ECHO.guardPause) ECHO.guardPause(550);
      const doneId = this.sequenceId;
      const refs = this._ctxRefs;

      this.active = false;
      this.phase = 'idle';
      this.sequenceId = null;
      this.nyra.visible = false;
      this.nyra.alpha = 0;
      this.nyra.armLift = 0;
      this.skyLight.active = false;
      this.skyLight.intensity = 0;
      this.beam.active = false;
      document.body.classList.remove('in-cinematic');

      if (refs && refs.player) {
        refs.player.setCinematicMode(false);
      }
      if (refs && refs.cinematic && refs.cinematic._syncDomState) {
        refs.cinematic._syncDomState();
      }

      if (doneId === 's1_nyra_intro') {
        this.flags.nyraIntroDone = true;
        if (ECHO.SaveSystem) {
          ECHO.SaveSystem.save({
            storyFlags: { nyraIntroDone: true },
            unlockedSkills: { ...this.unlockedSkills }
          });
        }
        if (refs && refs.cinematic) {
          refs.cinematic.setObjective('FOLLOW THE FAINT BLUE SIGNAL TO THE ARCHWAY');
        }
        this.showTutorial(this._uiStr().tutAwaken, 9.5, 's1_awaken');
        // V39: the Nyra cutscene is fully over (natural end or
        // skip) — fire the completion hook exactly once, cleared
        // before firing so it can never double-fire. main.js shows
        // the Chapter 1 title card here, AFTER the cutscene.
        const introCb = this._nyraIntroOnComplete;
        this._nyraIntroOnComplete = null;
        if (introCb) { try { introCb(); } catch (_) {} }
      } else if (doneId === 's2_boss_victory' || doneId === 's2_nyra_section3') {
        // V6: s2_boss_victory covers a skip during Nero's lines;
        // s2_nyra_section3 is the normal end of the new Nyra scene.
        if (refs && refs.cinematic) {
          refs.cinematic.setObjective('PROCEED RIGHT TO THE LANTERN GATE');
        }
      }
    }

    _buildBeamBolt(x1, y1, x2, y2, segs, amp) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;
      const pts = [{ x: x1, y: y1 }];
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const env = Math.sin(t * Math.PI);
        const off = (Math.random() * 2 - 1) * amp * (0.35 + env * 0.85);
        pts.push({ x: x1 + dx * t + nx * off, y: y1 + dy * t + ny * off });
      }
      pts.push({ x: x2, y: y2 });
      return pts;
    }

    _computeNyraPalmWorld(time) {
      const bodyImg = this.assets.get('nyra_body');
      const drawH = 154;
      const aspect = bodyImg ? (bodyImg.width / Math.max(1, bodyImg.height)) : 0.97;
      const drawW = drawH * aspect;
      const bobY = (this.phase === 'dialogue' || this.phase === 'bestowing') ? Math.sin(time * 2.0) * 5.2 : 0;
      const cx = this.nyra.x;
      const cy = this.nyra.y + bobY;
      const topX = -drawW * 0.5;
      const topY = -drawH * 0.5;

      const pivX = topX + drawW * ARM_L_PIVOT.u;
      const pivY = topY + drawH * ARM_L_PIVOT.v;
      const relX = (topX + drawW * ARM_L_PALM.u) - pivX;
      const relY = (topY + drawH * ARM_L_PALM.v) - pivY;
      const armRot = this.nyra.armLift * 0.27 + Math.sin(time * 2.1 + 0.5) * 0.028;
      const cosR = Math.cos(armRot);
      const sinR = Math.sin(armRot);
      return {
        x: cx + pivX + relX * cosR - relY * sinR,
        y: cy + pivY + relX * sinR + relY * cosR
      };
    }

    update(dt, realDt, currentSection, player, camera, level, particles, lighting, input, cinematic, showToast) {
      for (let i = this.nyra.shards.length - 1; i >= 0; i--) {
        const s = this.nyra.shards[i];
        s.life -= realDt;
        s.x += (s.vx + Math.sin(s.life * 4.5 + s.seed) * 14) * realDt;
        s.y += s.vy * realDt;
        if (s.life <= 0) this.nyra.shards.splice(i, 1);
      }
      for (let i = this.beam.rings.length - 1; i >= 0; i--) {
        const r = this.beam.rings[i];
        r.life -= realDt;
        r.r += r.grow * realDt;
        if (r.life <= 0) this.beam.rings.splice(i, 1);
      }

      if (this.overheadBubble && this.overheadBubble.active) {
        this.overheadBubble.timer -= realDt;
        if (this.overheadBubble.timer <= 0) this.hideOverheadBubble();
      }
      if (this.whisperTimer > 0) {
        this.whisperTimer -= realDt;
        if (this.whisperTimer <= 0) this.hideWhisper();
      }
      if (this.tutorialActive) {
        if (player && player.dashTimer > 0) this.tutorialUsedDash = true;
        this.tutorialTimer -= realDt;
        if (this.tutorialTimer <= 0 || (this.tutorialUsedDash && this.tutorialTimer < 7.0)) {
          this.hideTutorial();
        }
      }

      const targetBar = (this.active && this.phase !== 'ascending') ? 48 : 0;
      this.letterboxH += (targetBar - this.letterboxH) * Math.min(1, realDt * 6.5);
      if (!this.active && this.letterboxH < 0.5) this.letterboxH = 0;

      const wantDim = (this.active && (this.sequenceId === 's1_nyra_intro' || this.sequenceId === 's2_nyra_section3'))
        ? (this.phase === 'ascending' ? Math.max(0, 0.48 * (1 - this.phaseTimer / 2.6)) : (this.phase === 'bestowing' ? 0.60 : 0.48))
        : 0;
      this.backdropDim += (wantDim - this.backdropDim) * Math.min(1, realDt * 3.8);
      if (!this.active && this.backdropDim < 0.005) this.backdropDim = 0;

      if (this.nyra.visible) {
        const flapSpeed = (this.phase === 'descending') ? 4.4 : (this.phase === 'ascending' ? 5.0 : (this.phase === 'bestowing' ? 3.8 : 2.35));
        this.nyra.wingPhase += realDt * flapSpeed;
        // V31 NYRA WING RULE (Jalitha: the wing sound was too fast):
        // ONE soft wing-beat per wingPhase cycle, at the sin peak, so
        // the sound always matches the visual flap speed in every
        // phase (dialogue ~2.67s/flap, descending ~1.43s, ascending
        // ~1.26s, bestowing ~1.65s) — never a fast continuous loop.
        const beatCycle = Math.floor((this.nyra.wingPhase - Math.PI / 2) / (Math.PI * 2));
        if (this._wingBeatCycle === undefined) this._wingBeatCycle = beatCycle;
        if (beatCycle !== this._wingBeatCycle) {
          this._wingBeatCycle = beatCycle;
          if (this.audio) this.audio.playGameSfx('nyra_wings');
        }
      }

      if (!this.active && !cinematic.active && player && !player.isDead && !player.isRespawning) {
        const px = player.x + player.width * 0.5;
        // V6: the rune-gate Nyra whisper (px 540-1250) was
        // removed entirely at Jalitha's request — no whisper ever fires
        // here now. The rune-gate puzzle itself is untouched: the two
        // Echo Crystals, the SEAL 0/2 counter and the seal still work
        // exactly as before (WorldObjects / world1_s2.js, not this file).
        // Pre-cinematic Titan reaction bubble as Nero approaches the Zone 1 cliff overlook!
        if (currentSection === 2 && !this.s2TitanSpotted && px >= 2670 && px <= 2965) {
          this.s2TitanSpotted = true;
          this.showOverheadBubble('titan_react', 4.2);
        }
      }

      if (!this.active) return;

      this.phaseTimer += realDt;
      if (this.nyra.flickerTimer > 0) this.nyra.flickerTimer = Math.max(0, this.nyra.flickerTimer - realDt);
      if (this.nyra.awakenFlash > 0) this.nyra.awakenFlash = Math.max(0, this.nyra.awakenFlash - realDt * 1.1);

      if ((this.sequenceId === 's1_nyra_intro' || this.sequenceId === 's2_nyra_section3') && camera && camera.updateCinematicFocus) {
        let focusX = (player.x + this.nyra.targetX) * 0.5;
        let focusY = (player.y + player.height * 0.5) - camera.viewHeight * 0.62;
        let zoomTarget = 1.07;
        if (this.phase === 'light_omen' || this.phase === 'omen_dialogue') {
          focusY -= 16;
          zoomTarget = 1.05;
        } else if (this.phase === 'bestowing') {
          zoomTarget = 1.11;
        } else if (this.phase === 'ascending') {
          focusX = player.x + player.width * 0.5 + 58;
          zoomTarget = 1.01;
        }
        const desiredX = focusX - camera.viewWidth * 0.48;
        camera.updateCinematicFocus(realDt, desiredX, focusY, level.worldWidth, level.worldHeight, zoomTarget);
      }

      if (this.phase === 'light_omen') {
        const dur = 1.65;
        const p = Math.min(1, this.phaseTimer / dur);
        this.skyLight.intensity = Math.sin(p * Math.PI * 0.5);

        if (Math.random() < 0.72) {
          this.nyra.shards.push({
            x: this.skyLight.x + (Math.random() - 0.5) * 90,
            y: this.skyLight.y + (Math.random() - 0.5) * 70,
            vx: (Math.random() - 0.5) * 28,
            vy: 18 + Math.random() * 44,
            size: 1.6 + Math.random() * 2.4,
            life: 1.1,
            maxLife: 1.1,
            tone: Math.random() < 0.45 ? 'gold' : 'cyan',
            seed: Math.random() * 10
          });
        }
        if (p >= 1) {
          this.phase = 'omen_dialogue';
          this.phaseTimer = 0;
          this._showDialogueLine(this.lines[0]);
        }
        return;
      }

      if (this.phase === 'omen_dialogue') {
        this.skyLight.intensity = 0.92 + Math.sin(this.phaseTimer * 3.5) * 0.08;
        if (Math.random() < 0.45) {
          this.nyra.shards.push({
            x: this.skyLight.x + (Math.random() - 0.5) * 85,
            y: this.skyLight.y + (Math.random() - 0.5) * 55,
            vx: (Math.random() - 0.5) * 20,
            vy: 16 + Math.random() * 34,
            size: 1.5 + Math.random() * 2.1,
            life: 1.0,
            maxLife: 1.0,
            tone: Math.random() < 0.4 ? 'gold' : 'cyan',
            seed: Math.random() * 10
          });
        }
        const cur = this.lines[this.lineIdx];
        if (cur && !this.lineComplete) {
          const fullTxt = this._lineText(cur);
          this.charFloat += realDt * 52;
          const count = Math.min(fullTxt.length, Math.floor(this.charFloat));
          if (this._dlgText) this._dlgText.textContent = fullTxt.slice(0, count);
          this._typeBlip(count, cur); // V28: dialogue blip (Nero low / Nyra high)
          if (count >= fullTxt.length) {
            this.lineComplete = true;
            if (this._dlgNext) this._dlgNext.classList.remove('dim');
          }
        }
        return;
      }

      if (this.phase === 'descending') {
        const dur = 2.85;
        const p = Math.min(1, this.phaseTimer / dur);
        const ease = p * p * (3 - 2 * p);
        const swoopX = Math.sin(p * Math.PI) * 18;

        this.nyra.x = this.nyra.startX + (this.nyra.targetX - this.nyra.startX) * ease - swoopX;
        this.nyra.y = this.nyra.startY + (this.nyra.targetY - this.nyra.startY) * ease;
        this.nyra.alpha = Math.min(1, p * 1.65);
        this.nyra.tilt = -0.10 * Math.sin(p * Math.PI);
        this.skyLight.intensity = p < 0.35 ? (1.0 + p * 0.55) : Math.max(0, 1.19 * (1 - (p - 0.35) / 0.65));

        if (Math.random() < 0.72) {
          this.nyra.shards.push({
            x: this.nyra.x + (Math.random() - 0.5) * 86,
            y: this.nyra.y - 10 + (Math.random() - 0.5) * 76,
            vx: (Math.random() - 0.5) * 30,
            vy: -(10 + Math.random() * 26),
            size: 1.6 + Math.random() * 2.4,
            life: 1.05,
            maxLife: 1.05,
            tone: Math.random() < 0.38 ? 'gold' : 'cyan',
            seed: Math.random() * 10
          });
        }

        if (p >= 1) {
          this.nyra.x = this.nyra.targetX;
          this.nyra.y = this.nyra.targetY;
          this.nyra.alpha = 1;
          this.nyra.tilt = 0;
          this.skyLight.active = false;
          this.skyLight.intensity = 0;
          this.phase = 'dialogue';
          this.phaseTimer = 0;
          this._showDialogueLine(this.lines[0]);
        }
        return;
      }

      if (this.phase === 'dialogue') {
        this.nyra.tilt *= Math.exp(-8 * realDt);
        this.nyra.armLift += (0 - this.nyra.armLift) * Math.min(1, realDt * 5.0);

        if (this.nyra.visible && Math.random() < 0.25) {
          this.nyra.shards.push({
            x: this.nyra.x + (Math.random() - 0.5) * 96,
            y: this.nyra.y - 10 + (Math.random() - 0.5) * 84,
            vx: -10 + (Math.random() - 0.5) * 18,
            vy: -(14 + Math.random() * 26),
            size: 1.5 + Math.random() * 2.0,
            life: 1.0,
            maxLife: 1.0,
            tone: this.nyra.flickerTimer > 0 ? 'violet' : (Math.random() < 0.25 ? 'gold' : 'cyan'),
            seed: Math.random() * 10
          });
        }

        const cur = this.lines[this.lineIdx];
        if (cur && !this.lineComplete) {
          const fullTxt = this._lineText(cur);
          this.charFloat += realDt * 54;
          const count = Math.min(fullTxt.length, Math.floor(this.charFloat));
          if (this._dlgText) this._dlgText.textContent = fullTxt.slice(0, count);
          this._typeBlip(count, cur); // V28: dialogue blip (Nero low / Nyra high)
          if (count >= fullTxt.length) {
            this.lineComplete = true;
            if (this._dlgNext) this._dlgNext.classList.remove('dim');
          }
        }
        return;
      }

      // === PHASE 5: EPIC POWER BESTOWAL BEAM + HEROIC NERO AWAKENING ANIMATION (3.25s) ===
      if (this.phase === 'bestowing') {
        const t = this.phaseTimer;
        const dur = 3.25;

        const targetLift = t < 2.55 ? Math.min(1, t / 0.72) : Math.max(0, 1 - (t - 2.55) / 0.65);
        this.nyra.armLift += (targetLift - this.nyra.armLift) * Math.min(1, realDt * 12);

        // Animate Nero: Brace & kneel -> absorb lightning surge -> rise heroically & lift glowing sword to the sky -> settle!
        let neroPose = null;
        if (t < 0.85) {
          const idxB = Math.min(NERO_BRACE_SEQ.length - 1, Math.floor((t / 0.85) * NERO_BRACE_SEQ.length));
          neroPose = NERO_BRACE_SEQ[idxB];
        } else if (t < 2.65) {
          const bpN = (t - 0.85) / 1.80;
          const idxR = Math.min(NERO_ABSORB_RISE_SEQ.length - 1, Math.floor(bpN * NERO_ABSORB_RISE_SEQ.length));
          neroPose = NERO_ABSORB_RISE_SEQ[idxR];
        } else {
          const spN = Math.min(0.999, (t - 2.65) / 0.60);
          const idxS = Math.min(NERO_SETTLE_SEQ.length - 1, Math.floor(spN * NERO_SETTLE_SEQ.length));
          neroPose = NERO_SETTLE_SEQ[idxS];
        }
        player.setCinematicMode(true, {
          moveX: 0,
          facing: 1,
          signalBoost: t >= 0.85 ? 1.55 : 0.9 + (t / 0.85) * 0.4,
          pose: neroPose
        });

        const palm = this._computeNyraPalmWorld(this.phaseTimer);
        this.beam.palmX = palm.x;
        this.beam.palmY = palm.y;
        this.beam.targetX = player.x + player.width * 0.5 + 4;
        this.beam.targetY = player.y + player.height * 0.44;

        if (t < 0.85) {
          this.beam.charge = Math.min(1, t / 0.85);
          this.beam.strength = 0;
          this.beam.progress = 0;
          this.nyra.awakenFlash = this.beam.charge * 0.65;
          if (Math.random() < 0.75) {
            const ang = Math.random() * Math.PI * 2;
            const d = 38 + Math.random() * 28;
            this.nyra.shards.push({
              x: palm.x + Math.cos(ang) * d,
              y: palm.y + Math.sin(ang) * d,
              vx: -Math.cos(ang) * 75,
              vy: -Math.sin(ang) * 75,
              size: 1.7 + Math.random() * 2.0,
              life: 0.48,
              maxLife: 0.48,
              tone: Math.random() < 0.5 ? 'gold' : 'cyan',
              seed: Math.random() * 10
            });
          }
        } else if (t < 2.55) {
          const bp = (t - 0.85) / 1.70;
          this.beam.charge = 1.0;
          this.beam.progress = Math.min(1, (t - 0.85) / 0.24);
          this.beam.strength = bp < 0.12 ? (bp / 0.12) : (bp > 0.85 ? (1 - (bp - 0.85) / 0.15) : 1.0);
          this.nyra.awakenFlash = 0.85 + Math.sin(t * 24) * 0.15;

          this.beam.boltRefresh -= realDt;
          if (this.beam.boltRefresh <= 0) {
            this.beam.boltRefresh = 0.036;
            const ex = this.beam.palmX + (this.beam.targetX - this.beam.palmX) * this.beam.progress;
            const ey = this.beam.palmY + (this.beam.targetY - this.beam.palmY) * this.beam.progress;
            this.beam.bolts = [
              this._buildBeamBolt(this.beam.palmX, this.beam.palmY, ex, ey, 9, 13),
              this._buildBeamBolt(this.beam.palmX, this.beam.palmY, ex, ey, 7, 18)
            ];
          }

          if (!this.beam.unlockedSent && this.beam.progress >= 0.98) {
            this.beam.unlockedSent = true;
            this.unlockCoreAbilities(player, particles, camera, true);
            if (lighting) lighting.triggerSkyFlash(0.34, '253, 224, 71');
            if (showToast) showToast(this._uiStr().toastAwaken);
            this.beam.rings.push({ x: this.beam.targetX, y: this.beam.targetY, r: 8, grow: 195, life: 0.58, maxLife: 0.58, rgb: '253, 224, 71' });
            this.beam.rings.push({ x: this.beam.targetX, y: this.beam.targetY, r: 6, grow: 155, life: 0.65, maxLife: 0.65, rgb: '56, 189, 248' });
            this.beam.rings.push({ x: this.beam.targetX, y: this.beam.targetY, r: 4, grow: 120, life: 0.72, maxLife: 0.72, rgb: '192, 132, 252' });
          }

          if (this.beam.unlockedSent) {
            if (Math.random() < 0.22) {
              this.beam.rings.push({ x: this.beam.targetX, y: this.beam.targetY, r: 8, grow: 135, life: 0.45, maxLife: 0.45, rgb: Math.random() < 0.5 ? '253, 224, 71' : '56, 189, 248' });
            }
            if (particles && Math.random() < 0.75) {
              particles.emit(this.beam.targetX, this.beam.targetY, 2, {
                type: 'spark', color: Math.random() < 0.45 ? '#fef08a' : '#7dd3fc', minSpeed: 45, maxSpeed: 175, minSize: 1.4, maxSize: 2.6, life: 0.45, gravity: -35
              });
            }
          }
        } else {
          const cool = (t - 2.55) / 0.70;
          this.beam.charge = Math.max(0, 1 - cool * 1.5);
          this.beam.strength = 0;
          this.beam.bolts = [];
        }

        if (t >= dur) {
          this.beam.active = false;
          this.beam.charge = 0;
          this.beam.strength = 0;
          this.beam.bolts = [];
          player.setCinematicMode(true, { moveX: 0, facing: 1, signalBoost: 0.75 });
          this.phase = 'dialogue';
          this.phaseTimer = 0;
          if (this.lineIdx < this.lines.length) {
            this._showDialogueLine(this.lines[this.lineIdx]);
          } else {
            this._finishDialoguePhase();
          }
        }
        return;
      }

      if (this.phase === 'ascending') {
        const dur = 2.95;
        const p = Math.min(1, this.phaseTimer / dur);
        const lift = p * p * (1.85 - 0.85 * p);
        const driftX = Math.pow(p, 1.45) * 115;

        this.nyra.x = this.nyra.startX + driftX;
        this.nyra.y = this.nyra.startY - lift * 265;
        this.nyra.tilt = Math.sin(p * Math.PI * 0.85) * 0.11;
        this.nyra.alpha = p < 0.45 ? 1.0 : Math.max(0, 1 - Math.pow((p - 0.45) / 0.55, 1.25));

        this.skyLight.x = this.nyra.x;
        this.skyLight.y = this.nyra.y - 12;
        this.skyLight.intensity = Math.sin(p * Math.PI) * 0.78;

        if (p < 0.90 && Math.random() < 0.82) {
          this.nyra.shards.push({
            x: this.nyra.x + (Math.random() - 0.5) * 88,
            y: this.nyra.y + (Math.random() - 0.5) * 105,
            vx: -14 + (Math.random() - 0.5) * 34,
            vy: -(24 + Math.random() * 58),
            size: 1.7 + Math.random() * 2.6,
            life: 1.15 + Math.random() * 0.55,
            maxLife: 1.70,
            tone: Math.random() < 0.36 ? 'gold' : (Math.random() < 0.65 ? 'cyan' : 'violet'),
            seed: Math.random() * 10
          });
        }

        if (p >= 1) {
          this._completeSequence();
        }
      }
    }

    registerLights(lighting, time) {
      if (!lighting) return;
      if (this.skyLight.active && this.skyLight.intensity > 0.04) {
        lighting.addLight(this.skyLight.x, this.skyLight.y, 175 * this.skyLight.intensity, 'ice', 0.42 * this.skyLight.intensity);
      }
      if (this.nyra.visible && this.nyra.alpha > 0.02) {
        const pulse = 0.90 + Math.sin(time * 3.0) * 0.10;
        lighting.addLight(this.nyra.x, this.nyra.y + 10, 130 * pulse, 'violet', 0.24 * this.nyra.alpha);
      }
      if (this.beam.active && this.beam.strength > 0.05) {
        lighting.addLight(this.beam.targetX, this.beam.targetY, 180, 'cyan', 0.58 * this.beam.strength);
      }
    }

    renderBackdropDim(ctx, camX, camY, viewWidth, viewHeight) {
      if (this.backdropDim <= 0.005) return;
      ctx.save();
      ctx.fillStyle = `rgba(2, 5, 18, ${this.backdropDim.toFixed(3)})`;
      ctx.fillRect(camX - 24, camY - 24, viewWidth + 48, viewHeight + 48);
      ctx.restore();
    }

    renderWorld(ctx, time, graphicsConfig) {
      const n = this.nyra;
      const isLow = !!(graphicsConfig && (graphicsConfig.lowRam || graphicsConfig.label === 'LOW'));

      if (this.skyLight.active && this.skyLight.intensity > 0.02) {
        const s = this.skyLight;
        const I = s.intensity;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const shaftW = (44 + Math.sin(time * 4.2) * 8) * I;
        const grad = ctx.createLinearGradient(s.x, s.y - 160, s.x, s.y + 210);
        grad.addColorStop(0, 'rgba(254, 249, 195, 0)');
        grad.addColorStop(0.28, `rgba(253, 224, 71, ${0.30 * I})`);
        grad.addColorStop(0.55, `rgba(125, 211, 252, ${0.42 * I})`);
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(s.x - shaftW, s.y - 160, shaftW * 2, 370);

        const r1 = 105 * I;
        const r2 = 62 * I;
        ctx.globalAlpha = 0.72 * I;
        ctx.drawImage(STAMP_CYAN, s.x - r1, s.y - r1, r1 * 2, r1 * 2);
        ctx.globalAlpha = 0.88 * I;
        ctx.drawImage(STAMP_GOLD, s.x - r2, s.y - r2, r2 * 2, r2 * 2);

        ctx.strokeStyle = `rgba(254, 249, 195, ${0.75 * I})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const ringR = 26 + (1 - Math.abs(Math.sin(time * 2.2))) * 22;
        ctx.arc(s.x, s.y, ringR * I, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
      }

      if (n.visible && n.alpha > 0.01) {
        const bodyImg = this.assets.get('nyra_body');
        const wingL = this.assets.get('nyra_wing_l');
        const wingR = this.assets.get('nyra_wing_r');
        const skirtImg = this.assets.get('nyra_skirt');
        const legsImg = this.assets.get('nyra_legs');
        const armImg = this.assets.get('nyra_arm_l');

        const drawH = 154;
        const aspect = bodyImg ? (bodyImg.width / Math.max(1, bodyImg.height)) : 0.97;
        const drawW = drawH * aspect;

        const bobY = (this.phase === 'dialogue' || this.phase === 'bestowing')
          ? Math.sin(time * 2.0) * 5.2
          : Math.sin(time * 3.0) * 2.2;
        const breathe = 1 + Math.sin(time * 2.0 - 0.6) * 0.010;
        const cx = n.x;
        const cy = n.y + bobY;
        const topX = -drawW * 0.5;
        const topY = -drawH * 0.5;

        // Smooth ghostly shadow shimmer ONLY (ZERO horizontal vibration/jitter!)
        const darkActive = n.flickerTimer > 0;
        const darkPulse = darkActive ? Math.sin((1 - n.flickerTimer / 1.65) * Math.PI) : 0;
        const flickerAlpha = darkActive ? (0.72 + Math.sin(time * 6.5) * 0.14) : 1.0;

        ctx.save();
        ctx.translate(cx, cy);
        if (Math.abs(n.tilt) > 0.002) ctx.rotate(n.tilt);

        // Soft Dark Midnight Figure-Ground Shadow Halo BEHIND Nyra
        ctx.save();
        ctx.globalAlpha = n.alpha * 0.82;
        ctx.drawImage(STAMP_DARK_HALO, -drawW * 0.68, -drawH * 0.62, drawW * 1.36, drawH * 1.24);
        ctx.restore();

        if (n.awakenFlash > 0.03) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const auraR = 82 + n.awakenFlash * 36;
          ctx.globalAlpha = n.alpha * n.awakenFlash * 0.45;
          ctx.drawImage(STAMP_GOLD, -auraR, -auraR - 6, auraR * 2, auraR * 2);
          ctx.restore();
        } else if (darkPulse > 0.03) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const auraR = 78 + darkPulse * 24;
          ctx.globalAlpha = n.alpha * darkPulse * 0.36;
          ctx.drawImage(STAMP_VIOLET, -auraR, -auraR - 6, auraR * 2, auraR * 2);
          ctx.restore();
        }

        ctx.save();
        ctx.globalAlpha = n.alpha * flickerAlpha;
        ctx.scale(breathe, 1 / breathe);

        const flapAmp = (this.phase === 'descending' || this.phase === 'ascending') ? 0.185 : (this.phase === 'bestowing' ? 0.145 : 0.105);
        const flap = Math.sin(n.wingPhase) * flapAmp + Math.sin(n.wingPhase * 2.0 + 0.4) * 0.020;
        if (wingL) {
          const pxL = topX + drawW * WING_L_PIVOT.u;
          const pyL = topY + drawH * WING_L_PIVOT.v;
          ctx.save();
          ctx.translate(pxL, pyL);
          ctx.rotate(-flap);
          ctx.drawImage(wingL, -drawW * WING_L_PIVOT.u, -drawH * WING_L_PIVOT.v, drawW, drawH);
          ctx.restore();
        }
        if (wingR) {
          const pxR = topX + drawW * WING_R_PIVOT.u;
          const pyR = topY + drawH * WING_R_PIVOT.v;
          ctx.save();
          ctx.translate(pxR, pyR);
          ctx.rotate(flap);
          ctx.drawImage(wingR, -drawW * WING_R_PIVOT.u, -drawH * WING_R_PIVOT.v, drawW, drawH);
          ctx.restore();
        }

        if (skirtImg) {
          const srcW = skirtImg.width;
          const srcH = skirtImg.height;
          const startSrcY = Math.round(srcH * SKIRT_START_V);
          const zeroWaveY = Math.round(srcH * SKIRT_WAVE_ZERO_V);
          const slices = isLow ? 8 : 14;
          const remSrcH = srcH - startSrcY;
          const stepSrc = remSrcH / slices;
          const stepDraw = (drawH * (1 - SKIRT_START_V)) / slices;
          const windAmp = (this.phase === 'descending' || this.phase === 'ascending') ? 6.2 : 3.8;

          for (let s = 0; s < slices; s++) {
            const sy = startSrcY + s * stepSrc;
            const dy = topY + drawH * SKIRT_START_V + s * stepDraw;
            const frac = Math.max(0, (sy - zeroWaveY) / Math.max(1, srcH - zeroWaveY));
            const waveX = Math.sin(time * 3.1 - frac * 3.8) * (frac * frac) * windAmp;
            // Clamp the last slice's source height so it never overhangs the
            // bottom of the image (was stepSrc + 0.9 unclamped).
            ctx.drawImage(skirtImg, 0, sy, srcW, Math.min(stepSrc + 0.9, srcH - sy), topX + waveX, dy, drawW, stepDraw + 0.9);
          }
        }

        if (legsImg) {
          const legPivX = topX + drawW * LEGS_PIVOT.u;
          const legPivY = topY + drawH * LEGS_PIVOT.v;
          const legSway = Math.sin(time * 2.0 - 0.85) * 0.036;
          ctx.save();
          ctx.translate(legPivX, legPivY);
          ctx.rotate(legSway);
          ctx.drawImage(legsImg, -drawW * LEGS_PIVOT.u, -drawH * LEGS_PIVOT.v, drawW, drawH);
          ctx.restore();
        }

        if (bodyImg) {
          ctx.drawImage(bodyImg, topX, topY, drawW, drawH);
        }

        if (armImg) {
          const armPivX = topX + drawW * ARM_L_PIVOT.u;
          const armPivY = topY + drawH * ARM_L_PIVOT.v;
          const armRot = n.armLift * 0.27 + Math.sin(time * 2.1 + 0.5) * 0.028;
          ctx.save();
          ctx.translate(armPivX, armPivY);
          ctx.rotate(armRot);
          ctx.drawImage(armImg, -drawW * ARM_L_PIVOT.u, -drawH * ARM_L_PIVOT.v, drawW, drawH);
          ctx.restore();
        }

        if (darkPulse > 0.02) {
          ctx.save();
          ctx.globalCompositeOperation = 'multiply';
          ctx.globalAlpha = 0.42 * darkPulse;
          ctx.drawImage(STAMP_DARK_FLICKER, -82, -82, 164, 164);
          ctx.restore();
        }

        ctx.restore();

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const orbPulse = 0.82 + Math.sin(time * 4.8) * 0.18;
        const rOrb = 12 * orbPulse;
        const oRX = topX + drawW * ORB_R.u;
        const oRY = topY + drawH * ORB_R.v;
        ctx.globalAlpha = n.alpha * 0.55;
        ctx.drawImage(STAMP_CYAN, oRX - rOrb, oRY - rOrb, rOrb * 2, rOrb * 2);
        ctx.restore();

        ctx.restore();
      }

      if (n.shards && n.shards.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < n.shards.length; i++) {
          const s = n.shards[i];
          const p = Math.max(0, s.life / Math.max(0.01, s.maxLife));
          const r = s.size * 3.6;
          const st = s.tone === 'gold' ? STAMP_GOLD : (s.tone === 'violet' ? STAMP_VIOLET : STAMP_CYAN);
          ctx.globalAlpha = p * 0.58;
          ctx.drawImage(st, s.x - r, s.y - r, r * 2, r * 2);
          ctx.globalAlpha = p * 0.95;
          ctx.fillStyle = s.tone === 'gold' ? '#fef9c3' : (s.tone === 'violet' ? '#e9d5ff' : '#e0f2fe');
          ctx.fillRect(s.x - s.size * 0.5, s.y - s.size * 0.5, s.size, s.size);
        }
        ctx.restore();
      }
    }

    renderWorldEffectsFront(ctx, time) {
      const b = this.beam;
      const hasRings = b.rings && b.rings.length > 0;
      if (!b.active && !hasRings) return;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (b.active && b.charge > 0.02) {
        const pulse = 0.88 + Math.sin(time * 28) * 0.12;
        const rOuter = (22 + b.charge * 34) * pulse;
        const rInner = (10 + b.charge * 18) * pulse;
        ctx.globalAlpha = b.charge * 0.85;
        ctx.drawImage(STAMP_CYAN, b.palmX - rOuter, b.palmY - rOuter, rOuter * 2, rOuter * 2);
        ctx.globalAlpha = b.charge * 0.98;
        ctx.drawImage(STAMP_GOLD, b.palmX - rInner, b.palmY - rInner, rInner * 2, rInner * 2);

        const ringR = (38 - b.charge * 22) * pulse;
        ctx.strokeStyle = `rgba(254, 240, 138, ${b.charge * 0.85})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(b.palmX, b.palmY, Math.max(4, ringR), 0, Math.PI * 2);
        ctx.stroke();
      }

      if (b.active && b.strength > 0.02 && b.progress > 0.01) {
        const s = b.strength;
        const x1 = b.palmX;
        const y1 = b.palmY;
        const x2 = x1 + (b.targetX - x1) * b.progress;
        const y2 = y1 + (b.targetY - y1) * b.progress;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = -dy / dist;
        const ny = dx / dist;

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.strokeStyle = `rgba(168, 85, 247, ${0.42 * s})`;
        ctx.lineWidth = 24 * s;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(56, 189, 248, ${0.85 * s})`;
        ctx.lineWidth = 12 * s;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 240, 138, ${0.94 * s})`;
        ctx.lineWidth = 5.5 * s;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 254, 245, ${s})`;
        ctx.lineWidth = 2.4 * s;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        for (let h = 0; h < 2; h++) {
          ctx.strokeStyle = h === 0 ? `rgba(253, 224, 71, ${0.85 * s})` : `rgba(125, 211, 252, ${0.85 * s})`;
          ctx.lineWidth = 2.2 * s;
          ctx.beginPath();
          const steps = 18;
          for (let k = 0; k <= steps; k++) {
            const u = k / steps;
            const env = Math.sin(u * Math.PI);
            const wave = Math.sin(u * 12.0 - time * 24.0 + h * Math.PI) * 11.5 * env * s;
            const px = x1 + dx * u + nx * wave;
            const py = y1 + dy * u + ny * wave;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        if (b.bolts && b.bolts.length > 0) {
          for (let bi = 0; bi < b.bolts.length; bi++) {
            const pts = b.bolts[bi];
            if (!pts || pts.length < 2) continue;
            ctx.strokeStyle = bi === 0 ? `rgba(255, 253, 240, ${0.92 * s})` : `rgba(125, 211, 252, ${0.78 * s})`;
            ctx.lineWidth = bi === 0 ? 1.8 * s : 2.5 * s;
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let pi = 1; pi < pts.length; pi++) ctx.lineTo(pts[pi].x, pts[pi].y);
            ctx.stroke();
          }
        }

        const impR = (42 + Math.sin(time * 34) * 8) * s;
        ctx.globalAlpha = 0.85 * s;
        ctx.drawImage(STAMP_CYAN, x2 - impR, y2 - impR, impR * 2, impR * 2);
        ctx.globalAlpha = 0.95 * s;
        ctx.drawImage(STAMP_GOLD, x2 - impR * 0.65, y2 - impR * 0.65, impR * 1.3, impR * 1.3);
      }

      if (hasRings) {
        for (let i = 0; i < b.rings.length; i++) {
          const r = b.rings[i];
          const p = Math.max(0, r.life / Math.max(0.01, r.maxLife));
          ctx.strokeStyle = `rgba(${r.rgb}, ${p * 0.92})`;
          ctx.lineWidth = 3.2 * p + 1.0;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    renderOverlay(ctx, viewWidth, viewHeight) {
      const barH = Math.ceil(this.letterboxH || 0);
      if (barH > 0) {
        ctx.fillStyle = '#02040a';
        ctx.fillRect(0, 0, viewWidth, barH);
        ctx.fillRect(0, viewHeight - barH, viewWidth, barH);
      }
    }
  }

  ECHO.StorySystem = StorySystem;
})(window.ECHO);
