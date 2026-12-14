window.ECHO = window.ECHO || {};

(function (ECHO) {
  const MAX_BAKE_DIM = 4096;

  // V29 MIST TUNING (Jalitha: v28 mist STILL not enough on her phone —
  // alpha 0.45 + one veil + banks x2.5 still read as a faint static haze).
  // Stronger, in three ways: (1) the main veil is denser
  // (MIST_VEIL_ALPHA 0.60) and the baked sprite itself is denser
  // (alpha gain 3.0 -> 3.5 in _buildMistVeil); (2) a SECOND veil layer
  // (MIST_VEIL2_ALPHA 0.35) drifts the OPPOSITE way at a different
  // speed (MIST_VEIL2_DRIFT 42 px/s) and a different scale, so two
  // DISTINCT cloud masses visibly cross each other instead of one
  // uniform haze; (3) the ground banks drift faster (MIST_BANK_DRIFT
  // 3.5) AND in alternating directions (bank.dir: +1 left, -1 right),
  // so the mist is seen FLOWING both ways. Boss arena still thins the
  // mist (arenaF) so the fight stays readable; background contrast
  // retention must stay above 60% (verified in real captures).
  // (4) V29 FIX 2: the ground banks were STILL drawn 'screen' from
  // the dark RGB textures (mean luminance 35.6) — 'screen' adds almost
  // nothing, so the low rolling fog was invisible in real captures
  // (eye check: sky clouds moved, but NO low mist could be seen).
  // Banks now use _buildMistBank(): the same luminance->alpha bake
  // as the veil, drawn with NORMAL blending, so the low fog is a real
  // soft white-blue / lavender mist rolling across the ground. S2
  // only — Section 1 keeps its old 'screen' banks, pixel-identical.
  // V31 (Jalitha: Section 2 mist STILL not visible on her phone,
  // despite v29's headless eye-PASS — trust her eyes, not the
  // composite numbers): veil 0.60->0.72, second veil 0.35->0.48,
  // bake gain 3.5->4.2, banks x2.2->x2.8, drift faster (veil 26->34,
  // veil2 42->54 px/s, banks 3.5->4.5). Background contrast retention
  // must stay above 60% (verified in real captures, not composites).
  // V31 PASS 2 (own eye check on real captures: the first pass read
  // the same as v29 — density vs the v26 control 13.47 vs v29's
  // 14.94, i.e. within phase noise — because the bake saturates the
  // bright streaks but leaves the mid-grey most of the texture thin):
  // bake gain 4.2->6.0 (alpha mean 0.48->~0.65, so the whole veil
  // becomes a real wash, not just the streaks), veil 0.72->0.80,
  // second veil 0.48->0.55. Retention was 97% — plenty of headroom
  // above the 60% floor.
  // V32: mist is UNMISTAKABLE now — v27/v28/v29/v31 all failed her
  // eyes even though headless captures said PASS. Eye-checking the
  // v31 1080p captures showed why: (1) the whole mist block sat
  // inside `if (fogCap > 0)`, so with the FOG toggle OFF the mist
  // VANISHED entirely (S1 + S2) — the FOG-OFF capture is bare;
  // (2) the two veils were the SAME sprite, so the "crossing"
  // read as one uniform wash that barely moved in 5s. Fixes:
  // veils are DECOUPLED from the FOG toggle (cheap: 2-3 draws on
  // every preset, per her standing rule; the toggle still gates
  // the ground banks); veil2 is a DIFFERENT sprite (purple fog
  // bake) so two cloud masses visibly cross; drifts much faster
  // (60/85 px/s centre, S1 28); alphas up (S2 0.95/0.70, S1 0.40);
  // banks denser (x3.5). Moon/platforms/Nero stay crisp — the
  // veil is transparent sky between clouds, and the arena factor
  // still thins it in the boss fight.
  // V33 (Jalitha): the mist IS visible now but looks like a pasted
  // PNG in a block (hard edge) and is a touch too heavy — veil
  // 0.95 -> 0.70, veil2 0.70 -> 0.55, S1 0.40 -> 0.30, banks
  // 3.5 -> 2.6, and the baked sprites are edge-feathered (below).
  // V35 (Jalitha: "miduma godak adu karanna" — reduce the mist A LOT):
  // veil 0.70 -> 0.40, veil2 0.55 -> 0.30. Still visibly moving and
  // atmospheric, but the world stays crisp and readable.
  const MIST_VEIL_ALPHA = 0.40;
  const MIST_VEIL_DRIFT = 60;
  const MIST_VEIL2_ALPHA = 0.30;
  const MIST_VEIL2_DRIFT = 85;
  const MIST_BANK_DRIFT = 4.5;
  // V35: Section 1 mist is FULLY REMOVED (Jalitha) — the S1 veil
  // constants below are gone with the S1 veil branch; S1 keeps its
  // falling leaves and crisp moon, no mist at all.

  // BEAUTY (C/D-lite): gentle per-zone sky tint for Section 2 — one
  // colour per zone, drawn as two flat fills (no gradient allocated
  // per frame). Zone edges match the level's zone boundaries.
  // V35 (Jalitha: distinct tint per zone — Zone 1 blue moonlight,
  // courtyard purple, boss arena red/ember): Z1 violet -> blue
  // moonlight, Z5 stays purple, Z6 ember red deepened. Alphas
  // 0.06/0.03 -> 0.12/0.06 below so the zones actually read.
  const S2_ZONE_TINTS = [
    '59, 130, 246',  // Z1 Ruined Outskirts — BLUE MOONLIGHT
    '37, 99, 235',   // Z2 Broken Chasms — deep blue
    '76, 29, 149',   // Z3 Bell Tower Ascent — indigo
    '13, 148, 136',  // Z4 Clockwork Aqueduct — teal
    '168, 85, 247',  // Z5 Cursed Courtyard — PURPLE
    '220, 68, 32'    // Z6 Final Viaduct — RED/EMBER
  ];
  function s2ZoneIndex(camCenterX) {
    if (camCenterX < 3140) return 0;
    if (camCenterX < 4920) return 1;
    if (camCenterX < 6310) return 2;
    if (camCenterX < 7745) return 3;
    if (camCenterX < 9390) return 4;
    return 5;
  }

  // V25: ONE big fern tuft + ONE wide vine garland — single static
  // images (no sheets, no animation), code sway only. Positions are
  // WORLD coordinates, derived from the level's platform data
  // (js/levels/world1_s2.js, 37 platforms). Fern: x = centre, y =
  // platform TOP (its real base — the image is bottom-aligned so the
  // base sits exactly on the platform, no floating). Garland: x =
  // centre, y = platform BOTTOM (its top branch is the anchor; the
  // tendrils hang below). h = fern drawn height in world px
  // (64-90); w = garland drawn width in world px (240-300);
  // flip = draw the garland mirrored (baked once, so neighbours
  // never look copy-pasted). ph = per-plant sway phase. Spread
  // across zones 1-5 (14 garlands, 10 ferns); NOTHING in the boss
  // arena (x 10225-11065) and nothing over the Titan cutscene
  // overlook (x 2990-3122). Plants are spaced so no 1025px view
  // holds more than 4 plants (12 slice draws max).
  // V26: ferns + garlands — single static images (colour-to-alpha,
  // no white fringe), code slice-sway only. Positions are WORLD
  // coordinates, derived from the level's platform data
  // (js/levels/world1_s2.js, 35 usable platforms). Fern: x = centre,
  // y = platform TOP (its real base sits exactly on the platform, no
  // floating). Garland: x = centre, y = platform BOTTOM (its top branch
  // is the anchor; tendrils hang below). h = fern drawn height in world
  // px (60-90); w = garland drawn width in world px (180-300);
  // flip = draw mirrored (baked once, so neighbours never look
  // copy-pasted); ph = per-plant sway phase. Zones 1-5 only; NOTHING
  // in the boss arena (x 10225-11065) and nothing over the Titan cutscene
  // overlook (x 2990-3122). Every plant is strict-anchored: its FULL
  // span sits on ONE real platform (fern) or under ONE real platform
  // bottom (garland) — verified by the v26 audit script.
  const S2_PLANTS = [
    // Zone 1
    // V46: the two spawn ferns re-grounded to the new lower floor (was y520 on bridge 1).
    // V53: BOTH spawn ferns stood where the v2 staircase now is (its
    // foot moved west to x1170, first steps S1 x1270-1330) — moved west
    // to x1100/x1112, a fern cluster on the open road just before the
    // staircase foot, next to the moved lantern (x1160). Ferns are
    // 120px wide (h60-64, aspect 2.0), so their west edges (1040/
    // 1052) stay past her phone's right edge at spawn (1025) - the
    // spawn view still shows only door + tree + empty road.
    // V55: the new staircase pillar P2 (drawn x1053-1107, under S2)
    // would hide the fern at x1100 — BOTH ferns moved west to
    // x830/x850, a fern cluster on the open road just before the new
    // staircase foot (S1 west edge x880), west of the lantern (x1160).
    // Their east edges (890/910) tuck 10/30px behind S1's solid west
    // face (x880), like plants at the foot of the steps; their bases
    // stay on the open floor (y668).
    { kind: 'fern', x: 850, y: 668, h: 64, ph: 0.0 },
    { kind: 'fern', x: 830, y: 668, h: 60, ph: 1.4 },
    { kind: 'fern', x: 2506, y: 668, h: 60, ph: 2.7 },
    { kind: 'fern', x: 2571, y: 520, h: 64, ph: 4.1 },
    { kind: 'fern', x: 2921, y: 520, h: 64, ph: 5.5 },
    // Zone 2
    { kind: 'fern', x: 3786, y: 550, h: 60, ph: 0.6 },
    // Zone 3
    { kind: 'fern', x: 6166, y: 520, h: 60, ph: 1.9 },
    // Zone 4
    { kind: 'fern', x: 6375, y: 664, h: 60, ph: 3.3 },
    { kind: 'fern', x: 6500, y: 664, h: 60, ph: 4.7 },
    { kind: 'fern', x: 6646, y: 664, h: 60, ph: 6.1 },
    { kind: 'fern', x: 7498, y: 642, h: 60, ph: 1.1 },
    { kind: 'fern', x: 7663, y: 642, h: 60, ph: 2.5 },
    // Zone 5
    { kind: 'fern', x: 8021, y: 520, h: 64, ph: 3.9 },
    { kind: 'fern', x: 9216, y: 468, h: 60, ph: 5.3 },
    { kind: 'fern', x: 9306, y: 468, h: 60, ph: 0.3 },
    // Zone 1
    // V46: the three garlands hung under deleted bridge 1 (bottom y550) —
    // re-hung under the new high traverse (summit/T1 bottom y386).
    { kind: 'garland', x: 1400, y: 386, w: 180, flip: 0, ph: 0.0 },
    { kind: 'garland', x: 1620, y: 386, w: 180, flip: 1, ph: 1.4 },
    { kind: 'garland', x: 1820, y: 386, w: 180, flip: 0, ph: 2.7 },
    { kind: 'garland', x: 2497, y: 384, w: 180, flip: 1, ph: 4.1 },
    { kind: 'garland', x: 2752, y: 550, w: 180, flip: 0, ph: 5.5 },
    // Zone 2
    { kind: 'garland', x: 3767, y: 580, w: 180, flip: 1, ph: 0.6 },
    { kind: 'garland', x: 4272, y: 580, w: 180, flip: 0, ph: 1.9 },
    { kind: 'garland', x: 4797, y: 610, w: 180, flip: 1, ph: 3.3 },
    // Zone 3
    { kind: 'garland', x: 5267, y: 296, w: 180, flip: 0, ph: 4.7 },
    { kind: 'garland', x: 6122, y: 550, w: 180, flip: 1, ph: 6.1 },
    // Zone 4
    { kind: 'garland', x: 6842, y: 550, w: 200, flip: 0, ph: 1.1 },
    // Zone 5
    { kind: 'garland', x: 8537, y: 580, w: 180, flip: 1, ph: 2.5 },
    { kind: 'garland', x: 8737, y: 580, w: 180, flip: 0, ph: 3.9 },
    { kind: 'garland', x: 9297, y: 498, w: 180, flip: 1, ph: 5.3 },
  ];
  // V26: hanging vines — 4 vertical vines in ONE sheet
  // (assets/sprites/s2_vines_hanging.png, 4 cells of 77x250, top-aligned
  // so the cell top IS the anchor). x = centre, y = platform BOTTOM
  // (the vine's top edge touches a real wall/platform, never floating);
  // h = drawn height in world px (120-200); cell = sheet cell (0-3);
  // flip = draw mirrored; ph = sway phase. Zones 1-5 only, no arena,
  // no overlook. Same strict anchoring as the garlands.
  const S2_VINES = [
    // Zone 1
    // V46: the two entry vines hung under deleted bridge 1 (bottom y550) —
    // re-hung under the new high traverse (summit/T1 bottom y386).
    { kind: 'vine', x: 1440, y: 386, h: 120, cell: 0, flip: 0, ph: 0.0 },
    { kind: 'vine', x: 1900, y: 386, h: 160, cell: 1, flip: 1, ph: 1.4 },
    // Zone 2
    { kind: 'vine', x: 3620, y: 580, h: 120, cell: 2, flip: 0, ph: 2.7 },
    { kind: 'vine', x: 3670, y: 580, h: 160, cell: 3, flip: 1, ph: 4.1 },
    { kind: 'vine', x: 4676, y: 610, h: 120, cell: 0, flip: 0, ph: 5.5 },
    { kind: 'vine', x: 4898, y: 610, h: 120, cell: 1, flip: 1, ph: 0.6 },
    // Zone 3
    { kind: 'vine', x: 5018, y: 526, h: 120, cell: 2, flip: 0, ph: 1.9 },
    { kind: 'vine', x: 5654, y: 304, h: 120, cell: 3, flip: 1, ph: 3.3 },
    // Zone 4
    { kind: 'vine', x: 7339, y: 550, h: 120, cell: 0, flip: 0, ph: 4.7 },
    // Zone 5
    { kind: 'vine', x: 8039, y: 550, h: 200, cell: 1, flip: 1, ph: 6.1 },
    { kind: 'vine', x: 8840, y: 580, h: 160, cell: 2, flip: 0, ph: 1.1 },
  ];
  // V18: faint bake-time texture tile — random grey dots on transparency.
  // Drawn INTO the big background bakes once ('overlay', alpha 0.05) so the
  // smooth AI-painted layers get a canvas-like tooth. fillRect dots (not
  // ImageData) so it also works in a stubbed-canvas test harness.
  function createBakeNoiseTile(size = 128) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const nctx = c.getContext('2d');
    for (let i = 0; i < 4200; i++) {
      const v = Math.floor(Math.random() * 256);
      nctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.55)';
      nctx.fillRect(Math.floor(Math.random() * size), Math.floor(Math.random() * size), 1, 1);
    }
    return c;
  }

  function createGlowStamp(r, g, b, innerAlpha, size = 128) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const half = size * 0.5;
    const grad = gctx.createRadialGradient(half, half, 3, half, half, half);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${innerAlpha})`);
    grad.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, ${innerAlpha * 0.52})`);
    grad.addColorStop(0.70, `rgba(${r}, ${g}, ${b}, ${innerAlpha * 0.15})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  function createWaterGradStamp() {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 64;
    const gctx = c.getContext('2d');
    const grad = gctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, 'rgba(8, 18, 44, 0)');
    grad.addColorStop(0.40, 'rgba(10, 22, 50, 0.22)');
    grad.addColorStop(0.78, 'rgba(10, 24, 54, 0.48)');
    grad.addColorStop(1, 'rgba(5, 12, 28, 0.72)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 4, 64);
    return c;
  }

  function createLeafStamp(mainColor, highlightColor, isPetal = false) {
    const c = document.createElement('canvas');
    c.width = 22;
    c.height = 22;
    const lctx = c.getContext('2d');
    lctx.translate(11, 11);

    const grad = lctx.createLinearGradient(-8, -5, 8, 5);
    grad.addColorStop(0, highlightColor);
    grad.addColorStop(0.45, mainColor);
    grad.addColorStop(1, mainColor);
    lctx.fillStyle = grad;

    lctx.beginPath();
    if (isPetal) {
      // Soft heart-curved rose/sakura blossom petal
      lctx.moveTo(-8, 0);
      lctx.bezierCurveTo(-5, -6.5, 4, -6.8, 8, -1.2);
      lctx.quadraticCurveTo(6.2, 0, 8, 1.2);
      lctx.bezierCurveTo(4, 6.8, -5, 6.5, -8, 0);
    } else {
      // Elegant curved dark-fantasy willow/maple leaf
      lctx.moveTo(-8.5, 0.5);
      lctx.quadraticCurveTo(-1, -6.2, 8.5, -0.5);
      lctx.quadraticCurveTo(1, 6.2, -8.5, 0.5);
    }
    lctx.closePath();
    lctx.fill();

    lctx.strokeStyle = highlightColor;
    lctx.globalAlpha = 0.72;
    lctx.lineWidth = 0.9;
    lctx.beginPath();
    lctx.moveTo(-5.5, 0);
    lctx.quadraticCurveTo(0, -0.8, 5.5, 0);
    lctx.stroke();
    return c;
  }

  // Organic Tapered Silky Water Ribbon (Feathered on ALL sides -> ZERO boxy lines!)
  function createWaterfallStreakStamp() {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 80;
    const gctx = c.getContext('2d');

    const vGrad = gctx.createLinearGradient(0, 0, 0, 80);
    vGrad.addColorStop(0, 'rgba(240, 249, 255, 0)');
    vGrad.addColorStop(0.22, 'rgba(224, 242, 254, 0.62)');
    vGrad.addColorStop(0.55, 'rgba(186, 230, 253, 0.50)');
    vGrad.addColorStop(0.84, 'rgba(125, 211, 252, 0.24)');
    vGrad.addColorStop(1, 'rgba(125, 211, 252, 0)');

    // Organic teardrop ribbon shape (wider soft core, tapered top & tail)
    gctx.fillStyle = vGrad;
    gctx.beginPath();
    gctx.moveTo(8, 2);
    gctx.bezierCurveTo(13, 18, 12.5, 52, 8, 78);
    gctx.bezierCurveTo(3.5, 52, 3, 18, 8, 2);
    gctx.closePath();
    gctx.fill();

    // Soft feathered outer mist around the water ribbon
    gctx.globalCompositeOperation = 'destination-in';
    const hMask = gctx.createLinearGradient(0, 0, 16, 0);
    hMask.addColorStop(0, 'rgba(255,255,255,0)');
    hMask.addColorStop(0.32, 'rgba(255,255,255,0.85)');
    hMask.addColorStop(0.50, 'rgba(255,255,255,1)');
    hMask.addColorStop(0.68, 'rgba(255,255,255,0.85)');
    hMask.addColorStop(1, 'rgba(255,255,255,0)');
    gctx.fillStyle = hMask;
    gctx.fillRect(0, 0, 16, 80);
    gctx.globalCompositeOperation = 'source-over';
    return c;
  }

  // 2D Radial-Feathered Soft Waterfall Veil (Fades smoothly to 0 on ALL 4 edges -> ZERO rectangles!)
  function createWaterfallShimmerStamp() {
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 96;
    const gctx = c.getContext('2d');
    gctx.save();
    gctx.translate(24, 48);
    gctx.scale(1, 2.0);
    const grad = gctx.createRadialGradient(0, 0, 2, 0, 0, 23);
    grad.addColorStop(0, 'rgba(224, 242, 254, 0.22)');
    grad.addColorStop(0.45, 'rgba(125, 211, 252, 0.11)');
    grad.addColorStop(0.78, 'rgba(56, 189, 248, 0.03)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    gctx.fillStyle = grad;
    gctx.beginPath();
    gctx.arc(0, 0, 23, 0, Math.PI * 2);
    gctx.fill();
    gctx.restore();
    return c;
  }

  // Hollow Crater-Safe Lunar Corona Stamp (0% washout over moon craters, luminous silver-cyan rim glow outside!)
  function createMoonCoronaStamp(size = 256) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const half = size * 0.5;
    const grad = gctx.createRadialGradient(half, half, half * 0.24, half, half, half);
    grad.addColorStop(0.00, 'rgba(224, 242, 254, 0.00)'); // Keeps moon craters 100% razor-sharp!
    grad.addColorStop(0.32, 'rgba(224, 242, 254, 0.14)');
    grad.addColorStop(0.46, 'rgba(186, 230, 253, 0.52)'); // Bright crisp lunar rim halo
    grad.addColorStop(0.60, 'rgba(96, 165, 250, 0.26)');
    grad.addColorStop(0.80, 'rgba(56, 189, 248, 0.08)');
    grad.addColorStop(1.00, 'rgba(56, 189, 248, 0.00)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  // Soft Feathered Diagonal Volumetric Moonbeam (Zero sharp polygon edges!)
  function createMoonBeamStamp() {
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = 340;
    const gctx = c.getContext('2d');
    gctx.save();
    gctx.translate(120, 0);
    gctx.transform(1, 0, 0.34, 1, -42, 0);

    const hGrad = gctx.createLinearGradient(-72, 0, 72, 0);
    hGrad.addColorStop(0, 'rgba(125, 211, 252, 0)');
    hGrad.addColorStop(0.28, 'rgba(186, 230, 253, 0.075)');
    hGrad.addColorStop(0.50, 'rgba(224, 242, 254, 0.145)');
    hGrad.addColorStop(0.72, 'rgba(186, 230, 253, 0.075)');
    hGrad.addColorStop(1, 'rgba(125, 211, 252, 0)');
    gctx.fillStyle = hGrad;
    gctx.fillRect(-72, 0, 144, 340);

    // Smooth vertical falloff top & bottom
    gctx.globalCompositeOperation = 'destination-in';
    const vMask = gctx.createLinearGradient(0, 0, 0, 340);
    vMask.addColorStop(0, 'rgba(255,255,255,0.92)');
    vMask.addColorStop(0.55, 'rgba(255,255,255,0.48)');
    vMask.addColorStop(1, 'rgba(255,255,255,0)');
    gctx.fillStyle = vMask;
    gctx.fillRect(-75, 0, 150, 340);
    gctx.restore();
    return c;
  }

  function createFogBankStamp() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 80;
    const gctx = c.getContext('2d');
    const grad = gctx.createRadialGradient(128, 52, 10, 128, 52, 126);
    grad.addColorStop(0, 'rgba(125, 211, 252, 0.15)');
    grad.addColorStop(0.55, 'rgba(30, 58, 110, 0.08)');
    grad.addColorStop(1, 'rgba(7, 15, 36, 0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 256, 80);
    return c;
  }

  // Multi-lobe Volumetric Spectral Smoke Cloud Stamp (for Echo Titan smoke dissolve!)
  function createSpectralSmokeStamp() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const gctx = c.getContext('2d');
    const lobes = [
      { x: 64, y: 64, r: 54, a: 0.52 },
      { x: 46, y: 58, r: 38, a: 0.36 },
      { x: 82, y: 60, r: 36, a: 0.34 },
      { x: 62, y: 46, r: 34, a: 0.32 }
    ];
    for (let i = 0; i < lobes.length; i++) {
      const lb = lobes[i];
      const grad = gctx.createRadialGradient(lb.x, lb.y, 4, lb.x, lb.y, lb.r);
      grad.addColorStop(0, `rgba(186, 230, 253, ${lb.a})`);
      grad.addColorStop(0.42, `rgba(96, 165, 250, ${lb.a * 0.52})`);
      grad.addColorStop(0.75, `rgba(30, 58, 110, ${lb.a * 0.24})`);
      grad.addColorStop(1, 'rgba(7, 15, 36, 0)');
      gctx.fillStyle = grad;
      gctx.beginPath();
      gctx.arc(lb.x, lb.y, lb.r, 0, Math.PI * 2);
      gctx.fill();
    }
    return c;
  }

  // Soft Feathered Volumetric Light Shaft streaming from Gothic Cathedral Windows (Zero sharp edges!)
  function createCathedralShaftStamp() {
    const c = document.createElement('canvas');
    c.width = 140;
    c.height = 240;
    const gctx = c.getContext('2d');

    const hGrad = gctx.createLinearGradient(0, 0, 140, 0);
    hGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    hGrad.addColorStop(0.28, 'rgba(125, 211, 252, 0.16)');
    hGrad.addColorStop(0.50, 'rgba(224, 242, 254, 0.30)');
    hGrad.addColorStop(0.72, 'rgba(125, 211, 252, 0.16)');
    hGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    gctx.fillStyle = hGrad;
    gctx.fillRect(0, 0, 140, 240);

    gctx.globalCompositeOperation = 'destination-in';
    const vMask = gctx.createLinearGradient(0, 0, 0, 240);
    vMask.addColorStop(0, 'rgba(255,255,255,0)');
    vMask.addColorStop(0.12, 'rgba(255,255,255,0.95)');
    vMask.addColorStop(0.52, 'rgba(255,255,255,0.45)');
    vMask.addColorStop(1, 'rgba(255,255,255,0)');
    gctx.fillStyle = vMask;
    gctx.fillRect(0, 0, 140, 240);
    gctx.globalCompositeOperation = 'source-over';
    return c;
  }

  class ParallaxRenderer {
    constructor(assets) {
      this.assets = assets;
      this.viewWidth = 800;
      this.viewHeight = 450;
      this.dpr = 1;
      this.activeSection = 1;
      this.cache = {};

      // Heavily damped Y tracker so short jumps NEVER bob the sky
      this.smoothCamY = 0;
      this._camYInit = false;

      // Exact landmarks on 4K s2_far_moon_cathedral.png (1000759515.jpg)
      this.moonAnchorU = 0.3510;
      this.moonAnchorV = 0.1580;
      this.cathedralAnchorU = 0.8010;
      this.cathedralAnchorV = 0.3420;

      // Pre-baked GPU stamps (Zero per-frame gradient creation!)
      this.stampIce = createGlowStamp(186, 230, 253, 0.85, 64);
      this.stampFireflyWarm = createGlowStamp(253, 224, 71, 0.82, 48);
      this.stampFireflyCyan = createGlowStamp(56, 189, 248, 0.88, 48);
      this.stampMoonCore = createGlowStamp(224, 242, 254, 0.62, 128);
      this.stampMoonHalo = createGlowStamp(56, 189, 248, 0.36, 128);
      this.stampCathedral = createGlowStamp(56, 189, 248, 0.58, 128);
      this.stampLightning = createGlowStamp(186, 230, 253, 0.48, 128);
      this.stampWater = createWaterGradStamp();
      this.stampStreak = createWaterfallStreakStamp();
      this.stampShimmer = createWaterfallShimmerStamp();
      this.stampMoonBeam = createMoonBeamStamp();
      this.stampFog = createFogBankStamp();
      this.stampSpectralSmoke = createSpectralSmokeStamp();
      this.stampCathedralShaft = createCathedralShaftStamp();
      this.stampWarmWindow = createGlowStamp(251, 191, 36, 0.68, 96);
      this.stampVioletAura = createGlowStamp(139, 92, 246, 0.56, 128);

      // Exact Gothic Cathedral Rose Window, Nave Arches & Distant Spire Landmarks on 4K s2_far_moon_cathedral.png
      // Tier 1 = HIGH | Tier 2 = ULTRA | Tier 3 = EXTREMELY ULTRA
      this.cathedralWindows = [
        // Grand Glowing Rose Window & Tall Cathedral Nave Arch (HIGH+)
        { u: 0.801, v: 0.342, r: 86,  col: 'cyan',   speed: 1.6, phase: 0.2, minTier: 1, shaftAngle: -0.32, shaftLen: 210, shaftW: 76 },
        { u: 0.802, v: 0.455, r: 74,  col: 'cyan',   speed: 2.0, phase: 1.3, minTier: 1, shaftAngle: -0.20, shaftLen: 170, shaftW: 60 },
        { u: 0.610, v: 0.460, r: 56,  col: 'cyan',   speed: 1.9, phase: 2.4, minTier: 1, shaftAngle: -0.38, shaftLen: 145, shaftW: 48 },
        // Secondary Arches, Lower Sanctuary Portal & Distant Castle Warm Lights (ULTRA+)
        { u: 0.722, v: 0.468, r: 54,  col: 'cyan',   speed: 2.3, phase: 3.1, minTier: 2, shaftAngle: -0.24, shaftLen: 145, shaftW: 46 },
        { u: 0.822, v: 0.715, r: 58,  col: 'cyan',   speed: 2.1, phase: 1.8, minTier: 2 },
        { u: 0.255, v: 0.390, r: 42,  col: 'warm',   speed: 4.1, phase: 0.9, minTier: 2 },
        { u: 0.312, v: 0.405, r: 38,  col: 'warm',   speed: 3.7, phase: 2.2, minTier: 2 },
        // High Gothic Spire Beacons & Deep Violet Rim Glows (EXTREMELY ULTRA)
        { u: 0.768, v: 0.055, r: 52,  col: 'ice',    speed: 2.8, phase: 0.5, minTier: 3, shaftAngle: 0.0,   shaftLen: 155, shaftW: 40 },
        { u: 0.892, v: 0.065, r: 50,  col: 'violet', speed: 2.4, phase: 1.9, minTier: 3 },
        { u: 0.870, v: 0.445, r: 48,  col: 'violet', speed: 2.6, phase: 3.6, minTier: 3 }
      ];

      // Rising Mystical Echo Embers drifting up from the Cathedral spires (ULTRA & EXTREMELY ULTRA)
      this.cathedralEmbers = Array.from({ length: 18 }, (_, i) => ({
        uOffset: (Math.random() - 0.5) * 0.28,
        v: 0.25 + Math.random() * 0.55,
        speedV: 0.045 + Math.random() * 0.055,
        phase: Math.random() * Math.PI * 2,
        size: 1.4 + Math.random() * 1.6,
        warm: i % 4 === 0,
        extremeOnly: i >= 10
      }));
      // Crater-safe lunar corona stamp for 2026 crisp moon lighting
      this.stampMoonCorona = createMoonCoronaStamp(256);

      // 6 Rich Section 01 Falling Leaves: Royal Purple, Violet, Lavender + Glowing Cyan & Electric Blue Leaves!
      this.stampRoseGlow = createGlowStamp(244, 114, 182, 0.65, 48);
      this.stampPurpleGlow = createGlowStamp(168, 85, 247, 0.72, 48);
      // V18: bake-time texture tile (built once at load, never per frame)
      this._bakeNoiseTile = createBakeNoiseTile(128);
      this.s1LeafStamps = [
        createLeafStamp('#a855f7', '#f3e8ff', false), // Royal Amethyst Purple leaf
        createLeafStamp('#7c3aed', '#ddd6fe', false), // Deep Twilight Violet leaf
        createLeafStamp('#c084fc', '#ffffff', false), // Luminous Lavender leaf
        createLeafStamp('#38bdf8', '#e0f2fe', false), // Glowing Ice-Cyan Blue leaf
        createLeafStamp('#0ea5e9', '#bae6fd', false), // Electric Moon-Blue leaf
        createLeafStamp('#60a5fa', '#f0f9ff', false)  // Radiant Sapphire-Blue leaf
      ];
      // Section 02 Falling Petals & Violet Leaves
      this.leafStamps = [
        createLeafStamp('#f472b6', '#fce7f3', true),  // Sakura Rose Pink petal
        createLeafStamp('#ec4899', '#fbcfe8', true),  // Vivid Orchid Pink petal
        createLeafStamp('#f9a8d4', '#ffffff', true),  // Soft Moonlight Blush petal
        createLeafStamp('#c084fc', '#f3e8ff', false), // Luminous Lavender leaf
        createLeafStamp('#a855f7', '#e9d5ff', false), // Royal Amethyst Purple leaf
        createLeafStamp('#7e22ce', '#d8b4fe', false)  // Deep Twilight Violet leaf
      ];

      this.cachedSkyGrad = null;
      this.cachedDepthVeil = null;

      // Section 01 Legacy Waterfalls (fallback if bg_world1 is used)
      this.waterfalls = [
        { u: 0.436, wFrac: 0.020, yTop: 0.27, yBot: 0.50, speed: 120, streaks: 5 },
        { u: 0.480, wFrac: 0.018, yTop: 0.28, yBot: 0.49, speed: 115, streaks: 4 },
        { u: 0.526, wFrac: 0.056, yTop: 0.25, yBot: 0.55, speed: 155, streaks: 10 },
        { u: 0.546, wFrac: 0.026, yTop: 0.57, yBot: 0.72, speed: 135, streaks: 5 }
      ];

      // Section 02 Exact Multi-Tier Distant Waterfalls (mapped 1:1 to 1000759515.jpg!)
      // V23: the three falls that pour through OPEN WATER (main grand
      // cascade + mid-lower + lower-left) now run to yBot 1.03 — past
      // the bottom of the screen at every resolution/camera, so their
      // end is never visible even when the player is above them. The
      // three small upper falls (0.675/0.690/0.715) and the lower-right
      // (0.995) are KEPT: the upper three end at the painted bridge
      // ledge (a real endpoint in the art, with a pool glow) and the
      // lower-right already ends below the viewport.
      this.s2Waterfalls = [
        { u: 0.523, wFrac: 0.062, yTop: 0.530, yBot: 1.03, speed: 150, streaks: 11 }, // V23: Main Grand Upper Cascade — extended past the screen bottom (was 0.725, ended visibly mid-screen at 1080p)
        { u: 0.470, wFrac: 0.024, yTop: 0.540, yBot: 0.675, speed: 128, streaks: 5  }, // Upper-Mid Cascade
        { u: 0.428, wFrac: 0.022, yTop: 0.550, yBot: 0.690, speed: 122, streaks: 5  }, // Upper-Left Cliff Fall
        { u: 0.320, wFrac: 0.026, yTop: 0.628, yBot: 0.715, speed: 104, streaks: 4  }, // Distant Viaduct Fall
        { u: 0.545, wFrac: 0.032, yTop: 0.742, yBot: 1.03, speed: 145, streaks: 6  }, // V23: Mid-Lower Plunge Fall — extended past the screen bottom (was 0.905)
        { u: 0.425, wFrac: 0.065, yTop: 0.790, yBot: 1.03, speed: 138, streaks: 8  }, // V23: Lower-Left Cascade — extended past the screen bottom (was 0.920)
        { u: 0.755, wFrac: 0.065, yTop: 0.890, yBot: 0.995, speed: 146, streaks: 7  }  // Lower-Right Cascade
      ];
      this.s2WaterfallMist = Array.from({ length: 28 }, (_, i) => {
        const wf = this.s2Waterfalls[i % this.s2Waterfalls.length];
        return {
          wf,
          offsetU: (Math.random() - 0.5) * wf.wFrac * 1.25,
          phase: Math.random() * Math.PI * 2,
          life: Math.random(),
          size: 16 + Math.random() * 20
        };
      });
      this.s2WaterfallSpray = Array.from({ length: 30 }, (_, i) => {
        const wf = this.s2Waterfalls[i % this.s2Waterfalls.length];
        return {
          wf,
          offsetU: (Math.random() - 0.5) * wf.wFrac * 1.05,
          life: Math.random(),
          speed: 0.95 + Math.random() * 0.85,
          arcH: 10 + Math.random() * 18,
          driftX: (Math.random() - 0.5) * 22,
          size: 1.3 + Math.random() * 1.5
        };
      });

      // Section 01 Carved Canyon Waterfalls (drawn BEHIND s1_mid_cliffs.png so mossy cliff lips & jagged rocks naturally frame the falling water!)
      this.s1RealWaterfalls = [
        { u: 0.324, wFrac: 0.215, vTop: 0.324, lipU: 0.295, lipW: 0.115, speedA: 155, speedB: 235, phase: 0.0 },
        { u: 0.790, wFrac: 0.235, vTop: 0.324, lipU: 0.778, lipW: 0.145, speedA: 168, speedB: 252, phase: 2.3 }
      ];

      // Section 01 Swaying Cliffside Gothic Trees planted deeply into SOLID rock shelves of s1_mid_cliffs.png (ZERO floating!)
      this.s1CliffTrees = [
        { key: 's1_bg_tree_1', u: 0.165, vBase: 0.472, hFrac: 0.26, swaySpeed: 1.05, swayAmp: 0.018, phase: 1.4, flip: false },
        { key: 's1_bg_tree_2', u: 0.445, vBase: 0.296, hFrac: 0.26, swaySpeed: 0.92, swayAmp: 0.020, phase: 2.8, flip: false },
        { key: 's1_bg_tree_3', u: 0.562, vBase: 0.614, hFrac: 0.25, swaySpeed: 1.22, swayAmp: 0.022, phase: 3.9, flip: true },
        { key: 's1_bg_tree_2', u: 0.946, vBase: 0.422, hFrac: 0.24, swaySpeed: 1.00, swayAmp: 0.019, phase: 5.1, flip: true }
      ];

      // BEAUTY (C-lite): distant ruined tree silhouettes for Section 2.
      // u/vBase are fractions of the Section 2 background image, so
      // each tree drifts through different zones as the camera moves.
      // The images are loaded by the S2 manifest (main.js); if any is
      // missing, assets.get returns null and that tree is skipped.
      this.s2DistantTrees = [
        { key: 's1_bg_tree_1', u: 0.10, vBase: 0.62, hFrac: 0.30, swaySpeed: 1.05, swayAmp: 0.018, phase: 1.4, flip: false },
        { key: 's1_bg_tree_3', u: 0.52, vBase: 0.58, hFrac: 0.27, swaySpeed: 1.22, swayAmp: 0.022, phase: 3.9, flip: true },
        { key: 's1_bg_tree_2', u: 0.86, vBase: 0.66, hFrac: 0.28, swaySpeed: 0.92, swayAmp: 0.020, phase: 2.8, flip: true }
      ];

      // Full native HD 256x512 waterfall compositor (razor-sharp water ribbons, feathered top cliff-lip, flows endlessly past bottom edge!)
      this._wfBuf = document.createElement('canvas');
      this._wfBuf.width = 256;
      this._wfBuf.height = 512;
      this._wfCtx = this._wfBuf.getContext('2d');
      this._wfCtx.imageSmoothingEnabled = true;
      this._wfCtx.imageSmoothingQuality = 'high';

      // Second shared waterfall compositor (HIGH/ULTRA/EXTREME: 256x512 dual phase)
      this._wfBufB = document.createElement('canvas');
      this._wfBufB.width = 256;
      this._wfBufB.height = 512;
      this._wfCtxB = this._wfBufB.getContext('2d');
      this._wfCtxB.imageSmoothingEnabled = true;
      this._wfCtxB.imageSmoothingQuality = 'high';

      // Lightweight single-buffer waterfall compositors for LOW (128x256) and MEDIUM (192x384)!
      this._wfBufLow = document.createElement('canvas');
      this._wfBufLow.width = 128;
      this._wfBufLow.height = 256;
      this._wfCtxLow = this._wfBufLow.getContext('2d');
      this._wfCtxLow.imageSmoothingEnabled = true;
      this._wfCtxLow.imageSmoothingQuality = 'low';

      this._wfBufMed = document.createElement('canvas');
      this._wfBufMed.width = 192;
      this._wfBufMed.height = 384;
      this._wfCtxMed = this._wfBufMed.getContext('2d');
      this._wfCtxMed.imageSmoothingEnabled = true;
      this._wfCtxMed.imageSmoothingQuality = 'medium';

      this._wfLastComposeTime = -99;
      this._wfLastIsLow = null;
      this._wfLastTier = -1;
      this._glowLeafQueue = [];
      this._wfVertMask = this._wfCtx.createLinearGradient(0, 0, 0, 512);
      this._wfVertMask.addColorStop(0.00, 'rgba(255,255,255,0)');
      this._wfVertMask.addColorStop(0.06, 'rgba(255,255,255,0.88)');
      this._wfVertMask.addColorStop(0.13, 'rgba(255,255,255,1)');
      this._wfVertMask.addColorStop(1.00, 'rgba(255,255,255,1)');
      // Smooth top-and-bottom vertical feather mask for Section 02 real cascading waterfall streams
      this._wfS2VertMask = this._wfCtx.createLinearGradient(0, 0, 0, 512);
      this._wfS2VertMask.addColorStop(0.00, 'rgba(255,255,255,0)');
      this._wfS2VertMask.addColorStop(0.08, 'rgba(255,255,255,0.92)');
      this._wfS2VertMask.addColorStop(0.16, 'rgba(255,255,255,1)');
      this._wfS2VertMask.addColorStop(0.82, 'rgba(255,255,255,1)');
      this._wfS2VertMask.addColorStop(0.94, 'rgba(255,255,255,0.45)');
      this._wfS2VertMask.addColorStop(1.00, 'rgba(255,255,255,0)');

      const makeS2Mask = (mctx, h) => {
        const g = mctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0.00, 'rgba(255,255,255,0)');
        g.addColorStop(0.08, 'rgba(255,255,255,0.92)');
        g.addColorStop(0.16, 'rgba(255,255,255,1)');
        g.addColorStop(0.82, 'rgba(255,255,255,1)');
        g.addColorStop(0.94, 'rgba(255,255,255,0.45)');
        g.addColorStop(1.00, 'rgba(255,255,255,0)');
        return g;
      };
      this._wfS2VertMaskLow = makeS2Mask(this._wfCtxLow, 256);
      this._wfS2VertMaskMed = makeS2Mask(this._wfCtxMed, 384);

      // Soft atmospheric depth mist strip placed BETWEEN Far Ruins & Midground Cliffs!
      const vm = document.createElement('canvas');
      vm.width = 4;
      vm.height = 128;
      const vmctx = vm.getContext('2d');
      const vmg = vmctx.createLinearGradient(0, 0, 0, 128);
      vmg.addColorStop(0.00, 'rgba(90, 160, 235, 0)');
      vmg.addColorStop(0.32, 'rgba(110, 180, 245, 0.22)');
      vmg.addColorStop(0.68, 'rgba(56, 130, 210, 0.28)');
      vmg.addColorStop(1.00, 'rgba(14, 34, 72, 0.14)');
      vmctx.fillStyle = vmg;
      vmctx.fillRect(0, 0, 4, 128);
      this.stampValleyMist = vm;

      // Dedicated mist & spray particles for the 2 real waterfalls
      this.s1RealMist = Array.from({ length: 24 }, (_, i) => {
        const wf = this.s1RealWaterfalls[i % this.s1RealWaterfalls.length];
        return {
          wf,
          offsetU: (Math.random() - 0.5) * wf.wFrac * 1.15,
          phase: Math.random() * Math.PI * 2,
          life: Math.random(),
          size: 22 + Math.random() * 24
        };
      });

      this.s1RealSpray = Array.from({ length: 28 }, (_, i) => {
        const wf = this.s1RealWaterfalls[i % this.s1RealWaterfalls.length];
        return {
          wf,
          offsetU: (Math.random() - 0.5) * wf.wFrac * 0.95,
          life: Math.random(),
          speed: 0.95 + Math.random() * 0.85,
          arcH: 14 + Math.random() * 24,
          driftX: (Math.random() - 0.5) * 28,
          size: 1.4 + Math.random() * 1.6
        };
      });

      this.waterfallMist = Array.from({ length: 24 }, (_, i) => {
        const wf = this.waterfalls[i % this.waterfalls.length];
        return {
          wf,
          offsetU: (Math.random() - 0.5) * wf.wFrac * 1.35,
          phase: Math.random() * Math.PI * 2,
          life: Math.random(),
          size: 18 + Math.random() * 22
        };
      });

      this.waterfallSpray = Array.from({ length: 26 }, (_, i) => {
        const wf = this.waterfalls[i % this.waterfalls.length];
        return {
          wf,
          offsetU: (Math.random() - 0.5) * wf.wFrac * 1.1,
          life: Math.random(),
          speed: 0.9 + Math.random() * 0.85,
          arcH: 10 + Math.random() * 18,
          driftX: (Math.random() - 0.5) * 24,
          size: 1.3 + Math.random() * 1.5
        };
      });

      // Live Bird Flocks gliding across the Giant Blue Moon & Cathedral spires
      this.birds = [];
      const flocks = [
        { baseX: 240, baseY: 92, count: 5, dir: 1, depth: 0.18, speed: 34 },
        { baseX: 880, baseY: 64, count: 4, dir: -1, depth: 0.28, speed: 42 },
        { baseX: 520, baseY: 138, count: 3, dir: 1, depth: 0.42, speed: 50 }
      ];
      for (const fl of flocks) {
        for (let i = 0; i < fl.count; i++) {
          this.birds.push({
            x: fl.baseX - fl.dir * i * 24 + (Math.random() - 0.5) * 14,
            y: fl.baseY + (i % 2 === 0 ? 1 : -1) * i * 7 + (Math.random() - 0.5) * 6,
            vx: fl.dir * (fl.speed + (Math.random() - 0.5) * 6),
            dir: fl.dir,
            depth: fl.depth,
            size: 3.4 + fl.depth * 6.2 + (Math.random() * 1.0),
            flapSpeed: 6.4 + Math.random() * 2.8,
            phase: i * 0.75 + Math.random(),
            bobAmp: 3.2 + Math.random() * 3.5
          });
        }
      }

      // Occasional small groups of bats crossing the night sky (MEDIUM+ only):
      // dark silhouettes with a faster, erratic flap than birds, and long
      // rests off-screen so they feel rare and mysterious, not constant clutter.
      this.batGroups = [
        { dir: 1, depth: 0.22, speed: 96, away: 6 + Math.random() * 6 },
        { dir: -1, depth: 0.34, speed: 112, away: 20 + Math.random() * 10 }
      ];
      this.bats = [];
      for (let g = 0; g < this.batGroups.length; g++) {
        const grp = this.batGroups[g];
        for (let i = 0; i < 3; i++) {
          this.bats.push({
            group: g,
            x: grp.dir > 0 ? -140 - i * 30 : 1560 + i * 30,
            y: 52 + g * 46 + (i % 2 === 0 ? 1 : -1) * i * 6 + Math.random() * 8,
            vx: grp.dir * (grp.speed + (Math.random() - 0.5) * 14),
            dir: grp.dir,
            depth: grp.depth,
            size: 2.6 + Math.random() * 1.2,
            flapSpeed: 11 + Math.random() * 4,
            phase: i * 1.3 + Math.random() * 2,
            dartPhase: Math.random() * Math.PI * 2
          });
        }
      }

      // Twinkling High-Altitude Stars (Section 02)
      this.stars = Array.from({ length: 28 }, () => ({
        u: Math.random(),
        v: 0.03 + Math.random() * 0.34,
        size: Math.random() < 0.3 ? 2.1 : 1.4,
        speed: 1.4 + Math.random() * 2.6,
        phase: Math.random() * Math.PI * 2
      }));

      // Live Cinematic Shooting Stars (Ulkapatha) streaking across the Moonlit Night Sky!
      this.shootingStar = {
        active: false,
        timer: 2.2 + Math.random() * 2.5,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.95
      };
      this.shootingStar2 = {
        active: false,
        timer: 5.5 + Math.random() * 3.5,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.85
      };

      // Occasional Distant Storm Cloud Lightning (Soft Blue Flash)
      this.lightning = {
        timer: 7.0 + Math.random() * 7.0,
        alpha: 0,
        xFrac: 0.65,
        yFrac: 0.24,
        flickerPhase: 0
      };

      // Wind-Drifting 3D-Fluttering Pink & Purple Leaves/Petals (Scales cleanly from MEDIUM -> EXTREMELY ULTRA!)
      // V38: 60 -> 78 leaves (+18) so every preset shows ~18 more
      // falling leaves in Section 1 (S1 bonus +12 -> +30 below).
      this.leaves = Array.from({ length: 78 }, (_, i) => {
        const isMidground = i % 3 === 0;
        return {
          x: Math.random() * 1500,
          y: Math.random() * 470,
          vx: -(20 + Math.random() * 34) * (isMidground ? 0.72 : 1.05),
          vy: (15 + Math.random() * 22) * (isMidground ? 0.78 : 1.05),
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 3.8,
          flutterPhase: Math.random() * Math.PI * 2,
          flutterSpeed: 2.6 + Math.random() * 3.4,
          scale: isMidground ? (0.52 + Math.random() * 0.34) : (0.76 + Math.random() * 0.56),
          depth: isMidground ? 0.85 : 1.15,
          swayPhase: Math.random() * Math.PI * 2,
          stampIdx: i % 6, // Balanced mix of Sakura Pink, Orchid Pink, Blush Pink, Lavender, Amethyst & Violet!
          glow: i % 5 === 0
        };
      });

      // V23: atlas-leaf flag and Section 2 tree-canopy leaf spawn
      // points. V25: the moon disc is GONE too (Jalitha wants the
      // original game's moon back) — no moon veil state any more.
      this._atlasLeavesReady = false;
      this._s2TreeSpawns = [];

      // V23: banks 0-1 are TEXTURED with the ChatGPT fog textures
      // (moon-blue + purple), drawn 'screen' in renderBackground —
      // the textures are opaque RGB, so source-over would paint a
      // solid slab. sliceY picks a different horizontal band per
      // bank so the two textured banks do not mirror. Banks 2-3
      // stay procedural (stampFog). Missing texture -> fallback.
      this.fogBanks = [
        { x: 120, y: 344, w: 320, h: 86, speed: 10, alpha: 0.15, tex: 's2_fog_moon', sliceY: 40, dir: 1 },
        { x: 560, y: 352, w: 350, h: 88, speed: 16, alpha: 0.13, extremeOnly: true, tex: 's2_fog_purple', sliceY: 260, dir: -1 },
        { x: 960, y: 348, w: 340, h: 84, speed: 14, alpha: 0.14, dir: 1 },
        { x: 1460, y: 344, w: 310, h: 86, speed: 12, alpha: 0.15, dir: -1 }
      ];

      this.fgDust = Array.from({ length: 18 }, (_, i) => ({
        x: Math.random() * 1500,
        y: Math.random() * 450,
        r: 1.4 + Math.random() * 1.9,
        speedX: -12 - Math.random() * 16,
        speedY: -5 - Math.random() * 9,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.22 + Math.random() * 0.34,
        extremeOnly: i >= 11
      }));

      // Ambient drifting magical moonlight fireflies (Ori-inspired subtle life!)
      this.fireflies = Array.from({ length: 14 }, (_, i) => ({
        x: Math.random() * 1400,
        y: 60 + Math.random() * 340,
        vx: (Math.random() - 0.5) * 18,
        vy: -4 - Math.random() * 8,
        phase: Math.random() * Math.PI * 2,
        pulseSpeed: 1.8 + Math.random() * 2.2,
        r: 7 + Math.random() * 6,
        warm: i % 4 === 0,
        highOnly: i >= 9
      }));

      // Atmospheric Diagonal Moonlight Night Drizzle (Active on HIGH / ULTRA / EXTREME when Env FX is ON!)
      this.rainDrops = Array.from({ length: 44 }, (_, i) => ({
        x: Math.random() * 1400,
        y: Math.random() * 480,
        len: 10 + Math.random() * 12,
        speedY: 360 + Math.random() * 180,
        speedX: -68 - Math.random() * 34,
        alpha: 0.11 + Math.random() * 0.14,
        depth: i % 3 === 0 ? 0.72 : 1.12
      }));

      // === COLOSSAL SPECTRAL BLUE ECHO TITAN (Distant Misty Background Story Event in Section 02!) ===
      this._titanCanvas = null;
      this._titanCtx = null;
      this._titanDissolveCanvas = null;
      this._titanDissolveCtx = null;
      this._titanFrameCache = {};
      this._titanLastKey = '';
      this._titanLastFrame = -1;
      this._titanLastSad = -1;
      this._titanSubtitleMist = this._createTitanSubtitleBackdrop(540, 62);
      this.resetTitan();
    }

    _createTitanSubtitleBackdrop(w, h) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const gctx = c.getContext('2d');
      const grad = gctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'rgba(2, 6, 18, 0)');
      grad.addColorStop(0.18, 'rgba(3, 10, 28, 0.78)');
      grad.addColorStop(0.82, 'rgba(3, 10, 28, 0.78)');
      grad.addColorStop(1, 'rgba(2, 6, 18, 0)');
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, w, h);
      return c;
    }

    resetTitan() {
      // V4/V5: the Titan cutscene plays once per Section 02 VISIT. If it
      // was already watched (completed or skipped), it stays dissolved
      // across death, respawn, reload and statue-Continue — but a fresh
      // entry from Section 01 OR an in-game Restart clears the flag
      // (see clearTitanSeen, called from main.js) so the Titan returns.
      this._titanSeen = this._loadTitanSeen();
      this.titan = {
        state: this._titanSeen ? 'gone' : 'pounding', // pounding | noticing | speaking | farewell | dissolving | gone
        stateTimer: 0,
        animFrame: 0,
        slamPause: 0,
        slamImpactDone: false,
        facing: -1, // -1 = native left, +1 = flipped right
        walkOffsetX: 0,
        depthScale: 1.0,
        alpha: 0,
        baseAlpha: 0.88,
        droop: 0,
        coreFlare: 0,
        lineIdx: -1,
        lineTimer: 0,
        subtitleText: '',
        subtitleAlpha: 0,
        farewellTimer: 0,
        dissolveProg: 0,
        dissolveDur: 2.75,
        smokeSpawnAcc: 0,
        cinematicActive: false,
        cinematicElapsed: 0,
        letterboxH: 0,
        rings: [],
        smokePuffs: [],
        tears: [],
        lastScreenX: 500
      };
      this._clearTitanFrameCache();
      this._titanLastKey = '';
      this._titanLastFrame = -1;
      this._titanLastSad = -1;
    }

    // Titan cutscene persistence (Section 02, save key echo_last_signal_save_v12):
    // seen = the cutscene completed its dissolve, or the player skipped it.
    // Old saves merge titanCutsceneSeen as false, so it plays once more,
    // then once per visit. Cleared on a fresh Section 02 entry from
    // Section 01 AND on in-game Restart (clearTitanSeen, V4/V5) — never
    // on death / respawn / statue-Continue / Jump-to-S2.
    _loadTitanSeen() {
      try {
        const s = (typeof ECHO !== 'undefined' && ECHO.SaveSystem) ? ECHO.SaveSystem.load() : null;
        return !!(s && s.storyFlags && s.storyFlags.titanCutsceneSeen);
      } catch (_) { return false; }
    }

    _markTitanCutsceneSeen() {
      if (this._titanSeen) return;
      this._titanSeen = true;
      try {
        if (typeof ECHO !== 'undefined' && ECHO.SaveSystem) {
          ECHO.SaveSystem.save({ storyFlags: { titanCutsceneSeen: true } });
        }
      } catch (_) { /* a save failure must never break the cutscene */ }
    }

    // V4/V5: let the Titan cinematic play again on a FRESH entry into
    // Section 02 from Section 01, and on an in-game RESTART inside
    // Section 02. The save flag still records that the player has seen
    // it, so death, respawn, reload and statue-Continue inside
    // Section 02 do NOT replay it. Called from enterSection02WithLoading()
    // (fresh entry) and restartCurrentSection() (Restart) in main.js.
    clearTitanSeen() {
      this._titanSeen = false;
      try {
        if (typeof ECHO !== 'undefined' && ECHO.SaveSystem) {
          ECHO.SaveSystem.save({ storyFlags: { titanCutsceneSeen: false } });
        }
      } catch (_) { /* a save failure must never break the cutscene */ }
    }


    _clearTitanFrameCache() {
      if (!this._titanFrameCache) return;
      for (const k in this._titanFrameCache) {
        const c = this._titanFrameCache[k];
        if (c) {
          c.width = 0;
          c.height = 0;
        }
      }
      this._titanFrameCache = {};
    }

    isTitanCinematicActive() {
      return this.activeSection === 2 && !!(this.titan && this.titan.cinematicActive);
    }

    getTitanCinematicInfo() {
      if (!this.isTitanCinematicActive()) return null;
      const t = this.titan;
      return {
        active: true,
        state: t.state,
        elapsed: t.cinematicElapsed,
        letterboxH: t.letterboxH,
        titanScreenX: t.lastScreenX,
        zoom: t.state === 'dissolving' ? (1.06 - Math.min(1, t.dissolveProg) * 0.06) : 1.06
      };
    }

    // V35: Titan state for the music duck (main.js) — the pounds fire
    // during 'pounding', BEFORE the cinematic starts, so the duck must
    // follow the raw state + visibility, not getTitanCinematicInfo().
    getTitanState() {
      if (!this.titan) return { state: 'gone', alpha: 0 };
      return { state: this.titan.state, alpha: this.titan.alpha || 0 };
    }

    // V35: Titan's last on-screen X (main.js duck guard) — alpha stays
    // ~0.92 once Nero has passed x1560 even if he runs far away, so the
    // duck also requires the Titan to actually be on-screen; otherwise
    // the music would stay ducked for the rest of Section 2 if the
    // cutscene triggers were ever bypassed.
    getTitanScreenX() {
      if (!this.titan) return -9999;
      return (this.titan.lastScreenX !== undefined) ? this.titan.lastScreenX : -9999;
    }

    skipTitanCinematic() {
      if (!this.titan || !this.titan.cinematicActive) return;
      const t = this.titan;
      // Immediately release controls & dissolve the Titan cleanly in a quick spectral smoke burst!
      t.cinematicActive = false;
      t.letterboxH = 0;
      t.subtitleText = '';
      t.subtitleAlpha = 0;
      t.farewellTimer = 0;
      if (t.state !== 'gone') {
        t.state = 'dissolving';
        t.dissolveProg = Math.max(t.dissolveProg, 0.35);
        t.dissolveDur = 1.1;
        // V30: skipped cutscene still dissolves — play the dissolve sound too.
        if (this.onTitanDissolve) this.onTitanDissolve();
        this._spawnTitanSmokeBurst(t.lastScreenX, this.viewHeight + 22, 20);
      }
      // Skipping counts as having watched it for THIS visit: it does
      // not replay until a Restart or a fresh Section 02 entry (V5).
      this._markTitanCutsceneSeen();
    }

    abortTitanCinematic() {
      if (!this.titan) return;
      const t = this.titan;
      if (!t.cinematicActive && t.state === 'pounding') return;
      // Already watched in this visit: never resurrect the Titan —
      // keep it dissolved so the cutscene does not replay after death
      // (a Restart or fresh Section 02 entry clears the flag instead).
      if (this._titanSeen) {
        t.cinematicActive = false;
        t.cinematicElapsed = 0;
        t.letterboxH = 0;
        t.subtitleAlpha = 0;
        t.subtitleText = '';
        t.farewellTimer = 0;
        t.state = 'gone';
        t.alpha = 0;
        t.dissolveProg = 1;
        return;
      }
      // Player died or fell during the Titan cutscene -> abort cleanly & reset so it replays properly next visit!
      t.cinematicActive = false;
      t.cinematicElapsed = 0;
      t.letterboxH = 0;
      t.subtitleAlpha = 0;
      t.subtitleText = '';
      t.farewellTimer = 0;
      t.lineIdx = 0;
      t.lineTimer = 0;
      t.dissolveProg = 0;
      t.state = 'pounding';
      t.stateTimer = 0;
      t.slamPause = 0.85;
      t.slamImpactDone = false;
    }

    _spawnTitanSmokeBurst(sx, bottomY, count = 14) {
      const t = this.titan;
      if (!t) return;
      for (let i = 0; i < count; i++) {
        const yOff = 35 + Math.random() * 235;
        const xOff = (Math.random() - 0.5) * 145;
        t.smokePuffs.push({
          x: sx + xOff,
          y: bottomY - yOff,
          vx: -14 + (Math.random() - 0.5) * 48,
          vy: -(34 + Math.random() * 68),
          r: 26 + Math.random() * 44,
          grow: 24 + Math.random() * 34,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 1.1,
          wobble: Math.random() * Math.PI * 2,
          life: 1.35 + Math.random() * 1.15,
          maxLife: 2.5,
          bright: i % 3 === 0
        });
      }
      for (let i = 0; i < Math.ceil(count * 0.7); i++) {
        t.tears.push({
          x: sx + (Math.random() - 0.5) * 120,
          y: bottomY - (50 + Math.random() * 210),
          vx: -10 + (Math.random() - 0.5) * 44,
          vy: -(45 + Math.random() * 80),
          size: 1.6 + Math.random() * 2.1,
          life: 1.1 + Math.random() * 1.0,
          maxLife: 2.1
        });
      }
    }

    setSection(num) {
      if (this.activeSection !== num) {
        this.activeSection = num;
        for (const k in this.cache) { const e = this.cache[k]; if (e && e.canvas && e.canvas !== e.src) { e.canvas.width = 0; e.canvas.height = 0; } if (e && e.pillarCanvas) { e.pillarCanvas.width = 0; e.pillarCanvas.height = 0; } }
        this.cache = {};
        this._wfLastComposeTime = -99;
        this._clearTitanFrameCache();
        this._camYInit = false;
        if (num === 2) this.resetTitan();
      }
    }

    resize(viewWidth, viewHeight, dpr, ctx) {
      // Resize storms (mobile toolbar show/hide, keyboard) used to wipe the
      // entire bake cache on every event, forcing a synchronous multi-
      // megapixel re-bake on the next frames. If nothing actually changed,
      // keep the cache.
      if (this._lastResizeW === viewWidth && this._lastResizeH === viewHeight && this._lastResizeDpr === dpr && this.cache && Object.keys(this.cache).length > 0) {
        return;
      }
      this._lastResizeW = viewWidth;
      this._lastResizeH = viewHeight;
      this._lastResizeDpr = dpr;
      this.viewWidth = viewWidth;
      this.viewHeight = viewHeight;
      this.dpr = dpr;
      for (const k in this.cache) {
        const e = this.cache[k];
        if (e && e.canvas && e.canvas !== e.src) {
          e.canvas.width = 0;
          e.canvas.height = 0;
        }
        if (e && e.pillarCanvas) {
          e.pillarCanvas.width = 0;
          e.pillarCanvas.height = 0;
        }
      }
      this.cache = {};
      this._wfLastComposeTime = -99;

      this.cachedSkyGrad = ctx.createLinearGradient(0, 0, 0, viewHeight);
      this.cachedSkyGrad.addColorStop(0, '#040817');
      this.cachedSkyGrad.addColorStop(0.45, '#0b1736');
      this.cachedSkyGrad.addColorStop(1, '#152e58');

      this.cachedDepthVeil = ctx.createLinearGradient(0, 0, 0, viewHeight);
      this.cachedDepthVeil.addColorStop(0, 'rgba(6, 14, 34, 0.02)');
      this.cachedDepthVeil.addColorStop(0.62, 'rgba(8, 18, 44, 0.11)');
      this.cachedDepthVeil.addColorStop(1, 'rgba(5, 11, 28, 0.26)');
    }

    // Crisp 1:1 DPR Offscreen Bake -> Keeps Sharp 4K Detail at 60 FPS!
    _bakeLayer(key, img, targetW, targetH, opaque, bakeDepthVeil = false, maxDimOverride = MAX_BAKE_DIM, bakeTexture = false) {
      // V26 (black-image audit #2): never bake from an image that has
      // not finished loading. An opaque bake ({alpha:false}) starts as
      // opaque BLACK, so a first-frame bake of an unready image would
      // cache a black rectangle and draw it forever. assets.get() only
      // returns loaded images, so this is a belt-and-braces guard: return
      // a shared 1x1 transparent canvas (a no-op draw) WITHOUT caching
      // it, so the next frame retries the real bake. Canvas stamps and
      // the headless test stubs have no .complete, so they pass through.
      if (img && (img.complete === false || (img.tagName === 'IMG' && img.naturalWidth === 0))) {
        if (!this._blankBake) {
          const bc = document.createElement('canvas');
          bc.width = 1; bc.height = 1;
          this._blankBake = { src: null, canvas: bc, drawW: 1, drawH: 1, maxDim: limitDim };
        }
        return this._blankBake;
      }
      const limitDim = maxDimOverride || MAX_BAKE_DIM;
      const entry = this.cache[key];
      if (
        entry &&
        entry.src === img &&
        entry.drawW === targetW &&
        entry.drawH === targetH &&
        entry.maxDim === limitDim
      ) {
        return entry;
      }
      let bakeW = Math.max(1, Math.ceil(targetW * this.dpr));
      let bakeH = Math.max(1, Math.ceil(targetH * this.dpr));
      if (bakeW > limitDim || bakeH > limitDim) {
        const ratio = Math.min(limitDim / bakeW, limitDim / bakeH);
        bakeW = Math.floor(bakeW * ratio);
        bakeH = Math.floor(bakeH * ratio);
      }

      // On 2K/4K resolutions, draw full native raw PNG directly when bake size >= source size (ZERO upscaling blur & ZERO wasted RAM!)
      if (!bakeDepthVeil && img.width && img.height && bakeW >= img.width * 0.96 && bakeH >= img.height * 0.96) {
        const directRes = { src: img, canvas: img, drawW: targetW, drawH: targetH, maxDim: limitDim };
        this.cache[key] = directRes;
        return directRes;
      }

      const c = document.createElement('canvas');
      c.width = bakeW;
      c.height = bakeH;
      const bctx = c.getContext('2d', { alpha: !opaque });
      bctx.imageSmoothingEnabled = true;
      bctx.imageSmoothingQuality = 'high';
      bctx.drawImage(img, 0, 0, bakeW, bakeH);

      // V18: faint painterly grain baked into the layer ONCE (0 per-frame
      // cost). 'overlay' at 0.05 — light dots lift, dark dots deepen. Only
      // on the canvas bake path; the direct path (raw PNG at native res)
      // draws the art as-is, so no texture there.
      if (bakeTexture && this._bakeNoiseTile) {
        bctx.save();
        bctx.globalCompositeOperation = 'overlay';
        bctx.globalAlpha = 0.05;
        const nt = this._bakeNoiseTile;
        for (let tx = 0; tx < bakeW; tx += 128) {
          for (let ty = 0; ty < bakeH; ty += 128) {
            bctx.drawImage(nt, tx, ty);
          }
        }
        bctx.restore();
      }

      // Bake subtle lower-edge depth contrast ONCE into the cached sky instead of overdrawing every frame!
      if (bakeDepthVeil) {
        const veil = bctx.createLinearGradient(0, 0, 0, bakeH);
        veil.addColorStop(0, 'rgba(5, 11, 28, 0)');
        veil.addColorStop(0.65, 'rgba(6, 14, 36, 0.09)');
        veil.addColorStop(1, 'rgba(4, 9, 24, 0.26)');
        bctx.fillStyle = veil;
        bctx.fillRect(0, 0, bakeW, bakeH);
      }

      const res = { src: img, canvas: c, drawW: targetW, drawH: targetH, maxDim: limitDim };
      this.cache[key] = res;
      return res;
    }

    // Pre-bakes a rich double-solidified cloud layer ONCE (eliminates pale smoke washout over the bright Moon at 0 extra FPS cost!)
    _bakeRichCloud(key, img, targetW, targetH, secondPassAlpha, flipX, maxDimOverride = MAX_BAKE_DIM) {
      const limitDim = maxDimOverride || MAX_BAKE_DIM;
      const entry = this.cache[key];
      if (
        entry &&
        entry.src === img &&
        entry.drawW === targetW &&
        entry.drawH === targetH &&
        entry.maxDim === limitDim
      ) {
        return entry;
      }
      let bakeW = Math.max(1, Math.ceil(targetW * this.dpr));
      let bakeH = Math.max(1, Math.ceil(targetH * this.dpr));
      if (bakeW > limitDim || bakeH > limitDim) {
        const ratio = Math.min(limitDim / bakeW, limitDim / bakeH);
        bakeW = Math.floor(bakeW * ratio);
        bakeH = Math.floor(bakeH * ratio);
      }

      if (img.width && img.height && (bakeW > img.width || bakeH > img.height)) {
        const srcRatio = Math.min(img.width / bakeW, img.height / bakeH);
        bakeW = Math.max(1, Math.floor(bakeW * srcRatio));
        bakeH = Math.max(1, Math.floor(bakeH * srcRatio));
      }

      // Build a 100% SEAMLESS horizontally-wrapped & bottom-feathered cloud strip ONCE (ZERO vertical cut line in mid-sky!)
      const featherW = Math.max(12, Math.round(bakeW * 0.16));
      const tmpW = bakeW + featherW;
      const tmp = document.createElement('canvas');
      tmp.width = tmpW;
      tmp.height = bakeH;
      const tctx = tmp.getContext('2d', { alpha: true });
      tctx.imageSmoothingEnabled = true;
      tctx.imageSmoothingQuality = 'high';
      if (flipX) {
        tctx.save();
        tctx.translate(tmpW, 0);
        tctx.scale(-1, 1);
      }
      tctx.globalAlpha = 1;
      tctx.drawImage(img, 0, 0, tmpW, bakeH);
      if (secondPassAlpha > 0) {
        tctx.globalAlpha = secondPassAlpha;
        tctx.drawImage(img, 0, 0, tmpW, bakeH);
      }
      if (flipX) {
        tctx.restore();
      }

      // Soft horizontal cross-fade mask on left & right 16% edges so wrapped seam is mathematically invisible!
      tctx.globalCompositeOperation = 'destination-in';
      tctx.globalAlpha = 1;
      const hFrac = featherW / tmpW;
      const hMask = tctx.createLinearGradient(0, 0, tmpW, 0);
      hMask.addColorStop(0.0, 'rgba(255,255,255,0)');
      hMask.addColorStop(hFrac * 0.5, 'rgba(255,255,255,0.52)');
      hMask.addColorStop(hFrac, 'rgba(255,255,255,1)');
      hMask.addColorStop(1.0 - hFrac, 'rgba(255,255,255,1)');
      hMask.addColorStop(1.0 - hFrac * 0.5, 'rgba(255,255,255,0.52)');
      hMask.addColorStop(1.0, 'rgba(255,255,255,0)');
      tctx.fillStyle = hMask;
      tctx.fillRect(0, 0, tmpW, bakeH);

      // Soft top AND bottom fades so the cloud band dissolves into the sky
      // on both edges instead of reading as a cut-out strip.
      const vMask = tctx.createLinearGradient(0, 0, 0, bakeH);
      vMask.addColorStop(0.0, 'rgba(255,255,255,0)');
      vMask.addColorStop(0.16, 'rgba(255,255,255,1)');
      vMask.addColorStop(0.84, 'rgba(255,255,255,1)');
      vMask.addColorStop(1.0, 'rgba(255,255,255,0)');
      tctx.fillStyle = vMask;
      tctx.fillRect(0, 0, tmpW, bakeH);

      // Wrap right feathered tail seamlessly onto left feathered edge inside exact `bakeW x bakeH` tile!
      const c = document.createElement('canvas');
      c.width = bakeW;
      c.height = bakeH;
      const bctx = c.getContext('2d', { alpha: true });
      bctx.imageSmoothingEnabled = true;
      bctx.imageSmoothingQuality = 'high';
      bctx.drawImage(tmp, 0, 0);
      bctx.drawImage(tmp, -bakeW, 0);
      tmp.width = 0;
      tmp.height = 0;

      const res = { src: img, canvas: c, drawW: targetW, drawH: targetH, maxDim: limitDim };
      this.cache[key] = res;
      return res;
    }

    update(dt, camera, player) {
      if (!this._camYInit) {
        this.smoothCamY = camera.y;
        this._camYInit = true;
      } else {
        this.smoothCamY += (camera.y - this.smoothCamY) * (1 - Math.exp(-2.2 * dt));
      }

      if (this.activeSection === 1) {
        for (let i = 0; i < this.waterfallMist.length; i++) {
          const puff = this.waterfallMist[i];
          puff.life += dt * 0.48;
          if (puff.life >= 1) {
            puff.life = 0;
            puff.offsetU = (Math.random() - 0.5) * puff.wf.wFrac * 1.35;
          }
        }
        for (let i = 0; i < this.waterfallSpray.length; i++) {
          const sp = this.waterfallSpray[i];
          sp.life += dt * sp.speed;
          if (sp.life >= 1) {
            sp.life = 0;
            sp.offsetU = (Math.random() - 0.5) * sp.wf.wFrac * 1.1;
          }
        }
        for (let i = 0; i < this.s1RealMist.length; i++) {
          const mp = this.s1RealMist[i];
          mp.life += dt * 0.44;
          if (mp.life >= 1) {
            mp.life = 0;
            mp.offsetU = (Math.random() - 0.5) * mp.wf.wFrac * 1.15;
          }
        }
        for (let i = 0; i < this.s1RealSpray.length; i++) {
          const sp = this.s1RealSpray[i];
          sp.life += dt * sp.speed;
          if (sp.life >= 1) {
            sp.life = 0;
            sp.offsetU = (Math.random() - 0.5) * sp.wf.wFrac * 0.95;
          }
        }
        // Subtle shooting star across Section 01 midnight sky too!
        const st1 = this.shootingStar;
        if (!st1.active) {
          st1.timer -= dt;
          if (st1.timer <= 0) {
            st1.active = true;
            st1.life = 0;
            st1.maxLife = 0.65 + Math.random() * 0.35;
            st1.x = this.viewWidth * (0.45 + Math.random() * 0.48);
            st1.y = 16 + Math.random() * 58;
            st1.vx = -370 - Math.random() * 180;
            st1.vy = 105 + Math.random() * 65;
          }
        } else {
          st1.life += dt;
          st1.x += st1.vx * dt;
          st1.y += st1.vy * dt;
          if (st1.life >= st1.maxLife) {
            st1.active = false;
            st1.timer = 8.5 + Math.random() * 9.0;
          }
        }
      } else {
        // Multi-Tier Section 02 Waterfall Mist & Spray update
        if (this.s2WaterfallMist) {
          for (let i = 0; i < this.s2WaterfallMist.length; i++) {
            const puff = this.s2WaterfallMist[i];
            puff.life += dt * 0.46;
            if (puff.life >= 1) {
              puff.life = 0;
              puff.offsetU = (Math.random() - 0.5) * puff.wf.wFrac * 1.25;
            }
          }
        }
        if (this.s2WaterfallSpray) {
          for (let i = 0; i < this.s2WaterfallSpray.length; i++) {
            const sp = this.s2WaterfallSpray[i];
            sp.life += dt * sp.speed;
            if (sp.life >= 1) {
              sp.life = 0;
              sp.offsetU = (Math.random() - 0.5) * sp.wf.wFrac * 1.05;
            }
          }
        }

        // Dual Cinematic Shooting Stars (Ulkapatha) update!
        const meteors = [this.shootingStar, this.shootingStar2];
        for (let mi = 0; mi < meteors.length; mi++) {
          const st = meteors[mi];
          if (!st) continue;
          if (!st.active) {
            st.timer -= dt;
            if (st.timer <= 0) {
              st.active = true;
              st.life = 0;
              st.maxLife = 0.72 + Math.random() * 0.38;
              st.x = this.viewWidth * (0.42 + Math.random() * 0.52);
              st.y = 12 + Math.random() * 78;
              st.vx = -360 - Math.random() * 190;
              st.vy = 105 + Math.random() * 75;
            }
          } else {
            st.life += dt;
            st.x += st.vx * dt;
            st.y += st.vy * dt;
            if (st.life >= st.maxLife) {
              st.active = false;
              // Shooting stars stay occasional: the second meteor rests
              // much longer between appearances than the first.
              st.timer = (mi === 0 ? 4.5 : 9.0) + Math.random() * (mi === 0 ? 5.0 : 7.0);
            }
          }
        }

        // Distant Storm Cloud Lightning update
        const lt = this.lightning;
        if (lt.alpha > 0.005) {
          lt.flickerPhase += dt * 28;
          lt.alpha = Math.max(0, lt.alpha - dt * 1.85);
        } else {
          lt.alpha = 0;
          lt.timer -= dt;
          if (lt.timer <= 0) {
            lt.alpha = 0.85;
            lt.xFrac = 0.52 + Math.random() * 0.36;
            lt.yFrac = 0.16 + Math.random() * 0.22;
            lt.flickerPhase = 0;
            lt.timer = 9.0 + Math.random() * 10.0;
          }
        }

        // Update Colossal Spectral Blue Echo Titan background story sequence!
        this._updateEchoTitan(dt, camera, player);
      }

      // Wind-Blown 3D-Fluttering Pink & Purple Leaves/Petals (Active across BOTH Section 01 & Section 02!)
      // One slow wind-gust sine per frame, shared by every leaf (not per leaf).
      this._windPhase = (this._windPhase || 0) + dt * 0.35;
      // V18: two-frequency gust — the shared wind breathes irregularly now
      const windGust = Math.sin(this._windPhase) * 9 + Math.sin(this._windPhase * 0.37 + 1.3) * 4;
      for (let i = 0; i < this.leaves.length; i++) {
        const lf = this.leaves[i];
        lf.x += (lf.vx + windGust + Math.sin(lf.swayPhase) * 18) * dt;
        lf.y += (lf.vy + Math.cos(lf.flutterPhase) * 4.5) * dt;
        lf.rot += lf.vrot * dt;
        lf.swayPhase += dt * 2.2;
        lf.flutterPhase += dt * lf.flutterSpeed;
        if (lf.y > this.viewHeight + 26) {
          // V23: leaves fall FROM tree canopies — respawn at a
          // visible distant tree's canopy top when one is on screen
          // (70%), else from random sky as before. lf.x is in the
          // leaf parallax space, so the tree screen x is shifted
          // back by camera.x * depth (render subtracts 50 again).
          const spawns = (this.activeSection === 2) ? this._s2TreeSpawns : null;
          if (spawns && spawns.length && Math.random() < 0.7) {
            const t = spawns[(Math.random() * spawns.length) | 0];
            lf.x = t.x + 50 + camera.x * lf.depth;
            lf.y = t.y + Math.random() * 8;
          } else {
            lf.y = -20;
            lf.x = Math.random() * 1500;
          }
          // Re-roll the fall on every respawn so speeds, spin and size
          // keep varying over time instead of staying fixed for the leaf's life.
          const mid = lf.depth < 1;
          lf.vy = (15 + Math.random() * 22) * (mid ? 0.78 : 1.05);
          lf.vx = -(20 + Math.random() * 34) * (mid ? 0.72 : 1.05);
          lf.vrot = (Math.random() - 0.5) * 3.8;
          lf.scale = (mid ? 0.52 : 0.76) + Math.random() * (mid ? 0.34 : 0.56);
        }
        if (lf.x < -70) lf.x += 1500;
      }

      // Bird Flocks update
      const wrapW = this.viewWidth + 280;
      for (let i = 0; i < this.birds.length; i++) {
        const b = this.birds[i];
        b.x += b.vx * dt;
        const sx = b.x - camera.x * b.depth;
        if (b.dir > 0 && sx > this.viewWidth + 140) {
          b.x = camera.x * b.depth - 120;
          b.y = 32 + Math.random() * 135;
        } else if (b.dir < 0 && sx < -140) {
          b.x = camera.x * b.depth + wrapW - 120;
          b.y = 32 + Math.random() * 135;
        }
      }

      // Occasional bat groups: dart across the sky, then rest off-screen
      // for a long while (14–32s) so they feel rare, not constant clutter.
      for (let g = 0; g < this.batGroups.length; g++) {
        const grp = this.batGroups[g];
        if (grp.away > 0) {
          grp.away -= dt;
          if (grp.away <= 0) {
            for (let i = 0; i < this.bats.length; i++) {
              const b = this.bats[i];
              if (b.group !== g) continue;
              b.x = grp.dir > 0 ? -120 - (i % 3) * 30 : this.viewWidth + 120 + (i % 3) * 30;
              b.y = 48 + g * 46 + Math.random() * 40;
            }
          }
          continue;
        }
        let allOut = true;
        for (let i = 0; i < this.bats.length; i++) {
          const b = this.bats[i];
          if (b.group !== g) continue;
          b.x += b.vx * dt;
          b.dartPhase += dt * 5.0;
          const sx = b.x - camera.x * b.depth;
          if (sx > -160 && sx < this.viewWidth + 160) allOut = false;
        }
        if (allOut) grp.away = 14 + Math.random() * 18;
      }

      // V18: fog banks ride the same gust envelope (drift breathes 0.6-1.0x)
      // V28: banks drift MIST_BANK_DRIFT x faster (was 6-16 px/s, now
      // 15-40 px/s) so the mist is seen FLOWING, not sitting still.
      // V29: banks ALSO drift in alternating directions (dir +1 left,
      // -1 right) at MIST_BANK_DRIFT 3.5 (21-56 px/s), so mist visibly
      // flows BOTH ways across the screen.
      const fogGust = 0.8 + Math.sin(this._windPhase * 0.9 + 0.7) * 0.2;
      for (let i = 0; i < this.fogBanks.length; i++) {
        const f = this.fogBanks[i];
        f.x -= f.speed * fogGust * MIST_BANK_DRIFT * (f.dir || 1) * dt;
        if (f.x < -f.w) f.x += 1850;
        else if (f.x > 1850) f.x -= 1850;
      }

      for (let i = 0; i < this.fgDust.length; i++) {
        const d = this.fgDust[i];
        d.x += d.speedX * dt;
        d.y += d.speedY * dt;
        if (d.y < -10) d.y = this.viewHeight + 10;
        if (d.x < -40) d.x += 1500;
      }

      for (let i = 0; i < this.fireflies.length; i++) {
        const ff = this.fireflies[i];
        ff.phase += dt * ff.pulseSpeed;
        ff.x += (ff.vx + Math.sin(ff.phase * 0.7) * 12) * dt;
        ff.y += (ff.vy + Math.cos(ff.phase * 0.9) * 8) * dt;
        if (ff.y < 16) ff.y = this.viewHeight - 24;
        if (ff.y > this.viewHeight + 16) ff.y = 40;
        if (ff.x < -40) ff.x += 1400;
        if (ff.x > 1440) ff.x -= 1400;
      }

      if (this.rainDrops) {
        for (let i = 0; i < this.rainDrops.length; i++) {
          const rd = this.rainDrops[i];
          rd.x += rd.speedX * dt;
          rd.y += rd.speedY * dt;
          if (rd.y > this.viewHeight + 24) {
            rd.y = -20 - Math.random() * 40;
            rd.x = Math.random() * 1400;
          }
          if (rd.x < -60) rd.x += 1400;
        }
      }
    }

    // V28: bake the dark moon-fog texture into a REAL mist sprite —
    // soft white-blue clouds, transparent sky. s2_fog_moon.png is RGB
    // (opaque, mean luminance only 35.6/255), so 'screen'-blending it
    // over the bright sky added almost nothing (that is why v27's veil
    // was nearly invisible). Here its brightness becomes its alpha:
    // bright cloud -> opaque mist, dark sky -> transparent. Baked ONCE
    // (512x288, ~10ms) and cached; 0 per-frame cost after that. If the
    // image is not decoded yet, returns null and retries next frame —
    // a half-baked blank sprite is never cached (same rule as v26).
    // V33: feather the baked mist sprite's edges — the bake fills the
    // whole 512x288 frame, so the sprite's rectangular border used to
    // show as a hard "pasted PNG" edge (Jalitha's screenshot 2: the
    // mist band had a visible box edge). The falloff fades alpha to 0
    // at all four borders (linear ramp over the outer 10% horizontally,
    // 14% vertically), so no box edge can ever show — on veils or on
    // ground banks. Runs once, at bake time; zero per-frame cost.
    _featherMistAlpha(px, w, h) {
      const fx = Math.max(1, Math.round(w * 0.10));
      const fy = Math.max(1, Math.round(h * 0.14));
      for (let y = 0; y < h; y++) {
        const wy = y < fy ? (y + 1) / (fy + 1) : (y >= h - fy ? (h - y) / (fy + 1) : 1);
        const row = y * w * 4;
        for (let x = 0; x < w; x++) {
          const wx = x < fx ? (x + 1) / (fx + 1) : (x >= w - fx ? (w - x) / (fx + 1) : 1);
          const m = wx * wy;
          if (m < 1) { const i = row + x * 4 + 3; px[i] = Math.round(px[i] * m); }
        }
      }
    }

    // V33: keep the Titan OUT of the mist — Jalitha: "Titanwa midumen
    // wahanna epa". The veils are full-screen and drawn AFTER the
    // Titan, so without this he gets washed out by the veil. The veil
    // is punched with a soft hole at the Titan's screen position (on a
    // small 512x288 scratch canvas — the sprite's own size, so the
    // extra cost is tiny), feathered so no hard circle shows. Only
    // when the Titan is actually visible (alpha > 0.05).
    _titanHoleRect() {
      const t = this.titan;
      if (!t || t.state === 'gone' || !(t.alpha > 0.05)) return null;
      const sx = t.lastScreenX;
      if (sx === undefined || sx === null || sx < -260 || sx > this.viewWidth + 260) return null;
      const scale = 1.16 * (t.depthScale || 1);
      const bottomY = this.viewHeight + 22 + (t.droop || 0) * 14;
      return { cx: sx, cy: bottomY - 140 * scale, rx: 205 * scale, ry: 195 * scale };
    }
    _drawVeilWithTitanHole(ctx, sprite, vx, vy, vw, vh, alpha) {
      const hole = this._titanHoleRect();
      if (!hole) { ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(sprite, vx, vy, vw, vh); ctx.restore(); return; }
      if (!this._mistScratch) {
        this._mistScratch = document.createElement('canvas');
        this._mistScratch.width = 512;
        this._mistScratch.height = 288;
        this._mistScratchCtx = this._mistScratch.getContext('2d');
      }
      const s = this._mistScratchCtx;
      s.globalCompositeOperation = 'source-over';
      s.globalAlpha = 1;
      s.clearRect(0, 0, 512, 288);
      s.drawImage(sprite, 0, 0);
      // Titan centre/radius in sprite space (the veil rect maps the
      // 512x288 sprite onto (vx,vy,vw,vh) on screen).
      const hx = (hole.cx - vx) / vw * 512;
      const hy = (hole.cy - vy) / vh * 288;
      const hrx = hole.rx / vw * 512;
      const hry = hole.ry / vh * 288;
      s.save();
      s.globalCompositeOperation = 'destination-out';
      s.translate(hx, hy);
      s.scale(Math.max(1, hrx), Math.max(1, hry));
      const g = s.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.62, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      s.fillStyle = g;
      s.fillRect(-1.2, -1.2, 2.4, 2.4);
      s.restore();
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(this._mistScratch, vx, vy, vw, vh);
      ctx.restore();
    }

    _buildMistVeil() {
      if (this._mistVeil) return this._mistVeil;
      const img = this.assets.get('s2_fog_moon');
      // V32 ROOT-CAUSE FIX: assets.get() returns a CANVAS for trimmed
      // assets (s2_fog_moon has trim:true in the manifest — the loader
      // crops it via _trimSingle/_cropTight), and a canvas has NO
      // .complete / .naturalWidth. The old guard rejected it, so the
      // bake ALWAYS returned null and the veils NEVER drew — on any
      // device, in any capture. That is why v27/v28/v29/v31 all
      // "failed her eyes": the only mist ever visible was the thin
      // 'screen' ground banks + painted background haze. Accept
      // canvases (drawImage/getImageData work the same on both).
      if (!img) return null;
      const iw = img.naturalWidth || img.width || 0;
      const ih = img.naturalHeight || img.height || 0;
      if (!iw || !ih) return null;
      if (img.tagName === 'IMG' && !img.complete) return null;
      const w = 512;
      const h = 288;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0, w, h);
      let d = null;
      try { d = x.getImageData(0, 0, w, h); } catch (_) { return null; }
      if (!d) return null;
      const px = d.data;
      for (let i = 0; i < px.length; i += 4) {
        const lum = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) / 255;
        // Clouds (bright) -> mist; dark sky -> transparent. Threshold
        // 0.02 keeps the faintest wisps, x6.0 (V31 pass 2: was 4.2)
        // brings the mid-grey most of the texture up so the whole veil
        // reads as a real wash, not just the bright streaks.
        const a = Math.max(0, Math.min(1, (lum - 0.02) * 6.0));
        px[i] = 223; px[i + 1] = 232; px[i + 2] = 242; // soft moonlit white-blue
        px[i + 3] = Math.round(a * 255);
      }
      this._featherMistAlpha(px, w, h); // V33: fade the sprite's own borders to 0 — no hard box edge
      x.putImageData(d, 0, 0);
      this._mistVeil = c;
      return c;
    }

    // V29 FIX 2: bake one fog texture (s2_fog_moon / s2_fog_purple)
    // into a REAL mist sprite — same luminance->alpha bake as the
    // veil (bright cloud -> opaque mist, dark sky -> transparent),
    // tinted moon-blue or lavender. Cached per key; returns null
    // while the image is not decoded yet (caller falls back to the
    // old 'screen' draw, never a gap, never a dark slab).
    _buildMistBank(texKey) {
      if (!this._mistBanks) this._mistBanks = {};
      if (this._mistBanks[texKey]) return this._mistBanks[texKey];
      const img = this.assets.get(texKey);
      // V32: same canvas fix as _buildMistVeil — trimmed fog textures
      // come back as canvases (no .complete/.naturalWidth); the old
      // guard rejected them, so the baked banks never existed either
      // and S2 banks silently fell back to the weak 'screen' draw.
      if (!img) return null;
      const iw = img.naturalWidth || img.width || 0;
      const ih = img.naturalHeight || img.height || 0;
      if (!iw || !ih) return null;
      if (img.tagName === 'IMG' && !img.complete) return null;
      const w = 512;
      const h = 288;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0, w, h);
      let d = null;
      try { d = x.getImageData(0, 0, w, h); } catch (_) { return null; }
      if (!d) return null;
      const px = d.data;
      const purple = texKey === 's2_fog_purple';
      const tr = purple ? 198 : 223;
      const tg = purple ? 170 : 232;
      const tb = purple ? 245 : 242;
      for (let i = 0; i < px.length; i += 4) {
        const lum = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) / 255;
        const a = Math.max(0, Math.min(1, (lum - 0.02) * 6.0)); // V31 pass 2: was 4.2
        px[i] = tr; px[i + 1] = tg; px[i + 2] = tb;
        px[i + 3] = Math.round(a * 255);
      }
      this._featherMistAlpha(px, w, h); // V33: fade the sprite's own borders to 0 — no hard box edge
      x.putImageData(d, 0, 0);
      this._mistBanks[texKey] = c;
      return c;
    }

    renderBackground(ctx, camera, level, time, graphicsConfig) {
      if (this.activeSection === 1) {
        this._renderLivingSection1(ctx, camera, level, time, graphicsConfig);
      } else {
        // === SECTION 02: 2026 4K LIVING MOON, CATHEDRAL, MOVING CLOUDS, LIVE WATERFALLS & SWAYING TREES! ===
        this._renderLivingSection2(ctx, camera, level, time, graphicsConfig);
      }

      // V23: Tier-Balanced Atmospheric Fog Banks (LOW 1, MEDIUM 2,
      // HIGH 3, ULTRA/EXTREME 4). Textured banks draw a horizontal
      // band of their fog texture with 'screen' — the textures are
      // opaque RGB, so source-over would paint a solid slab. Missing
      // texture -> the procedural stampFog fallback (never a gap).
      // V29 FIX 2: in Section 2 the banks now use the BAKED mist
      // sprite (_buildMistBank) with normal blending instead — the
      // 'screen' draw of the dark texture was invisible in real
      // captures. Section 1 keeps 'screen', pixel-identical.
      const fogCap = graphicsConfig.fogCount !== undefined ? graphicsConfig.fogCount : (graphicsConfig.fastDecor || graphicsConfig.lowRam ? 0 : this.fogBanks.length);
      // V27: Section-2 mist — BALANCED (Jalitha: "background eka godak
      // wahanna epa, balance eke geniyanna" — soften the painted
      // background, do NOT cover it). The ground banks run a touch
      // denser + taller in Section 2 only (Section 1 pixel-identical),
      // and one full-screen mist veil softens the whole view. Boss
      // arena: mist very light so the fight stays readable.
      const isS2 = this.activeSection !== 1;
      let arenaF = 1;
      if (isS2) {
        const camC = camera.x + this.viewWidth / 2;
        const distA = camC < 10225 ? 10225 - camC : (camC > 11065 ? camC - 11065 : 0);
        arenaF = distA === 0 ? 0.3 : 0.3 + 0.7 * Math.min(1, distA / 400);
      }
      const mistBoost = isS2 ? 1.4 : 1.0;  // V35: 2.6 -> 1.4 — mist MUCH lighter overall (Jalitha: reduce a lot); the feathered edges + hole punch keep it soft, not boxy
      const mistH = isS2 ? 1.25 : 1.0;      // V27: ground-bank height x1.25 in S2
      const bankArenaF = isS2 ? (0.5 + 0.5 * arenaF) : 1; // V27: banks x0.65 in the arena
      if (isS2 && fogCap > 0) { // V35: ground banks are Section 2 only now — Section 1 mist is FULLY removed (Jalitha)
        ctx.save();
        const fLim = Math.min(this.fogBanks.length, fogCap);
        for (let i = 0; i < fLim; i++) {
          const f = this.fogBanks[i];
          const sx = ((f.x - camera.x * 0.48) % 1850 + 1850) % 1850 - 320;
          if (sx + f.w < -40 || sx > this.viewWidth + 40) continue;
          if (f.tex) {
            // V29 FIX 2 (S2 only): baked mist sprite + NORMAL blending —
            // the old 'screen' draw of the dark RGB texture was nearly
            // invisible. Baked sprite is 512x288, same slice math.
            // If the bake is not ready yet, fall through to 'screen'.
            if (isS2) {
              const bankSpr = this._buildMistBank(f.tex);
              if (bankSpr) {
                // V33: draw the FULL sprite height (not a 160px slice) —
                // the bake's feathered top/bottom edges are then inside
                // the drawn rect, so the bank's top/bottom edges are
                // soft, not a hard "pasted PNG" rectangle. The sliceY
                // band variety is lost; the two textures (moon-blue /
                // purple) still differ from each other.
                ctx.save();
                ctx.globalCompositeOperation = 'source-over';
                ctx.globalAlpha = f.alpha * mistBoost * bankArenaF;
                ctx.drawImage(bankSpr, 0, 0, bankSpr.width, bankSpr.height, sx, f.y, f.w, f.h * mistH);
                ctx.restore();
                continue;
              }
            }
            const texImg = this.assets.get(f.tex);
            if (texImg) {
              const sh = Math.min(texImg.height, 160);
              const sy = (f.sliceY || 0) % Math.max(1, texImg.height - sh);
              ctx.save();
              ctx.globalCompositeOperation = 'screen';
              ctx.globalAlpha = f.alpha * mistBoost * bankArenaF;
              ctx.drawImage(texImg, 0, sy, texImg.width, sh, sx, f.y, f.w, f.h * mistH);
              ctx.restore();
              continue;
            }
          }
          ctx.globalAlpha = f.alpha * mistBoost * bankArenaF;
          ctx.drawImage(this.stampFog, sx, f.y, f.w, f.h * mistH);
        }
        ctx.restore();
      }
      // V32: the veils are DECOUPLED from the FOG toggle — they draw
      // on EVERY preset, fog on or off (they are 2-3 cheap draws;
      // the FOG toggle still gates the ground banks above). Before
      // this, FOG OFF erased ALL mist (S1 + S2) — the v31 FOG-OFF
      // capture is bare — which is the most likely reason Jalitha
      // sees "no mist at all" on her phone.
      {
        ctx.save();
        // V28: whole-Section-2 mist veil — the baked mist sprite (soft
        // white-blue clouds, transparent sky) drawn ONCE with normal
        // blending at MIST_VEIL_ALPHA, drifting horizontally in a
        // ping-pong sway (no wrap jump) at MIST_VEIL_DRIFT px/s plus a
        // slow vertical breathing — so the mist is plainly seen FLOWING
        // across the screen within a few seconds, at a clearly different
        // speed from the ground banks (which drift left at 15-40 px/s).
        // The background stays visible through the transparent gaps.
        // MIST_VEIL_ALPHA is THE tuning knob: raise it for thicker mist,
        // lower it for thinner — background features must stay readable.
        // V29: a SECOND veil layer (MIST_VEIL2_ALPHA 0.35) uses the same
        // baked sprite at a different scale, drifting the OPPOSITE way
        // at MIST_VEIL2_DRIFT 42 px/s with its own vertical phase, so
        // two DISTINCT cloud masses visibly cross each other — the mist
        // now reads as moving clouds, not one uniform haze. +1 draw.
        if (isS2) {
          const veil = this._buildMistVeil();
          if (veil) {
            const windPh = this._windPhase || 0;
            const veilGust = 0.8 + Math.sin(windPh * 0.9 + 0.7) * 0.2;
            const vw = this.viewWidth * 1.6;
            // V33: taller than the screen (1.18x) with the top/bottom
            // edges parked OFF-screen — the veil's own top/bottom edge
            // used to intrude (vy range -0.06..+0.02) and read as a
            // hard horizontal line. Combined with the feathered bake,
            // no veil edge can show at all now.
            const vh = this.viewHeight * 1.18;
            const span = vw - this.viewWidth;
            // Ping-pong: centre speed = MIST_VEIL_DRIFT px/s (~60), so in
            // 3s the clouds move ~180px — plainly visible by eye.
            const vx = -span * 0.5 + Math.sin(time * (MIST_VEIL_DRIFT * 2 / span)) * span * 0.5;
            const vy = -this.viewHeight * 0.09 + Math.sin(time * 0.07) * this.viewHeight * 0.03;
            // V33: Titan hole — the veil never covers the Titan.
            this._drawVeilWithTitanHole(ctx, veil, vx, vy, vw, vh, MIST_VEIL_ALPHA * veilGust * arenaF);
            // V29 second layer: wider (2.0x), taller, OPPOSITE drift
            // (negative phase) at 85 px/s centre speed, own breathing.
            // V32: a DIFFERENT sprite — the purple-fog bake
            // (_buildMistBank('s2_fog_purple'), lavender tint, its own
            // cloud shapes) — so two DISTINCT cloud masses visibly
            // cross. Before, both layers used the SAME sprite and the
            // mist read as one uniform wash. Falls back to the moon
            // veil if the purple bake is not ready yet.
            const veil2 = this._buildMistBank('s2_fog_purple') || veil;
            const vw2 = this.viewWidth * 2.0;
            const vh2 = this.viewHeight * 1.12;
            const span2 = vw2 - this.viewWidth;
            const vx2 = span2 * 0.5 - Math.sin(time * (MIST_VEIL2_DRIFT * 2 / span2) + 1.7) * span2 * 0.5;
            // V33: vy2 re-centred so the (1.12x) layer's bottom edge
            // never intrudes into the screen (was -0.12..-0.02 of vh,
            // which let the bottom edge show at the worst phase).
            const vy2 = -this.viewHeight * 0.08 + Math.sin(time * 0.05 + 2.1) * this.viewHeight * 0.04;
            // V33: Titan hole — the veil never covers the Titan.
            this._drawVeilWithTitanHole(ctx, veil2, vx2, vy2, vw2, vh2, MIST_VEIL2_ALPHA * veilGust * arenaF);
          }
        }
        // V35: Section 1 mist is FULLY REMOVED (Jalitha) — the old
        // `else` branch that drew the S1 veil is gone, the S1 ground
        // banks are gated off above, and the S1 valley-mist layer in
        // _renderLivingSection1 is gone too. S1 keeps its falling
        // leaves and crisp moon.
        ctx.restore();
      }
    }

    // === 2026 ULTRA-CRISP 4K LIVING MOONLIT WORLD FOR SECTION 01 (v33) ===
    // True 2.5D Depth Stack:
    //   1. Crisp 1920x1080 Base (Starry Sky + 100% FULL UNOBSTRUCTED MOON + Valley Ruins)
    //   2. Twinkling Stars & Shooting Star
    //   3. BIG DRAMATIC CLOUDS DRIFTING RIGHT ACROSS THE MOON (s1_bg_moon_clouds.png + wispy s1_clouds.png)
    //   4. Foreground Sky Occluders IN FRONT OF Clouds (Huge Tree Trunk + Jagged Mountain + Gothic Cathedral Spires!)
    //   5. Crater-Safe Lunar Corona + Volumetric God-Rays + Cathedral Window Shafts
    //   6. Moon-Silhouetted Bird Flocks
    //   7. UNBROKEN Single-Piece Swaying Huge Tree Canopy & Vines + 3 Swaying Background Purple Trees!
    //   8. Bioluminescent Flower Glows & Gentle Valley Mist!
    _renderLivingSection1(ctx, camera, level, time, graphicsConfig) {
      const maxDim = (graphicsConfig && graphicsConfig.maxBakeDim) || MAX_BAKE_DIM;
      const isLow = !!(graphicsConfig && (graphicsConfig.lowRam || graphicsConfig.label === 'LOW'));
      const tier = (graphicsConfig && graphicsConfig.tier !== undefined) ? graphicsConfig.tier : (isLow ? 0 : 2);
      const detailTier = (graphicsConfig && graphicsConfig.detailLevel) ? graphicsConfig.detailLevel : 0;
      const cloudLayers = (graphicsConfig && graphicsConfig.cloudLayers !== undefined) ? graphicsConfig.cloudLayers : (isLow ? 1 : 3);
      const allow4kBg = tier >= 2;
      const vW = this.viewWidth;
      const vH = this.viewHeight;

      const bg1 = this.assets.get('bg_world1');
      let bgX = 0;
      let bgY = 0;
      let drawW = vW;
      let drawH = vH;

      // 1. LAYER 1 — RAZOR-SHARP BASE WORLD WITH 100% FULL UNOBSTRUCTED MOON!
      if (bg1) {
        const scale = Math.max(vH / bg1.height, (vW * 1.08) / bg1.width);
        drawW = Math.ceil(bg1.width * scale);
        drawH = Math.ceil(bg1.height * scale);

        const maxShift = Math.max(0, drawW - vW);
        const progress = Math.max(0, Math.min(1, camera.x / Math.max(1, level.worldWidth - vW)));
        // Smooth subpixel float bgX -> ZERO 1-pixel discrete jump/jitter when running!
        bgX = -progress * maxShift;
        bgY = -Math.round(Math.max(0, drawH - vH) * 0.14);

        const bgDim1 = allow4kBg ? Math.min(MAX_BAKE_DIM, Math.max(maxDim, Math.ceil(drawW * this.dpr))) : maxDim;
        const baked = this._bakeLayer('bg1_4k', bg1, drawW, drawH, true, false, bgDim1, true);
        ctx.drawImage(baked.canvas, bgX, bgY, drawW, drawH);
      } else {
        ctx.fillStyle = this.cachedSkyGrad || '#050a18';
        ctx.fillRect(0, 0, vW, vH);
      }

      // 2. LAYER 2 — Crisp Twinkling Midnight Stars & Occasional Shooting Star
      this._renderStarsAndMeteor(ctx, time, graphicsConfig);

      // 3. LAYER 3 — RICH SOLID SCULPTED MOON CLOUDS LOCKED 1:1 TO SKY PARALLAX (`bgX`)!
      //    - Locked strictly to `bgX` so when Nero runs left/right in the middle of Section 01, clouds NEVER race WITH Nero!
      //    - Uses the SAME `s1_bg_moon_clouds.png` pre-solidified (1.0 + 0.68 baked) + a subtle slower companion layer
      //      so clouds look deep, rich, and sculpted over the Moon (ZERO pale smoke washout, ZERO new assets needed)!
      const bigCloudImg = this.assets.get('s1_bg_moon_clouds');
      const wispCloudImg = this.assets.get('s1_clouds');
      if (bigCloudImg || wispCloudImg) {
        ctx.save();
        if (bigCloudImg) {
          const mcH = Math.ceil(drawH * 0.37);
          const mcW = Math.ceil(mcH * (bigCloudImg.width / bigCloudImg.height));
          const mcY = bgY + drawH * 0.02;

          ctx.globalCompositeOperation = 'source-over';

          // 3A. Companion Upper-Back Sculpted Cloud Layer (HIGH / ULTRA / EXTREME only — skipped on LOW & MEDIUM!)
          if (cloudLayers >= 2) {
            const mcH2 = Math.ceil(mcH * 0.88);
            const mcW2 = Math.ceil(mcW * 0.90);
            const bakedBack = this._bakeRichCloud('s1_bg_moon_cl_back', bigCloudImg, mcW2, mcH2, 0.35, true, maxDim);
            const rawB = bgX + mcW2 * 0.85 - (time * 1.15);
            const shiftB = ((rawB % mcW2) + mcW2) % mcW2;
            ctx.globalAlpha = 0.62;
            for (let x = shiftB - mcW2; x < vW + mcW2; x += mcW2) {
              if (x + mcW2 < -10 || x > vW + 10) continue;
              ctx.drawImage(bakedBack.canvas, x, mcY - drawH * 0.014, mcW2, mcH2);
            }
          }

          // 3B. Primary Rich Solid Moon Clouds (ALL tiers; cleanly scaled to maxDim!)
          const bakedMain = this._bakeRichCloud('s1_bg_moon_cl_rich', bigCloudImg, mcW, mcH, isLow ? 0.45 : 0.68, false, maxDim);
          const rawM = bgX + mcW * 0.47 - (time * 2.0);
          const shiftM = ((rawM % mcW) + mcW) % mcW;
          ctx.globalAlpha = isLow ? 0.92 : 0.98;
          for (let x = shiftM - mcW; x < vW + mcW; x += mcW) {
            if (x + mcW < -10 || x > vW + 10) continue;
            ctx.drawImage(bakedMain.canvas, x, mcY, mcW, mcH);
          }

          // 3C. Layered second cloud bank (MEDIUM+): the SAME baked canvas,
          // smaller, higher and drifting slower, so the gaps between tiles fill
          // in and the sky reads as one continuous, deep cloud formation
          // instead of a single cut-out band. Zero new assets, zero bake cost.
          if (!isLow) {
            const lw = Math.ceil(mcW * 0.78);
            const lh = Math.ceil(mcH * 0.78);
            const rawL = bgX + mcW * 0.2 - (time * 1.35);
            const shiftL = ((rawL % mcW) + mcW) % mcW;
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 0.5;
            for (let x = shiftL - mcW; x < vW + mcW; x += mcW) {
              if (x + mcW < -10 || x > vW + 10) continue;
              ctx.drawImage(bakedMain.canvas, x, mcY - drawH * 0.045, lw, lh);
            }
            // Faint moonlit sheen on the cloud tops (screen blend, very low alpha).
            ctx.globalCompositeOperation = 'screen';
            ctx.globalAlpha = 0.10;
            for (let x = shiftM - mcW; x < vW + mcW; x += mcW) {
              if (x + mcW < -10 || x > vW + 10) continue;
              ctx.drawImage(bakedMain.canvas, x, mcY - 3, mcW, mcH);
            }
            ctx.globalCompositeOperation = 'source-over';
          }
        }

        if (wispCloudImg && cloudLayers >= 3) {
          const wcH = Math.ceil(drawH * 0.24);
          const wcW = Math.ceil(wcH * (wispCloudImg.width / wispCloudImg.height));
          const bakedWC = this._bakeRichCloud('s1_wisp_cl_b', wispCloudImg, wcW, wcH, 0, false, maxDim);
          const wcY = bgY + drawH * 0.16;
          // Also locked strictly to `bgX` so distant wisps never slide with Nero!
          const rawW = bgX - (time * 2.8);
          const shiftW = ((rawW % wcW) + wcW) % wcW;

          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = detailTier >= 2 ? 0.14 : 0.10;
          for (let x = shiftW - wcW; x < vW + wcW; x += wcW) {
            if (x + wcW < -10 || x > vW + 10) continue;
            ctx.drawImage(bakedWC.canvas, x, wcY, wcW, wcH);
          }
        }
        ctx.restore();
      }

      // 4. LAYER 4 — 1:1 DPR PRE-BAKED FOREGROUND OCCLUDERS (Identical 4K crispness, zero per-frame resampling!)
      const occCap = (px) => allow4kBg ? Math.min(MAX_BAKE_DIM, Math.max(maxDim, Math.ceil(px * this.dpr))) : maxDim;
      const trunkFg = this.assets.get('s1_trunk_occluder');
      if (trunkFg) {
        const tw = drawW * 0.2823;
        const th = drawH * 0.3472;
        const b = this._bakeLayer('s1_trunk_b', trunkFg, Math.ceil(tw), Math.ceil(th), false, false, occCap(tw), true);
        ctx.drawImage(b.canvas, bgX, bgY + drawH * 0.0972, tw, th);
      }
      const mtnFg = this.assets.get('s1_mountain_fg');
      if (mtnFg) {
        const mw = drawW * 0.1255;
        const mh = drawH * 0.1935;
        const b = this._bakeLayer('s1_mtn_b', mtnFg, Math.ceil(mw), Math.ceil(mh), false, false, occCap(mw), true);
        ctx.drawImage(b.canvas, bgX + drawW * 0.4250, bgY + drawH * 0.2509, mw, mh);
      }
      const cathFg = this.assets.get('s1_cathedral_fg');
      if (cathFg) {
        const cw = drawW * 0.1927;
        const ch = drawH * 0.3157;
        const b = this._bakeLayer('s1_cath_b', cathFg, Math.ceil(cw), Math.ceil(ch), false, false, occCap(cw), true);
        ctx.drawImage(b.canvas, bgX + drawW * 0.6818, bgY + drawH * 0.1287, cw, ch);
      }

      // 5. LAYER 5 — 2026 CRATER-SAFE MOON CORONA, VOLUMETRIC GOD-RAYS & CATHEDRAL WINDOW LIGHTING!
      const moonX = bgX + drawW * 0.6515;
      const moonY = bgY + drawH * 0.2012;
      const moonR = drawH * 0.1455;
      // V38: remember the moon's screen rect (refreshed every frame)
      // so the opening cinematic's single bird can fly across the
      // real moon disc instead of a guessed position.
      this._moonScreen = { x: moonX, y: moonY, r: moonR };
      const moonPulse = 0.88 + Math.sin(time * 1.25) * 0.12;
      const cathPulse = 0.72 + Math.sin(time * 2.1) * 0.28;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Crater-safe lunar corona rim halo
      const coronaR = moonR * (detailTier >= 2 ? 2.50 : 2.20);
      ctx.globalAlpha = (isLow ? 0.42 : (detailTier >= 2 ? 0.82 : 0.65)) * moonPulse;
      ctx.drawImage(this.stampMoonCorona, moonX - coronaR, moonY - coronaR, coronaR * 2, coronaR * 2);

      if (!isLow) {
        const haloR = moonR * 3.3;
        ctx.globalAlpha = (detailTier >= 2 ? 0.26 : 0.18) * moonPulse;
        ctx.drawImage(this.stampMoonHalo, moonX - haloR, moonY - haloR * 0.88, haloR * 2, haloR * 1.76);
        if (detailTier >= 2) {
          ctx.globalAlpha = (detailTier >= 3 ? 0.30 : 0.18) * moonPulse;
          ctx.drawImage(this.stampMoonCore, moonX - moonR * 3.1, moonY - 18, moonR * 6.2, 36);
        }
      }

      // Volumetric Diagonal God-Rays streaming from the moon & through the purple canopy onto the ancient ruins
      if (graphicsConfig && (graphicsConfig.rays !== false || detailTier >= 1)) {
        const beamDrift = Math.sin(time * 0.45) * 10;
        const beamPulse = 0.84 + Math.sin(time * 1.05) * 0.16;

        ctx.save();
        ctx.translate(bgX + drawW * 0.28 + beamDrift, bgY + drawH * 0.02);
        ctx.rotate(0.10);
        ctx.globalAlpha = (detailTier >= 2 ? 0.66 : 0.46) * beamPulse;
        ctx.drawImage(this.stampMoonBeam, -105, 0, 225, vH * 0.96);
        ctx.restore();

        ctx.save();
        ctx.translate(moonX - 18 - beamDrift * 0.5, Math.max(-10, moonY + moonR * 0.25));
        ctx.rotate(0.16);
        ctx.globalAlpha = (detailTier >= 2 ? 0.56 : 0.40) * moonPulse;
        ctx.drawImage(this.stampMoonBeam, -110, 0, 250, vH * 0.92);
        ctx.restore();

        if (detailTier >= 2) {
          ctx.save();
          ctx.translate(moonX + 42 + beamDrift * 0.3, Math.max(-10, moonY + moonR * 0.35));
          ctx.rotate(-0.18);
          ctx.globalAlpha = (detailTier >= 3 ? 0.44 : 0.30) * moonPulse;
          ctx.drawImage(this.stampMoonBeam, -85, 0, 185, vH * 0.88);
          ctx.restore();
        }
      }

      // Hilltop Cathedral Stained-Glass Windows & Volumetric Arch Shaft
      const cathX = bgX + drawW * 0.775;
      const cathY = bgY + drawH * 0.345;
      ctx.globalAlpha = (isLow ? 0.26 : (detailTier >= 2 ? 0.66 : 0.48)) * cathPulse;
      ctx.drawImage(this.stampCathedral, cathX - 72, cathY - 72, 144, 144);
      ctx.globalAlpha = (detailTier >= 2 ? 0.62 : 0.42) * cathPulse;
      ctx.drawImage(this.stampIce, cathX - 24, cathY - 24, 48, 48);
      if (detailTier >= 1) {
        ctx.save();
        ctx.translate(cathX, cathY);
        ctx.rotate(-0.30 + Math.sin(time * 0.6) * 0.025);
        ctx.globalAlpha = (detailTier >= 2 ? 0.54 : 0.36) * cathPulse;
        ctx.drawImage(this.stampCathedralShaft, -32, -8, 64, 175);
        ctx.restore();
      }
      if (!isLow) {
        const cath2X = bgX + drawW * 0.718;
        const cath2Y = bgY + drawH * 0.368;
        ctx.globalAlpha = 0.44 * (0.76 + Math.sin(time * 2.8 + 1.2) * 0.24);
        ctx.drawImage(this.stampVioletAura, cath2X - 54, cath2Y - 54, 108, 108);
      }

      ctx.restore();

      // 6. LAYER 6 — Live Bird Flocks soaring silhouetted across the Giant Blue Moon & Drifting Clouds!
      this._renderBirds(ctx, camera, time, 1);
      // Occasional bat groups darting across the same sky (MEDIUM+ only).
      this._renderBats(ctx, camera, time, graphicsConfig);

      // 7. LAYER 7 — UNBROKEN SWAYING HUGE LEFT TREE CANOPY & 3 BACKGROUND PURPLE TREES!
      this._renderS1SwayingBgTrees(ctx, bgX, bgY, drawW, drawH, time, graphicsConfig);

      // 8. LAYER 8 — Bioluminescent Cyan Moon-Flowers & Purple Canopy Rim Shimmer (MEDIUM+ only; skipped on LOW!)
      if (!isLow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const shimmerPoints = [
          { u: 0.044, v: 0.585, r: 30, col: 'cyan',   sp: 2.3, ph: 0.2 },
          { u: 0.072, v: 0.755, r: 46, col: 'cyan',   sp: 2.1, ph: 0.7 },
          { u: 0.175, v: 0.125, r: 70, col: 'violet', sp: 1.6, ph: 1.4 },
          { u: 0.265, v: 0.425, r: 60, col: 'violet', sp: 1.8, ph: 2.1 },
          { u: 0.355, v: 0.720, r: 40, col: 'cyan',   sp: 2.6, ph: 2.6 },
          { u: 0.595, v: 0.565, r: 64, col: 'violet', sp: 1.9, ph: 3.5 },
          { u: 0.855, v: 0.695, r: 38, col: 'cyan',   sp: 2.5, ph: 4.1 },
          { u: 0.925, v: 0.745, r: 48, col: 'cyan',   sp: 2.4, ph: 4.8 }
        ];
        const shCount = tier <= 1 ? 4 : shimmerPoints.length;
        for (let i = 0; i < shCount; i++) {
          const sp = shimmerPoints[i];
          const sx = bgX + drawW * sp.u;
          const sy = bgY + drawH * sp.v;
          if (sx < -80 || sx > vW + 80) continue;
          const p = 0.58 + Math.sin(time * sp.sp + sp.ph) * 0.42;
          ctx.globalAlpha = (detailTier >= 2 ? 0.54 : 0.36) * p;
          ctx.drawImage(sp.col === 'violet' ? this.stampVioletAura : this.stampIce, sx - sp.r, sy - sp.r, sp.r * 2, sp.r * 2);
        }
        ctx.restore();
      }

      // 9. LAYER 9 — REMOVED in v35: the Subtle Luminous Valley Mist
      // (Jalitha: Section 1 mist FULLY removed). S1 keeps its falling
      // leaves, moon and crisp valley — no mist layers at all.
    }

    // Splits s1_bg_purple_left ONCE into a swaying purple tree canopy + a RAZOR-SHARP STATIC stone pillar (ZERO blur, ZERO sway!)
    _bakeS1PurpleLeftSplit(key, img, targetW, targetH, maxDimOverride = MAX_BAKE_DIM) {
      const limitDim = maxDimOverride || MAX_BAKE_DIM;
      const entry = this.cache[key];
      if (entry && entry.src === img && entry.drawW === targetW && entry.drawH === targetH && entry.maxDim === limitDim) {
        return entry;
      }
      let bakeW = Math.max(1, Math.ceil(targetW * this.dpr));
      let bakeH = Math.max(1, Math.ceil(targetH * this.dpr));
      if (bakeW > limitDim || bakeH > limitDim) {
        const ratio = Math.min(limitDim / bakeW, limitDim / bakeH);
        bakeW = Math.floor(bakeW * ratio);
        bakeH = Math.floor(bakeH * ratio);
      }
      if (img.width && img.height && (bakeW > img.width || bakeH > img.height)) {
        const srcRatio = Math.min(img.width / bakeW, img.height / bakeH);
        bakeW = Math.max(1, Math.floor(bakeW * srcRatio));
        bakeH = Math.max(1, Math.floor(bakeH * srcRatio));
      }

      // Build clean feathered mask of ONLY the mossy stone pillar corner (x: 0..25.5%, y: 55.5%..100%)
      const cutX = Math.round(bakeW * 0.255);
      const cutY = Math.round(bakeH * 0.555);
      const pad = Math.max(4, Math.round(bakeW * 0.022));

      const maskC = document.createElement('canvas');
      maskC.width = bakeW;
      maskC.height = bakeH;
      const mctx = maskC.getContext('2d', { alpha: true });
      mctx.fillStyle = '#000';
      mctx.fillRect(0, cutY, cutX, bakeH - cutY);
      // Soft feather top & right borders of the pillar mask so the static pillar blends invisibly over the swaying tree!
      mctx.globalCompositeOperation = 'destination-out';
      const topFade = mctx.createLinearGradient(0, cutY, 0, cutY + pad);
      topFade.addColorStop(0, 'rgba(0,0,0,1)');
      topFade.addColorStop(1, 'rgba(0,0,0,0)');
      mctx.fillStyle = topFade;
      mctx.fillRect(0, cutY, cutX, pad);
      const rightFade = mctx.createLinearGradient(cutX - pad, 0, cutX, 0);
      rightFade.addColorStop(0, 'rgba(0,0,0,0)');
      rightFade.addColorStop(1, 'rgba(0,0,0,1)');
      mctx.fillStyle = rightFade;
      mctx.fillRect(Math.max(0, cutX - pad), cutY, pad, bakeH - cutY);
      mctx.globalCompositeOperation = 'source-over';

      // 1) Swaying Tree Canvas (original image minus the stone pillar)
      const treeC = document.createElement('canvas');
      treeC.width = bakeW;
      treeC.height = bakeH;
      const tctx = treeC.getContext('2d', { alpha: true });
      tctx.imageSmoothingEnabled = true;
      tctx.imageSmoothingQuality = 'high';
      tctx.drawImage(img, 0, 0, bakeW, bakeH);
      tctx.globalCompositeOperation = 'destination-out';
      tctx.drawImage(maskC, 0, 0);
      tctx.globalCompositeOperation = 'source-over';

      // 2) Static Sharp Stone Pillar Canvas (EXACT crisp stone pillar pixels from original PNG — NEVER sways, NEVER blurs!)
      const pillarC = document.createElement('canvas');
      pillarC.width = bakeW;
      pillarC.height = bakeH;
      const pctx = pillarC.getContext('2d', { alpha: true });
      pctx.imageSmoothingEnabled = true;
      pctx.imageSmoothingQuality = 'high';
      pctx.drawImage(img, 0, 0, bakeW, bakeH);
      pctx.globalCompositeOperation = 'destination-in';
      pctx.drawImage(maskC, 0, 0);
      pctx.globalCompositeOperation = 'source-over';

      maskC.width = 0;
      maskC.height = 0;

      const res = { src: img, canvas: treeC, pillarCanvas: pillarC, drawW: targetW, drawH: targetH, maxDim: limitDim };
      this.cache[key] = res;
      return res;
    }

    // Smooth UNBROKEN Single-Piece Wind-Sway Engine (Active across ALL tiers — LOW to EXTREMELY ULTRA!)
    _renderS1SwayingBgTrees(ctx, bgX, bgY, drawW, drawH, time, graphicsConfig) {
      const vW = this.viewWidth;
      const maxDim = (graphicsConfig && graphicsConfig.maxBakeDim) || MAX_BAKE_DIM;
      const tier = (graphicsConfig && graphicsConfig.tier !== undefined) ? graphicsConfig.tier : 2;
      const treeCap = (px) => tier >= 2 ? Math.min(MAX_BAKE_DIM, Math.max(maxDim, Math.ceil(px * this.dpr))) : maxDim;
      // Organic wind gust envelope so branches breathe & sway visibly in the night breeze
      const gust = 0.78 + Math.sin(time * 0.55) * 0.16 + Math.sin(time * 0.23 + 1.7) * 0.06; // V18: two-frequency gust

      // 1. Mid-Left Background Purple Tree + Static Razor-Sharp Stone Pillar on top!
      const tLeft = this.assets.get('s1_bg_purple_left');
      if (tLeft) {
        const lx = bgX + drawW * 0.1510;
        const ly = bgY + drawH * 0.2694;
        const lw = drawW * 0.2167;
        const lh = drawH * 0.2944;
        if (lx + lw > -30 && lx < vW + 30) {
          const bL = this._bakeS1PurpleLeftSplit('s1_tl_split', tLeft, Math.ceil(lw), Math.ceil(lh), treeCap(lw));
          const sway = (Math.sin(time * 1.45 + 0.6) * 0.044 + Math.sin(time * 3.1 + 1.1) * 0.013) * gust;
          // Draw swaying purple canopy behind the pillar
          ctx.save();
          ctx.translate(lx + lw * 0.5, ly + lh);
          ctx.transform(1, 0, sway, 1, 0, 0);
          ctx.drawImage(bL.canvas, -lw * 0.5, -lh, lw, lh);
          ctx.restore();
          // Draw static crisp stone pillar in front (0% blur, 0% sway!)
          if (bL.pillarCanvas) {
            ctx.drawImage(bL.pillarCanvas, lx, ly, lw, lh);
          }
        }
      }

      // 2. Center Valley Background Purple Tree
      const tCenter = this.assets.get('s1_bg_purple_center');
      if (tCenter) {
        const cx = bgX + drawW * 0.5057;
        const cy = bgY + drawH * 0.4463;
        const cw = drawW * 0.1818;
        const ch = drawH * 0.2380;
        if (cx + cw > -30 && cx < vW + 30) {
          const bC = this._bakeLayer('s1_tc_b', tCenter, Math.ceil(cw), Math.ceil(ch), false, false, treeCap(cw), true);
          const sway = (Math.sin(time * 1.32 + 2.3) * 0.048 + Math.sin(time * 2.8 + 0.4) * 0.014) * gust;
          ctx.save();
          ctx.translate(cx + cw * 0.5, cy + ch);
          ctx.transform(1, 0, sway, 1, 0, 0);
          ctx.drawImage(bC.canvas, -cw * 0.5, -ch, cw, ch);
          ctx.restore();
        }
      }

      // 3. HUGE LEFT TREE OVERHANGING CANOPY & HANGING VINES
      const tHuge = this.assets.get('s1_huge_tree_canopy');
      if (tHuge) {
        const hx = bgX;
        const hy = bgY;
        const hw = drawW * 0.5193;
        const hh = drawH * 0.4148;
        if (hx + hw > -40 && hx < vW + 40) {
          const bH = this._bakeLayer('s1_th_b', tHuge, Math.ceil(hw), Math.ceil(hh), false, false, treeCap(hw), true);
          const pivX = hx + drawW * 0.02;
          const pivY = hy + drawH * 0.14;
          const rot = (Math.sin(time * 1.35) * 0.026 + Math.sin(time * 2.85 + 0.8) * 0.008) * gust;
          const skew = Math.sin(time * 1.35 - 0.4) * 0.016 * gust;
          const breathX = 1 + Math.sin(time * 1.35 - 0.5) * 0.014 * gust;
          const breathY = 1 - Math.sin(time * 1.35 - 0.5) * 0.009 * gust;
          ctx.save();
          ctx.translate(pivX, pivY);
          ctx.rotate(rot);
          ctx.transform(breathX, 0, skew, breathY, 0, 0);
          ctx.drawImage(bH.canvas, hx - pivX, hy - pivY, hw, hh);
          ctx.restore();
        }
      }

      // 4. Right-Side Overhanging Purple Canopies
      const tRight = this.assets.get('s1_bg_purple_right');
      if (tRight) {
        const rx = bgX + drawW * 0.8505;
        const ry = bgY;
        const rw = drawW * 0.1495;
        const rh = drawH * 0.4148;
        if (rx + rw > -30 && rx < vW + 30) {
          const bR = this._bakeLayer('s1_tr_b', tRight, Math.ceil(rw), Math.ceil(rh), false, false, treeCap(rw), true);
          const sway = (Math.sin(time * 1.50 + 3.8) * 0.036 + Math.sin(time * 3.1 + 1.9) * 0.011) * gust;
          ctx.save();
          ctx.translate(rx + rw, ry + rh * 0.5);
          ctx.rotate(sway);
          ctx.drawImage(bR.canvas, -rw, -rh * 0.5, rw, rh);
          ctx.restore();
        }
      }
    }

    // === 2026 ULTRA-CRISP 4K LIVING WORLD FOR SECTION 02 (v37 — HISTORICAL WATERFALLS & CRISP CLOUDS!) ===
    // 1. Direct Single-Pass Crisp 1920x1080 Base (`s2_far_moon_cathedral.png`)
    // 2. Twinkling Midnight Stars & Dual Cinematic Shooting Stars (Ulkapatha)
    // 2.5 Subtle Soft Moon Corona BEHIND Clouds (keeps clouds 100% crisp & dark in front of Moon!)
    // 3. Rich Solid Smooth Drifting Moon Clouds (`s2_moon_clouds.png`, locked 1:1 to `bg2X`, smooth 3.15 px/s!)
    // 4. Foreground Gothic Cathedral Spires Occluder (`s2_cathedral_fg.png` — IN FRONT OF moving clouds!)
    // 5. REAL 4K Scrolling Waterfalls (`s2_waterfall_tex.png` dual-speed turbulent water + crest foam + mist & spray!)
    // 6. Subtle Volumetric God-Rays, Lightning & Cathedral Rose Window Lighting!
    // 7. Live Soaring Bird Flocks across the Moon & Cathedral Spires!
    // 8. Unbroken Single-Piece Swaying Trees (`s2_tree_left.png` & `s2_tree_right.png`, 0% ghosting!)
    // 9. Colossal Spectral Blue Echo Titan Cutscene + Deep Chasm Water Reflections!
    // V23: build the 8 atlas-leaf stamp canvases (64x64, contain-fit)
    // and append them to the S2 leaf set. Called lazily from
    // renderForeground so it runs only after the atlas has loaded.
    // The leaves' stamp indices are re-rolled across the full set so
    // the atlas leaves appear in every zone, not only the later ones.
    _buildAtlasLeafStamps() {
      if (this._atlasLeavesReady) return;
      const atlas = this.assets.get('s2_leaves_atlas');
      if (!atlas) return; // not loaded yet (or missing) — retry next frame
      const cellW = atlas.width / 4;
      const cellH = atlas.height / 2;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          const cv = document.createElement('canvas');
          cv.width = 64;
          cv.height = 64;
          const cctx = cv.getContext('2d');
          const sc = Math.min(64 / cellW, 64 / cellH);
          const dw = cellW * sc;
          const dh = cellH * sc;
          cctx.drawImage(atlas, c * cellW, r * cellH, cellW, cellH, (64 - dw) / 2, (64 - dh) / 2, dw, dh);
          this.leafStamps.push(cv);
        }
      }
      for (let i = 0; i < this.leaves.length; i++) {
        this.leaves[i].stampIdx = i % this.leafStamps.length;
      }
      this._atlasLeavesReady = true;
    }

    // V25: ONE big fern tuft + ONE wide vine garland — single static
    // images, code sway only (no sheet animation anywhere: each image
    // is one plant, drawn whole). Each plant is drawn as 3 HORIZONTAL
    // SLICES (bands) so it BENDS instead of swinging rigidly like
    // cardboard: the fixed end stays put and the free end moves most,
    // with a slightly different phase per slice so the sway ripples
    // along the plant. Fern: base (bottom band) amplitude 0, top band
    // largest. Garland: top branch band ~0, hanging tendril-tip band
    // largest — the branch stays, the tendrils swing. Amplitudes are
    // small and slow — a gentle night wind (garland tip 5.0px, fern
    // top 4.0px). The sway rides the v18 two-frequency gust envelope
    // (shared, one sine pair per frame), on ALL presets — cheap
    // effects live on every tier by design. Flipped garlands use a
    // mirrored canvas baked ONCE (so the draw records stay identical
    // in shape). World-locked (screenX = worldX - camera.x) and drawn
    // in the background pass, so the platforms and Nero — drawn later
    // by the main loop — stay in front. Off-screen plants draw nothing
    // (culled). 3 draws per on-screen plant; at most 4 plants share
    // any view (12 draws max). Ferns seat their real base 2px INTO
    // the platform top so the visible base lands exactly on the
    // platform (the image is bottom-aligned to the real bottom-most
    // pixel); garlands anchor their top branch at the platform bottom.
    _renderS2Plants(ctx, camera, time, vW, vH) {
      const garlandImg = this.assets.get('s2_vine_garland');
      const fernImg = this.assets.get('s2_fern_big');
      if (!garlandImg && !fernImg) return;
      // V26 (black-image audit #1): bake the mirrored canvas LAZILY per
      // image, only once that image is actually ready. The old code set
      // _plantFlipsReady=true on the FIRST frame even if the images had
      // not arrived yet, so a first frame that ran before the Section 2
      // manifest finished would bake nothing and the flipped plants
      // would lose their flip forever. _imgReady is harness-safe: the
      // test stubs have no .complete/.naturalWidth, so they pass through.
      if (!this._plantFlips) this._plantFlips = {};
      for (const [key, img, tag] of [['fern', fernImg, 's2_fern_big'], ['garland', garlandImg, 's2_vine_garland']]) {
        if (!img || this._plantFlips[key] || !this._imgReady(img)) continue;
        const fc = document.createElement('canvas');
        fc.width = img.width; fc.height = img.height;
        const fctx = fc.getContext('2d');
        fctx.save();
        fctx.translate(img.width, 0);
        fctx.scale(-1, 1);
        fctx.drawImage(img, 0, 0);
        fctx.restore();
        fc._tag = tag;
        this._plantFlips[key] = fc;
      }
      const gust = 0.78 + Math.sin(time * 0.55) * 0.16 + Math.sin(time * 0.23 + 1.7) * 0.06; // V18: two-frequency gust
      for (let i = 0; i < S2_PLANTS.length; i++) {
        const p = S2_PLANTS[i];
        const isGarland = p.kind === 'garland';
        let img = isGarland ? garlandImg : fernImg;
        if (!img || !this._imgReady(img)) continue;
        if (isGarland && p.flip && this._plantFlips.garland) img = this._plantFlips.garland;
        const cellW = img.width;
        const cellH = img.height;
        // Fern: h = drawn height, width from aspect. Garland: w = drawn
        // width, height from aspect.
        const drawW = isGarland ? p.w : p.h * (cellW / cellH);
        const drawH = isGarland ? p.w * (cellH / cellW) : p.h;
        const sx0 = p.x - camera.x - drawW / 2;
        const topY = isGarland ? (p.y - camera.y) : (p.y + 2 - camera.y - p.h);
        if (sx0 + drawW < -30 || sx0 > vW + 30 || topY + drawH < -30 || topY > vH + 30) continue;
        const bandH = drawH / 3;
        const srcBandH = cellH / 3;
        const srcPerPx = cellH / drawH;
        for (let b = 0; b < 3; b++) {
          // Free-end weight: fern top band (b=0) moves most, base
          // (b=2) is fixed; garland branch (b=0) is fixed, tendril
          // tip (b=2) moves most. Per-slice phase makes the sway ripple.
          const wgt = isGarland ? b / 2 : (2 - b) / 2;
          const amp = (isGarland ? 5.0 : 4.0) * wgt * gust;
          const ph = time * 1.4 + b * 0.9 + p.ph;
          const off = Math.sin(ph) * amp + Math.sin(ph * 2.3 + 1.3) * amp * 0.25;
          // 2px vertical overlap on bands 0-1 so the seams never
          // open into a gap when neighbouring bands offset apart.
          const last = b === 2;
          const srcH = srcBandH + (last ? 0 : 2 * srcPerPx);
          const dstH = bandH + (last ? 0 : 2);
          ctx.drawImage(img,
            0, b * srcBandH, cellW, srcH,
            sx0 + off, topY + b * bandH, drawW, dstH);
        }
      }
    }

    // V26 (black-image audit): an image is ready to draw only when it
    // is a real <img> that finished loading (complete) with pixels
    // (naturalWidth > 0). Canvas stamps and the headless test stubs have
    // no .complete/.naturalWidth, so they always pass through.
    _imgReady(img) {
      if (!img) return false;
      if (img.complete === false) return false;
      if (img.tagName === 'IMG' && img.naturalWidth === 0) return false;
      return true;
    }

    // V26: hanging vines — 4 vertical vines, one sheet, 4 cells.
    // Top-anchored (cell top = the anchor at the platform bottom), 3
    // horizontal slices, anchor slice fixed, tip slice largest, per-slice
    // phase ripple, V18 gust envelope, ALL presets. World-locked and
    // drawn in the background pass, so platforms and Nero stay in front.
    // Off-screen vines draw nothing (culled).
    _renderS2VinesHanging(ctx, camera, time, vW, vH) {
      const sheetImg = this.assets.get('s2_vines_hanging');
      if (!sheetImg || !this._imgReady(sheetImg)) return;
      // Mirrored sheet, baked once (cell i of the flip is the mirror of
      // cell 3-i of the original). Lazy, like the plant flips above.
      if (!this._vineFlip && this._imgReady(sheetImg)) {
        const fc = document.createElement('canvas');
        fc.width = sheetImg.width; fc.height = sheetImg.height;
        const fctx = fc.getContext('2d');
        fctx.save();
        fctx.translate(sheetImg.width, 0);
        fctx.scale(-1, 1);
        fctx.drawImage(sheetImg, 0, 0);
        fctx.restore();
        fc._tag = 's2_vines_hanging';
        this._vineFlip = fc;
      }
      const gust = 0.78 + Math.sin(time * 0.55) * 0.16 + Math.sin(time * 0.23 + 1.7) * 0.06; // V18: two-frequency gust
      const cellW = sheetImg.width / 4;
      const cellH = sheetImg.height;
      for (let i = 0; i < S2_VINES.length; i++) {
        const p = S2_VINES[i];
        let img = sheetImg;
        let srcX = p.cell * cellW;
        if (p.flip && this._vineFlip) { img = this._vineFlip; srcX = (3 - p.cell) * cellW; }
        const drawW = p.h * (cellW / cellH);
        const drawH = p.h;
        const sx0 = p.x - camera.x - drawW / 2;
        const topY = p.y - camera.y;
        if (sx0 + drawW < -30 || sx0 > vW + 30 || topY + drawH < -30 || topY > vH + 30) continue;
        const bandH = drawH / 3;
        const srcBandH = cellH / 3;
        const srcPerPx = cellH / drawH;
        for (let b = 0; b < 3; b++) {
          // Anchor slice (b=0, top) fixed; tip slice (b=2) moves most.
          const wgt = b / 2;
          const amp = 5.0 * wgt * gust;
          const ph = time * 1.4 + b * 0.9 + p.ph;
          const off = Math.sin(ph) * amp + Math.sin(ph * 2.3 + 1.3) * amp * 0.25;
          const last = b === 2;
          const srcH = srcBandH + (last ? 0 : 2 * srcPerPx);
          const dstH = bandH + (last ? 0 : 2);
          ctx.drawImage(img,
            srcX, b * srcBandH, cellW, srcH,
            sx0 + off, topY + b * bandH, drawW, dstH);
        }
      }
    }

    _renderLivingSection2(ctx, camera, level, time, graphicsConfig) {
      const maxDim = (graphicsConfig && graphicsConfig.maxBakeDim) || MAX_BAKE_DIM;
      const isLow = !!(graphicsConfig && (graphicsConfig.lowRam || graphicsConfig.label === 'LOW'));
      const isFastDecor = !!(graphicsConfig && graphicsConfig.fastDecor);
      const tier = (graphicsConfig && graphicsConfig.tier !== undefined) ? graphicsConfig.tier : (isLow ? 0 : 2);
      const detailTier = (graphicsConfig && graphicsConfig.detailLevel) ? graphicsConfig.detailLevel : 0;
      const cloudLayers = (graphicsConfig && graphicsConfig.cloudLayers !== undefined) ? graphicsConfig.cloudLayers : (isLow ? 1 : 3);
      const allow4kBg = tier >= 2;
      const doSwayBg = !graphicsConfig || graphicsConfig.swayBgTrees !== false;
      const vW = this.viewWidth;
      const vH = this.viewHeight;

      const bg2 = this.assets.get('s2_far_moon_cathedral');
      const maxCamY = Math.max(1, level.worldHeight - vH);
      const climbHeight = Math.max(0, maxCamY - this.smoothCamY);

      let bg2X = 0;
      let bg2Y = 0;
      let drawW = vW;
      let drawH = vH;

      // 1. LAYER 1 — DIRECT CRISP 4K BASE WORLD
      if (bg2) {
        const scale2 = Math.max(vH / bg2.height, (vW * 1.06) / bg2.width);
        drawW = Math.ceil(bg2.width * scale2);
        drawH = Math.ceil(bg2.height * scale2);

        const maxShiftX = Math.max(0, drawW - vW);
        const maxShiftY = Math.max(0, drawH - vH);
        const progX = Math.max(0, Math.min(1, camera.x / Math.max(1, level.worldWidth - vW)));
        const climbFrac = Math.min(1, climbHeight / maxCamY);

        bg2X = -progX * maxShiftX;
        bg2Y = -Math.min(18, maxShiftY) * (1 - climbFrac);

        const bgDim2 = allow4kBg ? Math.min(MAX_BAKE_DIM, Math.max(maxDim, Math.ceil(drawW * this.dpr))) : maxDim;
        const baked2 = this._bakeLayer('bg2_4k', bg2, drawW, drawH, true, false, bgDim2, true);
        ctx.drawImage(baked2.canvas, bg2X, bg2Y, drawW, drawH);
      } else {
        ctx.fillStyle = this.cachedSkyGrad || '#050a18';
        ctx.fillRect(0, 0, vW, vH);
      }

      // 1.05 LAYER 1.05 — V24: REMOVED. The v23 moon-sky veil
      // ('screen' 0.15 over the whole frame) washed the painted
      // bg2 sky everywhere and its flat-sky circle hid the bridge
      // and clouds — the moon read as a pasted image in a box.
      // The painted sky is fully visible again; only the tight
      // moon disc (Layer 2.5) remains.

      // 1.5 LAYER 1.5 — V11: distant ruined city skyline (ChatGPT
      // asset, moon keyed out — see process_assets.py). Far layer
      // behind everything else: bottom-anchored to the background
      // bottom, aspect-preserved, full background width, half the
      // background's parallax (bg2X * 0.5) so it drifts slower than
      // the world — distant ruins move slower. It does NOT sway
      // (ruins don't sway); its life is the slow parallax as the
      // camera moves plus the clouds and fog drifting in front of
      // it. MEDIUM+ only (skipped on LOW). Missing image -> skipped.
      // NOTE: aspect is preserved, so the visible silhouette band
      // is ~35% of drawH at the horizon, not 22% — squashing it to
      // 22% would distort the cathedral. The band's top stays well
      // below the game's moon (moon bottom ~0.27 * drawH), and the
      // skyline's own moon-hole sits right of the game moon at
      // every camera position, so no second moon can appear.
      if (!isLow) {
        const skyImg = this.assets.get('s2_skyline_ruins');
        if (skyImg) {
          const skyW = drawW;
          const skyH = drawW * (skyImg.height / Math.max(1, skyImg.width));
          const skyX = bg2X * 0.5;
          const skyY = bg2Y + drawH - skyH;
          if (skyX + skyW > -30 && skyX < vW + 30) {
            const skyCap = allow4kBg ? Math.min(MAX_BAKE_DIM, Math.max(maxDim, Math.ceil(skyW * this.dpr))) : maxDim;
            const bSky = this._bakeLayer('s2_skyline_b', skyImg, Math.ceil(skyW), Math.ceil(skyH), false, false, skyCap, true);
            ctx.save();
            ctx.globalAlpha = 0.95;
            ctx.drawImage(bSky.canvas, skyX, skyY, skyW, skyH);
            ctx.restore();
          }
        }
      }

      // 2.0 BEAUTY (D-lite, procedural): gentle per-zone sky tint.
      // Two flat fills over the top of the far background only — zero
      // gradients, zero new art, skipped on LOW. The tint shifts as
      // Nero crosses each zone boundary (screen centre decides).
      if (!isLow) {
        const zoneTint = S2_ZONE_TINTS[s2ZoneIndex(camera.x + vW * 0.5)];
        ctx.fillStyle = `rgba(${zoneTint}, 0.12)`; // V35: 0.06 -> 0.12 — the zones must actually read
        ctx.fillRect(0, 0, vW, Math.ceil(vH * 0.30));
        ctx.fillStyle = `rgba(${zoneTint}, 0.06)`; // V35: 0.03 -> 0.06
        ctx.fillRect(0, Math.ceil(vH * 0.30), vW, Math.ceil(vH * 0.25));
      }

      // 2. LAYER 2 — Twinkling Midnight Stars & Dual Cinematic Shooting Stars (Ulkapatha)
      this._renderStarsAndMeteor(ctx, time, graphicsConfig);

      const moonScreenX = bg2X + drawW * this.moonAnchorU;
      const moonScreenY = bg2Y + drawH * this.moonAnchorV;
      const moonR = drawH * 0.114;
      const moonPulse = 0.90 + Math.sin(time * 1.35) * 0.10;

      // 2.5 LAYER 2.5 — SUBTLE SOFT LUNAR CORONA BEHIND CLOUDS (MEDIUM+ only; skipped on LOW!)
      // V25: the asset moon is GONE (Jalitha wants the ORIGINAL game's
      // moon back — the painted bg2 moon + this corona, exactly as v18).
      // The v23/v24 moon disc + glow are deleted; this block is the v18
      // code verbatim — no extra glow layers, no brightness changes.
      if (!isLow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const coronaR = moonR * (detailTier >= 2 ? 1.82 : 1.68);
        ctx.globalAlpha = (detailTier >= 2 ? 0.30 : 0.22) * moonPulse;
        ctx.drawImage(this.stampMoonCorona, moonScreenX - coronaR, moonScreenY - coronaR, coronaR * 2, coronaR * 2);
        if (!isFastDecor) {
          const haloR = moonR * 2.45;
          ctx.globalAlpha = (detailTier >= 2 ? 0.14 : 0.10) * moonPulse;
          ctx.drawImage(this.stampMoonHalo, moonScreenX - haloR, moonScreenY - haloR * 0.88, haloR * 2, haloR * 1.76);
        }
        ctx.restore();
      }
      // 3. LAYER 3 — RICH SOLID SMOOTH MOON CLOUDS IN FRONT OF MOON & CORONA (Tier-balanced 1 vs 2 layers!)
      const s2CloudImg = this.assets.get('s2_moon_clouds');
      if (s2CloudImg) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const mcH = Math.ceil(drawH * 0.35);
        const mcW = Math.ceil(mcH * (s2CloudImg.width / s2CloudImg.height));
        const mcY = bg2Y + drawH * 0.015;

        // 3A. Slower Mirrored Companion Upper Cloud Bank (HIGH / ULTRA / EXTREME only!)
        if (cloudLayers >= 2) {
          const mcH2 = Math.ceil(mcH * 0.88);
          const mcW2 = Math.ceil(mcW * 0.90);
          const bakedBack = this._bakeRichCloud('s2_moon_cl_back', s2CloudImg, mcW2, mcH2, 0.38, true, maxDim);
          const rawB = bg2X + mcW2 * 0.32 - (time * 1.85);
          const shiftB = ((rawB % mcW2) + mcW2) % mcW2;
          ctx.globalAlpha = 0.64;
          for (let x = shiftB - mcW2; x < vW + mcW2; x += mcW2) {
            if (x + mcW2 < -10 || x > vW + 10) continue;
            ctx.drawImage(bakedBack.canvas, x, mcY - drawH * 0.012, mcW2, mcH2);
          }
        }

        // 3B. Primary Rich Solid Sculpted Moon Clouds (ALL tiers; cleanly capped to maxDim!)
        const bakedMain = this._bakeRichCloud('s2_moon_cl_rich', s2CloudImg, mcW, mcH, isLow ? 0.45 : 0.70, false, maxDim);
        const rawM = bg2X + mcW * 0.16 - (time * 3.15);
        const shiftM = ((rawM % mcW) + mcW) % mcW;
        ctx.globalAlpha = isLow ? 0.92 : 0.98;
        for (let x = shiftM - mcW; x < vW + mcW; x += mcW) {
          if (x + mcW < -10 || x > vW + 10) continue;
          ctx.drawImage(bakedMain.canvas, x, mcY, mcW, mcH);
        }

        // 3C. Layered second cloud bank (MEDIUM+): same baked canvas, smaller,
        // higher, slower drift — fills the gaps so the sky reads as one
        // continuous, deep formation. Zero new assets, zero bake cost.
        if (!isLow) {
          const lw = Math.ceil(mcW * 0.78);
          const lh = Math.ceil(mcH * 0.78);
          const rawL = bg2X + mcW * 0.2 - (time * 2.2);
          const shiftL = ((rawL % mcW) + mcW) % mcW;
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.5;
          for (let x = shiftL - mcW; x < vW + mcW; x += mcW) {
            if (x + mcW < -10 || x > vW + 10) continue;
            ctx.drawImage(bakedMain.canvas, x, mcY - drawH * 0.04, lw, lh);
          }
          // Faint moonlit sheen on the cloud tops (screen blend, very low alpha).
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = 0.10;
          for (let x = shiftM - mcW; x < vW + mcW; x += mcW) {
            if (x + mcW < -10 || x > vW + 10) continue;
            ctx.drawImage(bakedMain.canvas, x, mcY - 3, mcW, mcH);
          }
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.restore();
      }

      // 4. LAYER 4 — 1:1 DPR PRE-BAKED GOTHIC CATHEDRAL SPIRES OCCLUDER (Strict maxDim on LOW/MED, 4K on HIGH+!)
      const cathFg = this.assets.get('s2_cathedral_fg');
      if (cathFg) {
        const cw = drawW * 0.5021;
        const ch = drawH * 0.5259;
        const cathCap = allow4kBg ? Math.min(MAX_BAKE_DIM, Math.max(maxDim, Math.ceil(cw * this.dpr))) : maxDim;
        const bCath = this._bakeLayer('s2_cath_fg_b', cathFg, Math.ceil(cw), Math.ceil(ch), false, false, cathCap, true);
        ctx.drawImage(bCath.canvas, bg2X + drawW * 0.4979, bg2Y + drawH * 0.0130, cw, ch);
      }

      // 4.5 LAYER 4.5 — BEAUTY (C-lite): distant ruined tree silhouettes.
      // MEDIUM+ only (skipped on LOW). Baked once via _bakeLayer, at
      // most 3 drawImages per frame, view-culled, gentle sway like
      // the Section 1 trees. Missing image -> that tree is skipped.
      // V10: the weeping willow (i === 1) also gets a dark cliff
      // pillar under its base (see below) — it floated in mid-air
      // over the waterfalls. The other two trees sit on dark ruins
      // already, so they get no pillar.
      if (!isLow && this.s2DistantTrees) {
        this._s2TreeSpawns.length = 0; // V23: leaf spawn points, rebuilt every frame
        const treeGust = 0.78 + Math.sin(time * 0.55) * 0.16 + Math.sin(time * 0.23 + 1.7) * 0.06; // V18: two-frequency gust
        for (let i = 0; i < this.s2DistantTrees.length; i++) {
          const tr = this.s2DistantTrees[i];
          const treeImg = this.assets.get(tr.key);
          if (!treeImg) continue;
          const th = drawH * tr.hFrac;
          const tw = th * (treeImg.width / Math.max(1, treeImg.height));
          const tx = bg2X + drawW * tr.u;
          const ty = bg2Y + drawH * tr.vBase;
          if (tx + tw < -30 || tx > vW + 30) continue;
          // V23: this tree's canopy top is a leaf spawn point —
          // leaves fall FROM the trees, not from random sky.
          this._s2TreeSpawns.push({ x: tx + tw * 0.5, y: ty - th });
          // V10 ANCHOR: the weeping willow (i === 1, s1_bg_tree_3 at
          // u 0.52) floated — its roots ended at vBase 0.58 in
          // mid-air over the Layer 5 waterfalls, with bright sky
          // behind them (the far image measures ~210 brightness
          // below its base, vs ~20-35 dark ruins below the other
          // two trees' bases). Draw a dark cliff pillar under the
          // willow's base, from ty down to the bottom of the
          // background: flat fills only, near-black indigo like the
          // other silhouettes, no gradients, no per-frame allocation
          // (3 fillRects + 1 shelf rect). The pillar is static
          // (cliffs don't sway) and centred on the trunk; the tree
          // is drawn over its top, and the Layer 5 waterfalls
          // (drawn after this layer) flow over it, so it reads as
          // the cliff the waterfall pours over. Inside the same
          // !isLow block as the trees, so LOW skips it too.
          if (i === 1) {
            // V15: Jalitha's ChatGPT pillar asset (s2_willow_pillar.png)
            // replaces the v10 flat fills + v14 moss/vine dressing — the
            // flat pillar read as a black bar below the willow. The asset
            // is a tall narrow gothic column (388x1342, aspect ~0.29).
            // V16: the v15 draw (76px wide, capital 6px under the trunk)
            // hid behind the 86px-wide main cascade (u 0.523) — only a
            // 16px strip showed beside the water, so the willow still
            // read as floating above the waterfall. Now the asset is
            // scaled 1.6x (aspect preserved, ~125px wide, ~434px tall)
            // so the stone shows on BOTH sides of the water, centred
            // 14px left of the tree's image centre (the trunk's base
            // centre sits ~6px left of image centre and the cascade
            // ~21px left, so -14 splits the offset), and the capital
            // tucks 14px under the trunk — no gap. The pillar stays a
            // single asset draw (never a flat bar); its bottom lands
            // ~325px below the screen, so its end is never visible.
            // The tree is drawn over its top and the Layer 5 waterfalls
            // flow over it. Missing image -> the old flat fills (so a
            // missing file never leaves the willow floating).
            const pilH = (bg2Y + drawH) - ty;
            const pilW = tw * 0.55;
            const pilCX = tx + tw * 0.5 - 14;
            const pilImg = this.assets.get('s2_willow_pillar');
            if (pilImg) {
              const aH = (pilH + 14) * 1.6;
              const aW = aH * (pilImg.width / Math.max(1, pilImg.height));
              ctx.drawImage(pilImg, pilCX - aW / 2, ty - 14, aW, aH);
            } else {
              ctx.fillStyle = 'rgba(7, 10, 24, 0.95)';
              ctx.fillRect(pilCX - pilW * 0.5, ty - 6, pilW, pilH + 6);
              ctx.fillStyle = 'rgba(10, 14, 30, 0.95)';
              ctx.fillRect(pilCX - pilW * 0.62, ty - 8, pilW * 1.24, 10);
            }
          }
          const bakedTree = this._bakeLayer('s2_dt_' + i, treeImg, Math.ceil(tw), Math.ceil(th), false, false, maxDim, true);
          const treeSway = (Math.sin(time * tr.swaySpeed + tr.phase) * tr.swayAmp) * treeGust;
          ctx.save();
          ctx.globalAlpha = 0.92;
          ctx.translate(tx + tw * 0.5, ty);
          ctx.transform(1, 0, treeSway, 1, 0, 0);
          if (tr.flip) ctx.scale(-1, 1);
          ctx.drawImage(bakedTree.canvas, -tw * 0.5, -th, tw, th);
          ctx.restore();
        }
      }

      // 5. LAYER 5 — REAL 4K FLOWING MULTI-TIER WATERFALLS (`s2_waterfall_tex.png` + foam + rising mist & spray!)
      this._renderS2Waterfalls(ctx, bg2X, bg2Y, drawW, drawH, time, graphicsConfig);

      // 6. LAYER 6 — SUBTLE VOLUMETRIC GOD-RAYS, LIGHTNING & CATHEDRAL ROSE WINDOW LIGHTING (MEDIUM+ only!)
      if (!isLow) {
        const cathScreenX = bg2X + drawW * this.cathedralAnchorU;
        const cathScreenY = bg2Y + drawH * this.cathedralAnchorV;
        const cathPulse = 0.68 + Math.sin(time * 2.1) * 0.32;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Distant storm cloud lightning flash (HIGH / ULTRA / EXTREME)
        if (graphicsConfig && graphicsConfig.lightning !== false && !isFastDecor && this.lightning.alpha > 0.01) {
          const flash = this.lightning.alpha * (0.55 + Math.abs(Math.sin(this.lightning.flickerPhase)) * 0.45);
          const lx = vW * this.lightning.xFrac;
          const ly = vH * this.lightning.yFrac;
          ctx.globalAlpha = flash * 0.58;
          ctx.drawImage(this.stampLightning, lx - 220, ly - 150, 440, 300);
        }

        // Grand Cathedral Rose Window luminous breathing pulse
        ctx.globalAlpha = (detailTier >= 2 ? 0.24 : 0.28) * cathPulse;
        ctx.drawImage(this.stampCathedral, cathScreenX - 88, cathScreenY - 88, 176, 176);

        // HIGH / ULTRA / EXTREMELY ULTRA: Cathedral Stained-Glass Shafts, Warm Tower Lanterns & Rising Echo Embers!
        if (detailTier >= 1) {
          this._renderCathedralArchitectureFX(ctx, bg2X, bg2Y, drawW, drawH, time, detailTier, moonScreenX, moonScreenY, moonPulse);
        }

        // V11: God-ray overlay (ChatGPT asset, alpha from
        // brightness) replaces the procedural moonbeam stamps on
        // V12: pulse raised 0.10-0.20 -> 0.18-0.32 — the v11 rays
        // were invisible on the phone.
        // MEDIUM+: the painted beams are prettier and carry their
        // own dust motes. Screen-space, anchored top-left, slow
        // diagonal drift + gentle alpha pulse — it stays alive
        // instead of sitting still. Same rays toggle as before
        // (rays: false disables it); LOW draws nothing here,
        // exactly as before.
        if (graphicsConfig && graphicsConfig.rays !== false) {
          const raysImg = this.assets.get('s2_godrays');
          if (raysImg) {
            const rayH = vH * 1.15;
            const rayW = rayH * (raysImg.width / Math.max(1, raysImg.height));
            const rayDrift = Math.sin(time * 0.45) * 12;
            const rayPulse = 0.34 + Math.sin(time * 0.8) * 0.07; // V14: 0.27-0.41, peak ~0.41 — Jalitha wants the rays brighter still (v12 was 0.18-0.32)
            const rayCap = allow4kBg ? Math.min(MAX_BAKE_DIM, Math.max(maxDim, Math.ceil(rayW * this.dpr))) : maxDim;
            const bRays = this._bakeLayer('s2_rays_b', raysImg, Math.ceil(rayW), Math.ceil(rayH), false, false, rayCap);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = rayPulse;
            ctx.drawImage(bRays.canvas, -30 + rayDrift, -30 + rayDrift * 0.5, rayW, rayH);
            ctx.restore();
          }
        }

        ctx.restore();
      }

      // 7. LAYER 7 — Live Soaring Bird Flocks silhouetted across the Moon & Cathedral Spires!
      this._renderBirds(ctx, camera, time, 1);
      // Occasional bat groups darting across the same sky (MEDIUM+ only).
      this._renderBats(ctx, camera, time, graphicsConfig);

      // 8. LAYER 8 — LIVELY WIND-SWAYING TREES (Active on ALL tiers — LOW to EXTREMELY ULTRA!)
      const s2Gust = 0.78 + Math.sin(time * 0.58) * 0.22;
      const tlImg = this.assets.get('s2_tree_left');
      if (tlImg) {
        const lw = drawW * 0.2875;
        const lh = drawH * 0.3380;
        if (bg2X + lw > -30 && bg2X < vW + 30) {
          const tlCap = allow4kBg ? Math.min(MAX_BAKE_DIM, Math.max(maxDim, Math.ceil(lw * this.dpr))) : maxDim;
          const bTL = this._bakeLayer('s2_tl_b', tlImg, Math.ceil(lw), Math.ceil(lh), false, false, tlCap);
          const pivX = bg2X + drawW * 0.01;
          const pivY = bg2Y + drawH * 0.14;
          const rot = (Math.sin(time * 1.42) * 0.030 + Math.sin(time * 3.05 + 0.7) * 0.010) * s2Gust;
          const skew = Math.sin(time * 1.42 - 0.45) * 0.018 * s2Gust;
          ctx.save();
          ctx.translate(pivX, pivY);
          ctx.rotate(rot);
          ctx.transform(1, 0, skew, 1, 0, 0);
          ctx.drawImage(bTL.canvas, bg2X - pivX, bg2Y - pivY, lw, lh);
          ctx.restore();
        }
      }
      const trImg = this.assets.get('s2_tree_right');
      if (trImg) {
        const rx = bg2X + drawW * 0.8646;
        const ry = bg2Y + drawH * 0.3833;
        const rw = drawW * 0.1354;
        const rh = drawH * 0.3352;
        if (rx + rw > -30 && rx < vW + 30) {
          const trCap = allow4kBg ? Math.min(MAX_BAKE_DIM, Math.max(maxDim, Math.ceil(rw * this.dpr))) : maxDim;
          const bTR = this._bakeLayer('s2_tr_b', trImg, Math.ceil(rw), Math.ceil(rh), false, false, trCap);
          const rot = (Math.sin(time * 1.55 + 2.4) * 0.036 + Math.sin(time * 3.15 + 1.1) * 0.011) * s2Gust;
          const skew = Math.sin(time * 1.55 + 1.9) * 0.016 * s2Gust;
          ctx.save();
          ctx.translate(rx + rw, ry + rh * 0.55);
          ctx.rotate(rot);
          ctx.transform(1, 0, skew, 1, 0, 0);
          ctx.drawImage(bTR.canvas, -rw, -rh * 0.55, rw, rh);
          ctx.restore();
        }
      }

      // 9. LAYER 9 — Colossal Spectral Blue Echo Titan in the Distant Misty Valley!
      this._renderEchoTitan(ctx, camera, time, graphicsConfig);

      // 10. LAYER 10 — Deep Chasm Water Reflection (Shimmer on HIGH+ only!)
      const noShimmer = isLow || (graphicsConfig && graphicsConfig.chasmShimmer === false);
      this._renderChasmWaterReflection(ctx, camera, level, time, noShimmer);

      // 10.5 LAYER 10.5 — V25: ONE big fern tuft + ONE wide vine
      // garland (single static images, code slice-sway). Background
      // decor, world-locked, ALL presets.
      this._renderS2Plants(ctx, camera, time, vW, vH);
      // V26: hanging vines (4 vertical vines, one sheet, same slice-sway).
      this._renderS2VinesHanging(ctx, camera, time, vW, vH);
    }

    // REAL 4K Flowing Multi-Tier Distant Waterfalls using `s2_waterfall_tex.png` (Dual-speed turbulent water + crest foam + mist & spray!)
    _renderS2Waterfalls(ctx, bgX, bgY, drawW, drawH, time, graphicsConfig) {
      if (!this.s2Waterfalls) return;
      const detailTier = (graphicsConfig && graphicsConfig.detailLevel) ? graphicsConfig.detailLevel : 0;
      const isLow = !!(graphicsConfig && (graphicsConfig.lowRam || graphicsConfig.label === 'LOW'));
      const vW = this.viewWidth;
      const vH = this.viewHeight;
      const wfTex = this.assets.get('s2_waterfall_tex');

      const wfMode = (graphicsConfig && graphicsConfig.waterfallMode) || (isLow ? 'low' : (detailTier >= 1 ? 'high' : 'medium'));
      const isWfLow = wfMode === 'low';
      const isWfMed = wfMode === 'medium';
      const singleBufMode = isWfLow || isWfMed;

      if (wfTex && this._wfCtx && this._wfS2VertMask) {
        const activeBufA = isWfLow ? this._wfBufLow : (isWfMed ? this._wfBufMed : this._wfBuf);
        const activeCtxA = isWfLow ? this._wfCtxLow : (isWfMed ? this._wfCtxMed : this._wfCtx);
        const activeMask = isWfLow ? this._wfS2VertMaskLow : (isWfMed ? this._wfS2VertMaskMed : this._wfS2VertMask);
        const bw = activeBufA.width;
        const bh = activeBufA.height;

        // Check which waterfalls are actually visible before touching any offscreen buffer!
        let needBufA = false;
        let needBufB = false;
        for (let k = 0; k < this.s2Waterfalls.length; k++) {
          const wf = this.s2Waterfalls[k];
          const wx = bgX + wf.u * drawW;
          const ww = wf.wFrac * drawW;
          const y1 = bgY + wf.yTop * drawH;
          const y2 = bgY + wf.yBot * drawH;
          if (wx + ww < -50 || wx > vW + 50 || y1 > vH + 40 || y2 < -40) continue;
          if (singleBufMode || k % 2 === 0) needBufA = true;
          else needBufB = true;
        }

        const composeSharedBuf = (wctx, speedBase, phaseOff) => {
          wctx.globalCompositeOperation = 'source-over';
          wctx.globalAlpha = 1;
          wctx.clearRect(0, 0, bw, bh);

          const scaleRatio = bh / 512;
          const scrollA = ((time * speedBase * 1.45 * scaleRatio + phaseOff * scaleRatio) % bh + bh) % bh;
          wctx.globalAlpha = 0.94;
          wctx.drawImage(wfTex, 0, scrollA - bh, bw, bh);
          wctx.drawImage(wfTex, 0, scrollA, bw, bh);

          if (!singleBufMode) {
            const scrollB = ((time * speedBase * 2.15 * scaleRatio + phaseOff * 1.6 * scaleRatio) % bh + bh) % bh;
            wctx.save();
            wctx.globalCompositeOperation = 'screen';
            wctx.globalAlpha = detailTier >= 2 ? 0.54 : 0.42;
            wctx.translate(bw, 0);
            wctx.scale(-1, 1);
            wctx.drawImage(wfTex, 0, scrollB - bh, bw, bh);
            wctx.drawImage(wfTex, 0, scrollB, bw, bh);
            wctx.restore();
          }

          wctx.globalCompositeOperation = 'destination-in';
          wctx.globalAlpha = 1;
          wctx.fillStyle = activeMask;
          wctx.fillRect(0, 0, bw, bh);
          wctx.globalCompositeOperation = 'source-over';
        };

        const composeStep = isWfLow ? 0.066 : (isWfMed ? 0.045 : 0.032);
        const shouldRecompose =
          (time - this._wfLastComposeTime) >= composeStep ||
          this._wfLastComposeTime > time ||
          this._wfLastIsLow !== wfMode ||
          this._wfLastTier !== detailTier;
        if (shouldRecompose && (needBufA || needBufB)) {
          this._wfLastComposeTime = time;
          this._wfLastIsLow = wfMode;
          this._wfLastTier = detailTier;
          composeSharedBuf(activeCtxA, 146, 0);
          if (!singleBufMode && this._wfCtxB) composeSharedBuf(this._wfCtxB, 132, 239);
        }

        if (needBufA || needBufB) {
          // PASS 1: Blit all visible waterfalls in a single source-over batch (128p on LOW, 192p on MED, 4K HD on HIGH+)
          ctx.save();
          ctx.globalAlpha = isWfLow ? 0.86 : 0.94;
          for (let k = 0; k < this.s2Waterfalls.length; k++) {
            const wf = this.s2Waterfalls[k];
            const wx = bgX + wf.u * drawW;
            const ww = wf.wFrac * drawW;
            const y1 = bgY + wf.yTop * drawH;
            const y2 = bgY + wf.yBot * drawH;
            const wh = y2 - y1;
            if (wx + ww < -50 || wx > vW + 50 || y1 > vH + 40 || y2 < -40) continue;
            const padX = ww * 0.14;
            const padY = wh * 0.04;
            const srcBuf = (singleBufMode || k % 2 === 0 || !this._wfBufB) ? activeBufA : this._wfBufB;
            ctx.drawImage(srcBuf, wx - padX, y1 - padY, ww + padX * 2, wh + padY * 2.2);
          }

          // PASS 2: Waterfall crest foam & plunge-pool glows (Skipped on LOW; crest only on MED; full on HIGH+)
          if (!isWfLow) {
            ctx.globalCompositeOperation = 'lighter';
            const crestH = isWfMed ? 9 : (11 + (detailTier >= 2 ? 3 : 0));
            for (let k = 0; k < this.s2Waterfalls.length; k++) {
              const wf = this.s2Waterfalls[k];
              const wx = bgX + wf.u * drawW;
              const ww = wf.wFrac * drawW;
              const y1 = bgY + wf.yTop * drawH;
              const y2 = bgY + wf.yBot * drawH;
              if (wx + ww < -50 || wx > vW + 50 || y1 > vH + 40 || y2 < -40) continue;
              const veilPulse = 0.85 + Math.sin(time * 2.5 + k * 1.3) * 0.15;
              const crestW = ww * 1.22;
              ctx.globalAlpha = (isWfMed ? 0.24 : (detailTier >= 2 ? 0.36 : 0.30)) * veilPulse;
              ctx.drawImage(this.stampIce, wx + ww * 0.5 - crestW * 0.5, y1 - crestH * 0.42, crestW, crestH);
              if (!isWfMed) {
                const poolR = Math.max(20, ww * 0.90);
                ctx.globalAlpha = (detailTier >= 2 ? 0.28 : 0.22) * veilPulse;
                ctx.drawImage(this.stampCathedral, wx + ww * 0.5 - poolR, y2 - poolR * 0.52, poolR * 2, poolR * 1.1);
              }
            }
          }
          ctx.restore();
        }
      } else {
        // Graceful fallback if s2_waterfall_tex is absent
        const streakMult = (graphicsConfig && graphicsConfig.waterfallStreaks) || 1.0;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < this.s2Waterfalls.length; k++) {
          const wf = this.s2Waterfalls[k];
          const wx = bgX + wf.u * drawW;
          const ww = wf.wFrac * drawW;
          const y1 = bgY + wf.yTop * drawH;
          const y2 = bgY + wf.yBot * drawH;
          const wh = y2 - y1;
          if (wx + ww < -50 || wx > vW + 50 || y1 > vH + 40 || y2 < -40) continue;
          const count = Math.max(3, Math.round(wf.streaks * streakMult));
          for (let i = 0; i < count; i++) {
            const sx = wx + ((i + 0.5) / count) * ww;
            const travel = (time * wf.speed + i * 47 + k * 29) % (wh + 30);
            const sy = y1 + travel - 24;
            const top = Math.max(y1, sy);
            const bot = Math.min(y2, sy + wh * 0.42);
            if (bot > top + 2) {
              ctx.globalAlpha = 0.45;
              ctx.drawImage(this.stampStreak, sx - 2.5, top, 5, bot - top);
            }
          }
        }
        ctx.restore();
      }

      // Billowing Plunge-Pool Mist Puffs + Sparkling Leaping Water Spray Droplets!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (this.s2WaterfallMist) {
        const mistLimit = isWfLow ? 6 : (isWfMed ? 10 : (detailTier >= 3 ? this.s2WaterfallMist.length : (detailTier >= 2 ? 22 : 16)));
        for (let i = 0; i < mistLimit; i++) {
          const puff = this.s2WaterfallMist[i];
          const wf = puff.wf;
          const px = bgX + (wf.u + wf.wFrac * 0.5 + puff.offsetU) * drawW + Math.sin(time * 1.6 + puff.phase) * 8;
          const py = bgY + wf.yBot * drawH - puff.life * 22;
          if (px < -60 || px > vW + 60 || py < -60 || py > vH + 60) continue;
          const r = puff.size * (0.68 + puff.life * 0.88);
          ctx.globalAlpha = Math.sin(puff.life * Math.PI) * (detailTier >= 2 ? 0.36 : 0.26);
          ctx.drawImage(this.stampIce, px - r, py - r, r * 2, r * 2);
        }
      }

      if (!isLow && detailTier >= 1 && this.s2WaterfallSpray) {
        const sprayLimit = detailTier >= 3 ? this.s2WaterfallSpray.length : (detailTier === 2 ? 20 : 12);
        ctx.fillStyle = '#e0f2fe';
        for (let i = 0; i < sprayLimit; i++) {
          const sp = this.s2WaterfallSpray[i];
          const wf = sp.wf;
          const p = sp.life;
          const sx = bgX + (wf.u + wf.wFrac * 0.5 + sp.offsetU) * drawW + sp.driftX * p;
          const sy = bgY + wf.yBot * drawH - Math.sin(p * Math.PI) * sp.arcH;
          if (sx < -20 || sx > vW + 20 || sy < -20 || sy > vH + 20) continue;
          ctx.globalAlpha = Math.sin(p * Math.PI) * (detailTier >= 2 ? 0.88 : 0.68);
          ctx.fillRect(sx - sp.size * 0.5, sy - sp.size * 0.5, sp.size, sp.size);
        }
      }
      ctx.restore();
    }

    // Renders Gothic Cathedral window glows, volumetric light shafts, spire beacons & rising embers (HIGH / ULTRA / EXTREME ONLY)
    _renderCathedralArchitectureFX(ctx, bgX, bgY, drawW, drawH, time, detailTier, moonX, moonY, moonPulse) {
      // 1. Soft Moonlight Cathedral Silhouette Back-Halo (separates distant spires from clouds!)
      const haloX = bgX + drawW * this.cathedralAnchorU;
      const haloY = bgY + drawH * this.cathedralAnchorV;
      const haloPulse = 0.80 + Math.sin(time * 1.45) * 0.20;
      ctx.globalAlpha = (detailTier >= 3 ? 0.28 : (detailTier === 2 ? 0.22 : 0.16)) * haloPulse;
      ctx.drawImage(this.stampVioletAura, haloX - 205, haloY - 170, 410, 340);

      // 2. Cathedral Stained-Glass Windows, Volumetric Light Shafts & Distant Warm Tower Lanterns (Balanced — Zero White Blowout!)
      const wins = this.cathedralWindows;
      for (let i = 0; i < wins.length; i++) {
        const w = wins[i];
        if (w.minTier > detailTier) continue;

        const wx = bgX + drawW * w.u;
        const wy = bgY + drawH * w.v;
        if (wx < -140 || wx > this.viewWidth + 140) continue;

        const isWarm = w.col === 'warm';
        const pulse = isWarm
          ? (0.70 + Math.sin(time * w.speed + w.phase) * 0.16 + Math.sin(time * 11.4 + w.phase) * 0.10)
          : (0.76 + Math.sin(time * w.speed + w.phase) * 0.24);

        const stamp = isWarm
          ? this.stampWarmWindow
          : (w.col === 'violet' ? this.stampVioletAura : (w.col === 'ice' ? this.stampMoonCore : this.stampCathedral));

        const rScale = isWarm ? 0.68 : (detailTier >= 3 ? 1.02 : (detailTier === 2 ? 0.96 : 0.90));
        const r = w.r * rScale * (0.93 + pulse * 0.10);
        ctx.globalAlpha = (isWarm ? 0.24 : (detailTier >= 3 ? 0.30 : 0.26)) * pulse;
        ctx.drawImage(stamp, wx - r, wy - r, r * 2, r * 2);

        // Subtle stained-glass core accent (preserves Gothic Rose Window tracery detail!)
        const coreR = r * 0.30;
        ctx.globalAlpha = (isWarm ? 0.22 : (detailTier >= 3 ? 0.22 : 0.20)) * pulse;
        ctx.drawImage(isWarm ? this.stampFireflyWarm : this.stampIce, wx - coreR, wy - coreR, coreR * 2, coreR * 2);

        // Volumetric Light Shaft streaming outward from the Gothic arched windows
        if (w.shaftLen) {
          const allowShaft = detailTier >= 3 || (detailTier === 2 && w.minTier <= 2) || (detailTier === 1 && i < 2);
          if (allowShaft) {
            const sLen = w.shaftLen * (detailTier >= 3 ? 1.12 : 1.0);
            const sW = w.shaftW * (detailTier >= 3 ? 1.08 : 1.0);
            ctx.save();
            ctx.translate(wx, wy);
            ctx.rotate(w.shaftAngle + Math.sin(time * 0.65 + w.phase) * 0.03);
            ctx.globalAlpha = (detailTier >= 3 ? 0.42 : (detailTier === 2 ? 0.34 : 0.28)) * pulse;
            ctx.drawImage(this.stampCathedralShaft, -sW * 0.5, -10, sW, sLen);
            ctx.restore();
          }
        }
      }

      // 3. ULTRA & EXTREMELY ULTRA: Rising Echo Embers & Sparks floating upward from the Cathedral towers!
      if (detailTier >= 2 && this.cathedralEmbers) {
        for (let i = 0; i < this.cathedralEmbers.length; i++) {
          const em = this.cathedralEmbers[i];
          if (em.extremeOnly && detailTier < 3) continue;

          const cycle = (em.v - time * em.speedV) % 0.62;
          const vNorm = cycle < 0 ? cycle + 0.62 : cycle;
          const ey = bgY + drawH * (0.18 + vNorm);
          const ex = bgX + drawW * (this.cathedralAnchorU + em.uOffset) + Math.sin(time * 1.8 + em.phase) * 14;
          if (ex < -20 || ex > this.viewWidth + 20) continue;

          const lifeAlpha = Math.sin((vNorm / 0.62) * Math.PI);
          const gr = em.size * 5.2;
          ctx.globalAlpha = lifeAlpha * (detailTier >= 3 ? 0.68 : 0.50);
          ctx.drawImage(em.warm ? this.stampFireflyWarm : this.stampFireflyCyan, ex - gr, ey - gr, gr * 2, gr * 2);

          ctx.globalAlpha = lifeAlpha * 0.92;
          ctx.fillStyle = em.warm ? '#fef08a' : '#e0f2fe';
          ctx.fillRect(ex - em.size * 0.5, ey - em.size * 0.5, em.size, em.size);
        }
      }

      // 4. EXTREMELY ULTRA ONLY: Atmospheric Moon Anamorphic Horizon Flare + Distant Horizon Mist Shimmer
      if (detailTier >= 3) {
        ctx.globalAlpha = 0.14 * moonPulse;
        ctx.drawImage(this.stampMoonCore, moonX - 220, moonY - 18, 440, 36);
        ctx.globalAlpha = 0.15 * haloPulse;
        ctx.drawImage(this.stampCathedral, bgX + drawW * 0.52, bgY + drawH * 0.66, drawW * 0.42, 95);
      }
    }

    _renderStarsAndMeteor(ctx, time, graphicsConfig) {
      const starCap = (graphicsConfig && graphicsConfig.starCount !== undefined) ? graphicsConfig.starCount : this.stars.length;
      const meteorCap = (graphicsConfig && graphicsConfig.meteorCount !== undefined) ? graphicsConfig.meteorCount : 2;
      ctx.save();
      ctx.fillStyle = '#e0f2fe';
      const sLim = Math.min(this.stars.length, starCap);
      for (let i = 0; i < sLim; i++) {
        const s = this.stars[i];
        const tw = 0.32 + (Math.sin(time * s.speed + s.phase) + 1) * 0.34;
        ctx.globalAlpha = tw;
        ctx.fillRect(s.u * this.viewWidth, s.v * this.viewHeight, s.size, s.size);
        if (s.size >= 2.1) {
          // A few bright hero stars get a faint slow cross glint.
          ctx.globalAlpha = tw * 0.45;
          const gx = s.u * this.viewWidth;
          const gy = s.v * this.viewHeight;
          ctx.fillRect(gx - 3, gy - 0.5, 6, 1);
          ctx.fillRect(gx - 0.5, gy - 3, 1, 6);
        }
      }

      const meteors = [this.shootingStar, this.shootingStar2];
      const mLim = Math.min(meteors.length, meteorCap);
      for (let mi = 0; mi < mLim; mi++) {
        const st = meteors[mi];
        if (!st || !st.active) continue;
        const prog = st.life / Math.max(0.01, st.maxLife);
        const alpha = Math.sin(prog * Math.PI);
        const tailX = st.x - st.vx * 0.17;
        const tailY = st.y - st.vy * 0.17;

        ctx.globalCompositeOperation = 'lighter';
        // Outer luminous cyan starlight trail
        ctx.globalAlpha = alpha * 0.48;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        // Crisp bright silver-white core streak
        ctx.globalAlpha = alpha * 0.96;
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - st.vx * 0.11, st.y - st.vy * 0.11);
        ctx.stroke();

        // Glowing meteor head halo + hot white core
        ctx.globalAlpha = alpha * 0.85;
        ctx.drawImage(this.stampIce, st.x - 10, st.y - 10, 20, 20);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(st.x - 1.6, st.y - 1.6, 3.2, 3.2);
      }
      ctx.restore();
    }

    _renderChasmWaterReflection(ctx, camera, level, time, lowRam = false) {
      const waterScreenY = (level.worldHeight - 40) - camera.y;
      if (waterScreenY >= this.viewHeight) return;

      // Soft mist-blended abyssal depth fade (zero hard horizontal dark line!)
      const fadeTopY = waterScreenY - 26;
      const waterH = Math.max(0, this.viewHeight - fadeTopY);
      ctx.drawImage(this.stampWater, 0, fadeTopY, this.viewWidth, waterH);

      if (lowRam) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 8; i++) {
        const baseX = ((i * 134 - camera.x * 0.45) % (this.viewWidth + 140) + (this.viewWidth + 140)) % (this.viewWidth + 140) - 70;
        const ry = waterScreenY + 14 + (i % 3) * 8;
        if (ry > this.viewHeight) continue;
        const rw = 22 + ((i * 19) % 34) + Math.sin(time * 2.4 + i) * 6;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(186, 230, 253, 0.12)' : 'rgba(56, 189, 248, 0.09)';
        ctx.fillRect(baseX, ry, rw, 1.4);
      }
      ctx.restore();
    }

    // Realistic Organic Cascading Waterfalls (ZERO hard-edged boxes! Feathered veil + layered flowing ribbons + crest foam + splash mist!)
    _renderWaterfalls(ctx, bgX, drawW, time, graphicsConfig) {
      const streakMult = graphicsConfig.waterfallStreaks || 1.0;
      const detailTier = graphicsConfig.detailLevel || 0;
      const isLow = !!graphicsConfig.lowRam;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let k = 0; k < this.waterfalls.length; k++) {
        const wf = this.waterfalls[k];
        const wx = bgX + wf.u * drawW;
        const ww = wf.wFrac * drawW;
        const y1 = wf.yTop * this.viewHeight;
        const y2 = wf.yBot * this.viewHeight;
        const wh = y2 - y1;
        if (wx + ww < -60 || wx > this.viewWidth + 60) continue;

        // 1. Soft 2D-Feathered Organic Water Veil (softly overflows bounds so ZERO sharp box edge ever appears!)
        const veilPulse = 0.85 + Math.sin(time * 2.4 + k * 1.3) * 0.15;
        ctx.globalAlpha = (isLow ? 0.36 : (detailTier >= 2 ? 0.68 : 0.52)) * veilPulse;
        ctx.drawImage(this.stampShimmer, wx - ww * 0.28, y1 - wh * 0.08, ww * 1.56, wh * 1.18);

        // 2. Layered Flowing Silk Water Ribbons (2 depth speeds: wide soft body flow + fast frothy white highlights!)
        const count = Math.max(3, Math.round(wf.streaks * streakMult * 1.25));
        for (let i = 0; i < count; i++) {
          const colRatio = (i + 0.5) / count;
          const isFastHighlight = i % 2 === 0;
          const sway = Math.sin(time * (isFastHighlight ? 3.4 : 2.1) + i * 1.7 + k) * (ww * 0.045);
          const sx = wx + colRatio * ww + sway;

          const speedScale = isFastHighlight ? (1.02 + (i % 3) * 0.14) : (0.68 + (i % 3) * 0.10);
          const streakLen = wh * (isFastHighlight ? (0.34 + ((i * 17) % 7) * 0.03) : (0.52 + ((i * 13) % 6) * 0.03));
          const span = wh + streakLen * 0.85;
          const travel = (time * wf.speed * speedScale + i * 53 + k * 31) % span;
          const sy = y1 + travel - streakLen * 0.75;

          const top = Math.max(y1 - 4, sy);
          const bot = Math.min(y2 + 6, sy + streakLen);
          if (bot > top + 2) {
            // Smooth fade-in at cliff lip & fade-out into splash mist at plunge pool!
            const midY = (top + bot) * 0.5;
            const normPos = Math.max(0, Math.min(1, (midY - y1) / Math.max(1, wh)));
            const edgeFade = Math.sin(normPos * Math.PI);
            const sw = isFastHighlight ? (3.8 + (i % 3) * 1.4) : (7.5 + (i % 3) * 2.2);
            const baseA = isFastHighlight ? (detailTier >= 2 ? 0.72 : 0.56) : (detailTier >= 2 ? 0.34 : 0.26);
            ctx.globalAlpha = baseA * (0.35 + edgeFade * 0.65);
            ctx.drawImage(this.stampStreak, sx - sw * 0.5, top, sw, bot - top);
          }
        }

        // 3. Top Cliff-Lip Foaming Crest Shimmer & Soft Bottom Plunge-Pool Halo (HIGH / ULTRA / EXTREME)
        if (!isLow) {
          const crestW = ww * 1.15;
          const crestH = 12 + (detailTier >= 2 ? 5 : 0);
          ctx.globalAlpha = (detailTier >= 2 ? 0.42 : 0.26) * veilPulse;
          ctx.drawImage(this.stampIce, wx + ww * 0.5 - crestW * 0.5, y1 - crestH * 0.45, crestW, crestH);

          const poolR = Math.max(22, ww * 0.95);
          ctx.globalAlpha = (detailTier >= 2 ? 0.36 : 0.24) * veilPulse;
          ctx.drawImage(this.stampCathedral, wx + ww * 0.5 - poolR, y2 - poolR * 0.55, poolR * 2, poolR * 1.1);
        }
      }

      // 4. Rising Billowing Plunge-Pool Mist Clouds (scales smoothly with graphics preset!)
      const mistLimit = isLow ? 8 : (detailTier >= 3 ? this.waterfallMist.length : (detailTier >= 2 ? 18 : 13));
      for (let i = 0; i < mistLimit; i++) {
        const puff = this.waterfallMist[i];
        const wf = puff.wf;
        const px = bgX + (wf.u + wf.wFrac * 0.5 + puff.offsetU) * drawW + Math.sin(time * 1.7 + puff.phase) * 9;
        if (px < -70 || px > this.viewWidth + 70) continue;
        const py = wf.yBot * this.viewHeight - puff.life * 26;
        const r = puff.size * (0.68 + puff.life * 0.85);
        const alpha = Math.sin(puff.life * Math.PI) * (detailTier >= 2 ? 0.34 : 0.24);
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.stampIce, px - r, py - r, r * 2, r * 2);
      }

      // 5. Sparkling Leaping Water Spray Droplets bouncing up at Waterfall Base (HIGH / ULTRA / EXTREME)
      if (!isLow && detailTier >= 1 && this.waterfallSpray) {
        const sprayLimit = detailTier >= 3 ? this.waterfallSpray.length : (detailTier === 2 ? 18 : 11);
        ctx.fillStyle = '#e0f2fe';
        for (let i = 0; i < sprayLimit; i++) {
          const sp = this.waterfallSpray[i];
          const wf = sp.wf;
          const p = sp.life;
          const sx = bgX + (wf.u + wf.wFrac * 0.5 + sp.offsetU) * drawW + sp.driftX * p;
          if (sx < -20 || sx > this.viewWidth + 20) continue;
          const sy = wf.yBot * this.viewHeight - Math.sin(p * Math.PI) * sp.arcH;
          ctx.globalAlpha = Math.sin(p * Math.PI) * (detailTier >= 2 ? 0.85 : 0.65);
          ctx.fillRect(sx - sp.size * 0.5, sy - sp.size * 0.5, sp.size, sp.size);
        }
      }

      ctx.restore();
    }

    _renderBirds(ctx, camera, time, stride = 1) {
      const vW = this.viewWidth;
      ctx.save();
      ctx.lineCap = 'round';

      // Single batched path for distant birds + single batched path for near birds (12 strokes -> 2!)
      for (let pass = 0; pass < 2; pass++) {
        const wantNear = pass === 1;
        ctx.strokeStyle = wantNear ? '#060d1f' : 'rgba(11, 23, 50, 0.82)';
        ctx.lineWidth = wantNear ? 2.0 : 1.4;
        ctx.beginPath();
        let any = false;
        for (let i = 0; i < this.birds.length; i += stride) {
          const b = this.birds[i];
          if ((b.depth > 0.35) !== wantNear) continue;
          const sx = b.x - camera.x * b.depth;
          if (sx < -40 || sx > vW + 40) continue;
          const sy = b.y + Math.sin(time * 1.6 + b.phase) * b.bobAmp;
          const wingY = Math.sin(time * b.flapSpeed + b.phase) * b.size * 0.92;
          const w = b.size;
          ctx.moveTo(sx - w, sy - wingY * 0.65);
          ctx.quadraticCurveTo(sx - w * 0.45, sy - wingY - w * 0.35, sx, sy);
          ctx.quadraticCurveTo(sx + w * 0.45, sy - wingY - w * 0.35, sx + w, sy - wingY * 0.65);
          any = true;
        }
        if (any) ctx.stroke();
      }
      ctx.restore();
    }

    // Occasional bat groups (MEDIUM+ only — LOW keeps the sky clean for FPS).
    // Darker, smaller and faster than birds, with an erratic darting bob.
    // One batched path for the whole group: ~6 strokes total, negligible cost.
    _renderBats(ctx, camera, time, graphicsConfig) {
      const isLow = !!(graphicsConfig && (graphicsConfig.lowRam || graphicsConfig.label === 'LOW'));
      if (isLow || !this.bats || !this.batGroups) return;
      const detailTier = (graphicsConfig && graphicsConfig.detailLevel) ? graphicsConfig.detailLevel : 0;
      const groupLimit = detailTier >= 2 ? this.batGroups.length : 1;
      const vW = this.viewWidth;
      ctx.save();
      ctx.strokeStyle = '#04081a';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      let any = false;
      for (let i = 0; i < this.bats.length; i++) {
        const b = this.bats[i];
        if (b.group >= groupLimit) continue;
        if (this.batGroups[b.group] && this.batGroups[b.group].away > 0) continue;
        const sx = b.x - camera.x * b.depth;
        if (sx < -50 || sx > vW + 50) continue;
        const sy = b.y + Math.sin(time * 5.3 + b.dartPhase) * 5 + Math.sin(time * 1.6 + b.phase) * 2.5;
        const wingY = Math.sin(time * b.flapSpeed + b.phase) * b.size * 1.15;
        const w = b.size;
        ctx.moveTo(sx - w, sy - wingY * 0.5);
        ctx.quadraticCurveTo(sx - w * 0.4, sy - wingY - w * 0.4, sx, sy);
        ctx.quadraticCurveTo(sx + w * 0.4, sy - wingY - w * 0.4, sx + w, sy - wingY * 0.5);
        any = true;
      }
      if (any) ctx.stroke();
      ctx.restore();
    }

    renderForeground(ctx, camera, time, graphicsConfig) {
      const bloom = !!(graphicsConfig && graphicsConfig.bloom);
      const isLow = !!(graphicsConfig && (graphicsConfig.lowRam || graphicsConfig.label === 'LOW'));
      const isFast = !!(graphicsConfig && graphicsConfig.fastDecor);
      const envFx = graphicsConfig ? (graphicsConfig.envFx !== false) : true;
      const detailTier = (graphicsConfig && graphicsConfig.detailLevel) ? graphicsConfig.detailLevel : 0;

      // 1. Live Falling 3D-Fluttering Leaves:
      //    Section 01 -> Royal Purple, Violet, Lavender + Glowing Blue/Cyan Leaves!
      //    Section 02 -> Sakura Rose, Orchid Pink & Violet Petals/Leaves!
      const glowQueue = this._glowLeafQueue;
      glowQueue.length = 0;

      if (envFx) {
        const isS1 = this.activeSection === 1;
        this._buildAtlasLeafStamps(); // V23: 8 atlas leaves join the S2 set (lazy, once loaded)
        const activeSet = (isS1 && this.s1LeafStamps) ? this.s1LeafStamps : this.leafStamps;
        let leafCount = (graphicsConfig && graphicsConfig.leafCount !== undefined)
          ? graphicsConfig.leafCount
          : (isLow ? 8 : (detailTier >= 3 ? 60 : (detailTier === 2 ? 48 : (detailTier === 1 ? 36 : 18))));
        // V31: Section 1 gets MORE beautiful falling leaves (Jalitha)
        // — +12 on top of the preset count (capped at the 60-leaf
        // array), so the moonlit forest cliff feels alive. Section 2
        // counts are unchanged.
        // V38: S1 bonus +12 -> +30 and the leaf array 60 -> 78, so
        // EVERY preset renders exactly ~18 more leaves in S1
        // (e.g. MEDIUM 44 -> 62, LOW 26 -> 44, EXTREME 60 -> 78).
        // Section 2 counts are unchanged (no bonus there).
        if (isS1) leafCount = Math.min(this.leaves.length, leafCount + 30);
        const allowLeafGlow = graphicsConfig && graphicsConfig.leafGlow !== undefined ? !!graphicsConfig.leafGlow : (detailTier >= 1);
        // BEAUTY (C-lite): in Section 2 the petal mix shifts with the
        // zone (pink outskirts -> violet courtyard) — one integer
        // added to the stamp index, zero new art. Section 1: shift 0.
        const zoneShift = this.activeSection === 2
          ? s2ZoneIndex(camera.x + (this.viewWidth || 960) * 0.5)
          : 0;
        const limit = Math.min(this.leaves.length, leafCount);
        const vW = this.viewWidth;
        const baseSz = isS1 ? 19 : 16; // V31: S1 leaves a touch bigger (was 17.5) — more beautiful falling leaves

        // PASS A: Draw falling leaves cleanly (fast unrotated draw on LOW; full 3D flutter on MEDIUM+)
        for (let i = 0; i < limit; i++) {
          const lf = this.leaves[i];
          const sx = ((lf.x - camera.x * lf.depth) % 1500 + 1500) % 1500 - 50;
          if (sx < -24 || sx > vW + 24) continue;

          const sIdx = (lf.stampIdx + zoneShift) % activeSet.length;
          const stamp = activeSet[sIdx];
          const sz = baseSz * lf.scale;

          if (isLow) {
            ctx.drawImage(stamp, sx - sz * 0.5, lf.y - sz * 0.5, sz, sz);
          } else {
            const flutterY = 0.34 + Math.abs(Math.cos(lf.flutterPhase)) * 0.66;
            ctx.save();
            ctx.translate(sx, lf.y);
            ctx.rotate(lf.rot);
            ctx.scale(1, flutterY);
            ctx.globalAlpha = lf.depth < 1 ? 0.78 : 0.94;
            ctx.drawImage(stamp, -sz * 0.5, -sz * 0.5, sz, sz);
            ctx.restore();
          }

          const isBlueLeaf = isS1 && sIdx >= 3;
          if (allowLeafGlow && (lf.glow || isBlueLeaf)) {
            glowQueue.push(sx, lf.y, sz, lf.flutterPhase, isBlueLeaf ? 1 : 0);
          }
        }

        // PASS B: Single batched additive pass for glowing leaves (HIGH / ULTRA / EXTREME)
        if (glowQueue.length > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const alphaScale = detailTier >= 2 ? 0.46 : 0.34;
          for (let q = 0; q < glowQueue.length; q += 5) {
            const gsx = glowQueue[q];
            const gsy = glowQueue[q + 1];
            const gsz = glowQueue[q + 2];
            const gph = glowQueue[q + 3];
            const gBlue = glowQueue[q + 4] === 1;
            const glint = 0.32 + (Math.sin(gph * 1.4) + 1) * 0.34;
            const glowStamp = isS1
              ? (gBlue ? this.stampFireflyCyan : this.stampPurpleGlow)
              : this.stampRoseGlow;
            ctx.globalAlpha = glint * alphaScale;
            const gr = gsz * (gBlue ? 0.90 : 0.76);
            ctx.drawImage(glowStamp, gsx - gr, gsy - gr, gr * 2, gr * 2);
          }
          ctx.restore();
        }
      }

      // 2. 1.25x Foreground Depth Silhouette Flora Strip (Skipped on LOW; enabled on MEDIUM through EXTREME!)
      const showFgFlora = !graphicsConfig || graphicsConfig.fgFoliage !== false;
      const fgKey = this.activeSection === 1 ? 's1_fg_flora' : 's2_fg_foliage';
      const fgImg = showFgFlora ? this.assets.get(fgKey) : null;
      if (fgImg) {
        const isDarkGoth = !graphicsConfig || graphicsConfig.darkShader !== false;
        const targetH = this.activeSection === 1 ? 52 : 56;
        const targetW = Math.ceil(targetH * (fgImg.width / fgImg.height));
        const bakedFg = this._bakeLayer(fgKey + '_b', fgImg, targetW, targetH, false, false, graphicsConfig.maxBakeDim || MAX_BAKE_DIM);
        const shift = -((camera.x * 1.25) % bakedFg.drawW + bakedFg.drawW) % bakedFg.drawW;
        ctx.save();
        ctx.globalAlpha = isDarkGoth ? 0.96 : (this.activeSection === 1 ? 0.82 : 0.85);
        for (let x = shift - bakedFg.drawW; x < this.viewWidth + bakedFg.drawW; x += bakedFg.drawW) {
          ctx.drawImage(bakedFg.canvas, x, this.viewHeight - bakedFg.drawH + 8, bakedFg.drawW, bakedFg.drawH);
        }
        if (isDarkGoth && !isLow) {
          // Deep obsidian shadow pass over foreground bushes for authentic 3D silhouette depth!
          ctx.globalCompositeOperation = 'multiply';
          ctx.globalAlpha = 0.55;
          for (let x = shift - bakedFg.drawW; x < this.viewWidth + bakedFg.drawW; x += bakedFg.drawW) {
            ctx.drawImage(bakedFg.canvas, x, this.viewHeight - bakedFg.drawH + 8, bakedFg.drawW, bakedFg.drawH);
          }
        }
        ctx.restore();
      }

      if (!envFx) return;

      // 3. Glowing Ambient Magical Fireflies (Tier-balanced stride: 4 on LOW, 2 on MEDIUM, 1 on HIGH+)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const ffStep = (graphicsConfig && graphicsConfig.fireflyStride) || (isLow ? 4 : (isFast ? 2 : 1));
      for (let i = 0; i < this.fireflies.length; i += ffStep) {
        const ff = this.fireflies[i];
        const sx = ((ff.x - camera.x * 1.08) % 1400 + 1400) % 1400 - 40;
        if (sx < -24 || sx > this.viewWidth + 24) continue;
        const pulse = 0.25 + (Math.sin(ff.phase) + 1) * 0.35;
        const r = ff.r * (0.85 + pulse * 0.35);
        const useAccent = detailTier >= 2 && (i % 3 === 1);
        const stamp = useAccent
          ? (this.activeSection === 1 ? this.stampPurpleGlow : this.stampRoseGlow)
          : (ff.warm ? this.stampFireflyWarm : this.stampFireflyCyan);
        ctx.globalAlpha = pulse * (detailTier >= 2 ? 0.78 : 0.65);
        ctx.drawImage(stamp, sx - r, ff.y - r, r * 2, r * 2);
        ctx.globalAlpha = pulse * 0.96;
        ctx.fillStyle = useAccent
          ? (this.activeSection === 1 ? '#e9d5ff' : '#fbcfe8')
          : (ff.warm ? '#fef9c3' : '#e0f2fe');
        ctx.fillRect(sx - 1, ff.y - 1, 2, 2);
      }
      ctx.restore();

      // 4. Floating Moonlight & Rose-Tint Dust Motes (0 on LOW, 8 on MEDIUM, 11 on HIGH, 18 on ULTRA/EXTREME)
      const dustCap = (graphicsConfig && graphicsConfig.dustCount !== undefined) ? graphicsConfig.dustCount : (isLow ? 0 : this.fgDust.length);
      if (dustCap > 0) {
        ctx.save();
        const dLim = Math.min(this.fgDust.length, dustCap);
        for (let i = 0; i < dLim; i++) {
          const d = this.fgDust[i];
          const sx = ((d.x - camera.x * 1.18) % 1500 + 1500) % 1500 - 40;
          if (sx < -10 || sx > this.viewWidth + 10) continue;
          const sy = d.y + Math.sin(time * 1.5 + d.phase) * 5;
          ctx.fillStyle = (detailTier >= 2 && i % 3 === 0)
            ? 'rgba(249, 168, 212, 0.56)'
            : (bloom ? 'rgba(224, 242, 254, 0.56)' : 'rgba(186, 230, 253, 0.46)');
          ctx.globalAlpha = d.alpha;
          ctx.fillRect(sx, sy, d.r, d.r);
        }
        ctx.restore();
      }

      // 5. Batched Moonlight Silver-Blue Drizzle (0 on LOW/MED, 16 on HIGH, 30 on ULTRA, 44 on EXTREME)
      const dropCount = (graphicsConfig && graphicsConfig.rainCount !== undefined) ? graphicsConfig.rainCount : (detailTier >= 3 ? 44 : (detailTier === 2 ? 30 : (detailTier === 1 ? 16 : 0)));
      if (dropCount > 0 && this.rainDrops) {
        const vW = this.viewWidth;
        const mult = detailTier >= 3 ? 1.05 : 0.85;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineWidth = detailTier >= 3 ? 1.15 : 0.95;
        ctx.strokeStyle = '#bae6fd';

        // Bucket 0: softer background drops | Bucket 1: crisper foreground drops
        for (let bucket = 0; bucket < 2; bucket++) {
          ctx.globalAlpha = (bucket === 0 ? 0.13 : 0.21) * mult;
          ctx.beginPath();
          for (let i = bucket; i < dropCount; i += 2) {
            const rd = this.rainDrops[i];
            const sx = ((rd.x - camera.x * rd.depth) % 1400 + 1400) % 1400 - 40;
            if (sx < -20 || sx > vW + 20) continue;
            ctx.moveTo(sx, rd.y);
            ctx.lineTo(sx + rd.speedX * 0.032, rd.y + rd.len);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _updateEchoTitan(dt, camera, player) {
      const t = this.titan;
      if (!t) return;

      // Keep drifting smoke/sparks alive even right after state hits 'gone'!
      for (let i = t.rings.length - 1; i >= 0; i--) {
        const rg = t.rings[i];
        rg.life -= dt;
        rg.r += rg.speed * dt;
        if (rg.life <= 0) t.rings.splice(i, 1);
      }

      for (let i = t.smokePuffs.length - 1; i >= 0; i--) {
        const sp = t.smokePuffs[i];
        sp.life -= dt;
        sp.wobble += dt * 2.2;
        sp.x += (sp.vx + Math.sin(sp.wobble) * 16) * dt;
        sp.y += sp.vy * dt;
        sp.vy *= Math.pow(0.985, dt * 60);
        sp.r += sp.grow * dt;
        sp.rot += sp.vrot * dt;
        if (sp.life <= 0) t.smokePuffs.splice(i, 1);
      }

      for (let i = t.tears.length - 1; i >= 0; i--) {
        const dr = t.tears[i];
        dr.life -= dt;
        dr.x += dr.vx * dt;
        dr.y += dr.vy * dt;
        dr.vy -= 12 * dt; // Ethereal ash motes float upward into the night sky!
        if (dr.life <= 0) t.tears.splice(i, 1);
      }

      if (t.state === 'gone') {
        t.cinematicActive = false;
        t.letterboxH = Math.max(0, t.letterboxH - dt * 160);
        return;
      }

      // Ironclad safety: If Nero dies, respawns, or falls off a ledge while the Titan cutscene is playing, abort immediately!
      if (t.cinematicActive && (!player || player.isDead || player.isRespawning || player.y > 670)) {
        this.abortTitanCinematic();
        return;
      }

      const px = player ? (player.x + player.width * 0.5) : 0;
      const titanScreenX = this.viewWidth * 0.54 - (camera.x - 3000) * 0.16;
      t.lastScreenX = titanScreenX;
      const playerScreenX = player ? (px - camera.x) : (this.viewWidth * 0.36);
      const bottomY = this.viewHeight + 22;

      if (t.coreFlare > 0) t.coreFlare = Math.max(0, t.coreFlare - dt * 1.4);

      if (t.cinematicActive) {
        t.cinematicElapsed += dt;
        const targetBar = (t.state === 'dissolving' && t.dissolveProg >= 0.65)
          ? 52 * Math.max(0, 1 - (t.dissolveProg - 0.65) / 0.35)
          : 52;
        t.letterboxH += (targetBar - t.letterboxH) * Math.min(1, dt * 7.5);
      } else {
        t.letterboxH = Math.max(0, t.letterboxH - dt * 150);
      }

      // Smooth atmospheric fade-in as Nero approaches Zone 2
      if (t.state !== 'dissolving') {
        const visTarget = px < 2380 ? 0 : Math.min(1, (px - 2380) / 380) * 0.92;
        t.alpha += (visTarget - t.alpha) * Math.min(1, dt * 3.4);
      }

      const DIALOGUE_EN = [
        'WAIT... A LIVING ECHO... AFTER ALL THIS SILENCE?',
        'DO NOT TRUST THE QUIET, SEEKER... THE HUSH ENGINE STILL BREATHES.',
        'MY CORRUPTED SHELL GUARDS THE GATE AHEAD... PLEASE... FREE US BOTH.'
      ];
      const DIALOGUE_SI = [
        'නවතින්න... මේ සියලු නිහඬතාවයෙන් පස්සෙත්... ජීවමාන දෝංකාරයක්ද?',
        'මේ නිහඬතාවය විශ්වාස කරන්න එපා ගවේෂකයා... Hush Engine එක තවමත් හුස්ම ගන්නවා.',
        'මගේ දූෂිත වුණු ගල් ශරීරය ඉදිරි දොරටුව මුර කරනවා... කරුණාකරලා... අපි දෙන්නවම නිදහස් කරන්න.'
      ];
      const isSi = (ECHO.getSubtitleLang ? ECHO.getSubtitleLang() : 'si') === 'si';
      const DIALOGUE = isSi ? DIALOGUE_SI : DIALOGUE_EN;
      const FAREWELL_LINE = isSi ? 'සමුගන්නම්, කුඩා දෝංකාරය...' : 'FAREWELL, LITTLE ECHO...';

      if (t.state === 'pounding') {
        if (t.slamPause > 0) {
          t.slamPause -= dt;
          t.animFrame = (t.animFrame + dt * 5.0) % 21;
        } else {
          t.animFrame += dt * 11.0;
          const fi = Math.floor(t.animFrame);
          if (!t.slamImpactDone && fi >= 13) {
            t.slamImpactDone = true;
            t.coreFlare = 0.85;
            const slamX = titanScreenX + t.facing * 58;
            t.rings.push({ x: slamX, y: this.viewHeight - 28, r: 16, speed: 230, life: 0.90, maxLife: 0.90, flat: true });
            t.rings.push({ x: slamX, y: this.viewHeight - 28, r: 8, speed: 155, life: 0.78, maxLife: 0.78, flat: true });
            // V29: Titan ground-pound sound — fire the hook (set by
            // main.js) on EVERY slam impact; volume follows the Titan's
            // on-screen visibility (t.alpha: 0 = invisible, ~0.92 =
            // fully visible), so distant pounds are soft rumbles and
            // close ones are heavy. Silent while the Titan is unseen.
            if (this.onTitanSlam && t.alpha > 0.05) this.onTitanSlam(1.0); // V35: ALWAYS full volume — the 0.55 floor still left distant pounds at ~0.47 effective gain under loud S2 music, and she still could not hear them; the file is reworked louder too, and the music ducks during the Titan scene (main.js)
            if (camera && px >= 2600 && px <= 3650) {
              const distFactor = Math.max(0.35, 1 - Math.abs(px - 3250) / 950);
              camera.shake(2.4 * distFactor, 0.16);
            }
          }
          if (t.animFrame >= 28) {
            t.animFrame = 0;
            t.slamPause = 0.75;
            t.slamImpactDone = false;
          }
        }

        // 100% UNMISSABLE & SAFE Titan Cutscene Trigger:
        // Primary: Wide solid Zone 1 cliff overlook BEFORE the jump (zero fall risk, impossible to miss normally!)
        // Backup: Even if player Shadow-Dashes over the overlook or pillar edge, triggers cleanly on the pillar or Zone 2 bridges!
        const onOverlook = px >= 2990 && px <= 3122;
        const onPillar = px >= 3256 && px <= 3340;
        const onBridge1 = px >= 3578 && px <= 3866;
        const onBridge2 = px >= 4184 && px <= 4360;
        if (
          player && !player.isDead && !player.isRespawning &&
          player.onGround && player.dashTimer <= 0 &&
          !this._titanSeen &&
          (onOverlook || onPillar || onBridge1 || onBridge2)
        ) {
          // Kill horizontal momentum immediately & gently tuck Nero away from narrow pillar corners!
          player.vx = 0;
          if (onPillar) {
            const safeX = Math.max(3266, Math.min(3316, player.x));
            player.x = safeX;
          }
          t.state = 'noticing';
          t.stateTimer = 0.95;
          t.animFrame = 0;
          t.coreFlare = 1.0;
          t.cinematicActive = true;
          t.cinematicElapsed = 0;
          // V31: Titan notices Nero — his ONE deep booming hmm (hook
          // set by main.js). He does NOT cry again after this.
          if (this.onTitanHmm) this.onTitanHmm();
          t.facing = playerScreenX >= titanScreenX ? 1 : -1;
          t.rings.push({ x: titanScreenX, y: bottomY - 210, r: 14, speed: 195, life: 0.90, maxLife: 0.90, flat: false });
          if (camera) camera.shake(2.4, 0.16);
        }
      } else if (t.state === 'noticing') {
        t.stateTimer -= dt;
        t.animFrame = (t.animFrame + dt * 5.2) % 21;
        t.facing = playerScreenX >= titanScreenX ? 1 : -1;
        if (t.stateTimer <= 0) {
          t.state = 'speaking';
          t.lineIdx = 0;
          t.lineTimer = 0;
          t.subtitleText = DIALOGUE[0];
          t.coreFlare = 0.95;
          // V30: Titan starts speaking — big deep resonant sound (hook set by main.js).
          if (this.onTitanSpeak) this.onTitanSpeak();
          t.rings.push({ x: titanScreenX, y: bottomY - 195, r: 14, speed: 170, life: 0.92, maxLife: 0.92, flat: false });
        }
      } else if (t.state === 'speaking') {
        t.animFrame = (t.animFrame + dt * 5.4) % 21;
        t.facing = playerScreenX >= titanScreenX ? 1 : -1;
        t.lineTimer += dt;

        if (t.lineIdx < DIALOGUE.length) t.subtitleText = DIALOGUE[t.lineIdx];
        const lineDur = 3.6;
        const fadeEdge = 0.42;
        if (t.lineTimer < fadeEdge) {
          t.subtitleAlpha = t.lineTimer / fadeEdge;
        } else if (t.lineTimer > lineDur - fadeEdge) {
          t.subtitleAlpha = Math.max(0, (lineDur - t.lineTimer) / fadeEdge);
        } else {
          t.subtitleAlpha = 1;
        }

        if (t.lineTimer >= lineDur) {
          t.lineIdx++;
          t.lineTimer = 0;
          if (t.lineIdx < DIALOGUE.length) {
            t.subtitleText = DIALOGUE[t.lineIdx];
            t.coreFlare = 0.92;
            t.rings.push({ x: titanScreenX, y: bottomY - 195, r: 14, speed: 170, life: 0.92, maxLife: 0.92, flat: false });
          } else {
            // Directly enter graceful Farewell before dissolving into spectral smoke (NO sad walk!)
            t.state = 'farewell';
            t.stateTimer = 2.65;
            t.farewellTimer = 2.65;
            t.subtitleText = FAREWELL_LINE;
            t.coreFlare = 0.65;
          }
        }
      } else if (t.state === 'farewell') {
        t.stateTimer -= dt;
        t.animFrame = (t.animFrame + dt * 3.4) % 21;
        t.droop = Math.min(1, t.droop + dt * 0.55);

        t.subtitleText = FAREWELL_LINE;
        const totalF = 2.65;
        const elF = totalF - Math.max(0, t.stateTimer);
        if (elF < 0.45) t.subtitleAlpha = elF / 0.45;
        else if (t.stateTimer < 0.55) t.subtitleAlpha = Math.max(0, t.stateTimer / 0.55);
        else t.subtitleAlpha = 0.96;

        // Gentle wisps of smoke begin curling off the Titan's shoulders as he bids farewell
        t.smokeSpawnAcc += dt;
        if (t.smokeSpawnAcc >= 0.14) {
          t.smokeSpawnAcc = 0;
          this._spawnTitanSmokeBurst(titanScreenX, bottomY, 2);
        }

        if (t.stateTimer <= 0) {
          // === SPECTRAL SMOKE DISSOLVE FINALE ("dumak wage athurudahan wela yana animation") ===
          t.state = 'dissolving';
          t.dissolveProg = 0;
          t.dissolveDur = 2.75;
          t.subtitleText = '';
          t.subtitleAlpha = 0;
          t.coreFlare = 0.90;
          // V30: Titan dissolves into spectral smoke — ethereal dissolve sound (hook set by main.js).
          if (this.onTitanDissolve) this.onTitanDissolve();
          t.rings.push({ x: titanScreenX, y: bottomY - 175, r: 18, speed: 210, life: 1.05, maxLife: 1.05, flat: false });
          this._spawnTitanSmokeBurst(titanScreenX, bottomY, 18);
          if (camera) camera.shake(1.8, 0.22);
        }
      } else if (t.state === 'dissolving') {
        t.dissolveProg = Math.min(1, t.dissolveProg + dt / Math.max(0.5, t.dissolveDur));
        t.animFrame = (t.animFrame + dt * 2.6) % 21;
        t.droop = Math.min(1, t.droop + dt * 0.25);
        // Smooth nonlinear fade of the Titan's physical stone silhouette as it transforms into rising vapor
        t.alpha = Math.max(0, (1 - Math.pow(t.dissolveProg, 1.35)) * 0.90);

        // Continuous billowing smoke & glowing ash release during the first 72% of dissolve
        if (t.dissolveProg < 0.74) {
          t.smokeSpawnAcc += dt;
          if (t.smokeSpawnAcc >= 0.075) {
            t.smokeSpawnAcc = 0;
            this._spawnTitanSmokeBurst(titanScreenX, bottomY - t.dissolveProg * 55, 3);
          }
        }

        // Release player controls smoothly right as the final smoke wisps clear!
        if (t.dissolveProg >= 0.88 && t.cinematicActive) {
          t.cinematicActive = false;
        }

        if (t.dissolveProg >= 1) {
          // Cutscene fully watched: remember it for this visit (survives
          // death, respawn, statue-Continue and page reload; cleared on
          // Restart or a fresh Section 02 entry, V5).
          this._markTitanCutsceneSeen();
          t.state = 'gone';
          t.alpha = 0;
          t.cinematicActive = false;
          t.subtitleText = '';
          t.subtitleAlpha = 0;
          this._clearTitanFrameCache();
        }
      }
    }

    // Preserves 100% of the Golem's carved rock shadows & cracks, converts ONLY the core/eyes to glowing cyan,
    // blends the body into dark moonlit Gothic-Cathedral stone, and smoothly dissolves the waist into valley mist!
    _prepareTitanSpectralFrame(sheetKey, sheet, frameIdx, isSad) {
      const sadFlag = isSad ? 1 : 0;
      const cacheKey = `${sheetKey}:${frameIdx}:${sadFlag}`;
      if (this._titanFrameCache && this._titanFrameCache[cacheKey]) {
        return this._titanFrameCache[cacheKey];
      }

      const frameCanvas = document.createElement('canvas');
      frameCanvas.width = 288;
      frameCanvas.height = 301;
      this._titanCanvas = frameCanvas;
      this._titanCtx = frameCanvas.getContext('2d', { willReadFrequently: true });

      const tctx = this._titanCtx;
      const col = frameIdx % 8;
      const row = Math.floor(frameIdx / 8);

      tctx.globalCompositeOperation = 'source-over';
      tctx.globalAlpha = 1;
      tctx.clearRect(0, 0, 288, 301);
      tctx.drawImage(sheet, col * 288, row * 301, 288, 301, 0, 0, 288, 301);

      let pixelGraded = false;
      try {
        const imgData = tctx.getImageData(0, 0, 288, 301);
        const d = imgData.data;
        const w = 288;
        const h = 301;

        for (let y = 0; y < h; y++) {
          // Smooth vertical valley-mist fade along bottom 38% of Titan
          let mistFade = 1.0;
          if (y > 186) {
            const mf = Math.max(0, 1 - (y - 186) / 108);
            mistFade = mf * mf * (3 - 2 * mf);
          }

          const rowOff = y * w * 4;
          for (let x = 0; x < w; x++) {
            const i = rowOff + x * 4;
            const a = d[i + 3];
            if (a <= 4) continue;

            const r = d[i];
            const g = d[i + 1];
            const b = d[i + 2];

            // Detect glowing crimson/orange eyes & chest runes (high R compared to B)
            let redW = 0;
            if (r > b + 20 && r > 55) {
              const t1 = Math.min(1, (r - b - 20) / 78);
              const t2 = Math.min(1, (r - 55) / 75);
              redW = t1 * t2;
            }

            // Preserve original stone crevices, shadows & sculptural rock contrast!
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 115.0;
            const c = Math.pow(Math.min(1, lum), 0.78);

            // Deep Atmospheric Gothic Cathedral Stone (dark crevices -> cool moonlit slate-blue ridges!)
            const sr = isSad ? (6 + c * 38) : (8 + c * 62);
            const sg = isSad ? (14 + c * 68) : (19 + c * 116);
            const sb = isSad ? (38 + c * 124) : (48 + c * 182);

            let outR = sr;
            let outG = sg;
            let outB = sb;

            // Convert ONLY glowing red core & eyes into blazing electric Ice-Cyan Echo light!
            if (redW > 0.01) {
              const cb = Math.min(1, Math.max(0.25, r / 215.0));
              const cr = isSad ? (55 + cb * 65) : (125 + cb * 130);
              const cg = isSad ? (135 + cb * 75) : (218 + cb * 37);
              const cbl = isSad ? (210 + cb * 45) : 255;
              const inv = 1 - redW;
              outR = sr * inv + cr * redW;
              outG = sg * inv + cg * redW;
              outB = sb * inv + cbl * redW;
            }

            // Crisp thin moonlit rim on upper-left silhouette pixels (where pixel 2px up-left is transparent!)
            if (x > 2 && y > 2 && a > 90 && redW < 0.4) {
              const upLeftA = d[((y - 2) * w + (x - 2)) * 4 + 3];
              if (upLeftA < 40) {
                const rimAmt = isSad ? 0.22 : 0.46;
                outR = outR + (175 - outR) * rimAmt;
                outG = outG + (228 - outG) * rimAmt;
                outB = outB + (255 - outB) * rimAmt;
              }
            }

            d[i] = outR > 255 ? 255 : outR;
            d[i + 1] = outG > 255 ? 255 : outG;
            d[i + 2] = outB > 255 ? 255 : outB;
            d[i + 3] = (a * mistFade) | 0;
          }
        }
        tctx.putImageData(imgData, 0, 0);
        pixelGraded = true;
      } catch (_) {}

      // Safe Canvas 2D fallback (dark atmospheric multiply + bottom mist fade — NEVER flat bright cyan!)
      if (!pixelGraded) {
        tctx.globalCompositeOperation = 'source-atop';
        tctx.fillStyle = isSad ? 'rgba(12, 26, 64, 0.55)' : 'rgba(14, 38, 86, 0.48)';
        tctx.fillRect(0, 0, 288, 301);
        tctx.globalCompositeOperation = 'destination-in';
        const mGrad = tctx.createLinearGradient(0, 185, 0, 298);
        mGrad.addColorStop(0, 'rgba(255,255,255,1)');
        mGrad.addColorStop(1, 'rgba(255,255,255,0)');
        tctx.fillStyle = mGrad;
        tctx.fillRect(0, 0, 288, 301);
        tctx.globalCompositeOperation = 'source-over';
      }

      this._titanLastKey = sheetKey;
      this._titanLastFrame = frameIdx;
      this._titanLastSad = sadFlag;
      if (this._titanFrameCache) {
        this._titanFrameCache[cacheKey] = this._titanCanvas;
      }
      return this._titanCanvas;
    }

    // Organic, zero-line feathered smoke dissolve mask (replaces hard horizontal ctx.clip()!)
    _prepareTitanDissolveFrame(titanCell, prog, time) {
      if (!this._titanDissolveCanvas) {
        this._titanDissolveCanvas = document.createElement('canvas');
        this._titanDissolveCanvas.width = 288;
        this._titanDissolveCanvas.height = 301;
        this._titanDissolveCtx = this._titanDissolveCanvas.getContext('2d');
      }
      const dctx = this._titanDissolveCtx;
      dctx.globalCompositeOperation = 'source-over';
      dctx.globalAlpha = 1;
      dctx.clearRect(0, 0, 288, 301);
      dctx.drawImage(titanCell, 0, 0);

      // 1. Wide 175px soft feathered vertical vapor fade moving smoothly upward (ZERO sharp horizontal line!)
      const fadeBot = 335 - prog * 370;
      const fadeTop = fadeBot - 175;
      const grad = dctx.createLinearGradient(0, fadeTop, 0, fadeBot);
      grad.addColorStop(0.00, 'rgba(255,255,255,1)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.68)');
      grad.addColorStop(0.78, 'rgba(255,255,255,0.22)');
      grad.addColorStop(1.00, 'rgba(255,255,255,0)');

      dctx.globalCompositeOperation = 'destination-in';
      dctx.fillStyle = grad;
      dctx.fillRect(0, 0, 288, 301);

      // 2. Soft swirling smoke cutouts along the dissolve band so the vanishing silhouette breaks apart like mist!
      dctx.globalCompositeOperation = 'destination-out';
      const bandCenterY = (fadeTop + fadeBot) * 0.52;
      for (let i = 0; i < 6; i++) {
        const cx = 34 + i * 44 + Math.sin(time * 2.4 + i * 1.9) * 18;
        const cy = bandCenterY + Math.cos(time * 2.1 + i * 1.5) * 26;
        const rr = 34 + (i % 3) * 14 + prog * 18;
        dctx.globalAlpha = 0.42 + prog * 0.34;
        dctx.drawImage(this.stampSpectralSmoke, cx - rr, cy - rr, rr * 2, rr * 2);
      }

      dctx.globalCompositeOperation = 'source-over';
      dctx.globalAlpha = 1;
      return this._titanDissolveCanvas;
    }

    _renderEchoTitan(ctx, camera, time, graphicsConfig) {
      const t = this.titan;
      if (!t) return;
      const hasSmoke = (t.smokePuffs && t.smokePuffs.length > 0) || (t.tears && t.tears.length > 0) || (t.rings && t.rings.length > 0);
      if ((t.state === 'gone' || t.alpha <= 0.01) && !hasSmoke) return;

      const sx = t.lastScreenX;
      const bottomY = this.viewHeight + 22 + t.droop * 14;
      const isDissolving = t.state === 'dissolving';
      const isFarewell = t.state === 'farewell' || isDissolving;

      ctx.save();

      // Render Titan stone silhouette while visible
      if (t.state !== 'gone' && t.alpha > 0.01 && sx >= -260 && sx <= this.viewWidth + 260) {
        const isPoundingAnim = t.state === 'pounding' && t.slamPause <= 0;
        const sheetKey = isPoundingAnim ? 'golem_attack' : 'golem_idle';
        const sheet = this.assets.get(sheetKey) || this.assets.get('golem_idle');
        if (sheet) {
          const maxFrames = sheetKey === 'golem_attack' ? 28 : 21;
          const frameIdx = Math.min(maxFrames - 1, Math.floor(t.animFrame) % maxFrames);
          const titanCell = this._prepareTitanSpectralFrame(sheetKey, sheet, frameIdx, isFarewell);

          const scale = 1.16 * t.depthScale;
          const breathe = Math.sin(time * (isFarewell ? 1.5 : 2.3)) * 3.0;
          const dissolveLift = isDissolving ? -(t.dissolveProg * 36) : 0;
          const corePulse = 0.80 + Math.sin(time * (t.state === 'speaking' ? 6.5 : 2.8)) * 0.20 + t.coreFlare * 0.45;

          // 1. Subtle Backlight Mist Halo behind Titan's shoulders
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const auraR = (isFarewell ? 155 : 178) * t.depthScale;
          ctx.globalAlpha = t.alpha * (isFarewell ? 0.20 : 0.25) * corePulse;
          ctx.drawImage(isFarewell ? this.stampVioletAura : this.stampMoonHalo, sx - auraR, bottomY + dissolveLift - 195 * t.depthScale - auraR, auraR * 2, auraR * 2);
          ctx.restore();

          // 2. Sculpted Moonlit Stone Titan (soft organic mist dissolution — ZERO hard horizontal cut line!)
          const drawCell = (isDissolving && t.dissolveProg > 0.01)
            ? this._prepareTitanDissolveFrame(titanCell, t.dissolveProg, time)
            : titanCell;

          ctx.save();
          ctx.translate(sx, bottomY + breathe + dissolveLift);
          if (t.droop > 0.01) {
            ctx.rotate(t.droop * 0.075 * t.facing);
          }
          const stretchY = isDissolving ? (1 + t.dissolveProg * 0.12) : 1;
          const shrinkX = isDissolving ? (1 - t.dissolveProg * 0.08) : 1;
          ctx.scale(-t.facing * shrinkX, stretchY);

          const dx = -149 * scale;
          const dy = -279 * scale;
          const dw = 288 * scale;
          const dh = 301 * scale;

          ctx.globalAlpha = t.alpha;
          ctx.drawImage(drawCell, dx, dy, dw, dh);
          ctx.restore();

          // 3. Soft Valley Fog Bank curling across lower waist
          ctx.save();
          ctx.globalAlpha = t.alpha * 0.44;
          const fogW = 360 * t.depthScale;
          ctx.drawImage(this.stampFog, sx - fogW * 0.5, this.viewHeight - 92, fogW, 96);
          ctx.restore();

          // 4. Focused Glowing Electric-Cyan Chest Core & Eye Glint
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const coreOffsetX = t.facing * 6 * t.depthScale;
          const chestY = bottomY + dissolveLift - 166 * t.depthScale + breathe;
          const coreR = (isFarewell ? 26 : 34) * t.depthScale * (0.92 + corePulse * 0.12);
          ctx.globalAlpha = t.alpha * (isFarewell ? 0.34 : 0.58) * Math.min(1.2, corePulse);
          ctx.drawImage(this.stampCathedral, sx + coreOffsetX - coreR, chestY - coreR, coreR * 2, coreR * 2);
          const innerR = coreR * 0.42;
          ctx.globalAlpha = t.alpha * (isFarewell ? 0.30 : 0.65) * Math.min(1.2, corePulse);
          ctx.drawImage(this.stampIce, sx + coreOffsetX - innerR, chestY - innerR, innerR * 2, innerR * 2);
          ctx.restore();
        }
      }

      // 5. Billowing Spectral Smoke Clouds ("dumak wage athurudahan wela yana animation")!
      if (t.smokePuffs && t.smokePuffs.length > 0) {
        ctx.save();
        for (let i = 0; i < t.smokePuffs.length; i++) {
          const sp = t.smokePuffs[i];
          const p = Math.max(0, Math.min(1, sp.life / Math.max(0.01, sp.maxLife)));
          const env = p > 0.78 ? ((1 - p) / 0.22) : Math.pow(p / 0.78, 1.15);
          if (env <= 0.01) continue;

          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.rot);
          ctx.globalCompositeOperation = sp.bright ? 'lighter' : 'source-over';
          ctx.globalAlpha = env * (sp.bright ? 0.42 : 0.58);
          ctx.drawImage(this.stampSpectralSmoke, -sp.r, -sp.r, sp.r * 2, sp.r * 2);
          ctx.restore();
        }
        ctx.restore();
      }

      // 6. Echo Soundwave Rings & Rising Ethereal Cyan-Silver Ash Motes!
      if ((t.rings && t.rings.length > 0) || (t.tears && t.tears.length > 0)) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        for (let i = 0; i < t.rings.length; i++) {
          const rg = t.rings[i];
          const p = Math.max(0, rg.life / Math.max(0.01, rg.maxLife));
          ctx.strokeStyle = `rgba(125, 211, 252, ${p * 0.82})`;
          ctx.lineWidth = (rg.flat ? 4.0 : 2.5) * p;
          ctx.beginPath();
          if (rg.flat) {
            ctx.ellipse(rg.x, rg.y, rg.r, rg.r * 0.22, 0, 0, Math.PI * 2);
          } else {
            ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
          }
          ctx.stroke();
        }

        for (let i = 0; i < t.tears.length; i++) {
          const dr = t.tears[i];
          const p = Math.max(0, dr.life / Math.max(0.01, dr.maxLife));
          const tr = dr.size * 4.4;
          ctx.globalAlpha = p * 0.65;
          ctx.drawImage(this.stampFireflyCyan, dr.x - tr, dr.y - tr, tr * 2, tr * 2);
          ctx.globalAlpha = p * 0.94;
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(dr.x - dr.size * 0.5, dr.y - dr.size * 0.5, dr.size, dr.size);
        }

        ctx.restore();
      }

      ctx.restore();
    }

    // Crisp Cinematic Letterbox Bars + Centered Unclipped Subtitle for the Echo Titan Cutscene!
    renderTitanSubtitle(ctx, viewWidth, viewHeight) {
      if (this.activeSection !== 2 || !this.titan) return;
      const t = this.titan;

      // 1. Sleek Cinema Letterbox Bars while Titan Cutscene is active (retract smoothly as smoke clears!)
      const barH = Math.ceil(t.letterboxH || 0);
      if (barH > 0) {
        ctx.fillStyle = '#02040a';
        ctx.fillRect(0, 0, viewWidth, barH);
        ctx.fillRect(0, viewHeight - barH, viewWidth, barH);
      }

      if (!t.subtitleText || t.subtitleAlpha <= 0.02) return;

      const cx = viewWidth * 0.5;
      // V44: the v41 DOM letterbox bars (7.5vh, z-index 20) sit ABOVE the
      // canvas and cover the bottom 7.5% of the view. The subtitle was
      // centred in the CANVAS bar (52 units: cy = viewHeight - 26), so
      // the dialogue line (cy+7) fell UNDER the DOM bar while only the
      // speaker tag (cy-12) peeked above it — her screenshot showed the
      // tag with no dialogue at all. Centre the two-line block ABOVE the
      // DOM bar instead (7.5vh = 0.075 * viewHeight in view units), so
      // both lines clear it on every screen size and aspect. This is a
      // v41 regression: before the DOM bars the canvas subtitle was
      // fully visible; the Nyra DOM dialogue (z-index 28) was never
      // affected, which is why only the Titan cutscene lost its lines.
      const domBarH = viewHeight * 0.075;
      const cy = barH >= 28 ? (viewHeight - domBarH - 16) : (viewHeight - 44);
      const isWhisper = t.state === 'farewell' || t.state === 'dissolving';

      ctx.save();
      ctx.globalAlpha = Math.min(1, t.subtitleAlpha);

      if (barH < 28 && this._titanSubtitleMist) {
        const mw = Math.min(560, viewWidth * 0.88);
        ctx.drawImage(this._titanSubtitleMist, cx - mw * 0.5, cy - 28, mw, 56);
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const isSiSub = (ECHO.getSubtitleLang ? ECHO.getSubtitleLang() : 'si') === 'si';
      const fontStack = isSiSub
        ? "'Noto Sans Sinhala', 'Iskoola Pota', system-ui, sans-serif"
        : 'Georgia, serif';

      // Speaker tag
      ctx.fillStyle = isWhisper ? '#93c5fd' : '#38bdf8';
      ctx.font = `700 9px ${fontStack}`;
      ctx.fillText(isSiSub ? '◆  පුරාණ එකෝ යෝධයා  ◆' : '◆  ANCIENT ECHO TITAN  ◆', cx, cy - 12);

      // Auto-fit dialogue line so it NEVER clips or overflows on narrow mobile screens!
      const quote = `"${t.subtitleText}"`;
      const maxTextW = viewWidth - 48;
      let fontSize = isSiSub ? (isWhisper ? 11.5 : 12) : (isWhisper ? 12.5 : 13);
      const weightPrefix = isWhisper && !isSiSub ? 'italic 600' : '700';
      ctx.font = `${weightPrefix} ${fontSize}px ${fontStack}`;
      while (fontSize > 9.0 && ctx.measureText(quote).width > maxTextW) {
        fontSize -= 0.5;
        ctx.font = `${weightPrefix} ${fontSize}px ${fontStack}`;
      }

      ctx.fillStyle = isWhisper ? '#cbd5e1' : '#f0f9ff';
      ctx.fillText(quote, cx, cy + 7);

      ctx.restore();
    }
  }

  ECHO.ParallaxRenderer = ParallaxRenderer;
})(window.ECHO);