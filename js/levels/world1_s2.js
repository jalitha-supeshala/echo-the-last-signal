window.ECHO = window.ECHO || {};
window.ECHO.Levels = window.ECHO.Levels || {};

window.ECHO.Levels.world1Section2 = {
  id: 'world1_section2',
  sectionNumber: 2,
  title: 'WORLD 1-2 : THE FALLEN STREETS',
  sectionName: 'THE FALLEN STREETS — COMPLETE 6-ZONE EDITION',

  // V54 (2026-12-09): the v53 staircase is DELETED (Jalitha: the flat
  // 2D staircase cannot be climbed smoothly - Nero must jump up and
  // up, and it reads as background) and replaced by BROKEN STONE
  // LEDGES with vines (v49-style, NO staircase, jump climb). The
  // v53 tower v2 is also swapped for the BIG DARK tower (Jalitha's
  // ChatGPT asset, same type as the big dark staircase that did not
  // fit). Every ledge gets a BIG stone pillar down to the floor, so
  // NONE looks floating. Base is v49+v51+v52+v53 ONLY; v50 was
  // REJECTED and is not used anywhere. NO engine change (Physics.js
  // untouched) - the ledges are ordinary solid platforms.
  // The 50m road, the door, the tree, the spawn and the floor start
  // are UNMOVED; the road is still empty at spawn.

  worldWidth: 11540,
  worldHeight: 760,

  // V46: lower ruined-city spawn — x stays 105 (authoritative; spawnX 200
  // does not exist in the approved code), y lowered to the new floor (668).
  spawn: { x: 105, y: 618 },
  startArchway: { x: 105, y: 668, h: 155 },

  platforms: [
    { x: -40, y: -360, w: 40, h: 1300, hidden: true },
    { x: 11540, y: -360, w: 40, h: 1300, hidden: true },

    // ZONE 1: THE RUINED OUTSKIRTS (x: 0 .. 3140)
    // V46: bridge 1 DELETED — the climb crosses y520 at x1320-1620, which is
    // impossible with it in place. Replaced by the lower floor (P0) + the
    // broken-bridge climb (C1-C4) + the high traverse (T1-T2).
    // V46 lower floor — meets the cave floor for one continuous level x0-2638 @668.
    { x: 0, y: 668, w: 1670, h: 92, style: 'stone' },
    { x: 2160, y: 520, w: 980, h: 30, style: 'bridge' },
    // V56: the pillars P2/P3/P4 are DELETED (Jalitha 10:33 - "NO
    // pillars underneath"). Each step is now a SOLID STONE WALL
    // from the floor (y668) up to its top - the whole staircase
    // reads as ONE solid stepped wall built of stones. S2/S3/S4
    // keep their v55 tops (540/480/420), rises (60/60/60), widths
    // and touching joints; only the h grows (26 -> 128/188/248)
    // and the style flips to 'stone' (same as S1, which was
    // already a solid block). renderPlatforms draws the
    // body-pattern fill + s2_stone_top tile along the top
    // regardless of style, so the step tops look identical to
    // v55 (the tile is 66px tall on a tall block vs 56px on a
    // slab, so the vines hang 10px lower down the wall face).
    // JUMP SAFETY (reasoned + checked, see VERIFICATION.txt):
    // Physics is solid-AABB, horizontal resolve BEFORE vertical
    // in every sub-step, and edge-touching is NOT overlap
    // (aabb uses strict < / >). A Nero jumping at a step's east
    // edge is stopped AT the riser face (vx=0) while he keeps
    // rising; once his feet clear the step top he walks on.
    // The head-bonk (vy<0 + overlap) can never fire against a
    // face he was just pushed clear of. Worst case is a
    // momentary stop + retry, never a stuck climb - and the
    // floor->S1 jump (68px onto a solid block face) already
    // proved this exact pattern on Jalitha's phone in v55.
    // C4's east end is STILL not pillared/walled: the v56
    // tall-legged support asset holds it instead (entryProps).
    { x: 880, y: 600, w: 110, h: 68, style: 'stone' }, // S1 SOLID BLOCK on the floor (rise 68; top 600, bottom 668) - UNCHANGED
    { x: 990, y: 540, w: 110, h: 128, style: 'stone' }, // S2 SOLID WALL 540->668 (rise 60, touches S1)
    { x: 1100, y: 480, w: 110, h: 188, style: 'stone' }, // S3 SOLID WALL 480->668 (rise 60, touches S2)
    { x: 1210, y: 420, w: 130, h: 248, style: 'stone' }, // S4 SOLID WALL 420->668 (rise 60, touches S3; head 370 clear of C4)
    { x: 1380, y: 360, w: 320, h: 26, style: 'bridge' }, // C4 SUMMIT (crates/crystal) - UNCHANGED
    // V54: TOWER DECK - collision-only top for the enemy tower (big
    // dark asset, drawn x1760-2000). hidden:true means it is NOT
    // drawn (main.js renderPlatforms skips hidden) so the tower
    // asset's own flat top shows instead of a bridge texture - but it
    // STILL collides (Physics.moveAndCollide never checks hidden).
    // Same footprint as v52/v53 (the big dark tower is the same
    // 240x360).
    { x: 1760, y: 360, w: 240, h: 26, hidden: true }, // TOWER DECK (collision only)

    // Lower Underground Cave Tunnel (Spikes + Wide Climb-Out + Crystal #1 + Recessed Barricade + 56px Clearance!)
    { x: 1670, y: 668, w: 968, h: 92, style: 'stone' },
    { x: 1958, y: 596, w: 82, h: 22, style: 'bridge' },
    { x: 2325, y: 550, w: 155, h: 62, style: 'stone' },
    { x: 2600, y: 550, w: 38, h: 118, style: 'stone' },

    // Upper Gatehouse Balcony (Guard #2 + Crystal #2 + Tall Tower Wall)
    // V56: the two middle tiles M1+M2 {2050,420}/{2120,420} are
    // DELETED (Jalitha 10:33) and replaced by ONE crumbling
    // platform in exactly the same spot (2050-2180, y420) - same
    // mechanism/timing as the old T2 {2050,360,110,28,0.66}
    // (see crumblingPlatforms below). The climb is unchanged:
    // {2160,520} bridge (520) -> crumbling platform (420) =
    // 100px rise -> top bridge (356) = 64px rise, gap 25
    // (2180->2205). Both <=146. Head clearance: Nero on the
    // platform (feet 420, head 370) at x2050-2180 - the top
    // bridge starts at x2205, so no overlap. Guard #2 (patrol
    // 2220-2580 on the top bridge) and the high crystal
    // {2560,356} are unaffected.
    { x: 2205, y: 356, w: 415, h: 28, style: 'bridge' },
    { x: 2612, y: -140, w: 40, h: 524, style: 'stone' },

    // ZONE 2: THE BROKEN CHASMS (x: 3255 .. 4920)
    { x: 3575, y: 550, w: 295, h: 30, style: 'bridge' },
    { x: 4180, y: 550, w: 185, h: 30, style: 'bridge' },
    { x: 4600, y: 580, w: 320, h: 30, style: 'bridge' },

    // ZONE 3: VERTICAL BELL TOWER ASCENT (x: 4750 .. 6310)
    { x: 4970, y: 500, w: 155, h: 26, style: 'bridge' },
    { x: 4750, y: 415, w: 165, h: 26, style: 'bridge' },
    { x: 5175, y: 270, w: 235, h: 26, style: 'bridge' },
    { x: 4930, y: 190, w: 175, h: 26, style: 'bridge' },
    { x: 5625, y: 278, w: 215, h: 26, style: 'bridge' },
    { x: 5875, y: 396, w: 150, h: 26, style: 'bridge' },
    { x: 6030, y: 520, w: 280, h: 30, style: 'bridge' },

    // ZONE 4: CLOCKWORK AQUEDUCT & SEALED IRON GATE (x: 6310 .. 7745 + 115px DROP-DOWN OPENING TO LOWER SECRET ALCOVE!)
    { x: 6310, y: 664, w: 410, h: 96, style: 'stone' },
    { x: 6370, y: 510, w: 140, h: 26, style: 'bridge' },
    { x: 6700, y: 520, w: 255, h: 30, style: 'bridge' },
    { x: 6955, y: 422, w: 105, h: 26, style: 'bridge' },
    { x: 6715, y: 345, w: 215, h: 26, style: 'bridge' },
    { x: 7310, y: 520, w: 435, h: 30, style: 'bridge' },      // Ends at 7745 -> 115px open drop into secret lower crates & memory!
    { x: 7310, y: 550, w: 42, h: 210, style: 'stone' },
    { x: 7352, y: 642, w: 518, h: 118, style: 'stone' },      // Spans 7352..7870 so Nero drops down cleanly & jumps straight back out!

    // ZONE 5: THE CURSED COURTYARD — HARD UNSKIPPABLE 3-GUARD ELITE GARRISON (x: 7860 .. 9390)
    { x: 7860, y: 520, w: 260, h: 30, style: 'bridge' },      // Entry bridge (crates + swinging spiked wheel)
    { x: 8120, y: 550, w: 760, h: 30, style: 'bridge' },      // Open-air lower courtyard (ZERO ceiling trap! 2 Elite Ronin + center spikes)
    { x: 8365, y: 398, w: 330, h: 26, style: 'bridge' },      // Upper ruined balcony (152px above floor — Elite Shadow Captain w/ Cursed Wave!)
    { x: 8880, y: 468, w: 510, h: 30, style: 'bridge' },      // Right elevated gatehouse (Gate Sentinel + Locked Winch + Iron Gate + Save Statue)
    { x: 8880, y: 498, w: 510, h: 262, style: 'stone' },      // Solid stone wall under gatehouse (ZERO enemy-trapping pocket!)

    // ZONE 6: FINAL VIADUCT & ABYSSAL STONE WARDEN 3-PHASE BOSS ARENA (x: 10190 .. 11540)
    { x: 10190, y: 520, w: 1350, h: 30, style: 'bridge' },
    { x: 10285, y: 408, w: 110, h: 24, style: 'bridge' },
    { x: 10895, y: 408, w: 110, h: 24, style: 'bridge' }
  ],

  stonePillars: [
    { x: 3255, y: 550, w: 86, h: 220 },
    { x: 9710, y: 492, w: 82, h: 280 }
  ],

  stoneColumns: [
    // V56: the staircase pillars P2/P3/P4 + the middle-tile
    // pillar PM are ALL DELETED (Jalitha 10:33 - no pillars
    // underneath). The steps are solid walls to the floor now
    // (see platforms above) and the middle tiles are one
    // crumbling platform (see crumblingPlatforms) - neither
    // needs a pillar. The top-bridge columns {2220,382,->530} +
    // {2564,382,->530} are KEPT: removing them would leave the
    // top bridge {2205,356,415} floating.
    { x: 2220, y: 382, w: 44, bottomY: 530 },
    { x: 2564, y: 382, w: 44, bottomY: 530 },
    { x: 4245, y: 578, w: 56, bottomY: 800 },
    { x: 5022, y: 524, w: 50, bottomY: 800 },
    { x: 4808, y: 439, w: 48, bottomY: 594 },
    { x: 5205, y: 294, w: 48, bottomY: 800 },
    { x: 5332, y: 294, w: 48, bottomY: 800 },
    { x: 4994, y: 214, w: 44, bottomY: 514 },
    { x: 5655, y: 302, w: 48, bottomY: 800 },
    { x: 5762, y: 302, w: 48, bottomY: 800 },
    { x: 5926, y: 420, w: 48, bottomY: 800 },
    { x: 6416, y: 534, w: 46, bottomY: 678 },
    { x: 6986, y: 446, w: 44, bottomY: 800 },
    { x: 6742, y: 369, w: 44, bottomY: 534 },
    { x: 6858, y: 369, w: 44, bottomY: 534 },
    // Zone 5 Cursed Courtyard balcony columns
    { x: 8390, y: 422, w: 44, bottomY: 560 },
    { x: 8632, y: 422, w: 44, bottomY: 560 },
    // Zone 6 Boss Arena side crystal columns
    { x: 10316, y: 430, w: 48, bottomY: 530 },
    { x: 10926, y: 430, w: 48, bottomY: 530 }
  ],

  stoneArches: [
    // V52: the {1800,380} arch under T1 is DELETED with the tower
    // replacement — the tower stands on the floor itself and needs no
    // arch support. (V49 note kept: the {200,380} arch under the
    // summit's LEFT edge was already removed — it hid the moon.)
    { x: 2675, y: 544, w: 225, h: 225 },
    { x: 2905, y: 544, w: 225, h: 225 },
    { x: 3592, y: 574, w: 260, h: 195 },
    { x: 4618, y: 604, w: 280, h: 165 },
    { x: 6048, y: 544, w: 244, h: 225 },
    { x: 6714, y: 544, w: 228, h: 225 },
    { x: 7335, y: 544, w: 202, h: 112 },
    { x: 7538, y: 544, w: 202, h: 112 },
    // Zone 5 Cursed Courtyard arches spanning the waterfall chasm
    { x: 7878, y: 544, w: 235, h: 225 },
    { x: 8135, y: 574, w: 245, h: 196 },
    { x: 8380, y: 574, w: 245, h: 196 },
    { x: 8625, y: 574, w: 245, h: 196 },
    // Zone 6 Final Viaduct & Boss Arena arches
    { x: 10215, y: 544, w: 265, h: 225 },
    { x: 10480, y: 544, w: 265, h: 225 },
    { x: 10745, y: 544, w: 265, h: 225 },
    { x: 11010, y: 544, w: 265, h: 225 },
    { x: 11275, y: 544, w: 245, h: 225 }
  ],

  crumblingPlatforms: [
    // V55: T2 {2050,360} DELETED (the crumbling floor at the very
    // top, east of the tower at deck height - one of the two small
    // floating tiles in Jalitha's shot 2). The middle tiles M1+M2
    // at y420 take its place in the climb (see platforms above).
    // V52: P3 {1720,450} DELETED with the vine climb (the staircase
    // replaces it).
    // V56: ONE crumbling platform in the middle of the shot-2
    // spot {2050,420,130,28,crumbleTime 0.66} - replaces the two
    // middle tiles M1+M2 (same x-span 2050-2180, same y420, same
    // climb route to the top bridge). Same timing as the old T2
    // {2050,360,110,28,0.66} which was removed in v55.
    { x: 2050, y: 420, w: 130, h: 28, crumbleTime: 0.66 },
    { x: 3955, y: 570, w: 112, h: 28, crumbleTime: 0.72 },
    { x: 4985, y: 335, w: 112, h: 28, crumbleTime: 0.72 },
    { x: 9495, y: 512, w: 110, h: 28, crumbleTime: 0.66 },
    { x: 9845, y: 522, w: 112, h: 28, crumbleTime: 0.66 }
  ],

  runeGates: [
    {
      id: 'z1_rune_gate',
      x: 2385,
      y: 384,
      w: 52,
      h: 136,
      requiredSwitches: 2,
      toast: 'ECHO RUNE SEAL SHATTERED — PATH TO ZONE 2 OPEN!'
    }
  ],

  crystalSwitches: [
    {
      // V46: entry teaching crystal — same type/activation as the SEAL
      // crystals, but NO targetGateId on purpose: giving it one would let
      // the gate open with entry + ONE seal crystal and break the
      // "BREAK THE TWO ECHO SEALS" puzzle.
      id: 'z1_entry_crystal',
      x: 1680,
      y: 360,
      size: 56,
      toast: 'ECHO CRYSTAL AWAKENED — STRIKE THE SEAL CRYSTALS TO OPEN THE WAY'
    },
    {
      id: 'z1_crystal_low',
      x: 2220,
      y: 668,
      size: 56,
      targetGateId: 'z1_rune_gate',
      toast: 'LOWER ECHO CRYSTAL ACTIVATED (1/2)'
    },
    {
      id: 'z1_crystal_high',
      x: 2560,
      y: 356,
      size: 56,
      targetGateId: 'z1_rune_gate',
      toast: 'UPPER ECHO CRYSTAL ACTIVATED (2/2)'
    },
    {
      id: 'z6_boss_crystal_left',
      x: 10340,
      y: 408,
      size: 54,
      bossStun: true,
      rechargeTime: 11.0,
      toast: 'ECHO SURGE — ABYSSAL STONE WARDEN STUNNED!'
    },
    {
      id: 'z6_boss_crystal_right',
      x: 10950,
      y: 408,
      size: 54,
      bossStun: true,
      rechargeTime: 11.0,
      toast: 'ECHO SURGE — ABYSSAL STONE WARDEN STUNNED!'
    }
  ],

  barricades: [
    {
      id: 'z1_cave_barricade',
      x: 2354,
      y: 668,
      w: 54,
      h: 56,
      hp: 2,
      coins: 6,
      toast: 'BARRICADE SMASHED — ENTER FOR SECRET MEMORY!'
    }
  ],

  gearPuzzles: [
    {
      id: 'z4_aqueduct_bridge',
      leverX: 6815,
      leverY: 345,
      gearX: 6884,
      gearY: 306,
      gearSize: 76,
      bridgeX: 6955,
      bridgeY: 520,
      bridgeW: 355,
      bridgeH: 26,
      startOffsetY: 230,
      gate: {
        x: 7326,
        y: 386,
        w: 36,
        h: 134,
        liftHeight: 122,
        wallTopY: -140
      },
      toast: 'CLOCKWORK GEAR ACTIVATED — BRIDGE RAISED & IRON GATE UNLOCKED!'
    },
    {
      id: 'z5_courtyard_gate',
      noBridge: true,
      // UNSKIPPABLE FULL GARRISON LOCK: Must defeat ALL 3 Courtyard enemies before the gate lever unlocks! // V15
      requiredEnemyIds: ['z5_courtyard_left', 'z5_shadow_captain', 'z5_gate_sentinel'], // V15: one guard removed (too many enemies in one spot)
      lockedToast: 'DEFEAT ALL COURTYARD GUARDS FIRST',
      lockedToastSi: 'යකඩ දොර අරින්න මේ මළුවේ සතුරන් සියල්ල පරද්දන්න',
      leverX: 8975,
      leverY: 468,
      gearX: 9042,
      gearY: 430,
      gearSize: 72,
      gate: {
        x: 9115,
        y: 334,
        w: 38,
        h: 134,
        liftHeight: 124,
        wallTopY: -140
      },
      toast: 'CURSED COURTYARD CLEARED — BOSS VIADUCT OPEN!'
    }
  ],

  // All Spike Wheels anchored way above sky (y = -360) so chains NEVER cut off!
  spikeWheels: [
    // V46: W1 moved x540 -> x1450 (only x changed; art/physics/damage identical, no duplicate).
    { x: 2650, y: -360, chainLen: 814, size: 72, swingAmp: 0.11, swingSpeed: 1.50, spinSpeed: 2.2 },
    { x: 4010, y: -360, chainLen: 825, size: 72, swingAmp: 0.105, swingSpeed: 1.55, spinSpeed: 2.3 },
    { x: 5510, y: -360, chainLen: 555, size: 68, swingAmp: 0.125, swingSpeed: 1.70, spinSpeed: -2.5, phase: 1.1 },
    { x: 6605, y: -360, chainLen: 780, size: 72, swingAmp: 0.105, swingSpeed: 1.60, spinSpeed: 2.4, phase: 0.7 },
    // Zone 5 Cursed Courtyard entry swinging spiked wheel
    { x: 8018, y: -360, chainLen: 806, size: 70, swingAmp: 0.115, swingSpeed: 1.68, spinSpeed: -2.5, phase: 0.4 },
    // Zone 6 Final Viaduct chasm spiked wheel
    { x: 9895, y: -360, chainLen: 760, size: 72, swingAmp: 0.105, swingSpeed: 1.75, spinSpeed: -2.4, phase: 1.8 }
  ],

  spikeHazards: [
    // V55: the spike field {2250,644} DELETED - the thorns by the
    // floor crystal in Jalitha's shot 2 (the low seal crystal
    // z1_crystal_low {2220,668} stands on the open floor now with no
    // thorns beside it). The thorn rubble {2558,638} by the chasm
    // edge is KEPT (see entryProps - that is NOT by the crystal;
    // v53 deliberately placed it there).
    // V52: the old 80px field {1840,644} sat INSIDE the new tower's
    { x: 6335, y: 640, w: 360, h: 26 },
    { x: 7435, y: 496, w: 92, h: 26 },
    // Zone 5 Cursed Courtyard center pop-up spikes between the two open-air lower guards!
    { x: 8465, y: 526, w: 130, h: 26 }
  ],

  // V52: the save statue moves from the deleted shrine ledge onto the
  // C4 summit, at Nero's spot in Jalitha's SHOT 1 (x1440), a bit bigger
  // (height 136 -> 155; drawn centred on st.x, sw = 155 * 408/612 = 103,
  // so it spans x1388-1492 — clear of the crates at 1540+ and the
  // crystal at 1680, and clear of the final hop onto C4's east edge).
  // The summit railing behind it (x1385-1555) draws UNDER the statue.
  // Spawn {1440,310} drops Nero 50px onto C4, like the old shrine.
  // PRAY-BLOCK (WorldObjects.js:943): blocked while a living enemy is
  // within 340px horizontally AND 130px vertically of the statue — the
  // tower enemy patrols 1840-1920 (centre 1858-1938), i.e. 418-498px
  // from the statue, so the statue is always prayable.
  saveStatues: [
    { id: 'statue_entry_mid',      x: 1440, y: 360, spawnX: 1440, spawnY: 310, height: 155 },
    { id: 'statue_mid_tower',      x: 4735, y: 580, spawnX: 4680, spawnY: 525, height: 136 },
    { id: 'statue_pre_courtyard',  x: 7670, y: 520, spawnX: 7615, spawnY: 465, height: 136 },
    { id: 'statue_pre_boss',       x: 9285, y: 468, spawnX: 9225, spawnY: 413, height: 136 }
  ],

  // Crimson Boss-Preview Archway Glow at the exit of The Cursed Courtyard
  bossArchGlow: { x: 9355, y: 416, r: 95 },

  enemies: [
    {
      // V53: first enemy patrols the TOWER TOP (flat deck y360),
      // same tier/HP, spawn x1900. Patrol 1840-1920: fully inside the
      // v2 tower's visual deck (drawn x1771-1989, measured from the PNG),
      // and 418px+ from the save statue (x1440) so praying is never
      // blocked (WorldObjects.js:943 needs >=340px). Enemy width 36, so
      // its body spans 1840-1956 at most — never past the deck edge.
      id: 'z1_bridge_samurai',
      x: 1900,
      y: 360,
      patrolMinX: 1840,
      patrolMaxX: 1920,
      facing: -1,
      tier: 1
    },
    {
      id: 'z1_balcony_samurai',
      x: 2415,
      y: 356,
      patrolMinX: 2220, // V6: was 1035-1300 — widened inside the 2205-2620 balcony
      patrolMaxX: 2580,
      facing: -1,
      tier: 1,
      awakenBanner: { title: 'SILENT RONIN AWAKENS', subtitle: 'DEFEAT THE GUARD TO BREAK THE UPPER SEAL' }
    },
    {
      id: 'z2_chasm_samurai',
      x: 3720,
      y: 550,
      patrolMinX: 3590, // V6: was 2405-2625 — widened inside the 3575-3870 bridge
      patrolMaxX: 3830,
      facing: -1,
      tier: 2
    },
    {
      id: 'z3_tower_samurai',
      x: 5295,
      y: 270,
      patrolMinX: 5190, // V6: was 4000-4165 — widened inside the 5175-5410 tower platform
      patrolMaxX: 5370,
      facing: -1,
      tier: 2
    },
    {
      id: 'z4_winch_samurai',
      x: 6760,
      y: 345,
      patrolMinX: 6730, // V6: was 5525-5620 (only 95px!) — widened inside the 6715-6930 platform
      patrolMaxX: 6890,
      facing: -1,
      tier: 3,
      awakenBanner: { title: 'AQUEDUCT GATEKEEPER', subtitle: 'USE RESONANCE BIND OR LIGHTNING DASH TO OUTFLANK!' }
    },
    {
      id: 'z4_bridge_samurai',
      x: 7595,
      y: 520,
      patrolMinX: 7330, // V6: was 6335-6490 — widened inside the 7310-7745 bridge
      patrolMaxX: 7700,
      facing: -1,
      tier: 3
    },
    // === ZONE 5: THE CURSED COURTYARD — HARD UNSKIPPABLE 3-GUARD ELITE GARRISON! === // V15: one guard removed
    {
      id: 'z5_courtyard_left',
      x: 8305,
      y: 550,
      patrolMinX: 8140, // V6: was 6945-7220; max kept at 8420 so the guard never walks onto the centre spikes (8465-8595)
      patrolMaxX: 8420,
      facing: -1,
      tier: 3,
      hp: 95,
      speed: 130,
      damage: 36
      // V6: detectRange override (340) removed — back to the Tier 3 default (285), so Nero can enter the courtyard and SEE the guard patrolling before it spots him
    },
    {
      id: 'z5_shadow_captain',
      x: 8535,
      y: 398,
      patrolMinX: 8380, // V6: was 7185-7455 — widened inside the 8365-8695 balcony
      patrolMaxX: 8655,
      facing: -1,
      tier: 4,
      isCaptain: true,
      name: 'SHADOW CAPTAIN',
      hp: 165,
      speed: 144,
      damage: 40,
      // V6: detectRange override (360) removed — back to the Captain default (320)
      awakenBanner: { title: 'ELITE SHADOW CAPTAIN', subtitle: 'DEFEAT ALL 3 COURTYARD GUARDS TO UNLOCK THE GATE!' } // V15: was 4 guards
    },
    {
      id: 'z5_gate_sentinel',
      x: 9005,
      y: 468,
      patrolMinX: 8890, // V6: was 7700-7875 — widened inside the 8880-9390 gatehouse
      patrolMaxX: 9075,
      facing: -1,
      tier: 3,
      hp: 90,
      speed: 126,
      damage: 36
      // V6: detectRange override (310) removed — back to the Tier 3 default (285)
    }
  ],

  // Zone 6 Grand Hardcore 3-Phase Boss Fight!
  golemBoss: {
    name: 'THE ABYSSAL STONE WARDEN',
    x: 10760,
    y: 520,
    hp: 600, // V31: Stone Warden harder — HP 480 -> 600 (Jalitha: "thawa tikk amaru karanna")
    arenaLeft: 10225,
    arenaRight: 11065,
    triggerX: 10370
  },

  sectionCompleteX: 11330,

  crates: [
    // V46: the same three crates, moved onto the summit (y360).
    { x: 1540, y: 360, size: 38, coins: 3 },
    { x: 1586, y: 360, size: 34, coins: 3 },
    { x: 1630, y: 360, size: 36, coins: 4, dropHealth: true },
    { x: 3645, y: 550, size: 38, coins: 4 },
    { x: 4815, y: 415, size: 36, coins: 4, dropHealth: true },
    { x: 5725, y: 278, size: 38, coins: 5 },
    { x: 6170, y: 520, size: 38, coins: 4, dropHealth: true },
    { x: 6755, y: 345, size: 34, coins: 4 },
    { x: 7425, y: 642, size: 38, coins: 6 },
    { x: 7470, y: 642, size: 34, coins: 6 },
    // Zone 5 Cursed Courtyard entry crates + post-gate heal crate
    { x: 7892, y: 520, size: 38, coins: 4 },
    { x: 7936, y: 520, size: 34, coins: 5, dropHealth: true },
    { x: 9195, y: 468, size: 36, coins: 5, dropHealth: true },
    // Zone 6 Pre-Boss crate
    { x: 10240, y: 520, size: 36, coins: 4, dropHealth: true }
  ],

  memoryFragments: [
    { x: 2530, y: 626, bonusCoins: 20, toast: 'ZONE 1 SECRET MEMORY (+20)' },
    { x: 5015, y: 145, bonusCoins: 20, toast: 'BELL TOWER MEMORY (+20)' },
    { x: 7610, y: 602, bonusCoins: 25, toast: 'AQUEDUCT SECRET MEMORY (+25)' },
    { x: 8815, y: 510, bonusCoins: 30, toast: 'CURSED COURTYARD MEMORY (+30)' }
  ],

  blueCrystals: [
    // V53: the two entry crystals {2075,500} and {2135,435} FLOATED
    // 168/233px above the floor (floor y668) in v52 - Jalitha spotted
    // it on her phone. Grounded properly ON the open floor (bc.y is
    // the base; the crystal sinks 9px into the surface, same as the
    // {2320,520}/{2495,520} crystals on the bridge) east of the tower,
    // clear of the spikes (x2250) and the moved rubble. Decor only,
    // no collision. {2320,520} and {2495,520} sit on the {2160,520}
    // bridge (verified) and stay; {3304,550} sits on the {3255,550}
    // stone pillar top (verified) and stays.
    { x: 2075, y: 668, size: 46 },
    { x: 2135, y: 668, size: 42 },
    { x: 2320, y: 520, size: 44 },
    { x: 2495, y: 520, size: 44 },
    { x: 3304, y: 550, size: 46 },
    { x: 4328, y: 550, size: 48 },
    { x: 5368, y: 270, size: 50 },
    // BEAUTY (C-lite): crystal on the bare 4675-4825 tower landing (y 396); decor only, no collision; tower guard patrols 3990-4170, far away.
    { x: 5950, y: 396, size: 46 },
    { x: 7535, y: 642, size: 46 },
    // Zone 5 Courtyard balcony & lower right glowing blue crystals
    { x: 8660, y: 398, size: 48 },
    { x: 8845, y: 550, size: 44 },
    // Zone 6 Final Viaduct & Boss exit crystals
    { x: 9750, y: 492, size: 46 },
    { x: 11240, y: 520, size: 56 },
    { x: 11430, y: 520, size: 56 }
  ],

  hangingCages: [
    { x: 2785, y: 550, chainLen: 54, size: 54 },
    // V16: moved from (2200, 560) — it floated in the empty chasm dash gap (x 3140-3575) with no support above it. Now hangs from the
    // (2160, 520) bridge underside (y 550) at the gap's left edge — chain 550-606, cage 600-656, still below Nero's dash path, no collision.
    { x: 3100, y: 550, chainLen: 56, size: 56 },
    { x: 3705, y: 580, chainLen: 56, size: 58 },
    { x: 5285, y: 296, chainLen: 64, size: 56 },
    { x: 7540, y: 550, chainLen: 44, size: 52 },
    // Zone 5 Courtyard hanging iron cage suspended right under the balcony above the floor spikes!
    { x: 8530, y: 424, chainLen: 26, size: 48 }
  ],

  hangingChains: [
    // V52: the chain at x1900 hung under deleted T1 — removed with it.
    // (The long anchored chain in anchorChains {1990,386->668} is KEPT:
    // it now hangs down the tower's east face.)
    { x: 2725, y: 546, h: 110 },
    { x: 3055, y: 546, h: 120 },
    { x: 4700, y: 606, h: 105 },
    { x: 6170, y: 546, h: 110 },
    { x: 8245, y: 576, h: 105 },
    { x: 8780, y: 576, h: 110 },
    { x: 10375, y: 546, h: 112 }
  ],

  // V49: long anchored chains — iron_chain tiled vertically from an anchor
  // above (a platform underside) to the floor below. Anchored top AND
  // bottom, never floating. Decoration only, not climbable.
  anchorChains: [
    // V54: chain moved x1990 -> x1945. The big dark tower is narrower
    // than the v2 tower: its east face at y386 is drawn x~1953
    // (measured from the PNG), so the old x1990 would hang 37px east
    // of the tower, floating. At x1945 the chain hangs 8px inside the
    // face (same inset as v53's 1990 vs 2000), top on solid tower
    // (alpha 238 at the mapped raw point), bottom on the floor.
    // Clear of the moved east flag (1865-1905) by 40px.
    { x: 1945, yTop: 386, yBottom: 668 }
  ],

  purpleTrees: [
    // V49: the big reference tree — scale 1.25, trunk just right of the door
    // (x200), flipped so the canopy leans LEFT, away from the moon. The
    // canopy top (world y432) sits just below the moon's lower edge, so
    // the big moon stays visible above the tree instead of veiled by it.
    { x: 200,   y: 668, scale: 1.25, flip: true },
    { x: 2825,  y: 520, scale: 1.06, flip: true },
    { x: 4645,  y: 580, scale: 1.12, flip: false },
    { x: 6085,  y: 520, scale: 1.06, flip: true },
    { x: 7690,  y: 520, scale: 1.08, flip: false },
    { x: 9335,  y: 468, scale: 1.08, flip: true },
    { x: 11435, y: 520, scale: 1.28, flip: true }
  ],

  orangeLanterns: [
    // V53: the lantern at x1300 stood where the v2 staircase's first
    // steps (S1 x1270-1330, S2 x1370-1430) now are - moved west to
    // x1160. V55: the staircase foot moved west to x880 and the ferns
    // to 830/850 - the lantern now stands on the floor under step S3
    // (1100-1210), 3px west of the P3 pillar's drawn span (1163-1217).
    // Same height/ground. V56: P3 is DELETED and S3 is a solid wall
    // (480->668), so the lantern now stands ON THE FLOOR against the
    // S3 wall face - its post + head draw in front of the wall
    // (renderObjectsBehindPlayer runs after renderPlatforms), base
    // at the floor line y668. Kept at x1160: it lights the wall and
    // the climb, and moving it would crowd the ferns at 830/850.
    // Judge it in the v56 staircase capture.
    { x: 1160,  y: 574, h: 52, groundY: 668 },
    { x: 2092,  y: 576, h: 48, groundY: 668 },
    { x: 2720, y: 426, h: 50, groundY: 520 },
    { x: 3640, y: 456, h: 50, groundY: 550 },
    { x: 5235, y: 178, h: 50, groundY: 270 },
    { x: 6105, y: 428, h: 52, groundY: 520 },
    { x: 6785, y: 254, h: 48, groundY: 345 },
    { x: 7515, y: 562, h: 50, ceilingY: 548 },
    // Zone 5 Courtyard entry lantern + twin iron gate lanterns
    { x: 7960, y: 426, h: 50, groundY: 520 },
    { x: 9078, y: 376, h: 50, groundY: 468 },
    { x: 9172, y: 376, h: 50, groundY: 468 },
    // Zone 6 Boss exit lantern
    { x: 11165, y: 426, h: 54, groundY: 520 }
  ],

  banners: [
    { x: 2245, y: 380, h: 78 },
    { x: 2585, y: 380, h: 78 },
    { x: 2675, y: 540, h: 80 },
    { x: 3785, y: 568, h: 80 },
    { x: 5345, y: 288, h: 84 },
    // V16: moved from (5450, 520) — it floated in the empty 5310-5500 deck gap with no deck above it. Now hangs from the (6700, 520)
    // bridge (top y 538 tucked inside the bridge span 520-550), hanging 538-618 at the gap's right edge; decor only.
    { x: 6760, y: 538, h: 80 },
    { x: 6885, y: 538, h: 80 },
    // Zone 5 Courtyard crimson banners
    // V16: moved from (6785, 418) — it floated in mid-air above the entry bridge with nothing above it. Now hangs from the (7860, 520)
    // entry bridge (top y 538 tucked inside the bridge span 520-550), hanging 538-618 below the deck; decor only.
    { x: 7985, y: 538, h: 80 },
    { x: 8940, y: 492, h: 78 },
    // V16: moved from (8010, 356) — it floated in mid-air above the gatehouse with nothing above it. Now hangs from the (8880, 468)
    // gatehouse (top y 492 tucked inside the gatehouse span 468-498), hanging 492-572 in front of the stone wall; decor only.
    { x: 9210, y: 492, h: 80 },
    // Zone 6 Boss Arena banners
    { x: 10315, y: 538, h: 84 },
    { x: 10965, y: 538, h: 84 }
  ],

  grassZones: [
    // V53: swaying grass tufts on the entry tiles (WorldObjects.js
    // grassZones: tufts generate at z.y, inset 30px each end, so a
    // each end, so a zone must be >60 wide to yield a tuft; they sway
    // via the existing wind system). C4: two tufts at 1505/1525 - clear of
    // the statue (ends 1492), the crates (start 1540) and the S4->C4
    // hop landing at C4's west edge (1380). Tower deck: V54 - the big
    // dark tower's visual deck is NARROWER than the v2 tower's
    // (measured from the PNG: drawn x1796-1963, not 1771-1989), so
    // the west zone moved {1762 -> 1780} (tuft 1810, at the west
    // balustrade post's base, fully on the deck); the east zone stays
    // {1930} (tuft 1960, at the east post's base, 4px clear of the
    // enemy patrol's body max 1956). The floor zone {1210,668,775}
    // already puts tufts at the tower base (1804/1858/1912/1966, in
    // front of the tower's foot), so no new floor zone is needed
    // there. No tufts in Nero's run lane or the climb.
    { x: 1475,   y: 360, w: 80,   step: 20, scale: 0.85 }, // C4 summit (tufts 1505, 1525)
    { x: 1780,   y: 360, w: 70,   step: 20, scale: 0.85 }, // tower deck west corner (tuft 1810)
    { x: 1930,   y: 360, w: 70,   step: 20, scale: 0.85 }, // tower deck east corner (tuft 1960)
    // V46: re-grounded to the new lower floor (was y520 on bridge 1).
    { x: 1210,   y: 668, w: 775,  step: 54, scale: 0.90 },
    { x: 2170,  y: 520, w: 945,  step: 54, scale: 0.88 },
    { x: 3585, y: 550, w: 275,  step: 54, scale: 0.88 },
    { x: 4610, y: 580, w: 300,  step: 54, scale: 0.90 },
    { x: 6040, y: 520, w: 260,  step: 54, scale: 0.88 },
    { x: 6710, y: 520, w: 235,  step: 54, scale: 0.88 },
    { x: 7480, y: 520, w: 250,  step: 54, scale: 0.90 },
    { x: 7875, y: 520, w: 230,  step: 54, scale: 0.88 },
    { x: 8145, y: 550, w: 300,  step: 54, scale: 0.86 },
    { x: 8620, y: 550, w: 245,  step: 54, scale: 0.86 },
    { x: 8900, y: 468, w: 470,  step: 54, scale: 0.88 },
    { x: 10205, y: 520, w: 1315, step: 54, scale: 0.92 }
  ],

  // V54: Section 2 entry dressing — the v53 staircase is DELETED
  // (no staircase in this build) and the v2 tower is replaced by the
  // BIG DARK tower (Jalitha's ChatGPT asset, same type as the big
  // dark staircase that did not fit). ChatGPT asset. DECOR ONLY, no
  // collision. x,y = TOP-LEFT of the drawn image. Drawn by
  // WorldObjects.renderObjectsBehindPlayer, AFTER the platforms (so
  // the ledge decks hide behind the dressing where they overlap it)
  // and BEFORE the statues/crystals, so gameplay objects draw over
  // the dressing.
  // ASSET MATH (measured from the PNG; trim:true crops to the content
  // box, so fractions are of the content box, not the raw frame):
  // - Tower big dark 1024x1536, content x[58,968] y[6,1522]: drawn
  //   240x360 (trimmed aspect 0.600 vs drawn 0.667 - ~11% wider,
  //   invisible in isolation, and it keeps the tower filling the old
  //   240px footprint). Flat top deck surface at raw y183 (first row
  //   with width >=600: y183 width 602), content fraction
  //   (183-6)/1517 = 0.1167 -> drawn y318+42=360, spanning drawn
  //   x1796-1963 (rows 190-200). Base sinks 10px into the floor
  //   (y318+360=678) - the base rocks read as a foundation, grounded.
  //   Two hooded guardian statues + arched windows + blue runes +
  //   purple wisteria on its front face, dark painterly, NOT cartoon.
  entryProps: [
    // V49: the tall gothic entry door (Jalitha's ChatGPT asset) — 200x300 at
    // the far left, Nero spawns in the doorway and walks out to the right.
    // Decorative, no collision. Its bottom sits on the floor (y668).
    { img: 's2_entry_door_01', x: 0, y: 368, w: 200, h: 300 },
    // V54: the BIG DARK enemy tower — base on the floor (y668), flat
    // top deck at y360 (collision deck {1760,360,240,26,hidden:true}).
    // The enemy patrols its top. Its west face is at x1760, just east
    // of C4's east edge (1700) - the summit's east end tucks against
    // the tower (v54: it tucked against the top ledge L5, now deleted).
    { img: 's2_enemy_tower_big_dark_01', x: 1760, y: 318, w: 240, h: 360 },
    // V54: TWO SWAYING FLAGS on the tower (Jalitha 06:11 - "tower also
    // gets moving-flag-like decorations"). Small blue banners
    // (s2_entry_banner_blue, same asset as the one under C4) hanging
    // from the tower's top deck edge on its front face, flanking the
    // arched window. sway:true makes them flutter from their top edge
    // (WorldObjects.js entryProps sway - same mechanism as the C4
    // banner). They hang at y386-446, BELOW the deck (enemy walks at
    // y360 above them). EAST FLAG MOVED {1930 -> 1865}: the anchor
    // chain moved to x1945 and would hang straight through a flag at
    // 1930. Both flag top-centres verified on solid tower (alpha
    // 250/251 at the mapped raw points). West flag KEPT at 1800.
    // Decor only, no collision.
    { img: 's2_entry_banner_blue', x: 1800, y: 386, w: 40, h: 60, sway: true },
    { img: 's2_entry_banner_blue', x: 1865, y: 386, w: 40, h: 60, sway: true },
    // A-2 railing along the summit back edge (broken end toward the climb)
    { img: 's2_entry_bridge_railing_01', x: 1385, y: 298, w: 170, h: 59, flip: true },
    // V56: TALL-LEGGED C4 SUPPORT (Jalitha's ChatGPT asset, received
    // 10:38 - two tall stone legs joined by a pointed gothic arch,
    // flat top, dark stone + moss + purple wisteria + blue runes).
    // ASSET MATH (trim:true crops to the content box, so the drawn
    // rect IS the content): PNG 1231x1278, content x[13,1218]
    // y[14,1252] (1205x1238, aspect 0.9733). Drawn {1426,386,274,
    // 282} -> content spans x1426-1700 (C4's east edge) and
    // y386-668 (C4 underside -> floor). Both legs stand ON the
    // floor; the flat top tucks under C4. Clearances: S4->C4 jump
    // arc (x1340-1380, y360-420) ends 46px west of the support;
    // tower west face x1760 is 60px east; the statue (x1440, on
    // TOP of C4) never overlaps the support below. BANNER NOTE:
    // the C4 banner {1500,386,60,90} hangs IN FRONT of the
    // support (this entry sits BEFORE the banner in the array, so
    // the banner draws over it) - it covers the arch apex
    // y386-476 at x1500-1560, both legs + the arch sides stay
    // visible. The banner is KEPT exactly where it is; moving it
    // would put it over the S4->C4 landing (west) or the tower
    // (east). Decor only, no collision.
    { img: 's2_c4_support_tall_legs_01', x: 1426, y: 386, w: 274, h: 282 },
    // V54: blue banner hanging under the summit (MOVED {1650 -> 1500}:
    // at 1650 it hung over the v54 L4 ledge {1610,450,90} - its bottom
    // 26px would have covered L4's landing stone. Now it hangs under
    // C4 clear of every step (the nearest step, S4, ends at x1340,
    // 160px west of the banner), ending at y476.
    { img: 's2_entry_banner_blue', x: 1500, y: 386, w: 60, h: 90, sway: true },
    // V53: A-3 rubble MOVED - the thorn-like spiky bits at {2060,608}
    // sat right next to the lantern (x2092) and Jalitha said they do
    // NOT fit there (06:11 screenshot). Now a smaller pile (80x30,
    // same aspect) tucked against the {2600,550} stone block at the
    // floor's east end, by the chasm edge - where thorns/rubble
    // belong. Clear of the run lane, the grounded crystals (2075/
    // 2135), the spikes (2250) and the memory fragment (2530, 28px
    // west of it). Base on the floor (y638+30=668).
    { img: 's2_entry_rubble_01', x: 2558, y: 638, w: 80, h: 30 }
    // V52 DELETED with the vine climb / T1 traverse: the 4 vine garlands
    // (their platforms are gone), the A-4 broken statue {1405,548} (now
    // under the staircase), the rubble {1480,600} (it spanned the whole
    // lower flight and would bury the first two steps), the broken iron
    // gear {1620,549} (was on P1), the A-1 bridge chunk {1630,538} (now
    // under the staircase), the A-1 pier {1760,334} and the T1 railing
    // {1840,298} (both under the tower now).
    // (V49: the fallen tree is removed — it covered the door's threshold.
    // The short iron_chain entryProp under T1 is replaced by the long
    // anchored chain in anchorChains — T1 underside y386 to the floor y668.)
  ],

  zoneBanners: [
    {
      id: 'zb_broken_chasms',
      x: 3160, y: 520, w: 90, h: 220,
      bannerTitle: 'THE BROKEN CHASMS',
      bannerSub: 'ZONE 02  •  DASH ACROSS THE MOONLIT ABYSS',
      objective: 'DASH ACROSS THE BROKEN CHASMS'
    },
    {
      id: 'zb_bell_tower',
      x: 4660, y: 580, w: 90, h: 220,
      bannerTitle: 'THE SUNKEN BELL TOWER',
      bannerSub: 'ZONE 03  •  ASCEND THE RUINED SPIRE',
      objective: 'ASCEND THE SUNKEN BELL TOWER'
    },
    {
      id: 'zb_clockwork_aqueduct',
      x: 6080, y: 520, w: 90, h: 220,
      bannerTitle: 'CLOCKWORK AQUEDUCT',
      bannerSub: 'ZONE 04  •  PULL THE WINCH LEVER TO RAISE THE BRIDGE',
      objective: 'RAISE THE AQUEDUCT BRIDGE & IRON GATE'
    },
    {
      id: 'zb_cursed_courtyard',
      x: 7925, y: 520, w: 90, h: 220,
      bannerTitle: 'THE CURSED COURTYARD',
      bannerSub: 'ZONE 05  •  ELIMINATE ALL 3 GARRISON GUARDS',
      objective: 'DEFEAT ALL COURTYARD GUARDS & OPEN GATE'
    },
    {
      id: 'zb_final_viaduct',
      x: 9340, y: 468, w: 90, h: 220,
      bannerTitle: 'THE FINAL VIADUCT',
      bannerSub: 'ZONE 06  •  THE ABYSSAL STONE WARDEN AWAITS',
      objective: 'DEFEAT THE ABYSSAL STONE WARDEN'
    }
  ]
};
